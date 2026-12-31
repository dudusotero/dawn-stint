import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { startDay } from '../../src/core/days';
import { DAY_DISTANCE } from '../../src/core/difficulty';
import {
  FINE,
  SIGN_BEFORE,
  TRAP_ID,
  TRAP_OFFSET,
  createPoliceState,
  passTraps,
  trapOf,
  trapVehicle,
  trapsBetween,
  type Trap,
} from '../../src/core/police';
import { stepRace, type RaceState } from '../../src/core/race';
import { dayStretches } from '../../src/core/weather';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import type { RoadPath } from '../../src/core/road-path';
import { trafficBetween, trafficPlan, vehicleOffset } from '../../src/core/traffic';
import { NONE, placedRace } from './race-helpers';
import { runTrap } from './trap-seeds';

const CAR = startCarPlace(ROAD_LAYOUT);
const SEED = 5;

/** A line crossed in one tick from inside the stretch's last metre, with no nitro (spec 036). */
const fineTraps = (...args: Parameters<typeof lineOnly>) => lineOnly(...args);
function lineOnly(
  police: ReturnType<typeof createPoliceState>,
  day: Parameters<typeof passTraps>[1],
  seed: number,
  from: number,
  to: number,
  speed: number,
  tick: number,
) {
  return passTraps(police, day, null, seed, from, to, speed, tick);
}

/** A trap of `SEED` (road day 2, 7 928 m; research R3). */
const TRAP = trapOf(SEED, 2) as Trap;

/** A tick of road day 2's clock day when the middle lane is clear within 20 m of the trap's place. */
function quietTick(trap: Trap): number {
  const plan = trafficPlan(SEED);
  for (let tick = DAY_TICKS; tick < 2 * DAY_TICKS; tick += 30) {
    const near = trafficBetween(plan, tick, trap.place - 20, trap.place + 20);
    if (near.every((v) => Math.abs(vehicleOffset(v)) > 3.5)) return tick;
  }
  throw new Error('no quiet tick');
}

/** A race of `SEED` on day 2 with the car `before` metres before the trap, in the middle lane. */
function beforeTrap(
  speed: number,
  options: { before?: number; offset?: number; left?: number; met?: boolean; tick?: number } = {},
): { race: RaceState; path: RoadPath } {
  const tick = options.tick ?? quietTick(TRAP);
  const placed = placedRace(SEED, tick, {
    distance: TRAP.place - (options.before ?? 0.05),
    offset: options.offset ?? 0,
    speed,
  });
  const day = startDay(2, 60);
  const left = options.left ?? 40;
  return {
    race: { ...placed.race, day: { ...day, left, met: options.met ?? left === 0 } },
    path: placed.path,
  };
}

