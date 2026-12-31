/** Spec 021 SC-001: each of a race's achievements on the exact tick of its rule, and just missed. */
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  earnedByDays,
  trackRace,
  trackTick,
  type AchievementId,
} from '../../src/core/achievements';
import { autopilotCommand } from '../../src/core/autopilot';
import { BARRIER_CONTACT, ROAD_EDGE } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { createTitleDrive, stepTitleDrive } from '../../src/core/title-drive';
import { trafficBetween } from '../../src/core/traffic';
import { dayStretches, snowCover, weatherPlan } from '../../src/core/weather';
import { nextSteer } from '../../src/input/keyboard';
import { weatherLookAt } from '../../src/render/weather-look';
import { ACHIEVEMENT_TEXT, LANGUAGES } from '../../src/ui/text';
import { NONE, driveToCrash } from './race-helpers';

type Earned = [tick: number, id: AchievementId][];
type Driver = (race: RaceState, path: RoadPath) => InputCommand;

/** Steps `ticks` ticks from `race`; `edit` may change a tick's state before the rules see it. */
/** The fifteen of specs 021 and 027: spec 033's four are tested in `achievements-nitro.test.ts`. */
const fifteen = (ids: readonly AchievementId[]): AchievementId[] =>
  ids.filter((id) => ACHIEVEMENTS.indexOf(id) < 15);

function drive(
  start: RaceState,
  path: RoadPath,
  ticks: number,
  driver: Driver = () => NONE,
  edit: (state: RaceState) => RaceState = (state) => state,
): { race: RaceState; earned: Earned } {
  const earned: Earned = [];
  let race = start;
  let tracking = trackRace(race);
  for (let i = 0; i < ticks; i++) {
    const next = edit(stepRace(race, driver(race, path), path));
    const step = trackTick(tracking, race, next);
    tracking = step.tracking;
    for (const id of fifteen(step.earned)) earned.push([next.tick, id]);
    race = next;
  }
  return { race, earned };
}

/** The keyboard's ramp with one side held for each stretch of ticks (−1 left, 1 right, 0 none). */
function keys(...plan: [ticks: number, side: number][]): Driver {
  let steer = 0;
  let tick = 0;
  const sides = plan.flatMap(([ticks, side]) => Array.from({ length: ticks }, () => side));
  return () => {
    const side = sides[tick++] ?? 0;
    steer = nextSteer(steer, side < 0, side > 0);
    return { steer, brake: false };
  };
}

/** Holds the middle lane behind the next vehicle. */
const follow: Driver = (race, path) => {
  const { car } = race;
  const brake = trafficBetween(race.traffic!, race.tick, car.distance, car.distance + 25).some(
    (v) =>
      v.lane === 1 &&
      car.speed > v.speed &&
      v.place - v.length / 2 - car.distance < 7 + (car.speed ** 2 - v.speed ** 2) / 32,
  );
  return { ...autopilotCommand(car, path), brake };
};

const idsAt = (earned: Earned, tick: number) =>
  earned.filter(([at]) => at === tick).map((e) => e[1]);
const only = (earned: Earned, id: AchievementId) =>
  earned.filter((e) => e[1] === id).map((e) => e[0]);

/** A race of seed 1 on tick `dayTick` of day `day`, with its car alone and nothing yet passed. */
function at(day: number, dayTick: number, changes: Partial<RaceState> = {}) {
  const path = createRoadPath(1);
  const race = createRace(1, { traffic: false, startDay: day, path });
  return { path, race: { ...race, tick: (day - 1) * DAY_TICKS + dayTick, ...changes } };
}

const crashAt = (race: RaceState, tick: number): RaceState => ({
  ...race,
  crash: {
    controlUntil: tick + 30,
    protectedUntil: tick + 60,
    last: {
      tick,
      speedBefore: 40,
      speedAfter: 12,
      vehicleId: 1,
      controlUntil: tick + 30,
      protectedUntil: tick + 60,
    },
  },
});
/** Meets the day's target on the day's tick `dayTick`, as one pass on that tick does. */
function meetAt(dayTick: number) {
  const { race, path } = at(1, dayTick - 1);
  const day = { ...race.day!, left: 1 };
  // Nothing passes on the empty road: the day is closed by hand, as `countDay` and the sunrise do.
  const after = stepRace({ ...race, day }, NONE, path);
  const met = { ...day, left: 0, met: true };
  const turned = after.tick % DAY_TICKS === 0;
  const sunrise = stepRace({ ...race, day: met }, NONE, path);
  const next = turned ? sunrise : { ...after, day: met };
  return trackTick(trackRace(race), { ...race, day }, next).earned;
}

