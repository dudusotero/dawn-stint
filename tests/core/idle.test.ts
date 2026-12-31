/**
 * Spec 047 SC-002, US2 scenarios 1 to 6 and FR-002's last sentence: the idle count and the mark of
 * an online race (`createRace(seed, { idle: true })`), and the races that have none.
 */
import { describe, expect, it } from 'vitest';
import { COUNT_TICKS } from '../../src/core/count';
import { DAY_TICKS } from '../../src/core/day-clock';
import {
  DRIVEN_TICKS,
  IDLE_OUT_TICKS,
  createIdle,
  isCommand,
  isDriven,
  secondsLeft,
  stepIdle,
  warningSeconds,
} from '../../src/core/idle';
import {
  createRace,
  normalizeCommand,
  stepRace,
  type InputCommand,
  type RaceState,
} from '../../src/core/race';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { NONE } from './race-helpers';

const HELD: InputCommand = { steer: 0, brake: false, held: true };

/** Steps `race` until `tick` with the command `at(tick)` gives for each tick being stepped. */
function stepTo(
  race: RaceState,
  path: RoadPath,
  tick: number,
  at: (t: number) => InputCommand = () => NONE,
): RaceState {
  let current = race;
  while (current.tick < tick && current.result === null) {
    current = stepRace(current, at(current.tick + 1), path);
  }
  return current;
}

describe('the rule (idle.ts)', () => {
  it('counts a held control, steering, braking and a nitro press as commands, nothing else', () => {
    expect(isCommand(NONE)).toBe(false);
    expect(isCommand(HELD)).toBe(true);
    expect(isCommand({ steer: 3, brake: false })).toBe(true);
    expect(isCommand({ steer: 0, brake: true })).toBe(true);
    expect(isCommand({ steer: 0, brake: false, nitro: true })).toBe(true);
  });

  it('starts at 0 with no mark, the start day at 0 m', () => {
    expect(createIdle(3)).toEqual({ count: 0, ever: false, mark: { day: 3, distance: 0 } });
    expect(isDriven(createIdle(1))).toBe(false);
  });

  it('follows the car while driven and stops on the 600th idle tick', () => {
    let idle = stepIdle(createIdle(1), true, 1, 10);
    expect(idle).toEqual({ count: 0, ever: true, mark: { day: 1, distance: 10 } });
    for (let i = 1; i < DRIVEN_TICKS; i++) idle = stepIdle(idle, false, 1, 10 + i);
    expect(idle.mark.distance).toBe(10 + DRIVEN_TICKS - 1);
    idle = stepIdle(idle, false, 1, 9999);
    expect(isDriven(idle)).toBe(false);
    expect(idle.mark.distance).toBe(10 + DRIVEN_TICKS - 1);
    idle = stepIdle(idle, true, 2, 12000);
    expect(idle.mark).toEqual({ day: 2, distance: 12000 });
  });

  it('warns from the 1 200th idle tick, 10 down to 1 (US2 scenario 3)', () => {
    expect(warningSeconds(1199)).toBeNull();
    expect(warningSeconds(1200)).toBe(10);
    expect(warningSeconds(1259)).toBe(10);
    expect(warningSeconds(1260)).toBe(9);
    expect(warningSeconds(1740)).toBe(1);
    expect(warningSeconds(1799)).toBe(1);
    expect(secondsLeft(0)).toBe(30);
    expect(secondsLeft(1)).toBe(30);
  });
});

