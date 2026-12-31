import { describe, expect, it } from 'vitest';
import {
  AMBIENCE_FULL,
  AMBIENCE_PHASES,
  CUE_LEVELS,
  ambienceLevels,
  raceEvents,
  raceMix,
  reportedLevel,
  dryTyreKind,
  tyreMix,
  TYRES_FULL,
  type RaceEvents,
} from '../../src/audio/race-mix';
import { autopilotCommand } from '../../src/core/autopilot';
import { TOP_SPEED } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import {
  createRace,
  stepRace,
  type InputCommand,
  type RaceOptions,
  type RaceState,
} from '../../src/core/race';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';

const NONE: InputCommand = { steer: 0, brake: false };
const LEFT: InputCommand = { steer: -15, brake: false };
const RIGHT: InputCommand = { steer: 15, brake: false };
const BRAKE: InputCommand = { steer: 0, brake: true };

/** A race of `seed` and the events of every tick it is stepped. */
function run(seed: number, options: RaceOptions = {}) {
  const path: RoadPath = createRoadPath(seed);
  let race = createRace(seed, { ...options, path });
  const log: { tick: number; events: RaceEvents }[] = [];
  const step = (command: InputCommand | ((r: RaceState) => InputCommand)): RaceState => {
    const before = race;
    race = stepRace(race, typeof command === 'function' ? command(race) : command, path);
    log.push({ tick: race.tick, events: raceEvents(before, race) });
    return race;
  };
  const steps = (n: number, command: InputCommand | ((r: RaceState) => InputCommand)) => {
    for (let i = 0; i < n; i++) step(command);
    return race;
  };
  const count = (kind: keyof RaceEvents) => log.filter((e) => e.events[kind]).length;
  return { path, step, steps, count, log, state: () => race };
}

const ON_ROAD = (path: RoadPath) => (r: RaceState) => autopilotCommand(r.car, path);

