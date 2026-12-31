/**
 * The close pass's own sound (spec 052 FR-002, FR-003, SC-002), on the stand-in for Web Audio: its
 * steps, its loudness against the collect cue, the guard under full scale, the delayed collect cue,
 * the siren, the volume, the mute and watching. It replaces spec 039's swell of the wind.
 */
import { describe, expect, it } from 'vitest';
import type { EngineKey } from '../../src/assets/manifest';
import {
  CLOSE_GAIN,
  CLOSE_RATE,
  CLOSE_SEEDS,
  renderCloseStep,
} from '../../src/audio/close-sound';
import {
  COLLECT_DELAY_TICKS,
  CUE_LEVELS,
  SIREN_LEVEL,
  WIND_FULL,
  raceEvents,
  raceMix,
} from '../../src/audio/race-mix';
import { renderSiren } from '../../src/audio/siren';
import { SYNTH_RATE, renderSound } from '../../src/audio/synth';
import { CHAIN_STEPS } from '../../src/core/close-chain';
import { createClose, type CloseState } from '../../src/core/close-passes';
import { createNitro } from '../../src/core/nitro';
import type { RaceState } from '../../src/core/race';
import { RATE, dB, raceAt, record, rms, rmsA, soundDesk } from './recording';

const ENGINES: readonly EngineKey[] = ['engine.four', 'engine.eight', 'engine.six'];
const PASS_TICK = 120;
const DT = 1 / 60;

/** A close state with a chain of `length` whose last link is `tick`. */
function chained(length: number, tick: number, nitros = 0): CloseState {
  return {
    ...createClose(),
    passes: length,
    nitros,
    last: { tick, vehicleId: 7, side: 'right', lit: 1 },
    chain: { length, last: tick },
  };
}

type Kind = 'plain' | 'pass' | 'canister';

/** At top speed on a dry road with no nitro; a close pass or a canister on `PASS_TICK`. */
function stateAt(k: number, kind: Kind): RaceState {
  const base = { ...raceAt(k, 40), close: createClose(), nitro: createNitro() };
  if (k < PASS_TICK || kind === 'plain') return base;
  if (kind === 'pass') return { ...base, close: chained(1, PASS_TICK) };
  return { ...base, nitro: { ...createNitro(), lastTaken: 3 } };
}

function peak(x: ArrayLike<number>): number {
  let most = 0;
  for (let i = 0; i < x.length; i++) most = Math.max(most, Math.abs(x[i]!));
  return most;
}

/** `x` at `from` Hz resampled to the context's rate, as the stand-in's sources play it. */
function resample(x: Float32Array, from: number): Float32Array {
  const step = from / RATE;
  const out = new Float32Array(Math.floor((x.length - 1) / step));
  for (let i = 0; i < out.length; i++) {
    const p = i * step;
    const a = Math.floor(p);
    out[i] = x[a]! + (x[a + 1]! - x[a]!) * (p - a);
  }
  return out;
}

/** The magnitude of `x`'s component at `hz` from `from` to `to` s (a Hann-windowed Goertzel). */
function magnitude(x: Float32Array, rate: number, hz: number, from: number, to: number): number {
  const a = Math.round(from * rate);
  const n = Math.round((to - from) * rate);
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    const v = x[a + i]! * w;
    re += v * Math.cos((2 * Math.PI * hz * i) / rate);
    im -= v * Math.sin((2 * Math.PI * hz * i) / rate);
  }
  return Math.hypot(re, im);
}

describe('the steps (FR-001, FR-002)', () => {
  it('each link 1 to 12 plays its step: 0, 2, 4, 7, 9, then 9', () => {
    const { audio } = soundDesk();
    let before = stateAt(0, 'plain');
    audio.begin(before);
    const steps: number[] = [];
    for (let link = 1; link <= 12; link++) {
      const tick = link * 30;
      const after = { ...raceAt(tick, 40), close: chained(link, tick), nitro: createNitro() };
      audio.tick(before, after);
      audio.frame(0);
      steps.push(audio.view(true, 100, false)!.closeSound.last!.step);
      expect(audio.view(true, 100, false)!.closeSound.last!.chain).toBe(link);
      before = after;
    }
    expect(steps).toEqual([0, 2, 4, 7, 9, 9, 9, 9, 9, 9, 9, 9]);
    expect(audio.view(true, 100, false)!.closeSound.played).toBe(12);
  });

  it('two close passes on one tick play one sound, at the higher link’s step', () => {
    const before = { ...stateAt(0, 'plain'), close: chained(1, 0) };
    const after = { ...raceAt(10, 40), close: chained(3, 10), nitro: createNitro() };
    expect(raceEvents(before, { ...after, close: { ...after.close, passes: 3 } })).toMatchObject({
      closePass: true,
      closeStep: 4,
    });
  });

  it('a close pass on a crash’s tick plays the step of its link', () => {
    const before = { ...stateAt(0, 'plain'), close: chained(3, 0) };
    const close: CloseState = {
      ...chained(4, 10),
      chain: { length: 0, last: null },
      ended: { length: 4, tick: 10, by: 'crash' },
    };
    expect(raceEvents(before, { ...raceAt(10, 40), close, nitro: createNitro() }).closeStep).toBe(
      7,
    );
  });

  it('the crystal’s fundamental is within 1 % of 1 046.5·r Hz at each step', () => {
    for (const step of CHAIN_STEPS) {
      const x = renderCloseStep(step);
      const expected = 1046.5 * Math.pow(2, step / 12);
      let best = 0;
      let at = 0;
      for (let hz = expected * 0.97; hz <= expected * 1.03; hz += expected * 0.001) {
        const m = magnitude(x, CLOSE_RATE, hz, 0.02, 0.4);
        if (m > best) {
          best = m;
          at = hz;
        }
      }
      expect(Math.abs(at / expected - 1)).toBeLessThan(0.01);
    }
  });

  it('each step has its own seed and is rendered raw at its own length', () => {
    expect(Object.keys(CLOSE_SEEDS).map(Number)).toEqual([...CHAIN_STEPS]);
    expect(new Set(Object.values(CLOSE_SEEDS)).size).toBe(CHAIN_STEPS.length);
    expect(renderCloseStep(0).length).toBe(Math.round(0.7 * CLOSE_RATE));
    expect(renderCloseStep(0)).toEqual(renderCloseStep(0));
  });
});