describe('where the traps stand (spec 026 FR-005, SC-002)', () => {
  it('puts none on road day 1 and one on every later road day, 600 to 4 200 m in, the sign 300 m before (seeds 1 to 100, road days 1 to 20)', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const all = trapsBetween(seed, 0, 20 * DAY_DISTANCE);
      expect(all.map((t) => t.roadDay)).toEqual(Array.from({ length: 19 }, (_, i) => i + 2));
      expect(trapOf(seed, 1)).toBeNull();
      for (const trap of all) {
        const into = trap.place - (trap.roadDay - 1) * DAY_DISTANCE;
        expect(into).toBeGreaterThanOrEqual(600);
        expect(into).toBeLessThanOrEqual(4200);
        expect(trap.signPlace).toBe(trap.place - SIGN_BEFORE);
        expect(trap.limit).toBe(120);
        // A function of the seed and the road day alone: every drive, every player, the same.
        expect(trapOf(seed, trap.roadDay)).toEqual(trap);
      }
    }
  });

  it('stands where Web QA meets it: seed 5 early in road day 2, seed 42 late, in its fog (research R3)', () => {
    expect(trapOf(5, 2)).toEqual({ roadDay: 2, place: 7928, signPlace: 7628, limit: 120 });
    expect(trapOf(42, 2)).toEqual({ roadDay: 2, place: 10926, signPlace: 10626, limit: 120 });
    expect(dayStretches(42, 2).fog).toMatchObject({ start: 137, end: 158 });
  });

  it('lists a trap once when the road is cut in pieces', () => {
    const traps: Trap[] = [];
    for (let d = 0; d < 5 * DAY_DISTANCE; d += 0.7) traps.push(...trapsBetween(SEED, d, d + 0.7));
    expect(traps).toEqual(trapsBetween(SEED, 0, 5 * DAY_DISTANCE + 0.7));
  });

  it('parks the trap car on the right shoulder, beyond the reach of every traffic vehicle (seeds 1 to 20)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = trafficPlan(seed);
      for (let roadDay = 2; roadDay <= 5; roadDay++) {
        const car = trapVehicle(trapOf(seed, roadDay) as Trap);
        expect(car).toMatchObject({ id: TRAP_ID + roadDay, offset: TRAP_OFFSET, speed: 0 });
        const inner = Math.abs(TRAP_OFFSET) - car.width / 2;
        for (let tick = 0; tick < 6 * DAY_TICKS; tick += 90) {
          for (const v of trafficBetween(plan, tick, car.place - 20, car.place + 20)) {
            expect(Math.abs(vehicleOffset(v)) + v.width / 2).toBeLessThan(inner);
          }
        }
      }
    }
  }, 60_000);
});

