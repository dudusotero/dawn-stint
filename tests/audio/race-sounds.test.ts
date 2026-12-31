import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RACE_SOUND_KEYS, SOUNDS, type RaceSoundKey } from '../../src/assets/manifest';
import { createAudio } from '../../src/audio/audio';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { FakeContext, type FakeGain, type FakeSource } from './fake-audio';

/** The sounds `synth.ts` makes: their buffers are made first, in the keys' order. */
const SYNTH_KEYS = RACE_SOUND_KEYS.filter((key) => key !== 'sound.engine');
/** The race sound a source plays: what comes after the synth's buffers is the engine's. */
const keyOf = (context: FakeContext, source: FakeSource): RaceSoundKey =>
  SYNTH_KEYS[context.buffers.indexOf(source.buffer!)] ?? 'sound.engine';

const LOOPS = RACE_SOUND_KEYS.filter(
  (key) =>
    ![
      'sound.crash',
      'sound.target',
      'sound.dayTurn',
      'sound.fine',
      'sound.canister',
      'sound.canisterFull',
      'sound.closePass',
    ].includes(key),
);
/** The engine is a set of 8 loops and the flutter that plays them. */
const ENGINE_SOURCES = 9;
const STARTED = LOOPS.length - 1 + ENGINE_SOURCES;
const NONE: InputCommand = { steer: 0, brake: false };
/**
 * With no input: crashes at ticks 884 and 1426, the target of 4 met at 1683, back on the barrier at
 * 1827 (the spec's SC-002). Seed 74 (crashes at 1215 and 1465, target 2 at 1703) until spec 049's rolling
 * start; seed 41 (crashes at 1125 and 1333, target 3 at 4956) until spec 048's steering and shoulder
 * moved its crashes.
 */
const SEED = 17853;
const TARGET = 4;

/** A page on a race, making the same audio calls on every tick and frame as `src/main.ts`. */
function openPage({ muted = false } = {}) {
  const audio = createAudio({
    volume: 100,
    muted,
    engine: 'engine.four',
    later: (task) => task(),
    sounds: { ...SOUNDS, 'sound.theme': { kind: 'audio', url: null } },
  });
  const path = createRoadPath(SEED);
  const newRace = (): RaceState => createRace(SEED, { path, target: TARGET });
  let race = newRace();
  let watching = false;
  const frame = () => {
    audio.raceBegin(race);
    if (watching) audio.raceWatch(race);
    audio.raceFrame(0);
  };
  const sources = () => FakeContext.all.flatMap((c) => c.sources);
  return {
    press: () => audio.unlock(),
    frame,
    /** Runs the race up to `tick`, a frame after every tick. */
    runTo(tick: number) {
      while (race.tick < tick) {
        const before = race;
        race = stepRace(race, NONE, path);
        audio.raceTick(before, race);
        frame();
      }
    },
    watch() {
      watching = true;
    },
    /** A frame with no race on it: the lobby or the standings. */
    noRace: () => audio.raceStop(),
    /** A frame on the pause screen (spec 017). */
    hold: () => audio.raceHold(false),
    rematch() {
      race = newRace();
      watching = false;
    },
    /** The page is hidden: no frame from now on. */
    hide: () => audio.suspendForHidden(),
    /** An online race set up while the page is hidden, with no frame since the one before. */
    hiddenRematch() {
      audio.raceStop();
      race = newRace();
      watching = false;
    },
    /** Shown again at `tick`: a frame at the race's first tick, then every tick missed in one go. */
    comeBack(tick: number) {
      frame();
      while (race.tick < tick) {
        const before = race;
        race = stepRace(race, NONE, path);
        audio.raceTick(before, race);
      }
      frame();
    },
    context: () => audio.state().context,
    race: () => race,
    sounds: () => audio.state().race,
    started: () => sources().length,
    /** The looping sounds that are on, one entry per copy; the engine's set of sources is one. */
    loops: () =>
      FakeContext.all.flatMap((c) => {
        const keys = c.sources
          .filter((s) => s.loop && s.started === 1 && !s.stopped)
          .map((s) => keyOf(c, s));
        const engines = keys.filter((key) => key === 'sound.engine').length / ENGINE_SOURCES;
        const others = keys.filter((key) => key !== 'sound.engine');
        return [...Array<RaceSoundKey>(engines).fill('sound.engine'), ...others];
      }),
    /** The looping sounds whose gain is above 0, with it; the engine's is the one its loops share. */
    heard: () => {
      const levels = FakeContext.all.flatMap((c) => {
        const sounds = c.sources.filter((s) => s.loop && !s.stopped);
        const lastEngine = sounds.filter((s) => keyOf(c, s) === 'sound.engine').at(-1);
        return sounds.flatMap((s) => {
          const key = keyOf(c, s);
          const own = s.target as FakeGain;
          // The last of the engine's set is a loop, whose own gain leads to the engine's.
          const gain = key === 'sound.engine' ? (own.target as FakeGain) : own;
          return key === 'sound.engine' && s !== lastEngine
            ? []
            : [[key, gain.gain.value] as const];
        });
      });
      return Object.fromEntries(levels.filter(([, level]) => level > 0));
    },
    cues: () =>
      FakeContext.all.flatMap((c) => c.sources.filter((s) => !s.loop).map((s) => keyOf(c, s))),
  };
}