describe('SC-001: the pure mappings', () => {
  it('never lowers the wind as the speed rises', () => {
    const base = createRace(1);
    let wind = -1;
    for (let speed = 0; speed <= TOP_SPEED; speed += 0.5) {
      const mix = raceMix({ ...base, car: { ...base.car, speed } }, 0);
      if (speed === 0) expect(mix.wind).toBe(0);
      expect(mix.wind).toBeGreaterThanOrEqual(wind);
      wind = mix.wind;
    }
  });

  it('picks the dry tyres: the shoulder over the brake, no squeal at 8 m/s or below', () => {
    expect(dryTyreKind(20, 'shoulder', true)).toBe('shoulder');
    expect(dryTyreKind(20, 'road', true)).toBe('asphalt');
    expect(dryTyreKind(8, 'road', true)).toBe('none');
    expect(dryTyreKind(20, 'road', false)).toBe('none');
    expect(dryTyreKind(0, 'shoulder', true)).toBe('none');
    // The brake without control is no brake: the mix passes `brake && control`.
    const race = createRace(1);
    const crashed = {
      ...race,
      tick: 10,
      car: { ...race.car, speed: 20 },
      lastCommand: BRAKE,
      crash: { controlUntil: 30, protectedUntil: 60, last: { tick: 5 } },
    } as unknown as RaceState;
    expect(raceMix(crashed, 0).tyres.kind).toBe('none');
  });

  it("trades the dry sound for the snow's with the cover (spec 018 FR-005)", () => {
    for (const cover of [0.2, 0.5, 0.8]) {
      const road = tyreMix('none', 1, cover);
      expect(road.snow).toBeCloseTo(TYRES_FULL.snow * cover, 12);
      expect(road.kind).toBe('snow');
      const shoulder = tyreMix('shoulder', 0.5, cover);
      expect(shoulder.snow).toBeCloseTo(TYRES_FULL.snow * 0.5 * cover, 12);
      expect(shoulder.dry.level).toBeCloseTo(TYRES_FULL.shoulder * 0.5 * (1 - cover), 12);
      expect(shoulder.level).toBe(Math.max(shoulder.snow, shoulder.dry.level));
    }
    // The squeal and the snow have the same full level: equal halfway, where the snow's counts.
    expect(tyreMix('asphalt', 1, 0.5).kind).toBe('snow');
    expect(tyreMix('asphalt', 1, 0.4).kind).toBe('asphalt');
    // A clear road and full snow sound as in spec 012.
    expect(tyreMix('shoulder', 1, 0)).toMatchObject({ kind: 'shoulder', level: 0.35, snow: 0 });
    expect(tyreMix('shoulder', 1, 1)).toMatchObject({ kind: 'snow', level: 0.3 });
    expect(tyreMix('shoulder', 1, 1).dry.level).toBe(0);
    expect(tyreMix('none', 1, 0).kind).toBe('none');
  });

  it('crossfades the ambiences over the 360 ticks before each phase, every 60 ticks of a day', () => {
    let previous = ambienceLevels(0);
    for (let tick = 0; tick <= DAY_TICKS; tick += 60) {
      const levels = ambienceLevels(tick % DAY_TICKS);
      const day = tick % DAY_TICKS;
      const inChange = [1080, 5400, 7020, 10800].some(
        (start) => start - day > 0 && start - day < 360,
      );
      const full = AMBIENCE_PHASES.filter((p) => levels[p] === AMBIENCE_FULL);
      const heard = AMBIENCE_PHASES.filter((p) => levels[p] > 0);
      if (!inChange) {
        expect(full).toHaveLength(1);
        expect(heard).toHaveLength(1);
      } else {
        expect(heard).toHaveLength(2);
        // In the day's order, except the night's change to the next sunrise.
        const [o, i] = (day > DAY_TICKS - 360 ? ['night', 'sunrise'] : heard) as [
          keyof typeof levels,
          keyof typeof levels,
        ];
        expect(levels[o]).toBeLessThanOrEqual(previous[o]);
        expect(levels[i]).toBeGreaterThanOrEqual(previous[i]);
      }
      previous = levels;
    }
    expect(ambienceLevels(0).sunrise).toBe(AMBIENCE_FULL);
    expect(ambienceLevels(1080).daylight).toBe(AMBIENCE_FULL);
    expect(ambienceLevels(5400).dusk).toBe(AMBIENCE_FULL);
    expect(ambienceLevels(7020).night).toBe(AMBIENCE_FULL);
  });

  it('finds the events between consecutive states', () => {
    const race = createRace(1);
    const at = (tick: number, patch: Partial<RaceState>) => ({ ...race, tick, ...patch });
    const crash = {
      tick: 11,
      speedBefore: 30,
      speedAfter: 12,
      vehicleId: 1,
      controlUntil: 41,
      protectedUntil: 71,
    };
    const crashed = { controlUntil: 41, protectedUntil: 71, last: crash };
    // A new crash.
    expect(raceEvents(at(10, {}), at(11, { crash: crashed })).crash).toBe(true);
    // A contact while protected keeps the old record: no crash.
    expect(raceEvents(at(20, { crash: crashed }), at(21, { crash: crashed })).crash).toBe(false);
    // Entering the barrier, then staying at it.
    const barrier = { ...race.car, surface: 'barrier' as const };
    expect(raceEvents(at(1, {}), at(2, { car: barrier })).barrier).toBe(true);
    expect(raceEvents(at(2, { car: barrier }), at(3, { car: barrier })).barrier).toBe(false);
    // The target met, then the day's turn, then a sunrise that ends the race.
    const day = race.day!;
    const met = { ...day, left: 0, met: true };
    expect(raceEvents(at(5, {}), at(6, { day: met })).target).toBe(true);
    const next = { ...day, number: 2, target: 75, left: 75 };
    const turn = raceEvents(at(10799, { day: met }), at(10800, { day: next }));
    expect(turn).toMatchObject({ dayTurn: true, target: false, end: false });
    const result = {
      days: 0,
      distance: 1,
      overtakes: 0,
      endTick: 10800,
      reason: 'sunrise' as const,
    };
    const end = raceEvents(at(10799, {}), at(10800, { result }));
    expect(end).toMatchObject({ dayTurn: false, end: true });
  });

  it('gives the same events on the same ticks for the same seed and commands', () => {
    const runs = [run(3), run(3)];
    for (const r of runs) r.steps(2000, (s) => (s.tick % 300 < 150 ? RIGHT : BRAKE));
    expect(runs[0]!.log).toEqual(runs[1]!.log);
  });
});