describe('the fine (spec 026 FR-006, US2 scenarios 3 and 4)', () => {
  const day = { ...startDay(2, 60), left: 40 };

  it('fines a passing shown as 121 km/h and never one shown as 120', () => {
    const police = createPoliceState();
    const from = TRAP.place - 0.5;
    const shown120 = fineTraps(police, day, SEED, from, TRAP.place, 24.09, 100);
    expect(shown120.day).toBe(day);
    // Spec 031 FR-005: the pass within the limit is recorded, nothing else changes.
    expect(shown120.police).toEqual({
      ...police,
      lastPass: { tick: 100, roadDay: 2, shown: 120, top: 120, reward: 0 },
    });
    const shown121 = fineTraps(police, day, SEED, from, TRAP.place, 24.1, 100);
    expect(shown121.day?.left).toBe(40 + FINE);
    expect(shown121.police).toEqual({
      pursuit: null,
      fines: 1,
      lastFine: { tick: 100, roadDay: 2, added: 10, shown: 121 },
      outOfRace: [],
      lastPass: { tick: 100, roadDay: 2, shown: 121, top: 121, reward: 0 },
      officerHit: null,
      stretch: null,
    });
  });

  it('never raises the overtakes left above the target, and never fines a met day', () => {
    const near = fineTraps(
      createPoliceState(),
      { ...day, left: 77 },
      SEED,
      TRAP.place - 1,
      TRAP.place,
      30,
      7,
    );
    // Day 2's target with day 1's at 60: 80 (spec 049's table shifted by 20; 75 before it).
    expect(near.day?.left).toBe(80);
    expect(near.police.lastFine?.added).toBe(3);
    const met = { ...day, left: 0, met: true };
    const none = fineTraps(createPoliceState(), met, SEED, TRAP.place - 1, TRAP.place, 40, 7);
    expect(none.day).toBe(met);
    expect(none.police.fines).toBe(0);
  });

  it('adds 10 left on the passing tick of a race above 120 km/h shown, in the middle lane', () => {
    const { race, path } = beforeTrap(24);
    const after = stepRace(race, NONE, path);
    expect(after.car.distance).toBeGreaterThanOrEqual(TRAP.place);
    expect(Math.round(after.car.speed * 5)).toBe(121);
    expect(after.day?.left).toBe(50);
    expect(after.police.fines).toBe(1);
    expect(after.police.lastFine).toEqual({ tick: after.tick, roadDay: 2, added: 10, shown: 121 });
  });

  it('changes nothing at 120 km/h shown or less', () => {
    const { race, path } = beforeTrap(23.9);
    const after = stepRace(race, NONE, path);
    expect(after.car.distance).toBeGreaterThanOrEqual(TRAP.place);
    expect(Math.round(after.car.speed * 5)).toBe(120);
    expect(after.day?.left).toBe(40);
    expect(after.police).toEqual({
      ...race.police,
      lastPass: { tick: after.tick, roadDay: 2, shown: 120, top: 120, reward: 1 },
    });
    // Spec 036 FR-002: a clean stretch with a free place adds a nitro.
    expect(after.nitro?.count).toBe((race.nitro?.count ?? 0) + 1);
  });

  it('fines each trap at most once, and the trap car never enters the count', () => {
    // On the left shoulder, out of every lane's reach, from 30 m before the trap.
    const placed = beforeTrap(40, { before: 30, offset: 6.5 });
    const { path } = placed;
    let { race } = placed;
    for (let i = 0; i < 600; i++) {
      race = stepRace(race, NONE, path);
      for (const [id] of race.overtakes.sides) expect(id).toBeLessThan(TRAP_ID);
    }
    expect(race.car.distance).toBeGreaterThan(TRAP.place + 100);
    expect(race.crash.last).toBeNull();
    expect(race.police.fines).toBe(1);
    expect(race.police.lastFine?.roadDay).toBe(2);
  });

  // Spec 031: the car's centre at −5.0 m reaches the trap car but never its officer (6.6 to 7.4 m
  // right), who stands on the shoulder just before it; at −6.5 m the officer would bust the car first.
  it('crashes into the trap car as into a police car: a pursuit starts (centre at −5.0 m, clear of the officer)', () => {
    const reach = (CAR.length + trapVehicle(TRAP).length) / 2;
    const { race, path } = beforeTrap(20, { before: reach + 0.1, offset: -5.0 });
    const after = stepRace(race, NONE, path);
    expect(after.crash.last?.vehicleId).toBe(TRAP_ID + 2);
    expect(after.police.pursuit).toEqual({
      vehicleId: TRAP_ID + 2,
      start: after.tick,
      end: after.tick + 900,
    });
    // Pushed aside toward the road, never held behind the parked car (review of PR #122).
    expect(after.car.offset).toBeCloseTo(
      TRAP_OFFSET + (CAR.width + trapVehicle(TRAP).width) / 2 + 0.3,
    );
  });

  // Spec 031: offsets −6.5 and −7.4 now meet the officer before the trap car, and nearer the lanes the right lane's traffic (tests/core/officer.test.ts).
  it('lets a square hit on the trap car from the shoulder drive on past it, no bust after the protection (review of PR #122: seed 5, day 2; offsets clear of the officer, spec 031)', () => {
    for (const offset of [-5.5, -5.55, -5.6]) {
      // Tick 11 280, the third middle-lane-quiet tick: with spec 048's softer shoulder the car keeps
      // more speed, and from the first one (11 070) a right-lane vehicle now meets it at −5.5 m first.
      const placed = beforeTrap(30, { before: 40, offset, tick: 11_280 });
      const { path } = placed;
      let race = placed.race;
      let crashes = 0;
      // Before the fix the car was held 4.02 m behind the parked car and busted 60 ticks after the hit.
      while (race.car.distance < TRAP.place + 30) {
        const next = stepRace(race, NONE, path);
        if (next.crash.last !== race.crash.last) crashes++;
        race = next;
        expect(race.result).toBeNull();
      }
      expect(crashes).toBe(1);
      expect(race.crash.last?.vehicleId).toBe(TRAP_ID + 2);
      expect(race.police.pursuit?.vehicleId).toBe(TRAP_ID + 2);
      expect(race.tick).toBeGreaterThan((race.crash.last?.protectedUntil ?? 0) + 30);
    }
  });
});

