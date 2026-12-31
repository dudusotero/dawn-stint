/**
 * Close passes (spec 039 FR-001, FR-002, SC-001): the rule on built vehicles, the charging, and the
 * quick addresses on seeded races with no key held.
 */
import { describe, expect, test } from 'vitest';
import {
  CLOSE_GAP,
  CLOSE_PER_NITRO,
  chargeClose,
  closeStep,
  createClose,
  gapAcross,
  type CloseStretch,
} from '../../src/core/close-passes';
import { NITRO_SPEED, createNitro } from '../../src/core/nitro';
import type { Side } from '../../src/core/overtakes';
import { TRAP_ID } from '../../src/core/police';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import { createRoadPath } from '../../src/core/road-path';
import { trafficBetween, type Vehicle } from '../../src/core/traffic';
import { NONE } from './race-helpers';

const CAR = startCarPlace(ROAD_LAYOUT);

function truck(place: number, offset: number, id = 7): Vehicle {
  return {
    id,
    kind: 'truck',
    lane: 2,
    place,
    offset,
    speed: 20,
    length: 6,
    width: 2.4,
    change: null,
  };
}

/** The car's offset that leaves `gap` metres between its left side and a truck at offset −3.5. */
const offsetFor = (gap: number) => -3.5 + (CAR.width + 2.4) / 2 + gap;

/**
 * A pass of a truck at offset −3.5 driven tick by tick: the car moves `step` metres a tick from
 * wholly behind the truck's rear to wholly ahead of its nose at `offsets(i)` across (after the push),
 * `stepped(i)` before it.
 */
function drive(
  offsets: (i: number) => number,
  step = 0.2,
  stepped: (i: number) => number = offsets,
): { found: number; open: CloseStretch[] } {
  // The truck stands at place 100; the car starts with the truck wholly ahead of it.
  const v = truck(100, -3.5);
  const reach = (CAR.length + v.length) / 2;
  let distance = 100 - reach - 0.5;
  let open: CloseStretch[] = [];
  let sides: (readonly [number, Side])[] = [[v.id, 'ahead']];
  let found = 0;
  for (let i = 0; distance < 100 + reach + 1; i++) {
    distance += step;
    const car = { distance, offset: offsets(i) };
    const r = closeStep(open, sides, [v], { distance, offset: stepped(i) }, car);
    open = r.open;
    found += r.found.length;
    const rear = v.place - v.length / 2 >= distance + CAR.length / 2;
    const behind = v.place + v.length / 2 <= distance - CAR.length / 2;
    if (rear) sides = [[v.id, 'ahead']];
    else if (behind) sides = [[v.id, 'behind']];
  }
  return { found, open };
}

describe('the rule (FR-001)', () => {
  test('0.49 m is a close pass, 0.51 m is not', () => {
    expect(drive(() => offsetFor(0.49)).found).toBe(1);
    expect(drive(() => offsetFor(0.51)).found).toBe(0);
    expect(CLOSE_GAP).toBe(0.5);
  });

  test('the smallest gap of the stretch decides', () => {
    // Wide, then one tick at 0.4 m in the middle of the stretch.
    expect(drive((i) => offsetFor(i === 30 ? 0.4 : 1.2)).found).toBe(1);
  });

  test('a touch while side by side spoils it, also when pushed back 0.3 m clear', () => {
    // The stepped car overlapped the truck on one tick; the push left it 0.3 m clear.
    const result = drive(
      () => offsetFor(0.3),
      0.2,
      (i) => offsetFor(i === 20 ? -0.1 : 0.3),
    );
    expect(result.found).toBe(0);
  });

  test('a pass at the nitro speed is caught', () => {
    expect(drive(() => offsetFor(0.2), (NITRO_SPEED - 20) / 60).found).toBe(1);
  });

  test('a vehicle wholly ahead again forgets its stretch', () => {
    const v = truck(100, -3.5);
    const close = { distance: 100 - 2, offset: offsetFor(0.1) };
    const first = closeStep([], [[v.id, 'ahead']], [v], close, close);
    expect(first.open).toEqual([{ id: v.id, gap: expect.closeTo(0.1, 9), touched: false }]);
    // Braked back: the truck is wholly ahead again.
    const back = { distance: 90, offset: offsetFor(0.1) };
    expect(closeStep(first.open, [[v.id, 'ahead']], [v], back, back).open).toEqual([]);
  });

  test('being overtaken never opens a stretch', () => {
    const v = truck(100, -3.5);
    const car = { distance: 100, offset: offsetFor(0.1) };
    expect(closeStep([], [[v.id, 'behind']], [v], car, car).open).toEqual([]);
  });

  test('a vehicle in a lane change is measured from its real place across', () => {
    const v = { ...truck(100, -1.2), kind: 'van' as const, width: 2.25 };
    expect(gapAcross({ offset: 1.2 }, v)).toBeCloseTo(2.4 - (CAR.width + 2.25) / 2, 9);
  });
});

