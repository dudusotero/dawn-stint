/** Spec 028 SC-002, FR-002 to FR-004, User Story 1 scenarios 1, 2, 4 and 5: the pursuer as drawn. */
import { describe, expect, it } from 'vitest';
import type { Pursuit } from '../../src/core/police';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import {
  DRAWN_BEHIND,
  GAP_RANGE,
  LEAVE_TICKS,
  MAX_ACROSS_STEP,
  MAX_ALONG_STEP,
  MAX_SPEED,
  MAX_SPEED_STEP,
  SETTLE_SPEED,
  START_TICKS,
  TRAP_START_TICKS,
  overlapsCar,
  startPursuer,
  stepPursuer,
  type PursuerState,
  type CarPlace,
} from '../../src/render/pursuer';
import { NONE } from '../core/race-helpers';
import { hitVehicle } from './pursuer-helpers';

interface Row {
  readonly seed: number;
  readonly day?: number;
  readonly hit: number;
  readonly end: 'clean' | 'busted';
  readonly at: number;
}

const carOf = (race: RaceState): CarPlace => ({
  distance: race.car.distance,
  offset: race.car.offset,
  speed: race.car.speed,
});

interface Replay {
  readonly race: RaceState;
  readonly pursuer: PursuerState;
  readonly kind: string;
  readonly log: {
    tick: number;
    place: number;
    offset: number;
    speed: number;
    gap: number;
    stage: string;
    shown: boolean;
    lagged: number;
  }[];
}

/** A race driven by `command` with the pursuer stepped beside it, checking FR-002's limits each tick. */
function replay(
  seed: number,
  hit: number,
  until: number,
  day?: number,
  command: (race: RaceState, path: RoadPath) => InputCommand = () => NONE,
): Replay {
  const path = createRoadPath(seed);
  let race = createRace(seed, day === undefined ? {} : { startDay: day, path });
  while (race.tick < hit - 1 && race.result === null) race = stepRace(race, NONE, path);
  expect(race.result, `seed ${seed} ended before its hit`).toBeNull();
  let pursuer: PursuerState | null = null;
  const log: Replay['log'] = [];
  while (race.tick < until && race.result === null) {
    race = stepRace(race, command(race, path), path);
    const pursuit = race.police.pursuit as Pursuit | null;
    if (pursuer === null) {
      expect(pursuit?.start).toBe(hit);
      pursuer = startPursuer(hitVehicle(race, pursuit!.vehicleId), carOf(race), pursuit!);
    } else {
      if (race.result !== null) break;
      const before = { ...pursuer, previous: { ...pursuer.previous } };
      stepPursuer(pursuer, { tick: race.tick, car: carOf(race), pursuit });
      if (!pursuer.shown) {
        log.push({ ...pursuer, gap: 0, lagged: 0, stage: 'gone' });
        break;
      }
      expect(Math.abs(pursuer.place - before.place)).toBeLessThanOrEqual(MAX_ALONG_STEP + 1e-9);
      expect(pursuer.place).toBeGreaterThanOrEqual(before.place);
      expect(Math.abs(pursuer.offset - before.offset)).toBeLessThanOrEqual(MAX_ACROSS_STEP + 1e-9);
      expect(pursuer.speed).toBeLessThanOrEqual(MAX_SPEED);
      expect(Math.abs(pursuer.speed - before.speed)).toBeLessThanOrEqual(MAX_SPEED_STEP + 1e-9);
      expect(Math.abs(pursuer.lean)).toBeLessThanOrEqual(3);
      if (overlapsCar(pursuer.place, pursuer.offset, carOf(race)))
        throw new Error(`seed ${seed}: overlap at tick ${race.tick}`);
    }
    log.push({
      tick: race.tick,
      place: pursuer.place,
      offset: pursuer.offset,
      speed: pursuer.speed,
      gap: race.car.distance - pursuer.place,
      stage: pursuer.stage,
      shown: pursuer.shown,
      lagged: pursuer.laggedOffset,
    });
  }
  return { race, pursuer: pursuer!, kind: pursuer!.kind, log };
}