describe('playing it (FR-003)', () => {
  it('plays at a gain of 1, or no lower than 0.9', () => {
    expect(CLOSE_GAIN).toBeLessThanOrEqual(1);
    expect(CLOSE_GAIN).toBeGreaterThanOrEqual(0.9);
    expect(CUE_LEVELS.closePass).toBe(CLOSE_GAIN);
  });

  it('leaves the engine and the wind as they are (no swell, no dip)', () => {
    const plain = raceMix(stateAt(PASS_TICK, 'plain'), 0);
    const pass = raceMix(stateAt(PASS_TICK, 'pass'), 0);
    expect(pass.wind).toBe(plain.wind);
    expect(pass.wind).toBeCloseTo(WIND_FULL, 9);
    const ticks = PASS_TICK + 30;
    const a = record(Array.from({ length: ticks }, (_, k) => stateAt(k, 'plain')));
    const b = record(Array.from({ length: ticks }, (_, k) => stateAt(k, 'pass')));
    expect(b.engine).toEqual(a.engine);
  });

  it.each(ENGINES)(
    'with %s the race rises at least as much as with the collect cue, plain and A-weighted',
    (engine) => {
      const ticks = PASS_TICK + 30;
      const run = (kind: Kind) =>
        record(
          Array.from({ length: ticks }, (_, k) => stateAt(k, kind)),
          { engine },
        ).all;
      const plain = run('plain');
      const pass = run('pass');
      const cue = run('canister');
      const from = PASS_TICK * DT;
      const to = from + 0.25;
      const rise = (x: Float32Array) => dB(rms(x, from, to) / rms(plain, from, to));
      const riseA = (x: Float32Array) => dB(rmsA(x, from, to) / rmsA(plain, from, to));
      expect(rise(pass)).toBeGreaterThanOrEqual(rise(cue));
      expect(riseA(pass)).toBeGreaterThanOrEqual(riseA(cue));
      expect(rise(pass)).toBeGreaterThan(1);
    },
  );

  it('keeps the race under full scale at every step, 700 offsets each, with and without the collect cue', () => {
    const cue = resample(renderSound('sound.canister'), SYNTH_RATE);
    const delay = Math.round(COLLECT_DELAY_TICKS * DT * RATE);
    const sounds = CHAIN_STEPS.map((step) => renderCloseStep(step));
    let worst = 0;
    for (const engine of ENGINES) {
      // The engine and the wind at top speed, 4 s after settling.
      const bed = record(Array.from({ length: 6 * 60 }, (_, k) => raceAt(k, 40)), { engine }).all;
      const start = Math.round(1 * RATE);
      const room = bed.length - start - sounds[0]!.length - delay - cue.length;
      for (const sound of sounds) {
        for (let o = 0; o < 700; o++) {
          const at = start + Math.floor((o * room) / 700);
          for (let i = 0; i < sound.length + delay + cue.length; i++) {
            const s = i < sound.length ? CLOSE_GAIN * sound[i]! : 0;
            const c = i >= delay && i - delay < cue.length ? CUE_LEVELS.closeNitro * cue[i - delay]! : 0;
            const alone = Math.abs(bed[at + i]! + s);
            const both = Math.abs(bed[at + i]! + s + c);
            if (alone > worst) worst = alone;
            if (both > worst) worst = both;
          }
        }
      }
    }
    expect(worst).toBeLessThan(1);
  });

  it('plays the fifth mark’s collect cue at 0.45, 9 race ticks after the close-pass sound', () => {
    expect(COLLECT_DELAY_TICKS).toBe(9);
    expect(CUE_LEVELS.closeNitro).toBe(0.45);
    const { audio } = soundDesk();
    let before: RaceState = { ...stateAt(PASS_TICK - 1, 'plain') };
    audio.begin(before);
    const seen: { tick: number; pass: number; collect: number }[] = [];
    for (let k = PASS_TICK; k <= PASS_TICK + 12; k++) {
      const after = { ...stateAt(k, 'plain'), close: chained(5, PASS_TICK, 1) };
      audio.tick(before, after);
      audio.frame(0);
      const view = audio.view(true, 100, false)!;
      seen.push({ tick: k, pass: view.played.closePass, collect: view.played.closeNitro });
      before = after;
    }
    expect(seen[0]).toEqual({ tick: PASS_TICK, pass: 1, collect: 0 });
    expect(seen[COLLECT_DELAY_TICKS - 1]!.collect).toBe(0);
    expect(seen[COLLECT_DELAY_TICKS]).toEqual({ tick: PASS_TICK + 9, pass: 1, collect: 1 });
    expect(seen[12]!.collect).toBe(1);
    expect(audio.view(true, 100, false)!.events.closeNitro).toBe(1);
  });

  it('holds the collect cue through a pause and cancels it when the race ends', () => {
    const fifth = (k: number) => ({ ...stateAt(k, 'plain'), close: chained(5, PASS_TICK, 1) });
    // Paused 3 ticks after: it plays on the 9th race tick after the resume's begin.
    const held = soundDesk().audio;
    held.begin(stateAt(PASS_TICK - 1, 'plain'));
    held.tick(stateAt(PASS_TICK - 1, 'plain'), fifth(PASS_TICK));
    held.frame(0);
    for (let k = PASS_TICK + 1; k <= PASS_TICK + 3; k++) held.tick(fifth(k - 1), fifth(k));
    held.hold(false);
    held.begin(fifth(PASS_TICK + 3));
    for (let k = PASS_TICK + 4; k <= PASS_TICK + 8; k++) held.tick(fifth(k - 1), fifth(k));
    held.frame(0);
    expect(held.view(true, 100, false)!.played.closeNitro).toBe(0);
    held.tick(fifth(PASS_TICK + 8), fifth(PASS_TICK + 9));
    held.frame(0);
    expect(held.view(true, 100, false)!.played.closeNitro).toBe(1);
    // The race ends 5 ticks after: it never plays.
    const ended = soundDesk().audio;
    ended.begin(stateAt(PASS_TICK - 1, 'plain'));
    ended.tick(stateAt(PASS_TICK - 1, 'plain'), fifth(PASS_TICK));
    const result = {
      days: 0,
      distance: 1,
      overtakes: 0,
      endTick: PASS_TICK + 5,
      reason: 'sunrise' as const,
    };
    for (let k = PASS_TICK + 1; k <= PASS_TICK + 12; k++) {
      const out = (j: number) => (j >= PASS_TICK + 5 ? { ...fifth(j), result } : fifth(j));
      ended.tick(out(k - 1), out(k));
      ended.frame(0);
    }
    expect(ended.view(true, 100, false)!.played.closeNitro).toBe(0);
  });

  it('plays under the siren at full level, at its own level while the siren rises, fades or is silent', () => {
    const siren = renderSiren();
    const sirenRms = rms(
      Float32Array.from(siren, (v) => v * SIREN_LEVEL),
      0,
      0.25,
    );
    for (const step of CHAIN_STEPS) {
      const sound = Float32Array.from(renderCloseStep(step), (v) => v * CLOSE_GAIN);
      expect(sirenRms).toBeGreaterThan(rms(sound, 0, 0.25));
    }
    const levels = [0, 30, 59, 900, 960].map((since) => {
      const { audio } = soundDesk();
      const pursuit = { vehicleId: 9, start: PASS_TICK - since, end: PASS_TICK - since + 900 };
      const at = (k: number, kind: Kind) => {
        const s = stateAt(k, kind);
        return { ...s, police: { ...s.police, pursuit } };
      };
      audio.begin(at(PASS_TICK - 1, 'plain'));
      audio.tick(at(PASS_TICK - 1, 'plain'), at(PASS_TICK, 'pass'));
      audio.frame(0);
      return audio.view(true, 100, false)!.closeSound.last!.level;
    });
    expect(new Set(levels)).toEqual(new Set([CLOSE_GAIN]));
  });

  it('follows the volume and the mute, and is silent while watching', () => {
    const { audio } = soundDesk();
    audio.begin(stateAt(PASS_TICK - 1, 'plain'));
    audio.tick(stateAt(PASS_TICK - 1, 'plain'), stateAt(PASS_TICK, 'pass'));
    audio.frame(0);
    expect(audio.view(true, 50, false)!.closeSound.last!.level).toBeCloseTo(CLOSE_GAIN * 0.25, 9);
    expect(audio.view(true, 100, true)!.closeSound.last!.level).toBe(0);
    const watcher = soundDesk().audio;
    watcher.begin(stateAt(PASS_TICK - 1, 'plain'));
    watcher.watch(stateAt(PASS_TICK - 1, 'plain'));
    watcher.tick(stateAt(PASS_TICK - 1, 'plain'), stateAt(PASS_TICK, 'pass'));
    watcher.frame(0);
    expect(watcher.view(true, 100, false)!.closeSound).toEqual({ last: null, played: 0 });
  });
});