describe('charging (FR-002)', () => {
  const found = [{ vehicleId: 3, side: 'left' as const }];

  test('the fifth with 0, 1 and 2 nitros kept', () => {
    const results = [0, 1, 2].map((count) =>
      chargeClose(createClose(4), { ...createNitro(), count }, found, 50),
    );
    expect(results.map((r) => r.nitro.count)).toEqual([1, 2, 2]);
    expect(results.map((r) => r.close.marks)).toEqual([0, 0, 4]);
    expect(results.map((r) => r.close.last?.lit)).toEqual([5, 5, 0]);
    expect(results.map((r) => r.close.nitros)).toEqual([1, 1, 0]);
    expect(results.every((r) => r.close.passes === 1)).toBe(true);
    expect(CLOSE_PER_NITRO).toBe(5);
  });

  test('several on one tick are taken in turn and never pass 2 kept', () => {
    const many = [1, 2, 3, 4, 5, 6].map((vehicleId) => ({ vehicleId, side: 'right' as const }));
    const r = chargeClose(createClose(2), { ...createNitro(), count: 1 }, many, 9);
    expect(r.nitro.count).toBe(2);
    // Marks 3, 4, then the fifth adds the nitro; the last three find the tanks full.
    expect(r.close.marks).toBe(0);
    expect(r.close.passes).toBe(6);
    expect(r.close.last).toEqual({ tick: 9, vehicleId: 6, side: 'right', lit: 0 });
  });

  test('a canister taken first leaves no room for the fifth (canister, radar, then close passes)', () => {
    // 1 kept + the canister of the tick = 2: the close pass lights nothing and the marks stay.
    const r = chargeClose(createClose(4), { ...createNitro(), count: 2 }, found, 9);
    expect(r.nitro.count).toBe(2);
    expect(r.close.marks).toBe(4);
  });

  test('a race with no target has no marks', () => {
    expect(createRace(1, { target: false, traffic: false }).close).toBeNull();
    expect(createRace(1).close).toEqual({
      marks: 0,
      open: [],
      last: null,
      passes: 0,
      nitros: 0,
      chain: { length: 0, last: null },
      ended: null,
    });
    expect(createRace(1, { closeMarks: 4 }).close?.marks).toBe(4);
  });
});

/** Runs `seed` with no key from the start day to `until`, listing the close passes. */
function run(seed: number, day: number, until: number, marks = 0) {
  const path = createRoadPath(seed);
  let race = createRace(seed, {
    ...(day > 1 && { startDay: day, path }),
    closeMarks: marks,
    target: 1,
  });
  const passes: { tick: number; side: string; id: number; vehicle: Vehicle | undefined }[] = [];
  const states: RaceState[] = [];
  while (race.tick < until && race.result === null) {
    const before = race;
    race = stepRace(race, NONE, path);
    states.push(race);
    if (race.close!.passes > before.close!.passes) {
      const last = race.close!.last!;
      const d = race.car.distance;
      const vehicle = trafficBetween(race.traffic!, race.tick, d - 40, d + 40).find(
        (v) => v.id === last.vehicleId,
      );
      passes.push({ tick: race.tick, side: last.side, id: last.vehicleId, vehicle });
    }
  }
  return { race, passes, states, path };
}

