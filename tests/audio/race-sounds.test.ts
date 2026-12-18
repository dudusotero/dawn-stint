import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RACE_SOUND_KEYS, SOUNDS, type RaceSoundKey } from '../../src/assets/manifest';
import { createAudio } from '../../src/audio/audio';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';

/** A value as last set, whatever way it was scheduled. */
class FakeParam {
  value = 1;
  cancelScheduledValues() {}
  setValueAtTime(value: number) {
    this.value = value;
  }
  setTargetAtTime(value: number) {
    this.value = value;
  }
}

class FakeNode {
  target: unknown = null;
  connect(target: unknown) {
    this.target = target;
  }
  disconnect() {
    this.target = null;
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  playbackRate = new FakeParam();
  started = 0;
  stopped = false;
  start() {
    this.started += 1;
  }
  stop() {
    this.stopped = true;
  }
}

/** The browser's audio: suspended until `resume()`, counting every source it is asked to play. */
class FakeContext {
  static all: FakeContext[] = [];
  state = 'suspended';
  currentTime = 0;
  destination = new FakeNode();
  buffers: unknown[] = [];
  sources: FakeSource[] = [];
  constructor() {
    FakeContext.all.push(this);
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  createGain() {
    return new FakeGain();
  }
  createAnalyser() {
    return Object.assign(new FakeNode(), { fftSize: 0, getFloatTimeDomainData: () => {} });
  }
  createBuffer(_channels: number, length: number) {
    const samples = new Float32Array(length);
    const buffer = { getChannelData: () => samples };
    this.buffers.push(buffer);
    return buffer;
  }
  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  /** The race sound a source plays: the buffers are made in the keys' order. */
  keyOf(source: FakeSource): RaceSoundKey {
    return RACE_SOUND_KEYS[this.buffers.indexOf(source.buffer)]!;
  }
}

const LOOPS = RACE_SOUND_KEYS.filter(
  (key) => !['sound.crash', 'sound.target', 'sound.dayTurn'].includes(key),
);
const NONE: InputCommand = { steer: 0, brake: false };
/** With no input: crashes at ticks 1125 and 1333, the target of 3 met at 4956 (the spec's SC-002). */
const SEED = 41;

/** A page on a race, making the same audio calls on every tick and frame as `src/main.ts`. */
function openPage({ muted = false } = {}) {
  const audio = createAudio({
    volume: 100,
    muted,
    sounds: { ...SOUNDS, 'sound.theme': { kind: 'audio', url: null } },
  });
  const path = createRoadPath(SEED);
  const newRace = (): RaceState => createRace(SEED, { path, target: 3 });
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
    /** A frame with no race on it: the lobby, the countdown or the standings. */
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
    /** The looping sounds that are on, one entry per copy. */
    loops: () =>
      FakeContext.all.flatMap((c) =>
        c.sources.filter((s) => s.loop && s.started === 1 && !s.stopped).map((s) => c.keyOf(s)),
      ),
    /** The looping sounds whose gain is above 0, with it. */
    heard: () =>
      Object.fromEntries(
        FakeContext.all.flatMap((c) =>
          c.sources
            .filter((s) => s.loop && !s.stopped && (s.target as FakeGain).gain.value > 0)
            .map((s) => [c.keyOf(s), (s.target as FakeGain).gain.value]),
        ),
      ),
    engineRate: () =>
      FakeContext.all.flatMap((c) => c.sources.filter((s) => c.keyOf(s) === 'sound.engine')).at(-1)
        ?.playbackRate.value,
    cues: () =>
      FakeContext.all.flatMap((c) => c.sources.filter((s) => !s.loop).map((s) => c.keyOf(s))),
  };
}

type Page = ReturnType<typeof openPage>;

/** The driver's sounds at the race's current tick, in daylight: reported and on their way out. */
function expectDriverSounds(page: Page): void {
  const { speed } = page.race().car;
  const sounds = page.sounds()!;
  expect(speed).toBeGreaterThan(5);
  expect(sounds).toMatchObject({ on: true, tick: page.race().tick });
  expect(sounds.engine.playing).toBe(true);
  expect(sounds.engine.pitch).toBeCloseTo(1 + speed / 40, 10);
  expect(sounds.engine.level).toBeCloseTo(0.25 + (0.25 * speed) / 40, 10);
  expect(sounds.wind.playing).toBe(true);
  expect(page.engineRate()).toBeCloseTo(1 + speed / 40, 3);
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
    page.runTo(1400);
    expect(page.race().crash.last?.tick).toBe(1333);
    page.press();
    page.runTo(1401);
    for (let i = 0; i < 3; i++) {
      page.press();
      page.runTo(page.race().tick + 20);
    }
    expect(page.loops()).toEqual(LOOPS);
    expect(page.started()).toBe(LOOPS.length);
    expect(page.sounds()).toMatchObject({ events: { crash: 0 }, played: { crash: 0 } });
    page.runTo(5000);
    expect(page.cues()).toEqual(['sound.target']);
    expect(page.sounds()).toMatchObject({
      events: { crash: 0, target: 1 },
      played: { crash: 0, target: 1 },
      lastEvent: { kind: 'target', tick: 4956 },
    });
    expect(page.started()).toBe(LOOPS.length + 1);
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
    expect(page.sounds()).toMatchObject({ on: true, tick: 0, engine: { playing: true, pitch: 1 } });
    page.runTo(1400);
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
  it('US3-2: falls silent with a cue under way, then goes on with its counts and its pitch', () => {
    const page = openPage();
    page.press();
    page.frame();
    page.runTo(1126);
    expect(page.cues()).toEqual(['sound.crash']);
    const cueGain = FakeContext.all[0]!.sources.find((s) => !s.loop)!.target as FakeGain;
    expect(cueGain.gain.value).toBeGreaterThan(0);

    for (let i = 0; i < 3; i++) page.hold();
    expect(page.loops()).toEqual([]);
    expect(cueGain.gain.value).toBe(0);
    const silent = { playing: false, level: 0 };
    expect(page.sounds()).toMatchObject({ on: false, engine: silent, wind: silent });

    page.frame();
    expectDriverSounds(page);
    expect(cueGain.gain.value).toBeGreaterThan(0);
    expect(page.cues()).toEqual(['sound.crash']);
    expect(page.sounds()).toMatchObject({ events: { crash: 1 }, played: { crash: 1 } });
    // The loops still fading out when the race goes on are cut: never two engines.
    expect(FakeContext.all[0]!.sources.filter((s) => s.loop && s.target !== null)).toHaveLength(
      LOOPS.length,
    );
    page.runTo(1400);
    expect(page.sounds()).toMatchObject({ events: { crash: 2 }, played: { crash: 2 } });
  });

  it('starts the next race’s counts again after one given up', () => {
    const page = openPage();
    page.press();
    page.frame();
    page.runTo(1126);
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
    page.comeBack(2500);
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
    page.comeBack(2500);
    page.press();
    page.runTo(2501);
    expect(page.cues()).toEqual([]);
    expect(page.sounds()).toMatchObject({ events: { crash: 2 }, played: { crash: 0 } });
    page.runTo(5000);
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
    page.runTo(1400);
    expect(page.sounds()).toMatchObject({ events: { crash: 2 }, played: { crash: 2 } });
    page.hide();
    page.hiddenRematch();
    page.comeBack(1200);
    page.press();
    page.frame();
    expectDriverSounds(page);
    expect(page.sounds()).toMatchObject({
      events: { crash: 1, target: 0, dayTurn: 0 },
      played: { crash: 0, target: 0, dayTurn: 0 },
      lastEvent: { kind: 'crash', tick: 1125 },
    });
  });
});