describe('US1: the car sounds like it drives', () => {
  it('scenario 1: from rest to top speed the wind rises from 0', () => {
    // A race with a target starts rolling at 30 m/s (spec 049), so a race with no target starts at rest.
    const r = run(1, { target: false });
    const start = raceMix(r.state(), 0);
    expect(start.wind).toBe(0);
    expect(start.tyres.kind).toBe('none');
    let wind = 0;
    for (let i = 0; i < 270; i++) {
      const mix = raceMix(r.step(NONE), 0);
      expect(mix.wind).toBeGreaterThanOrEqual(wind);
      wind = mix.wind;
    }
    const top = raceMix(r.state(), 0);
    expect(top.wind).toBeGreaterThan(0);
  });

  it('scenario 2: under the brake the tyres squeal above 8 m/s', () => {
    const r = run(1);
    r.steps(270, NONE);
    for (let i = 0; i < 60; i++) {
      const state = r.step(BRAKE);
      const mix = raceMix(state, 0);
      expect(mix.tyres.kind).toBe(state.car.speed > 8 ? 'asphalt' : 'none');
    }
    expect(raceMix(r.state(), 0).tyres.kind).toBe('asphalt');
  });

  it('scenario 3: the shoulder and the snow change the tyres while they last', () => {
    const r = run(1);
    r.steps(120, NONE);
    while (r.state().car.surface !== 'shoulder') r.step(LEFT);
    expect(raceMix(r.state(), 0).tyres.kind).toBe('shoulder');

    const snow = run(7);
    const keep = ON_ROAD(snow.path);
    // Seed 7's snow stretch is from 20 to 43 s: the sound fades in from 15 to 25 s, with no jump.
    snow.steps(899, keep);
    // Compared per unit of speed, since a crash in between drops the speed and so the level.
    const perSpeed = (state: RaceState) =>
      raceMix(state, 0).tyres.snow / (state.car.speed / TOP_SPEED);
    let last = perSpeed(snow.state());
    expect(last).toBe(0);
    let biggest = 0;
    while (snow.state().tick < 1560) {
      const level = perSpeed(snow.step(keep));
      biggest = Math.max(biggest, Math.abs(level - last));
      last = level;
    }
    expect(biggest).toBeLessThanOrEqual(0.3 / 600 + 1e-9);
    const { tyres } = raceMix(snow.state(), 0);
    expect(tyres.kind).toBe('snow');
    expect(tyres.level).toBeCloseTo(0.3 * (snow.state().car.speed / TOP_SPEED), 12);
  });
});

describe('US2: every event has its own sound', () => {
  it('scenario 1: seed 3 crashes once, at tick 1304 (spec 049 moved it from 1739, spec 048 from 921)', () => {
    const r = run(3);
    r.steps(1308, NONE);
    expect(r.count('crash')).toBe(1);
    expect(r.log.find((e) => e.events.crash)?.tick).toBe(1304);
  });

  it('scenario 2: the scrape starts at the barrier, lasts while held and stops when left', () => {
    const r = run(1);
    while (r.state().car.surface !== 'barrier') r.step(RIGHT);
    expect(r.count('barrier')).toBe(1);
    expect(raceMix(r.state(), 0).scrape).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) {
      r.step(RIGHT);
      expect(r.state().car.surface).toBe('barrier');
      expect(raceMix(r.state(), 0).scrape).toBeGreaterThan(0);
    }
    while (r.state().car.surface === 'barrier') r.step(LEFT);
    expect(raceMix(r.state(), 0).scrape).toBe(0);
    expect(r.count('barrier')).toBe(1);
  });

  it('scenario 3: the target met plays once, the next sunrise turns the day once', () => {
    const r = run(1, { target: 1 });
    const keep = ON_ROAD(r.path);
    r.steps(DAY_TICKS, keep);
    expect(r.count('target')).toBe(1);
    expect(r.count('dayTurn')).toBe(1);
    expect(r.log.find((e) => e.events.dayTurn)?.tick).toBe(DAY_TICKS);
    expect(r.state().day?.number).toBe(2);
  });

  it('scenario 4: a sunrise that ends the race plays no turn and silences the race', () => {
    const r = run(3);
    r.steps(DAY_TICKS, NONE);
    expect(r.state().result).not.toBeNull();
    expect(r.count('dayTurn')).toBe(0);
    expect(r.count('end')).toBe(1);
    const mix = raceMix(r.state(), 0);
    expect(mix.wind + mix.tyres.level + mix.scrape).toBe(0);
    for (const phase of AMBIENCE_PHASES) expect(mix.ambience.levels[phase]).toBe(0);
  });
});