describe('quick addresses, no key held (spec notes)', () => {
  test.each([
    // Spec 049 moved them from seed 2 at 1507, 17 at 1982 and 21 at 461 (spec 048 from seed 15 at
    // 1914, 48 at 1037, 21 at 462, 31 at 13 506 and 5 at 12 612).
    [2, 1, 1534, 'right', 'truck'],
    [159, 1, 383, 'left', 'truck'],
    [406, 1, 423, 'left', 'van'],
    [9, 2, 11713, 'right', 'van'],
    [348, 2, 11020, 'left', 'van'],
    [26, 2, 10953, 'right', 'car'],
  ] as const)('seed %i day %i: a close pass at %i (%s, %s)', (seed, day, tick, side, kind) => {
    const { passes } = run(seed, day, tick);
    const pass = passes.find((p) => p.tick === tick);
    expect(pass?.side).toBe(side);
    expect(pass?.vehicle?.kind).toBe(kind);
  });

  test('seed 348 day 2: the van was in a lane change (spec 048 moved it from seed 31 at 13 506)', () => {
    const { states } = run(348, 2, 11020);
    // The tick before the pass: the van alongside, mid-change.
    const before = states[states.length - 2]!;
    const id = states[states.length - 1]!.close!.last!.vehicleId;
    const d = before.car.distance;
    const van = trafficBetween(before.traffic!, before.tick, d - 20, d + 20).find(
      (v) => v.id === id,
    );
    expect(van?.change).not.toBeNull();
  });

  test('seed 406 with 4 marks: the pass at 423 adds a nitro and darkens the marks (spec 049 moved it from seed 21 at 461)', () => {
    const { race } = run(406, 1, 423, 4);
    expect(race.close?.last).toMatchObject({ tick: 423, lit: 5 });
    expect(race.close?.marks).toBe(0);
    expect(race.nitro?.count).toBe(2);
    expect(race.close?.nitros).toBe(1);
  });
});

describe('what never counts and what keeps the marks', () => {
  test('a police car out of the race never gives a close pass (seed 55, hit at 445)', () => {
    const { race, passes } = run(55, 1, 1345);
    const out = race.police.outOfRace;
    expect(out.length).toBeGreaterThan(0);
    expect(passes.filter((p) => out.includes(p.id) && p.tick > 445)).toEqual([]);
  });

  test('the trap car never gives a close pass (day 2, seed 52, hit at 17 092; spec 048 moved it from seed 1 at 17 357)', () => {
    const { passes, race } = run(52, 2, 17100);
    expect(race.crash.last?.vehicleId).toBeGreaterThan(TRAP_ID);
    expect(passes.filter((p) => p.id >= TRAP_ID)).toEqual([]);
  });

  test('crashes and the sunrise never change the marks (seed 1 from 2 marks, to day 2; spec 048 moved it from seed 3)', () => {
    const { states } = run(1, 1, 10900, 2);
    expect(states.some((s) => s.crash.last !== null)).toBe(true);
    expect(states[states.length - 1]!.day!.number).toBe(2);
    for (let i = 1; i < states.length; i++) {
      const a = states[i - 1]!.close!;
      const b = states[i]!.close!;
      if (b.passes === a.passes) expect(b.marks).toBe(a.marks);
    }
  });
});

describe('determinism', () => {
  test('the same seed and commands give the same state, also after a JSON round trip mid-race', () => {
    const path = createRoadPath(21);
    let a = createRace(21);
    for (let i = 0; i < 840; i++) a = stepRace(a, NONE, path);
    // Mid-race with an open stretch about to close (spec 049 moved the pass from 461 to 859).
    let b = JSON.parse(JSON.stringify(a)) as RaceState;
    let c = createRace(21);
    for (let i = 0; i < 840; i++) c = stepRace(c, NONE, createRoadPath(21));
    for (let i = 0; i < 300; i++) {
      a = stepRace(a, NONE, path);
      b = stepRace(b, NONE, path);
      c = stepRace(c, NONE, path);
    }
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    expect(a.close?.passes).toBeGreaterThan(0);
  });
});
