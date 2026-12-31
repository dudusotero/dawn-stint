/** Spec 026 FR-007, SC-003: the siren, its level through a pursuit, and the fine's cue. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RACE_SOUND_KEYS, type RaceSoundKey } from '../../src/assets/manifest';
import { CUE_LEVELS, SIREN_FADE_TICKS, SIREN_LEVEL, raceMix } from '../../src/audio/race-mix';
import { SIREN_HIGH, SIREN_LOW, SIREN_RATE, renderSiren } from '../../src/audio/siren';
import { CAMERA_RATE, renderCamera } from '../../src/audio/camera';
import { startDay } from '../../src/core/days';
import { trapOf, type Trap } from '../../src/core/police';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { FakeContext, type FakeGain, type FakeSource } from './fake-audio';
import { raceAt, record, rms, soundDesk } from './recording';

const NONE = { steer: 0, brake: false };
const SIREN = renderSiren();

/** The magnitude of `x[from, from + n)` at `hz`, Hann-windowed, per sample. */
function magnitude(x: Float32Array, from: number, n: number, hz: number): number {
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    const v = x[from + i]! * w;
    const a = (2 * Math.PI * hz * i) / SIREN_RATE;
    re += v * Math.cos(a);
    im -= v * Math.sin(a);
  }
  return Math.hypot(re, im) / n;
}

/** The strongest frequency from `low` to `high` Hz in steps of 0.5 Hz. */
function peak(x: Float32Array, from: number, n: number, low: number, high: number): number {
  let best = low;
  let most = -1;
  for (let hz = low; hz <= high; hz += 0.5) {
    const m = magnitude(x, from, n, hz);
    if (m > most) {
      most = m;
      best = hz;
    }
  }
  return best;
}

describe('the siren as made (SC-003)', () => {
  it('is one second at 44.1 kHz', () => {
    expect(SIREN_RATE).toBe(44100);
    expect(SIREN).toHaveLength(44100);
  });

  it('has 740 Hz in its first half and 990 Hz in its second, with their 3rd and 5th harmonics', () => {
    const n = Math.round(0.4 * SIREN_RATE);
    const halves = [
      { from: Math.round(0.05 * SIREN_RATE), hz: SIREN_LOW },
      { from: Math.round(0.55 * SIREN_RATE), hz: SIREN_HIGH },
    ];
    expect(SIREN_LOW).toBe(740);
    expect(SIREN_HIGH).toBe(990);
    for (const { from, hz } of halves) {
      expect(Math.abs(peak(SIREN, from, n, 600, 1100) - hz)).toBeLessThanOrEqual(5);
      const fundamental = magnitude(SIREN, from, n, hz);
      // Odd harmonics present; an even one (which the sine, its odd harmonics and tanh never make)
      // far below them.
      const even = magnitude(SIREN, from, n, 2 * hz);
      for (const k of [3, 5]) {
        const harmonic = magnitude(SIREN, from, n, k * hz);
        expect(harmonic / fundamental).toBeGreaterThan(0.02);
        expect(harmonic).toBeGreaterThan(10 * even);
      }
    }
  });

  it('loops with no step at the loop point larger than the largest inside it', () => {
    let largest = 0;
    for (let i = 1; i < SIREN.length; i++)
      largest = Math.max(largest, Math.abs(SIREN[i]! - SIREN[i - 1]!));
    expect(Math.abs(SIREN[0]! - SIREN.at(-1)!)).toBeLessThanOrEqual(largest);
  });

  it('is at least as loud alone at its level as the engine alone at top speed, at the lowest such step of 0.05', () => {
    const states = Array.from({ length: 241 }, (_, k) => raceAt(k, 40));
    const { engine } = record(states);
    const engineLoudness = rms(engine, 2, 4);
    const sirenLoudness = rms(SIREN, 0, 1);
    expect(SIREN_LEVEL * sirenLoudness).toBeGreaterThanOrEqual(engineLoudness);
    expect((SIREN_LEVEL - 0.05) * sirenLoudness).toBeLessThan(engineLoudness);
  });
});