describe('the list (FR-001)', () => {
  it('has the twenty-seven with a name and a condition in both languages (spec 042 SC-004)', () => {
    expect(ACHIEVEMENTS).toHaveLength(29);
    for (const language of LANGUAGES) {
      const texts = ACHIEVEMENTS.map((id) => ACHIEVEMENT_TEXT[language][id]);
      expect(new Set(texts.map((t) => t.name)).size).toBe(29);
      expect(new Set(texts.map((t) => t.condition)).size).toBe(29);
    }
  });
});

describe('days completed', () => {
  const sunriseOf = (day: number, met: boolean) => {
    const { race, path } = at(day, DAY_TICKS - 1);
    const ready = { ...race, day: { ...race.day!, met, left: met ? 0 : 1 } };
    return drive(ready, path, 1).earned.map((e) => e[1]);
  };

  it('1, 5 and 7 at the sunrise that completes them, that many or more (spec 045 SC-001)', () => {
    expect(sunriseOf(1, true)).toEqual(['day1']);
    expect(sunriseOf(4, true)).toEqual(['day1']);
    expect(sunriseOf(5, true)).toEqual(['day1', 'days5']);
    expect(sunriseOf(6, true)).toEqual(['day1', 'days5']);
    expect(sunriseOf(7, true)).toEqual(['day1', 'days5', 'days10']);
    expect(sunriseOf(10, true)).toEqual(['day1', 'days5', 'days10']);
  });

  it('none at a sunrise that ends the race', () => {
    expect([1, 5, 7, 10].map((day) => sunriseOf(day, false))).toEqual([[], [], [], []]);
  });

  it('gives a best result the same ones (spec 045 SC-002)', () => {
    expect([0, 1, 4, 5, 6, 7, 10].map((days) => earnedByDays(days).length)).toEqual([
      0, 1, 1, 2, 2, 3, 3,
    ]);
  });
});

describe('a clean day', () => {
  // Seed 2 with the keys of SC-003 completes day 1 touching nothing.
  const path = createRoadPath(2);
  const day = (edit?: (state: RaceState) => RaceState) =>
    drive(createRace(2, { target: 1 }), path, DAY_TICKS, keys([420, 0], [10380, 1]), edit).earned;

  it('is earned at the sunrise, with the target met at tick 320 (SC-003; spec 049 moved it from 493)', () => {
    expect(day()).toEqual([
      [320, 'beforeSunset'],
      [DAY_TICKS, 'day1'],
      [DAY_TICKS, 'cleanDay'],
    ]);
  });

  it('not with a crash on its first or on its last tick', () => {
    for (const tick of [1, DAY_TICKS]) {
      const crashed = day((state) => (state.tick === tick ? crashAt(state, tick) : state));
      expect(idsAt(crashed, DAY_TICKS), String(tick)).toEqual(['day1']);
    }
  });

  it('nor by a contact while protected, which is no crash', () => {
    const { race, path: road } = driveToCrash(1);
    const first = race.crash.last!.tick;
    const tracking = { ...trackRace(race), clean: true };
    const next = stepRace(race, NONE, road);
    expect(next.crash.last!.tick).toBe(first);
    expect(trackTick(tracking, race, next).tracking.clean).toBe(true);
  });

  it('a race that goes on starts each day clean again', () => {
    const { race, path: road } = at(2, 0);
    const spoiled = { ...trackRace(race), clean: false };
    const last = at(1, DAY_TICKS - 1).race;
    const before = { ...last, day: { ...last.day!, met: true, left: 0 } };
    const step = trackTick(spoiled, before, stepRace(before, NONE, road));
    expect(step.earned).toEqual(['day1']);
    expect(step.tracking.clean).toBe(true);
  });
});

