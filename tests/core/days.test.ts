import { describe, expect, it } from 'vitest';
import { DAY_TICKS, offsetForShare, timeOfDay } from '../../src/core/day-clock';
import {
  countDay,
  dayTarget,
  isBetterResult,
  nextDay,
  resultNow,
  startDay,
  type DayState,
} from '../../src/core/days';
import { COUNT_WINDOW, relationOf } from '../../src/core/overtakes';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import type { RoadPath } from '../../src/core/road-path';
import { createTitleDrive, stepTitleDrive } from '../../src/core/title-drive';
import { trafficBetween } from '../../src/core/traffic';
import { NONE, placedRace, planOf } from './race-helpers';

describe('the day target (FR-001, SC-001)', () => {
  it('is 40, 60, 80, 100, 120, 135, 150 and 150 on days 1 to 8 (spec 049 SC-002)', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((day) => dayTarget(day))).toEqual([
      40, 60, 80, 100, 120, 135, 150, 150,
    ]);
  });

  it('follows a debug day-1 target: every day shifted by it less 40, never above 150 (spec 049 SC-002)', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((day) => dayTarget(day, 1))).toEqual([
      1, 21, 41, 61, 81, 96, 111, 111,
    ]);
    expect(dayTarget(2, 145)).toBe(150);
    expect(startDay(2, 1)).toEqual({
      number: 2,
      target: 21,
      left: 21,
      met: false,
      firstTarget: 1,
      surplus: 0,
      carried: 0,
    });
  });

  it('leaves 59, 79, 99, 119, 134, 149 and 149 on days 2 to 8 with 1 carried at each sunrise (spec 049 SC-002)', () => {
    const lefts: number[] = [];
    let day = startDay(1, 40);
    for (let number = 2; number <= 8; number++) {
      day = nextDay({ ...day, left: 0, met: true, surplus: 1 });
      lefts.push(day.left);
    }
    expect(lefts).toEqual([59, 79, 99, 119, 134, 149, 149]);
  });
});

describe('the overtakes left (FR-001, SC-001)', () => {
  const day: DayState = { ...startDay(1, 60), left: 3 };

  it('takes 1 per pass, never below 0, and puts 1 back per vehicle passing, never above the target', () => {
    expect(countDay(day, 1, 0).left).toBe(2);
    expect(countDay(day, 0, 1).left).toBe(4);
    expect(countDay(startDay(1, 60), 0, 1).left).toBe(60);
    expect(countDay(day, 5, 0)).toMatchObject({ left: 0, met: true });
  });

  it('is met at 0 and stays met; passes and vehicles passing then count the surplus (spec 041)', () => {
    const met = countDay({ ...day, left: 1 }, 1, 0);
    expect(met).toMatchObject({ left: 0, met: true, surplus: 0 });
    expect(countDay(met, 0, 3)).toBe(met);
    expect(countDay(met, 2, 0)).toMatchObject({ left: 0, met: true, surplus: 2 });
  });
});

describe('results (FR-006, SC-002)', () => {
  it('more days beat more distance, equal days go by distance, an equal result is not better', () => {
    expect(isBetterResult({ days: 1, distance: 100 }, null)).toBe(true);
    expect(isBetterResult({ days: 0, distance: 100 }, null)).toBe(true);
    expect(isBetterResult({ days: 2, distance: 10 }, { days: 1, distance: 9000 })).toBe(true);
    expect(isBetterResult({ days: 1, distance: 9000 }, { days: 2, distance: 10 })).toBe(false);
    expect(isBetterResult({ days: 1, distance: 501 }, { days: 1, distance: 500 })).toBe(true);
    expect(isBetterResult({ days: 1, distance: 500 }, { days: 1, distance: 500 })).toBe(false);
    expect(isBetterResult({ days: 1, distance: 499 }, { days: 1, distance: 500 })).toBe(false);
  });
});

const SEED = 3;

/**
 * A race one tick before tick `tick` with the car placed by hand and the day set to `day`; with
 * `pass` one vehicle now behind the car is recorded as last seen ahead, so the next step counts it
 * as a pass (and with `passedBy` one vehicle ahead as last seen behind).
 */
function raceBefore(
  tick: number,
  day: DayState,
  marks: { pass?: boolean; passedBy?: boolean } = {},
): { race: RaceState; path: RoadPath } {
  const { race, path } = placedRace(SEED, tick - 1, { distance: 3000, offset: 0, speed: 30 });
  const near = trafficBetween(
    planOf(race),
    race.tick + 1,
    race.car.distance - COUNT_WINDOW,
    race.car.distance + COUNT_WINDOW,
  );
  const behind = near.filter((v) => relationOf(v, race.car) === 'behind').at(-1);
  const ahead = near.filter((v) => relationOf(v, race.car) === 'ahead').at(0);
  const sides = new Map(race.overtakes.sides);
  if (marks.pass && behind) sides.set(behind.id, 'ahead');
  if (marks.passedBy && ahead) sides.set(ahead.id, 'behind');
  const overtakes = {
    ...race.overtakes,
    sides: [...sides.entries()].sort((a, b) => a[0] - b[0]),
  };
  return { race: { ...race, overtakes, day }, path };
}

