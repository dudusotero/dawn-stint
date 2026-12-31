/**
 * Spec 041 SC-001: overtakes beyond the day's target carry over to the next day. The rule on
 * `countDay`/`nextDay`, the sunrise in `stepRace`, determinism through JSON, and the quick
 * addresses of quickstart.md pinned on seeded races with no key held.
 */
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { countDay, nextDay, resultNow, startDay, type DayState } from '../../src/core/days';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { NONE } from './race-helpers';

const met = (surplus: number, number = 1, first = 40): DayState => ({
  ...startDay(number, first),
  left: 0,
  met: true,
  surplus,
});

describe('the surplus (FR-001)', () => {
  it('meets the target with exactly 0 and with 2 to spare on one tick', () => {
    const day = { ...startDay(1, 60), left: 1 };
    expect(countDay(day, 1, 0)).toMatchObject({ left: 0, met: true, surplus: 0 });
    expect(countDay(day, 3, 0)).toMatchObject({ left: 0, met: true, surplus: 2 });
  });

  it('takes that tick’s vehicles overtaking the player from the surplus, never undoing the target', () => {
    const day = { ...startDay(1, 60), left: 1 };
    expect(countDay(day, 3, 1)).toMatchObject({ left: 0, met: true, surplus: 1 });
    expect(countDay(day, 2, 3)).toMatchObject({ left: 0, met: true, surplus: 0 });
  });

  it('on a met day: +1 per pass, −1 per vehicle overtaking the player, never below 0', () => {
    expect(countDay(met(5), 0, 1).surplus).toBe(4);
    expect(countDay(met(5), 2, 0).surplus).toBe(7);
    expect(countDay(met(0), 0, 1)).toEqual(met(0));
    expect(countDay(met(5), 0, 1)).toMatchObject({ left: 0, met: true });
  });

  it('before the target is met counts as before, never above the target, with the surplus at 0', () => {
    // Day 2's target is 60 (spec 049's table; it was 75).
    const day = { ...startDay(2, 40), left: 59, carried: 22 };
    expect(countDay(day, 0, 3)).toMatchObject({ left: 60, surplus: 0, carried: 22 });
    expect(countDay(day, 1, 0)).toMatchObject({ left: 58, surplus: 0 });
  });
});

describe('the discount at sunrise (FR-002)', () => {
  it('gives day 2 its target 60 and 38 left for a surplus of 22, keeping the amount carried (spec 049: was 75 and 53)', () => {
    expect(nextDay(met(22))).toEqual({
      ...startDay(2, 40),
      left: 38,
      carried: 22,
    });
  });

  it('starts with the full target and nothing carried for a surplus of 0', () => {
    expect(nextDay(met(0))).toEqual(startDay(2, 40));
  });

  it('leaves at least 1 when the surplus is larger than the next target (a debug target)', () => {
    expect(nextDay(met(30, 1, 1))).toMatchObject({ number: 2, target: 21, left: 1, carried: 30 });
  });

  it('counts the sunrise tick’s passes for the day that ends, and leaves the result as before', () => {
    // Seed 6 reaches the sunrise with no key (spec 048 moved it from seed 37).
    const path = createRoadPath(6);
    let race = createRace(6, { target: 1 });
    while (race.tick < DAY_TICKS - 1 && race.result === null) race = stepRace(race, NONE, path);
    expect(race.result).toBeNull();
    const before = race;
    const after = stepRace(before, NONE, path);
    const passes = after.overtakes.passes - before.overtakes.passes;
    const passedBy = after.overtakes.passedBy - before.overtakes.passedBy;
    const surplus = Math.max(0, (before.day?.surplus ?? 0) + passes - passedBy);
    expect(after.day).toMatchObject({ number: 2, carried: surplus });
    // A race ended at day 2's sunrise reports the same result as before the change.
    const ended: RaceState = { ...after, day: { ...startDay(2, 1), surplus: 0 } };
    expect(resultNow(ended)).toEqual({
      days: 1,
      distance: after.car.distance,
      overtakes: after.overtakes.count,
      endTick: after.tick,
      reason: 'sunrise',
    });
  });
});

describe('determinism (SC-001)', () => {
  it('gives the same state for one seed and the same commands, also after a JSON round trip mid-race', () => {
    const path = createRoadPath(21);
    const run = (via: (s: RaceState) => RaceState): RaceState => {
      let race = createRace(21, { target: 1 });
      for (let i = 0; i < 1500; i++) {
        race = stepRace(race, NONE, path);
        if (i === 700) race = via(race);
      }
      return race;
    };
    const plain = run((s) => s);
    expect(plain.day?.met).toBe(true);
    expect(run((s) => JSON.parse(JSON.stringify(s)) as RaceState)).toEqual(plain);
  });
});

/** The race of `seed` with `?target=1` and no key, the day at each tick of interest. */
function noKey(seed: number, until: number): RaceState[] {
  const path = createRoadPath(seed);
  let race = createRace(seed, { target: 1 });
  const states = [race];
  while (race.tick < until && race.result === null) {
    race = stepRace(race, NONE, path);
    states.push(race);
  }
  return states;
}

describe('quick addresses (FR-008, quickstart.md)', () => {
  it('seed 21 with ?target=1 meets the target at tick 859 and the surplus grows (spec 049 moved it from 461)', () => {
    const states = noKey(21, 2635);
    expect(states[858]?.day?.met).toBe(false);
    expect(states[859]?.day).toMatchObject({ met: true, surplus: 0 });
    expect(Math.max(...states.map((s) => s.day?.surplus ?? 0))).toBeGreaterThan(0);
    // The first vehicle overtaking the car on the met day takes one back at 2635 (spec 049: was 1237).
    expect(states[2635]?.day?.surplus).toBe((states[2634]?.day?.surplus ?? 0) - 1);
  });

  it('seed 4 with ?target=1 meets at 312, loses one at 1459 and counts down 21 − 3 at sunrise (spec 049 moved it from seed 6)', () => {
    const states = noKey(4, DAY_TICKS);
    expect(states[311]?.day?.met).toBe(false);
    expect(states[312]?.day?.met).toBe(true);
    expect(states[1459]?.day?.surplus).toBe((states[1458]?.day?.surplus ?? 0) - 1);
    expect(states[DAY_TICKS]?.result).toBeNull();
    expect(states[DAY_TICKS]?.day).toMatchObject({ number: 2, target: 21, left: 18, carried: 3 });
  });
});