describe('an online race (US2 scenarios 1, 2, 5 and 6)', () => {
  const SEED = 3;
  const path = createRoadPath(SEED);
  const start = createRace(SEED, { idle: true, path });

  // The count stays 0 through the rolling start's count (spec 049 FR-006), so the race goes out
  // at tick 1 980 (spec 049 moved it from 1 800).
  const OUT_TICK = COUNT_TICKS + IDLE_OUT_TICKS;

  it('has no mark with no command since the start, and goes out at tick 1 980', () => {
    const before = stepTo(start, path, OUT_TICK - 1);
    expect(before.result).toBeNull();
    expect(before.idle).toEqual({ count: 1799, ever: false, mark: { day: 1, distance: 0 } });
    expect(before.car.distance).toBeGreaterThan(500);
    const out = stepRace(before, NONE, path);
    expect(out.tick).toBe(OUT_TICK);
    expect(out.result).toMatchObject({ reason: 'stopped', endTick: OUT_TICK, days: 0 });
    expect(out.idle).toMatchObject({ count: IDLE_OUT_TICKS, mark: { day: 1, distance: 0 } });
    expect(stepRace(out, HELD, path)).toBe(out);
  });

  it('holds the count at 0 on ticks 1 to 180 and counts from tick 181 (spec 049 FR-006)', () => {
    let race = start;
    for (let t = 1; t <= COUNT_TICKS; t++) {
      race = stepRace(race, NONE, path);
      expect(race.idle!.count).toBe(0);
    }
    race = stepRace(race, NONE, path);
    expect(race.tick).toBe(COUNT_TICKS + 1);
    expect(race.idle!.count).toBe(1);
  });

  it('takes a command during the count as driving: ever and the mark (spec 049 FR-006)', () => {
    const given = stepRace(stepTo(start, path, 99), HELD, path);
    expect(given.idle).toEqual({
      count: 0,
      ever: true,
      mark: { day: 1, distance: given.car.distance },
    });
  });

  it('goes out at tick 1 980 on seed 1 too, with no command', () => {
    const path1 = createRoadPath(1);
    const out = stepTo(createRace(1, { idle: true, path: path1 }), path1, OUT_TICK);
    expect(out.result).toMatchObject({ reason: 'stopped', endTick: OUT_TICK });
  });

  it('keeps racing with a command on the 1 800th idle tick', () => {
    const before = stepTo(start, path, OUT_TICK - 1);
    const kept = stepRace(before, HELD, path);
    expect(kept.result).toBeNull();
    expect(kept.idle).toEqual({
      count: 0,
      ever: true,
      mark: { day: 1, distance: kept.car.distance },
    });
  });

  it('marks the car from its first command, stops 600 ticks after the last and catches up', () => {
    // The first command after the count (spec 049 moved it from tick 100).
    const first = stepRace(stepTo(start, path, 279), HELD, path);
    expect(first.idle!.mark).toEqual({ day: 1, distance: first.car.distance });
    const lastDriven = stepTo(first, path, 280 + DRIVEN_TICKS - 1);
    expect(lastDriven.idle!.count).toBe(DRIVEN_TICKS - 1);
    expect(lastDriven.idle!.mark.distance).toBe(lastDriven.car.distance);
    const stopped = stepTo(lastDriven, path, 1180);
    expect(stopped.car.distance).toBeGreaterThan(lastDriven.car.distance);
    expect(stopped.idle!.mark.distance).toBe(lastDriven.car.distance);
    const back = stepRace(stopped, HELD, path);
    expect(back.idle!.mark.distance).toBe(back.car.distance);
  });

  it('counts a key held through a crash (seed 3 rear-ends at tick 1304 with no key; spec 049 moved it from 1739, spec 048 from 921)', () => {
    const race = stepTo(start, path, 1365, (t) => (t >= 1263 ? HELD : NONE));
    expect(race.crash.last?.tick).toBe(1304);
    expect(race.idle!.count).toBe(0);
    expect(race.idle!.mark.distance).toBe(race.car.distance);
  });

  it('stops the mark on day 1 through a met sunrise and moves it to day 2 at the next command', () => {
    // Seed 1 meets its target of 1 and reaches day 2 with no key (spec 048 moved it from seed 37).
    const seed = 1;
    const road = createRoadPath(seed);
    const race = createRace(seed, { idle: true, path: road, target: 1 });
    const atStop = stepTo(race, road, 10000 + DRIVEN_TICKS - 1, (t) => (t <= 10000 ? HELD : NONE));
    const mark = atStop.idle!.mark;
    expect(mark).toEqual({ day: 1, distance: atStop.car.distance });
    const afterSunrise = stepTo(atStop, road, 10899);
    expect(afterSunrise.result).toBeNull();
    expect(afterSunrise.day!.number).toBe(2);
    expect(afterSunrise.idle!.mark).toEqual(mark);
    const back = stepRace(afterSunrise, HELD, road);
    expect(back.idle!.mark).toEqual({ day: 2, distance: back.car.distance });
  });
});

describe('the races with no idle rule (FR-002, SC-002)', () => {
  const SEED = 3;
  const path = createRoadPath(SEED);

  it('drops held in normalizeCommand', () => {
    expect(normalizeCommand(HELD)).toEqual({ steer: 0, brake: false });
  });

  it('a race alone has no idle key and is never stopped over a whole day', () => {
    const race = createRace(SEED, { path });
    expect('idle' in race).toBe(false);
    const ended = stepTo(race, path, DAY_TICKS);
    expect(ended.result?.reason).not.toBe('stopped');
    expect('idle' in ended).toBe(false);
  });

  it('held commands give the same states, keys included, as the same commands without it', () => {
    const at = (t: number): InputCommand => ({ steer: t % 300 < 20 ? 2 : 0, brake: false });
    const plain = stepTo(createRace(SEED, { path }), path, DAY_TICKS, at);
    const held = stepTo(
      createRace(SEED, { path: createRoadPath(SEED) }),
      createRoadPath(SEED),
      DAY_TICKS,
      (t) => ({
        ...at(t),
        held: true,
      }),
    );
    expect(held).toEqual(plain);
    expect(Object.keys(held)).toEqual(Object.keys(plain));
    expect(held.result?.reason).not.toBe('stopped');
  });
});