// Spec 049 (the rolling start) moved every day-1 hit of the table again; these rows are the same
// kinds and ends found again with no key (behind 4 clean and 4 busted, side 3 and 3, ahead 1 and 3;
// the trap rows from day 2 are unchanged). Spec 048's were seeds 121, 96, 150, 1 (behind, clean), 14,
// 35, 8, 112 (behind, busted), 10, 58, 70 (side, clean), 54, 43, 86 (side, busted), 405 (ahead,
// clean) and 2, 60, 136 (ahead, busted). Spec 028's were seeds 21, 121, 14, 41, 42, 66, 35, 96
// (behind), 8, 101, 128, 2, 54, 105 (side), 150, 43, 86, 76 (ahead) and, from day 2, 1, 74, 101,
// 109, 106, 138 (trap).
const TABLE: readonly (Row & { kind: string })[] = [
  { kind: 'behind', seed: 13, hit: 1888, end: 'clean', at: 2788 },
  { kind: 'behind', seed: 14, hit: 5289, end: 'busted', at: 5536 },
  { kind: 'behind', seed: 48, hit: 2654, end: 'clean', at: 3554 },
  { kind: 'behind', seed: 8, hit: 1883, end: 'busted', at: 2598 },
  { kind: 'behind', seed: 70, hit: 3916, end: 'clean', at: 4816 },
  { kind: 'behind', seed: 96, hit: 291, end: 'busted', at: 672 },
  { kind: 'behind', seed: 99, hit: 344, end: 'clean', at: 1244 },
  { kind: 'behind', seed: 150, hit: 4709, end: 'busted', at: 4888 },
  { kind: 'side', seed: 15, hit: 2899, end: 'clean', at: 3799 },
  { kind: 'side', seed: 35, hit: 7377, end: 'busted', at: 7661 },
  { kind: 'side', seed: 34, hit: 4312, end: 'clean', at: 5212 },
  { kind: 'side', seed: 70, hit: 9757, end: 'busted', at: 9973 },
  { kind: 'side', seed: 57, hit: 2689, end: 'clean', at: 3589 },
  { kind: 'side', seed: 55, hit: 288, end: 'busted', at: 999 },
  { kind: 'ahead', seed: 59, hit: 8116, end: 'clean', at: 9016 },
  { kind: 'ahead', seed: 65, hit: 2381, end: 'busted', at: 2529 },
  { kind: 'ahead', seed: 90, hit: 5113, end: 'busted', at: 5961 },
  { kind: 'ahead', seed: 310, hit: 2170, end: 'busted', at: 2935 },
  // Spec 031: trap-car hits that touch no officer, from day 2.
  { kind: 'trap', seed: 52, day: 2, hit: 17_092, end: 'busted', at: 17_247 },
  { kind: 'trap', seed: 128, day: 2, hit: 16_195, end: 'busted', at: 16_316 },
  { kind: 'trap', seed: 193, day: 2, hit: 13_973, end: 'busted', at: 14_125 },
  { kind: 'trap', seed: 137, day: 2, hit: 20_088, end: 'busted', at: 20_205 },
  { kind: 'trap', seed: 53, day: 2, hit: 16_360, end: 'clean', at: 17_260 },
  { kind: 'trap', seed: 624, day: 2, hit: 16_558, end: 'clean', at: 17_458 },
];

describe('every hit of the spec’s table (SC-002, US1 scenarios 1, 2, 5)', () => {
  for (const row of TABLE) {
    it(`${row.kind}: seed ${row.seed}${row.day ? ' from day 2' : ''}, hit ${row.hit}`, () => {
      const until = row.end === 'clean' ? row.at + LEAVE_TICKS + 1 : row.at;
      const { race, kind, log } = replay(row.seed, row.hit, until, row.day);
      expect(kind).toBe(row.kind);
      if (row.end === 'busted')
        expect([race.tick, race.result?.reason]).toEqual([row.at, 'busted']);
      const deadline = row.hit + (row.kind === 'trap' ? TRAP_START_TICKS : START_TICKS);
      const chase = log.filter(
        (l) => l.tick >= deadline && l.tick < row.hit + 900 && l.stage !== 'gone',
      );
      for (const l of chase) {
        expect(l.stage, `tick ${l.tick}`).toBe('chase');
        expect(l.gap, `tick ${l.tick}`).toBeGreaterThanOrEqual(GAP_RANGE.min);
        expect(l.gap, `tick ${l.tick}`).toBeLessThanOrEqual(GAP_RANGE.max);
      }
      // Settled in the player's lane by the deadline.
      if (chase[0]) expect(Math.abs(chase[0].offset - chase[0].lagged)).toBeLessThanOrEqual(0.5);
      // The sway: a span of at least 0.5 m over any 300 ticks of chase.
      for (let i = 0; i + 300 <= chase.length; i += 50) {
        const gaps = chase.slice(i, i + 300).map((l) => l.gap);
        expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThanOrEqual(0.5);
      }
      if (row.end === 'clean') {
        const gone = log.findIndex((l) => l.stage === 'gone' || l.gap > DRAWN_BEHIND);
        expect(gone).toBeGreaterThan(0);
        expect(log[gone]!.tick).toBeLessThanOrEqual(row.at + LEAVE_TICKS);
      }
    });
  }
});