type Page = ReturnType<typeof openPage>;

/** Spec 020's rule for a race that cannot be stepped. */
function expectEngineFits(engine: { gear: number; revs: number }, speed: number): void {
  const gears = [
    { low: 0, high: 12, revs: 440 },
    { low: 8, high: 22, revs: 245 },
    { low: 18, high: 33, revs: 160 },
    { low: 29, high: 40, revs: 98 },
  ];
  const gear = gears[engine.gear - 1]!;
  expect(speed).toBeGreaterThanOrEqual(gear.low);
  expect(speed).toBeLessThanOrEqual(gear.high);
  expect(Math.abs(engine.revs - speed * gear.revs)).toBeLessThan(400);
}

/** The driver's sounds at the race's current tick, in daylight: reported and on their way out. */
function expectDriverSounds(page: Page): void {
  const { speed } = page.race().car;
  const sounds = page.sounds()!;
  expect(speed).toBeGreaterThan(5);
  expect(sounds).toMatchObject({ on: true, tick: page.race().tick });
  expect(sounds.engine.playing).toBe(true);
  expectEngineFits(sounds.engine, speed);
  expect(sounds.engine.level).toBeGreaterThan(0.16);
  expect(sounds.wind.playing).toBe(true);
  expect(page.heard()).toMatchObject({
    'sound.engine': expect.closeTo(sounds.engine.level, 3) as number,
    'sound.wind': expect.closeTo(sounds.wind.level, 3) as number,
  });
  expect(page.loops()).toEqual(LOOPS);
}