describe('US3: the ambience of each hour', () => {
  it('scenario 1: a race at sunrise hears the birds alone at full level', () => {
    const mix = raceMix(createRace(1), 0);
    expect(mix.ambience.inForce).toBe('sunrise');
    expect(mix.ambience.levels).toEqual({ sunrise: AMBIENCE_FULL, daylight: 0, dusk: 0, night: 0 });
    // With the debug offset of `?tod=0.8` the race starts at night.
    expect(raceMix(createRace(1), 0.8 * DAY_TICKS).ambience.inForce).toBe('night');
  });

  it('scenario 2: each hour fades in over the 6 s before it, with no jump', () => {
    const changes = [
      { from: 'sunrise', to: 'daylight', start: 1080 },
      { from: 'daylight', to: 'dusk', start: 5400 },
      { from: 'dusk', to: 'night', start: 7020 },
      { from: 'night', to: 'sunrise', start: 10800 },
    ] as const;
    for (const { from, to, start } of changes) {
      let previous = ambienceLevels(start - 361);
      expect(previous[from]).toBe(AMBIENCE_FULL);
      for (let tick = start - 360; tick <= start; tick++) {
        const levels = ambienceLevels(tick % DAY_TICKS);
        expect(levels[from]).toBeLessThanOrEqual(previous[from]);
        expect(levels[to]).toBeGreaterThanOrEqual(previous[to]);
        expect(Math.abs(levels[to] - previous[to])).toBeLessThan(0.001);
        previous = levels;
      }
      expect(previous[to]).toBe(AMBIENCE_FULL);
      expect(previous[from]).toBe(0);
    }
  });
});

describe('US4: volume and mute hold for every sound', () => {
  it('scenario 1: at volume 30% every level is 0.09 times its level at 100%', () => {
    const r = run(1);
    r.steps(270, NONE);
    const mix = raceMix(r.state(), 0);
    for (const level of [mix.wind, mix.ambience.levels.sunrise]) {
      expect(reportedLevel(level, 30, false)).toBeCloseTo(
        0.09 * reportedLevel(level, 100, false),
        10,
      );
    }
  });

  it('scenario 2: with mute on nothing is heard while the events still count', () => {
    const r = run(3);
    r.steps(1308, NONE);
    expect(r.count('crash')).toBe(1);
    const mix = raceMix(r.state(), 0);
    for (const level of [mix.wind, mix.ambience.levels.sunrise]) {
      expect(reportedLevel(level, 80, true)).toBe(0);
    }
  });
});

describe('a watched race (spec 014 FR-002)', () => {
  it('keeps the ambience of the hour and silences everything else', () => {
    const base = createRace(7);
    const state = {
      ...base,
      tick: 6000,
      car: { ...base.car, speed: TOP_SPEED, surface: 'barrier' as const },
    };
    const watched = raceMix(state, 0, true);
    expect([watched.wind, watched.tyres.level, watched.scrape]).toEqual([0, 0, 0]);
    expect(watched.ambience).toEqual(raceMix(state, 0).ambience);
    expect(watched.ambience.levels[watched.ambience.inForce]).toBeGreaterThan(0);
  });
});

describe('the full cue (spec 035 FR-003)', () => {
  it('is found once for a canister passed over with both tanks full, quieter than the collect cue', () => {
    const path = createRoadPath(20);
    const race = createRace(20);
    let state: RaceState = { ...race, nitro: { ...race.nitro!, count: 2 } };
    const found: number[] = [];
    for (let i = 0; i < 600; i++) {
      const next = stepRace(state, { steer: 0, brake: false }, path);
      const events = raceEvents(state, next);
      if (events.canisterFull) found.push(next.tick);
      expect(events.canister).toBe(false);
      state = next;
    }
    // Spec 049 moved it from 367.
    expect(found).toEqual([286]);
    expect(CUE_LEVELS.canisterFull).toBeLessThan(CUE_LEVELS.canister);
  });
});

describe('the radar’s nitro cue (spec 036 FR-002)', () => {
  const race = createRace(9);
  const pass = (reward: number) => ({ tick: 101, roadDay: 2, shown: 110, top: 111, reward });
  const step = (reward: number | null): [RaceState, RaceState] => {
    const before: RaceState = { ...race, tick: 100 };
    const after: RaceState = {
      ...before,
      tick: 101,
      police: { ...before.police, lastPass: reward === null ? null : pass(reward) },
    };
    return [before, after];
  };

  it('is found on the line tick that added a nitro, with the collect cue’s level, and never as a pickup', () => {
    const events = raceEvents(...step(1));
    expect(events.radarNitro).toBe(true);
    expect(events.canister).toBe(false);
    expect(CUE_LEVELS.radarNitro).toBe(CUE_LEVELS.canister);
  });

  it('is not found with full tanks, on an over stretch or on a tick with no line', () => {
    expect(raceEvents(...step(0)).radarNitro).toBe(false);
    expect(raceEvents(...step(null)).radarNitro).toBe(false);
    const [, after] = step(1);
    expect(raceEvents(after, { ...after, tick: 102 }).radarNitro).toBe(false);
  });
});