describe('the chase follows the car (US1 scenario 4) and never reverses (research R5)', () => {
  it('follows a 3.5 m lane change within 0.3 m between 0.3 s and 1.5 s, leaning at most 3°', () => {
    const pursuit = { vehicleId: 9, start: 0, end: 900 };
    let car = { distance: 0, offset: 0, speed: 30 };
    const p = startPursuer({ id: 9, place: -8, offset: 0, speed: 30 }, car, pursuit);
    p.kind = 'behind';
    let tick = 0;
    const step = () => {
      tick += 1;
      car = { ...car, distance: car.distance + car.speed / 60 };
      stepPursuer(p, { tick, car, pursuit });
    };
    for (let i = 0; i < 120; i++) step();
    expect(p.stage).toBe('chase');
    // The car moves 3.5 m across over 0.5 s, then holds.
    for (let i = 0; i < 30; i++) {
      car = { ...car, offset: car.offset + 3.5 / 30 };
      step();
      expect(Math.abs(p.lean)).toBeLessThanOrEqual(3);
    }
    const held = tick;
    let within: number | null = null;
    let leaned = 0;
    for (let i = 0; i < 120; i++) {
      step();
      leaned = Math.max(leaned, Math.abs(p.lean));
      if (within === null && Math.abs(p.offset - car.offset) <= 0.3) within = tick;
    }
    expect(within).not.toBeNull();
    expect(within! - held).toBeGreaterThanOrEqual(0.3 * 60);
    expect(within! - held).toBeLessThanOrEqual(1.5 * 60);
    expect(leaned).toBeGreaterThan(0);
    expect(leaned).toBeLessThanOrEqual(3);
  });

  it('seed 13 with the brake held after the hit: no overlap, no reversing, settled within 150 ticks of the pass (spec 049 moved it from seed 121 at 1878, seed 21 at 2828 before spec 048)', () => {
    const brakeUntil = 1888 + 100;
    const { log, pursuer } = replay(13, 1888, 1888 + 600, undefined, (race) => ({
      steer: 0,
      brake: race.tick < brakeUntil,
    }));
    expect(pursuer.passedTick).not.toBeNull();
    const settled = log.find((l) => l.stage === 'chase');
    expect(settled).toBeDefined();
    expect(settled!.tick - pursuer.passedTick!).toBeLessThanOrEqual(START_TICKS);
  });

  it('settles only near the car’s speed, so a slow start never falls behind the range (seeds 52 and 53 from day 2, trap cars from rest; seeds 1 and 106 before spec 048)', () => {
    for (const [seed, hit] of [
      [52, 17_092],
      [53, 16_360],
    ] as const) {
      const { log, kind } = replay(seed, hit, hit + 900, 2);
      expect(kind).toBe('trap');
      const settleAt = log.findIndex((l) => l.stage === 'chase');
      expect(settleAt).toBeGreaterThan(0);
      expect(log[settleAt]!.tick - hit).toBeLessThanOrEqual(TRAP_START_TICKS);
      for (const l of log.slice(settleAt).filter((l) => l.stage === 'chase')) {
        expect(l.gap).toBeGreaterThanOrEqual(GAP_RANGE.min - 0.5);
        expect(l.gap).toBeLessThanOrEqual(GAP_RANGE.max + 0.5);
      }
    }
    expect(SETTLE_SPEED).toBeLessThanOrEqual(4);
  });
});
