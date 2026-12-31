/** Spec 028 FR-001, SC-001, User Story 1 scenario 3: the car that started a pursuit leaves this race. */
import { describe, expect, it } from 'vitest';
import { trackRace, trackTick } from '../../src/core/achievements';
import { DAY_TICKS } from '../../src/core/day-clock';
import {
  MAX_OUT_OF_RACE,
  TRAP_ID,
  afterCrash,
  createPoliceState,
  isOutOfRace,
} from '../../src/core/police';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { trafficBetween, trafficPlan } from '../../src/core/traffic';
import { awayRace } from '../../src/net/ghost';
import { isAwayState } from '../../src/net/protocol';
import { NONE } from './race-helpers';

interface Run {
  readonly race: RaceState;
  readonly crashes: { tick: number; id: number }[];
  readonly cleanGetaway: number[];
  /** Every pursuit's start and its hit vehicle. */
  readonly hits: { tick: number; id: number }[];
}

/** A race of `seed` with no key until `until` or its end, checking the exclusion on every tick. */
function noKey(seed: number, until: number, startDay?: number): Run {
  const path = createRoadPath(seed);
  let race = createRace(seed, startDay === undefined ? {} : { startDay, path });
  let tracking = trackRace(race);
  const crashes: { tick: number; id: number }[] = [];
  const hits: { tick: number; id: number }[] = [];
  const cleanGetaway: number[] = [];
  while (race.tick < until && race.result === null) {
    const before = race;
    race = stepRace(race, NONE, path);
    const step = trackTick(tracking, before, race);
    tracking = step.tracking;
    if (step.earned.includes('cleanGetaway')) cleanGetaway.push(race.tick);
    const last = race.crash.last;
    if (last !== null && last !== before.crash.last) {
      crashes.push({ tick: last.tick, id: last.vehicleId });
      // Never a contact with a vehicle out of the race before this tick.
      expect(before.police.outOfRace).not.toContain(last.vehicleId);
    }
    const pursuit = race.police.pursuit;
    if (pursuit !== null && pursuit.start === race.tick)
      hits.push({ tick: race.tick, id: pursuit.vehicleId });
    // Never in the count from the hit tick on.
    for (const id of race.police.outOfRace)
      expect(race.overtakes.sides.some(([v]) => v === id)).toBe(false);
  }
  return { race, crashes, cleanGetaway, hits };
}

describe('the hit car is out of the race (FR-001, SC-001)', () => {
  it('seed 26: hit at 928, no crash at 1004, clean at 1828 with Clean getaway (US1 scenario 3)', () => {
    const run = noKey(26, 1900);
    expect(run.hits.map((h) => h.tick)).toEqual([928]);
    expect(run.crashes.map((c) => c.tick)).not.toContain(1004);
    expect(run.race.result).toBeNull();
    expect(run.race.police.pursuit?.end).toBe(1828);
    expect(run.cleanGetaway).toEqual([1828]);
    expect(run.race.police.outOfRace).toEqual([run.hits[0]!.id]);
  });

  it('seed 5: no crash at 1365, busted at 1579', () => {
    const run = noKey(5, 3000);
    expect(run.crashes.map((c) => c.tick)).not.toContain(1365);
    expect([run.race.tick, run.race.result?.reason]).toEqual([1579, 'busted']);
  });

  it('seed 55: both pursuits end clean, at 1345 and 2446', () => {
    const run = noKey(55, 2500);
    expect(run.race.result).toBeNull();
    expect(run.hits.map((h) => h.tick + 900)).toEqual([1345, 2446]);
    expect(run.race.police.outOfRace).toEqual(run.hits.map((h) => h.id));
  });

  it('seed 35: clean at 8540', () => {
    const run = noKey(35, 8600);
    expect(run.race.result).toBeNull();
    expect(run.hits.map((h) => h.tick + 900)).toContain(8540);
  });

  it('seed 42 from day 2: busted at 11 050 with no overtake counted', () => {
    const run = noKey(42, 12_000, 2);
    expect([run.race.tick, run.race.result?.reason, run.race.result?.overtakes]).toEqual([
      11_050,
      'busted',
      0,
    ]);
  });

  it('leaves the traffic a function of the seed and the tick (seeds 1 to 20, days 1 to 5)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const path = createRoadPath(seed);
      let race = createRace(seed, { target: 1 });
      const fresh = trafficPlan(seed);
      expect(race.traffic).toEqual(fresh);
      while (race.tick < 5 * DAY_TICKS && race.result === null) {
        race = stepRace(race, NONE, path);
        if (race.tick % 900 === 0) {
          const d = race.car.distance;
          expect(trafficBetween(race.traffic!, race.tick, d - 200, d + 200)).toEqual(
            trafficBetween(fresh, race.tick, d - 200, d + 200),
          );
        }
      }
      expect(race.traffic).toEqual(fresh);
    }
  }, 60_000);

  it('appends one id per pursuit, never on a crash during one', () => {
    const police = createPoliceState();
    const trap = { id: TRAP_ID + 2, kind: 'car' as const };
    const police1 = afterCrash(police, trap, 100);
    expect(police1.outOfRace).toEqual([TRAP_ID + 2]);
    expect(isOutOfRace(police1, TRAP_ID + 2)).toBe(true);
    expect(afterCrash(police1, trap, 200)).toBe(police1);
    const police2 = afterCrash(police1, { id: TRAP_ID + 3, kind: 'car' }, 1001);
    expect(police2.outOfRace).toEqual([TRAP_ID + 2, TRAP_ID + 3]);
  });
});

describe('the away state carries the ids (FR-001, research R2)', () => {
  it('round-trips a state with ids out of the race, and refuses 257 or a malformed list', () => {
    const path = createRoadPath(55);
    let race = createRace(55, { path, idle: true });
    while (race.tick < 1600) race = stepRace(race, NONE, path);
    expect(race.police.outOfRace.length).toBe(2);
    const sent = JSON.parse(JSON.stringify(race)) as RaceState;
    expect(awayRace(sent, { seed: 55, target: null, day: null })).toEqual(race);
    const pursuit = race.police.pursuit!;
    const ids = (n: number) => [
      ...Array.from({ length: n - 1 }, (_, i) => 1000 + i),
      pursuit.vehicleId,
    ];
    const withIds = (outOfRace: unknown) => ({ ...sent, police: { ...sent.police, outOfRace } });
    expect(isAwayState(withIds(ids(MAX_OUT_OF_RACE)), 55)).toBe(true);
    expect(isAwayState(withIds(ids(MAX_OUT_OF_RACE + 1)), 55)).toBe(false);
    expect(isAwayState(withIds([pursuit.vehicleId, pursuit.vehicleId]), 55)).toBe(false);
    expect(isAwayState(withIds([pursuit.vehicleId, 1.5]), 55)).toBe(false);
    expect(isAwayState(withIds([]), 55)).toBe(false);
    expect(isAwayState(withIds(null), 55)).toBe(false);
  });
});