beforeEach(() => {
  FakeContext.all = [];
  vi.stubGlobal('AudioContext', FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

describe('spec 016, US1: the driver hears the race again', () => {
  it('US1-1: is silent until the first press, then plays the sounds of that moment', () => {
    const page = openPage();
    page.runTo(1500);
    expect(FakeContext.all).toHaveLength(0);
    expect(page.sounds()).toBeNull();
    page.press();
    page.runTo(1501);
    expectDriverSounds(page);
    const { ambience } = page.sounds()!;
    expect(ambience.inForce).toBe('daylight');
    expect(ambience.daylight).toEqual({ playing: true, level: 0.2 });
    expect(ambience.sunrise.playing || ambience.dusk.playing || ambience.night.playing).toBe(false);
  });

  it('US1-2: never plays a crash from before the press, and the next event once after more presses', () => {
    const page = openPage();
    page.runTo(1500);
    expect(page.race().crash.last?.tick).toBe(1426);
    page.press();
    page.runTo(1501);
    for (let i = 0; i < 3; i++) {
      page.press();
      page.runTo(page.race().tick + 20);
    }
    expect(page.loops()).toEqual(LOOPS);
    expect(page.started()).toBe(STARTED);
    expect(page.sounds()).toMatchObject({ events: { crash: 0 }, played: { crash: 0 } });
    page.runTo(1800);
    expect(page.cues()).toEqual(['sound.target']);
    expect(page.sounds()).toMatchObject({
      events: { crash: 0, target: 1 },
      played: { crash: 0, target: 1 },
      lastEvent: { kind: 'target', tick: 1683 },
    });
    expect(page.started()).toBe(STARTED + 1);
  });

  it('US1-3: plays them too on a page open since the lobby whose first press comes in the race', () => {
    const page = openPage();
    page.noRace();
    page.runTo(120);
    expect(FakeContext.all).toHaveLength(0);
    page.press();
    page.runTo(121);
    expectDriverSounds(page);
    expect(page.sounds()!.ambience.sunrise).toEqual({ playing: true, level: 0.2 });
  });

  it('starts at the first tick of a race begun after the first press, as before', () => {
    const page = openPage();
    page.press();
    page.noRace();
    expect(page.started()).toBe(0);
    page.frame();
    expect(page.loops()).toEqual(LOOPS);
    expect(page.sounds()).toMatchObject({
      on: true,
      tick: 0,
      // Settled at the rolling start's 30 m/s (spec 049; gear 1, 850 revs and a load of 0.22 at rest before).
      engine: { playing: true, gear: 4, revs: 2940, load: 0.5 },
    });
    page.runTo(1500);
    expect(page.sounds()).toMatchObject({ events: { crash: 2 }, played: { crash: 2 } });
    expect(page.loops()).toEqual(LOOPS);
  });

  it('brings nothing audible with mute on', () => {
    const page = openPage({ muted: true });
    page.runTo(1500);
    page.press();
    page.runTo(1501);
    const { on, engine, wind, tyres, scrape, ambience } = page.sounds()!;
    expect(on).toBe(true);
    const { sunrise, daylight, dusk, night } = ambience;
    for (const voice of [engine, wind, tyres, scrape, sunrise, daylight, dusk, night]) {
      expect(voice).toMatchObject({ playing: false, level: 0 });
    }
  });
});

describe('spec 016, US2: the watcher hears the hour again', () => {
  it('US2-1: plays the ambience of the hour alone', () => {
    const page = openPage();
    page.watch();
    page.runTo(1500);
    expect(FakeContext.all).toHaveLength(0);
    page.press();
    page.runTo(1501);
    expect(page.heard()).toEqual({ 'sound.ambience.daylight': 0.2 });
    const silent = { playing: false, level: 0 };
    expect(page.sounds()).toMatchObject({
      on: true,
      engine: silent,
      wind: silent,
      tyres: silent,
      scrape: silent,
      ambience: { inForce: 'daylight', daylight: { playing: true, level: 0.2 } },
    });
  });

  it.each(['driver', 'watcher'])('US2-2: stops at the end and starts the rematch, a %s', (who) => {
    const page = openPage();
    if (who === 'watcher') page.watch();
    page.runTo(1500);
    page.press();
    page.runTo(1501);
    expect(page.loops()).toEqual(LOOPS);
    page.noRace();
    expect(page.loops()).toEqual([]);
    expect(page.sounds()!.on).toBe(false);
    page.rematch();
    page.frame();
    expect(page.loops()).toEqual(LOOPS);
    expect(page.sounds()).toMatchObject({ on: true, tick: 0, engine: { playing: true } });
    expect(page.sounds()!.ambience.sunrise.playing).toBe(true);
  });
});

describe('spec 017: a paused race', () => {
  it('US3-2: falls silent with a cue under way, then goes on with its counts and its engine', () => {
    const page = openPage();
    page.press();
    page.frame();
    page.runTo(890);
    expect(page.cues()).toEqual(['sound.crash']);
    const cueGain = FakeContext.all[0]!.sources.find((s) => !s.loop)!.target as FakeGain;
    expect(cueGain.gain.value).toBeGreaterThan(0);

    const { gear, revs, load } = page.sounds()!.engine;
    for (let i = 0; i < 3; i++) page.hold();
    expect(page.loops()).toEqual([]);
    expect(cueGain.gain.value).toBe(0);
    const silent = { playing: false, level: 0 };
    expect(page.sounds()).toMatchObject({ on: false, engine: silent, wind: silent });

    page.frame();
    expectDriverSounds(page);
    expect(page.sounds()!.engine).toMatchObject({ gear, revs, load });
    expect(cueGain.gain.value).toBeGreaterThan(0);
    expect(page.cues()).toEqual(['sound.crash']);
    expect(page.sounds()).toMatchObject({ events: { crash: 1 }, played: { crash: 1 } });
    // The loops still fading out when the race goes on are cut: never two engines.
    expect(FakeContext.all[0]!.sources.filter((s) => s.loop && s.target !== null)).toHaveLength(
      STARTED,
    );
    page.runTo(1500);
    expect(page.sounds()).toMatchObject({ events: { crash: 2 }, played: { crash: 2 } });
  });

  it('starts the next race’s counts again after one given up', () => {
    const page = openPage();
    page.press();
    page.frame();
    page.runTo(890);
    page.hold();
    page.noRace();
    page.rematch();
    page.frame();
    expect(page.sounds()).toMatchObject({ on: true, tick: 0, events: { crash: 0 } });
  });
});

describe('spec 019: a rematch begun while the page is hidden', () => {
  it('US1-1: is silent until the press, then plays the watcher’s own car, one copy of each sound', () => {
    const page = openPage();
    page.press();
    page.watch();
    page.runTo(1500);
    expect(page.heard()).toEqual({ 'sound.ambience.daylight': 0.2 });
    page.hide();
    page.hiddenRematch();
    page.comeBack(1900);
    expect(page.context()).toBe('suspended');
    expect(page.sounds()).toMatchObject({
      engine: { playing: false },
      wind: { playing: false },
      scrape: { playing: false },
      ambience: { daylight: { playing: false } },
    });
    page.press();
    page.frame();
    expectDriverSounds(page);
    const { scrape, ambience } = page.sounds()!;
    expect(scrape.playing).toBe(true);
    expect(ambience).toMatchObject({
      inForce: 'daylight',
      daylight: { playing: true, level: 0.2 },
    });
    for (let i = 0; i < 3; i++) {
      page.press();
      page.frame();
    }
    expect(page.loops()).toEqual(LOOPS);
  });

  it('US1-2: counts the crashes from before the press without playing them, and the next event once', () => {
    const page = openPage();
    page.press();
    page.watch();
    page.runTo(1500);
    page.hide();
    page.hiddenRematch();
    page.comeBack(1600);
    page.press();
    page.runTo(1601);
    expect(page.cues()).toEqual([]);
    expect(page.sounds()).toMatchObject({ events: { crash: 2 }, played: { crash: 0 } });
    page.runTo(1800);
    expect(page.cues()).toEqual(['sound.target']);
    expect(page.sounds()).toMatchObject({
      events: { crash: 2, target: 1 },
      played: { crash: 0, target: 1 },
    });
  });

  it('US1-3: gives a player who was driving the rematch’s sounds and its events alone', () => {
    const page = openPage();
    page.press();
    page.frame();
    page.runTo(1500);
    expect(page.sounds()).toMatchObject({ events: { crash: 2 }, played: { crash: 2 } });
    page.hide();
    page.hiddenRematch();
    page.comeBack(1300);
    page.press();
    page.frame();
    expectDriverSounds(page);
    expect(page.sounds()).toMatchObject({
      events: { crash: 1, target: 0, dayTurn: 0 },
      played: { crash: 0, target: 0, dayTurn: 0 },
      lastEvent: { kind: 'crash', tick: 884 },
    });
  });
});