describe('the speed read and the pass (spec 031 FR-004, FR-005, US1 scenarios 3 and 4)', () => {
  const day = { ...startDay(2, 60), left: 40 };

  it('records the speedometer on a fine, and what was added when the target caps it', () => {
    const from = TRAP.place - 0.5;
    const full = fineTraps(createPoliceState(), day, SEED, from, TRAP.place, 168 / 5, 300);
    expect(full.police.lastFine).toEqual({ tick: 300, roadDay: 2, added: 10, shown: 168 });
    const capped = fineTraps(
      createPoliceState(),
      { ...day, left: day.target - 4 },
      SEED,
      from,
      TRAP.place,
      152 / 5,
      300,
    );
    expect(capped.police.lastFine).toEqual({ tick: 300, roadDay: 2, added: 4, shown: 152 });
  });

  it('records every pass, also above the limit on a met day, where nothing is fined', () => {
    const met = { ...day, left: 0, met: true };
    const after = fineTraps(createPoliceState(), met, SEED, TRAP.place - 1, TRAP.place, 40, 9);
    expect(after.police.fines).toBe(0);
    expect(after.police.lastFine).toBeNull();
    expect(after.police.lastPass).toEqual({ tick: 9, roadDay: 2, shown: 200, top: 200, reward: 0 });
  });

  it('seed 9 from day 2 with no key is fined at 14 926, 124 km/h on the line, top 153, +2 (pinned, tests/core/trap-seeds.ts; spec 048 moved it from 15 130 at 200, +3)', () => {
    const run = runTrap(9, 'none');
    expect(run.pass).toEqual({ tick: 14_926, shown: 124, fined: true, added: 2, met: false });
    expect(run.race.police.lastFine).toEqual({ tick: 14_926, roadDay: 2, added: 2, shown: 153 });
    expect(run.officerHit).toBeNull();
  });

  it('seed 84 from day 2 braking from the sign is rear-ended in its stretch and fined at 12 463 at 115 km/h, top 164 (pinned, spec 036 SC-002; spec 048 moved it from seed 1 at 17 382, 102 km/h)', () => {
    const run = runTrap(84, 'brake');
    expect(run.pass).toEqual({ tick: 12_463, shown: 115, fined: true, added: 1, met: false });
    expect(run.race.police.lastPass).toEqual({
      tick: 12_463,
      roadDay: 2,
      shown: 115,
      top: 164,
      reward: 0,
    });
    expect(run.race.police.lastFine?.shown).toBe(164);
    expect(run.race.police.fines).toBe(1);
  });

  it('seed 17 from day 3 braking from the sign passes clean at 23 378, top 111 (the new "Radar: OK" address, spec 036; spec 048 moved it from seed 9 at 26 314)', () => {
    const run = runTrap(17, 'brake', 0, 3);
    expect(run.pass).toEqual({
      tick: 23_378,
      shown: run.pass?.shown,
      fined: false,
      added: 0,
      met: false,
    });
    expect(run.race.police.lastPass).toMatchObject({
      tick: 23_378,
      roadDay: 3,
      top: 111,
    });
    expect(run.race.police.fines).toBe(0);
  });
});

describe('the quickstart’s weather addresses (spec 031 SC-001, SC-006; pinned)', () => {
  // Spec 048 moved them from seed 38 (fined at 13 846), seed 28 (19 951) and seed 24 (busted at 13 512).
  it('seed 83 is fined in full snow, seed 11 holding −5.0 m in its fog, seed 38 busted by its officer in snow', () => {
    const snow = runTrap(83, 'none');
    expect([snow.pass?.tick, snow.pass?.shown, snow.pass?.fined, snow.cover]).toEqual([
      12_939,
      200,
      true,
      1,
    ]);
    const fog = runTrap(11, 'hold');
    expect([fog.pass?.tick, fog.pass?.fined, fog.weather]).toEqual([18_442, true, 'fog']);
    const officer = runTrap(38, 'none');
    expect([officer.end, officer.officerHit, officer.weather]).toEqual([13_470, 2, 'snow']);
  });
});