describe('the snow and the fog', () => {
  it('have the ticks with any snow on the road or any fog drawn, on 200 days', () => {
    for (let seed = 1; seed <= 40; seed++)
      for (let day = 1; day <= 5; day++) {
        const { race } = at(day, 0);
        const plan = weatherPlan(seed);
        const { snow, fog } = trackRace({ ...race, weather: plan });
        const fogAt = (tick: number) => weatherLookAt(plan, tick).fog.amount;
        expect(
          [snow!.from - 1, snow!.from, snow!.to, snow!.to + 1].map((t) => snowCover(plan, t) > 0),
        ).toEqual([false, true, true, false]);
        expect([fog!.from - 1, fog!.from, fog!.to, fog!.to + 1].map((t) => fogAt(t) > 0)).toEqual([
          false,
          true,
          true,
          false,
        ]);
      }
  });

  it.each([1, 2, 3])('are earned on their last ticks behind the traffic, on seed %d', (seed) => {
    const path = createRoadPath(seed);
    const { earned } = drive(createRace(seed), path, DAY_TICKS, follow);
    const { snow, fog } = dayStretches(seed, 1);
    expect(only(earned, 'snow')).toEqual([60 * snow.end + 299]);
    expect(only(earned, 'fog')).toEqual([60 * fog.end - 1]);
    if (seed === 1) expect(earned.map((e) => e[0])).toEqual([4199, 8399]);
  });

  const { snow, fog } = trackRace(createRace(1));
  const spans = [
    ['snow', snow!],
    ['fog', fog!],
  ] as const;
  const shoulder = (race: RaceState): RaceState => ({
    ...race,
    car: { ...race.car, offset: ROAD_EDGE + 0.5, surface: 'shoulder' },
  });
  const barrier = (race: RaceState): RaceState => ({
    ...race,
    car: { ...race.car, offset: BARRIER_CONTACT, surface: 'barrier' },
  });
  const spoilers = [(s: RaceState) => crashAt(s, s.tick), shoulder, barrier];

  it.each(spans)(
    '%s: a crash or a tick off the road on its first or last tick loses it',
    (id, span) => {
      const race = createRace(1, { traffic: false });
      for (const spoil of spoilers)
        for (const [tick, kept] of [
          [span.from - 1, true],
          [span.from, false],
          [span.to, false],
          [span.to + 1, true],
        ] as const) {
          // Only the state the rules read is changed: the car itself drives on along the road.
          let tracking = trackRace(race);
          const earned: AchievementId[] = [];
          let state = { ...race, tick: span.from - 2 };
          while (state.tick < span.to + 2) {
            const next = { ...state, tick: state.tick + 1 };
            const step = trackTick(tracking, state, next.tick === tick ? spoil(next) : next);
            tracking = step.tracking;
            earned.push(...fifteen(step.earned));
            state = next;
          }
          expect(earned, `${id} ${tick}`).toEqual(kept ? [id] : []);
        }
    },
  );

  it('a fog that ends at the sunrise is earned one tick before it, also when the race ends there', () => {
    let seed = 1;
    while (dayStretches(seed, 1).fog.end !== 180) seed++;
    const path = createRoadPath(seed);
    const { earned, race } = drive(createRace(seed), path, DAY_TICKS, follow);
    expect(race.result).not.toBeNull();
    expect(only(earned, 'fog')).toEqual([DAY_TICKS - 1]);
  });
});

describe('a hundred overtakes', () => {
  const counted = (count: number) => {
    const { race } = at(1, 500);
    return { ...race, overtakes: { ...race.overtakes, count } };
  };
  it('at 100, not at 99, once in a race', () => {
    const tick = (before: RaceState, count: number) => ({
      ...counted(count),
      tick: before.tick + 1,
    });
    let race = counted(98);
    let tracking = trackRace(race);
    const steps = [99, 100, 99, 100, 101].map((count) => {
      const next = tick(race, count);
      const step = trackTick(tracking, race, next);
      [race, tracking] = [next, step.tracking];
      return step.earned;
    });
    expect(steps).toEqual([[], ['overtakes100'], [], [], []]);
  });
});