/** The sound a source plays, by its buffer: the made ones in the keys' order, then the engine's. */
const MADE = RACE_SOUND_KEYS.filter((key) => key !== 'sound.engine');
const keyOf = (context: FakeContext, source: FakeSource): RaceSoundKey =>
  MADE[context.buffers.indexOf(source.buffer!)] ?? 'sound.engine';

function sirenGain(context: FakeContext): FakeGain {
  const source = context.sources.find(
    (s) => s.loop && !s.stopped && keyOf(context, s) === 'sound.siren',
  );
  if (!source) throw new Error('no siren');
  return source.target as FakeGain;
}

beforeEach(() => {
  FakeContext.all = [];
  vi.stubGlobal('AudioContext', FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

describe('the siren through a pursuit (SC-003)', () => {
  it('plays on seed 450 from tick 289 to 1189, fades by 1309, and is 0 muted (spec 049 moved it from seed 10, 1235 to 2135; spec 048 from seed 55, 445 to 1345)', () => {
    const { context, audio } = soundDesk();
    const path = createRoadPath(450);
    let race = createRace(450, { path });
    audio.begin(race);
    audio.frame(0);
    const levels = new Map<number, number>();
    while (race.tick < 1354) {
      const before = race;
      race = stepRace(race, NONE, path);
      audio.tick(before, race);
      audio.frame(0);
      const view = audio.view(true, 100, false)!;
      levels.set(race.tick, view.siren.level);
      expect(sirenGain(context).gain.value).toBeCloseTo(raceMix(race, 0).siren, 6);
      if (race.tick === 754)
        expect(audio.view(true, 100, true)!.siren).toEqual({ playing: false, level: 0 });
    }
    expect(levels.get(288)).toBe(0);
    // It rises evenly over the first 60 ticks (spec 028 FR-002), then plays at full.
    expect(levels.get(289)).toBeCloseTo(SIREN_LEVEL / 60, 6);
    for (let tick = 290; tick < 289 + 59; tick++)
      expect(levels.get(tick)!).toBeGreaterThan(levels.get(tick - 1)!);
    for (let tick = 289 + 59; tick <= 1189; tick++)
      expect(levels.get(tick)).toBeCloseTo(SIREN_LEVEL, 6);
    expect(levels.get(1189 + SIREN_FADE_TICKS / 2)).toBeCloseTo(SIREN_LEVEL / 2, 6);
    for (let tick = 1190; tick < 1309; tick++)
      expect(levels.get(tick)!).toBeLessThan(levels.get(tick - 1)!);
    expect(levels.get(1309)).toBe(0);
  });

  it('falls silent during a pause and while watching, and is 0 on an ended race', () => {
    const { context, audio } = soundDesk();
    // Seed 450's pursuit from 289 (spec 049 moved it from seed 10's from 1235).
    const path = createRoadPath(450);
    let race = createRace(450, { path });
    audio.begin(race);
    while (race.tick < 364) {
      const before = race;
      race = stepRace(race, NONE, path);
      audio.tick(before, race);
    }
    audio.frame(0);
    expect(sirenGain(context).gain.value).toBeGreaterThan(0);
    audio.hold(false);
    expect(audio.view(true, 100, false)!.siren).toEqual({ playing: false, level: 0 });
    expect(
      context.sources
        .filter((s) => keyOf(context, s) === 'sound.siren' && s.loop && !s.stopped)
        .every((s) => (s.target as FakeGain).gain.value === 0),
    ).toBe(true);
    audio.begin(race);
    audio.frame(0);
    expect(audio.view(true, 100, false)!.siren.level).toBeCloseTo(SIREN_LEVEL, 6);
    audio.watch(race);
    audio.frame(0);
    expect(audio.view(true, 100, false)!.siren.level).toBe(0);
    expect(raceMix(race, 0, true).siren).toBe(0);
    expect(
      raceMix(
        {
          ...race,
          result: { days: 0, distance: 1, overtakes: 0, endTick: 364, reason: 'busted' },
        },
        0,
      ).siren,
    ).toBe(0);
  });

  it('plays the crash cue once on the busting crash, and no siren after it (seed 55, busted at 999; spec 049 moved it from seed 27 at 2578, spec 048 from seed 121)', () => {
    const { context, audio } = soundDesk();
    const path = createRoadPath(55);
    let race = createRace(55, { path });
    audio.begin(race);
    while (race.tick < 999) {
      const before = race;
      race = stepRace(race, NONE, path);
      audio.tick(before, race);
      audio.frame(0);
    }
    expect(race.result?.reason).toBe('busted');
    const view = audio.view(true, 100, false)!;
    expect(view.events.crash).toBe(2);
    expect(view.played.crash).toBe(2);
    expect(view.siren.level).toBe(0);
    // The car with no key also drives over a canister on the way (spec 033); its cue is not a crash's.
    const cues = context.sources
      .filter((s) => !s.loop)
      .map((s) => keyOf(context, s))
      .filter((key) => key !== 'sound.canister');
    expect(cues).toEqual(['sound.crash', 'sound.crash']);
  });
});

describe('the arrest scene winds the sounds down (spec 028 FR-005, SC-003)', () => {
  it('seed 55 (spec 049 moved it from seed 27, spec 048 from seed 121): the siren from its level at the bust to 0 by scene tick 90, engine, wind and tyres by 120, the ambience on', () => {
    const { audio } = soundDesk();
    const path = createRoadPath(55);
    let race = createRace(55, { path });
    audio.begin(race);
    while (race.result === null) {
      const before = race;
      race = stepRace(race, NONE, path);
      audio.tick(before, race);
    }
    expect([race.tick, race.result.reason]).toEqual([999, 'busted']);
    const at = (k: number | null) => {
      audio.scene(k === null ? null : { k, stop: 120 });
      audio.frame(0);
      return audio.view(true, 100, false)!;
    };
    const k0 = at(0);
    expect(k0.siren.level).toBeCloseTo(SIREN_LEVEL, 6);
    expect(k0.wind.level).toBeGreaterThan(0);
    expect(at(45).siren.level).toBeCloseTo(SIREN_LEVEL / 2, 6);
    expect(at(90).siren.level).toBe(0);
    const k120 = at(120);
    expect([k120.engine.level, k120.wind.level, k120.tyres.level]).toEqual([0, 0, 0]);
    const ambience = Object.values(k120.ambience).filter((v) => typeof v === 'object');
    expect(ambience.some((v) => (v as { level: number }).level > 0)).toBe(true);
    // Outside a scene an ended race is silent, as before.
    expect(at(null).siren.level).toBe(0);
  });
});

describe('the fine cue (FR-007; spec 031 FR-004: the camera sound)', () => {
  it('is a short sound made in code, at most 0.7 s', () => {
    const cue = renderCamera();
    expect(cue.length / CAMERA_RATE).toBeLessThanOrEqual(0.7);
    expect(rmsOf(cue)).toBeGreaterThan(0.03);
    expect(CUE_LEVELS.fine).toBeGreaterThan(0);
  });

  it('plays once for each fine', () => {
    const { context, audio } = soundDesk();
    const trap = trapOf(5, 2) as Trap;
    const path = createRoadPath(5);
    const start = createRace(5, { path, startDay: 2 });
    // Two drives past the trap on the left shoulder at top speed: only the first is fined.
    const placed = (tick: number): RaceState => ({
      ...start,
      tick,
      car: { ...start.car, distance: trap.place - 1, offset: 6.5, speed: 40 },
      day: { ...startDay(2, 60), left: 20 },
    });
    let race = placed(start.tick + 600);
    audio.begin(race);
    audio.frame(0);
    for (let i = 0; i < 120; i++) {
      const before = race;
      race = stepRace(race, NONE, path);
      audio.tick(before, race);
      audio.frame(0);
    }
    expect(race.police.fines).toBe(1);
    const view = audio.view(true, 100, false)!;
    expect(view.events.fine).toBe(1);
    expect(view.played.fine).toBe(1);
    expect(context.sources.filter((s) => !s.loop).map((s) => keyOf(context, s))).toEqual([
      'sound.fine',
    ]);
  });
});

function rmsOf(x: Float32Array): number {
  let sum = 0;
  for (const v of x) sum += v * v;
  return Math.sqrt(sum / x.length);
}