describe('the turn of the day and the end (FR-002, SC-001)', () => {
  it('starts on day 1 with 40 left; ?target sets day 1', () => {
    expect(createRace(SEED).day).toEqual(startDay(1, 40));
    expect(createRace(SEED).day?.left).toBe(40);
    expect(createRace(SEED, { target: 1 }).day).toEqual(startDay(1, 1));
    expect(createRace(SEED).result).toBeNull();
  });

  it('carries a race that met its target into day 2 at sunrise, with 60 left and the same car', () => {
    const met = { ...startDay(1, 40), left: 0, met: true };
    const { race, path } = raceBefore(DAY_TICKS, met);
    const next = stepRace(race, NONE, path);
    const plain = stepRace({ ...race, day: null }, NONE, path);
    expect(next.tick).toBe(DAY_TICKS);
    expect(next.result).toBeNull();
    expect(next.day).toEqual(startDay(2, 40));
    expect(next.day?.left).toBe(60);
    expect(next.car).toEqual(plain.car);
    expect(stepRace(next, NONE, path).tick).toBe(DAY_TICKS + 1);
  });

  it('ends a race that did not meet its target at sunrise, fixing its result', () => {
    const { race, path } = raceBefore(DAY_TICKS, startDay(1, 60));
    const ended = stepRace(race, NONE, path);
    expect(ended.result).toEqual({
      days: 0,
      distance: ended.car.distance,
      overtakes: ended.overtakes.count,
      endTick: DAY_TICKS,
      reason: 'sunrise',
    });
    let later = ended;
    for (let i = 0; i < 120; i++) later = stepRace(later, { steer: 9, brake: true }, path);
    expect(later).toEqual(ended);
  });

  it('counts an overtake made on the sunrise tick for the day that ends', () => {
    const { race, path } = raceBefore(DAY_TICKS, { ...startDay(1, 60), left: 1 }, { pass: true });
    const next = stepRace(race, NONE, path);
    expect(next.overtakes.passes).toBe(race.overtakes.passes + 1);
    expect(next.result).toBeNull();
    expect(next.day).toEqual(startDay(2, 60));
  });

  it('counts passes and vehicles passing the player in the day within it', () => {
    const passed = raceBefore(600, { ...startDay(1, 60), left: 10 }, { pass: true });
    expect(stepRace(passed.race, NONE, passed.path).day?.left).toBe(9);
    const passing = raceBefore(600, { ...startDay(1, 60), left: 10 }, { passedBy: true });
    expect(stepRace(passing.race, NONE, passing.path).day?.left).toBe(11);
  });

  it("carries the surplus into the next day, the sunrise tick's pass included (spec 041)", () => {
    const met = { ...startDay(1, 1), left: 0, met: true, surplus: 4 };
    const { race, path } = raceBefore(DAY_TICKS, met, { pass: true });
    const next = stepRace(race, NONE, path);
    expect(next.day).toEqual({
      number: 2,
      target: 21,
      left: 16,
      met: false,
      firstTarget: 1,
      surplus: 0,
      carried: 5,
    });
  });

  it('turns the day on the race tick only: a debug day offset changes neither days nor distance', () => {
    const offset = offsetForShare(0, 0.9);
    expect(timeOfDay(DAY_TICKS, offset).day).toBe(2);
    // The offset is never part of the race: the race is ended at tick 10 800 whatever it is.
    const { race, path } = raceBefore(DAY_TICKS, startDay(1, 60));
    expect(stepRace(race, NONE, path).result?.days).toBe(0);
  });

  it('gives deep-equal states and results for one seed and one command sequence, through JSON', () => {
    const run = (): RaceState => {
      const { race, path } = raceBefore(DAY_TICKS - 200, startDay(1, 60));
      let state = race;
      for (let i = 0; i < 400; i++)
        state = stepRace(state, { steer: i % 7, brake: i % 50 < 5 }, path);
      return state;
    };
    const a = run();
    expect(a.result).not.toBeNull();
    expect(run()).toEqual(a);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  });

  it('never ends the title drive, which has no target (30 000 ticks)', () => {
    let drive = createTitleDrive(SEED);
    expect(drive.race.day).toBeNull();
    for (let i = 0; i < 30000; i++) drive = stepTitleDrive(drive);
    expect(drive.race.tick).toBe(30000);
    expect(drive.race.result).toBeNull();
  });
});

describe('a race given up (spec 017 FR-005)', () => {
  it('US4-3: counts the days before the current one, also with its target met, as if it ended now', () => {
    const race = createRace(3);
    const day: DayState = { ...startDay(3, 60), left: 0, met: true };
    const state = {
      ...race,
      tick: 25000,
      day,
      car: { ...race.car, distance: 12345 },
      overtakes: { ...race.overtakes, count: 70 },
    };
    expect(resultNow(state)).toEqual({
      days: 2,
      distance: 12345,
      overtakes: 70,
      endTick: 25000,
      reason: 'sunrise',
    });
  });
});