describe('the target before the sunset and in the last seconds', () => {
  it('on the exact ticks of the day', () => {
    expect(meetAt(7019)).toEqual(['beforeSunset']);
    expect(meetAt(7020)).toEqual([]);
    expect(meetAt(10199)).toEqual([]);
    expect(meetAt(10200)).toEqual(['lastSeconds']);
    expect(meetAt(DAY_TICKS - 1)).toEqual(['lastSeconds']);
    // On the sunrise the next day has begun, with its target not met.
    expect(meetAt(DAY_TICKS)).toEqual(['day1', 'lastSeconds']);
  });

  it('the keys of SC-003 on seed 2 meet it at tick 10 427 (spec 049 moved it from seed 3 at 10 453; spec 048: 30 ticks of left, was 60)', () => {
    const driver = keys([10100, 1], [30, -1], [670, 0]);
    const { earned } = drive(createRace(2, { target: 1 }), createRoadPath(2), DAY_TICKS, driver);
    expect(earned[0]).toEqual([10427, 'lastSeconds']);
    expect(idsAt(earned, DAY_TICKS)).toEqual(['day1', 'cleanDay']);
    expect(earned).toHaveLength(3);
  });

  it('day 10 of SC-004 with no key earns four', () => {
    // Seed 2 with no key meets day 10's target of 1 at 97 233 and reaches the sunrise (seed 4 until
    // spec 048, whose car is now busted by the police on day 10, spec 026).
    const path = createRoadPath(2);
    const race = createRace(2, { target: 1, startDay: 10, path });
    const { earned } = drive(race, path, DAY_TICKS);
    expect(earned.map((e) => e[1])).toEqual(['beforeSunset', 'day1', 'days5', 'days10']);
    expect(earned[0]![0]).toBe(97233);
    expect(earned[3]![0]).toBe(10 * DAY_TICKS);
  });
});

describe('beside the race (FR-002)', () => {
  it('one race is the same tick for tick with and without them, whatever the ticks per frame', () => {
    const path = createRoadPath(2);
    const driver = keys([420, 0], [10380, 1]);
    const commands = Array.from({ length: DAY_TICKS }, () => driver(createRace(2), path));
    const states: RaceState[] = [createRace(2, { target: 1 })];
    for (const command of commands) states.push(stepRace(states.at(-1)!, command, path));
    const perFrame = (ticks: number): Earned => {
      const earned: Earned = [];
      let race = createRace(2, { target: 1 });
      let tracking = trackRace(race);
      for (let frame = 0; frame < DAY_TICKS; frame += ticks)
        for (let i = frame; i < Math.min(frame + ticks, DAY_TICKS); i++) {
          const next = stepRace(race, commands[i]!, path);
          const step = trackTick(tracking, race, next);
          tracking = step.tracking;
          for (const id of fifteen(step.earned)) earned.push([next.tick, id]);
          expect(next).toEqual(states[i + 1]);
          race = next;
        }
      return earned;
    };
    const one = perFrame(1);
    expect(one).toHaveLength(3);
    expect(perFrame(600)).toEqual(one);
  });

  it('the title drive earns nothing', () => {
    const title = createTitleDrive(1);
    let race = title.race;
    let tracking = trackRace(race);
    for (let i = 0; i < DAY_TICKS + 10; i++) {
      const next = stepTitleDrive({ race, path: title.path }).race;
      const step = trackTick(tracking, race, next);
      expect(step.earned).toHaveLength(0);
      [race, tracking] = [next, step.tracking];
    }
  });

  it('an ended race, which no longer changes, earns nothing more', () => {
    const { race, path } = at(1, DAY_TICKS - 1);
    const ended = stepRace(race, NONE, path);
    expect(ended.result).not.toBeNull();
    expect(trackTick(trackRace(race), ended, stepRace(ended, NONE, path)).earned).toEqual([]);
  });

  it('a race taken up in the middle of a day gives up what it did not see', () => {
    const { snow, fog } = trackRace(createRace(1));
    const open = (tick: number) => {
      const t = trackRace({ ...createRace(1), tick });
      return [t.clean, t.snowOpen, t.fogOpen];
    };
    expect(open(0)).toEqual([true, true, true]);
    expect(open(1)).toEqual([false, true, true]);
    expect(open(snow!.from - 1)).toEqual([false, true, true]);
    expect(open(snow!.from)).toEqual([false, false, true]);
    expect(open(fog!.from)).toEqual([false, false, false]);
    expect(open(DAY_TICKS)).toEqual([true, true, true]);
  });
});
