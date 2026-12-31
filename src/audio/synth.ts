/**
 * The race's sounds made in code (spec 012 FR-007, research R1; the owner's decision on issue #11):
 * each sound rendered once into a mono sample array from sine partials, integer-hash noise and
 * one-pole filters. Original, no file, the same samples on every run. Looping sounds close on
 * themselves: their partials and modulations make whole cycles over the loop, and their events lie
 * inside it. Pure: no Web Audio here; `race-audio.ts` copies the arrays into buffers.
 */
import type { RaceSoundKey } from '../assets/manifest';

/**
 * The race's sounds made here; the engine has its own module, `engine-sound.ts` (spec 020), and the
 * siren its own, `siren.ts` (spec 026), at its own rate.
 */
export type SynthKey = Exclude<
  RaceSoundKey,
  'sound.engine' | 'sound.siren' | 'sound.fine' | 'sound.closePass'
>;

/** The sample rate the sounds are rendered at; the context resamples them. */
export const SYNTH_RATE = 24000;

const TAU = Math.PI * 2;

/** A small deterministic noise source: an integer hash stepped per sample, from −1 to 1. */
export function noise(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2147483648 - 1;
  };
}

/** One-pole low-pass coefficient for a cut-off in Hz. */
function pole(cutoff: number, rate: number): number {
  return 1 - Math.exp((-TAU * cutoff) / rate);
}

/** Scales the samples so the largest is `peak`. */
function normalize(out: Float32Array, peak = 0.9): Float32Array {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < out.length; i++) out[i] = (out[i]! / max) * peak;
  return out;
}

/** A short rise and fall over `n` samples at `i`, 0 at both ends. */
function bell(i: number, n: number): number {
  const x = i / n;
  return Math.sin(Math.PI * x) ** 2;
}

/** Filtered noise with a slow swell of `swells` whole cycles over `seconds`. */
function airy(
  rate: number,
  seconds: number,
  seed: number,
  low: number,
  high: number,
  swells: number,
  depth: number,
): Float32Array {
  const n = Math.round(rate * seconds);
  const out = new Float32Array(n);
  const rnd = noise(seed);
  let a = 0;
  let b = 0;
  const pa = pole(high, rate);
  const pb = pole(low, rate);
  for (let i = 0; i < n; i++) {
    a += pa * (rnd() - a);
    b += pb * (a - b);
    const swell = 1 - depth + depth * (0.5 + 0.5 * Math.sin((TAU * swells * i) / n));
    out[i] = (a - b) * swell;
  }
  return out;
}

/** Adds a bird's chirp at `start` (samples): a quick sweep from `from` to `to` Hz. */
function chirp(
  out: Float32Array,
  rate: number,
  start: number,
  seconds: number,
  from: number,
  to: number,
  gain: number,
): void {
  const n = Math.round(rate * seconds);
  let phase = 0;
  for (let i = 0; i < n && start + i < out.length; i++) {
    const x = i / n;
    const f = from + (to - from) * x + 300 * Math.sin(TAU * 30 * (i / rate));
    phase += (TAU * f) / rate;
    out[start + i] = out[start + i]! + Math.sin(phase) * bell(i, n) * gain;
  }
}

/** Adds `count` chirps spread over the loop by a hash, none crossing its end. */
function birds(
  out: Float32Array,
  rate: number,
  seed: number,
  count: number,
  low: number,
  high: number,
  gain: number,
): void {
  const rnd = noise(seed);
  for (let c = 0; c < count; c++) {
    const length = 0.06 + 0.08 * (0.5 + 0.5 * rnd());
    const start = Math.floor((0.5 + 0.5 * rnd()) * (out.length - rate * (length + 0.6)));
    const from = low + (high - low) * (0.5 + 0.5 * rnd());
    const to = from + 900 * rnd();
    // Two or three notes in a row, as a bird does.
    const notes = 2 + (c % 2);
    for (let k = 0; k < notes; k++) {
      chirp(out, rate, start + Math.round(k * (length + 0.05) * rate), length, from, to, gain);
    }
  }
}

/** Sunrise: birds over a light air (8 s). */
function sunrise(rate: number): Float32Array {
  const out = airy(rate, 8, 21, 300, 2500, 1, 0.4);
  for (let i = 0; i < out.length; i++) out[i] = out[i]! * 0.15;
  birds(out, rate, 22, 14, 2600, 4200, 0.5);
  return normalize(out, 0.8);
}

/** Daylight: the countryside's breeze, a few distant birds (8 s). */
function daylight(rate: number): Float32Array {
  const out = airy(rate, 8, 31, 120, 1200, 2, 0.6);
  for (let i = 0; i < out.length; i++) out[i] = out[i]! * 0.6;
  birds(out, rate, 32, 4, 2200, 3200, 0.12);
  return normalize(out, 0.7);
}

/** Dusk: a calmer air and a few low calls (8 s). */
function dusk(rate: number): Float32Array {
  const out = airy(rate, 8, 41, 80, 700, 1, 0.5);
  for (let i = 0; i < out.length; i++) out[i] = out[i]! * 0.5;
  const rnd = noise(42);
  for (let c = 0; c < 5; c++) {
    const start = Math.floor((0.5 + 0.5 * rnd()) * (out.length - rate * 1.2));
    const f = 420 + 120 * rnd();
    const n = Math.round(rate * 0.35);
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < n; i++) {
        const j = start + k * Math.round(rate * 0.45) + i;
        out[j] = out[j]! + Math.sin((TAU * f * i) / rate) * bell(i, n) * 0.15;
      }
    }
  }
  return normalize(out, 0.7);
}

/** Night: two crickets, short pulses of a high tone (4 s). */
function night(rate: number): Float32Array {
  const out = airy(rate, 4, 51, 60, 400, 1, 0.3);
  for (let i = 0; i < out.length; i++) out[i] = out[i]! * 0.15;
  const crickets = [
    { f: 4400, every: 0.5, offset: 0.05 },
    { f: 4950, every: 0.8, offset: 0.33 },
  ];
  for (const { f, every, offset } of crickets) {
    const pulse = Math.round(rate * 0.018);
    for (let t = offset; t + 0.1 < 4; t += every) {
      for (let p = 0; p < 4; p++) {
        const start = Math.round((t + p * 0.025) * rate);
        for (let i = 0; i < pulse; i++) {
          out[start + i] = out[start + i]! + Math.sin((TAU * f * i) / rate) * bell(i, pulse) * 0.4;
        }
      }
    }
  }
  return normalize(out, 0.7);
}

/** The wind: 3 s of rushing air with two gusts. */
function wind(rate: number): Float32Array {
  return normalize(airy(rate, 3, 61, 200, 3000, 2, 0.5), 0.8);
}

/** The tyres on asphalt: a squeal, a tone with a 6 Hz wobble and some hiss (1 s). */
function squeal(rate: number): Float32Array {
  const n = rate;
  const out = new Float32Array(n);
  const hiss = airy(rate, 1, 71, 1500, 6000, 3, 0.3);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const phase = TAU * 1100 * t - (40 / 6) * Math.cos(TAU * 6 * t);
    out[i] = Math.sin(phase) * 0.6 + Math.sin(2 * phase) * 0.2 + hiss[i]! * 0.5;
  }
  return normalize(out, 0.7);
}

/** Gravel under the tyres: a low rumble with irregular knocks (1 s). */
function rumble(rate: number): Float32Array {
  const out = airy(rate, 1, 81, 30, 260, 4, 0.5);
  const rnd = noise(82);
  const knock = Math.round(rate * 0.012);
  for (let k = 0; k < 40; k++) {
    const start = Math.floor((0.5 + 0.5 * rnd()) * (out.length - knock));
    for (let i = 0; i < knock; i++) out[start + i] = out[start + i]! + rnd() * bell(i, knock) * 0.6;
  }
  return normalize(out, 0.8);
}

/** Snow under the tyres: soft crunching grains (1 s). */
function crunch(rate: number): Float32Array {
  const out = new Float32Array(rate);
  const grains = airy(rate, 1, 91, 800, 5000, 1, 0);
  const rnd = noise(92);
  const grain = Math.round(rate * 0.03);
  for (let k = 0; k < 28; k++) {
    const start = Math.floor((0.5 + 0.5 * rnd()) * (out.length - grain));
    const gain = 0.4 + 0.6 * (0.5 + 0.5 * rnd());
    for (let i = 0; i < grain; i++) {
      const j = start + i;
      out[j] = out[j]! + grains[j]! * bell(i, grain) * gain;
    }
  }
  return normalize(out, 0.8);
}

/** The scrape against the barrier: metal rubbing, a rough band of noise and two partials (1 s). */
function scrape(rate: number): Float32Array {
  const band = airy(rate, 1, 101, 1200, 4000, 30, 0.7);
  const out = new Float32Array(rate);
  for (let i = 0; i < rate; i++) {
    const t = i / rate;
    out[i] = band[i]! + 0.15 * Math.sin(TAU * 1700 * t) + 0.1 * Math.sin(TAU * 2550 * t);
  }
  return normalize(out, 0.8);
}

/** The crash: a thump, a burst of noise and a short metal ring (1.2 s). */
function crash(rate: number): Float32Array {
  const n = Math.round(rate * 1.2);
  const out = new Float32Array(n);
  const rnd = noise(111);
  let lp = 0;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    phase += (TAU * (40 + 40 * Math.exp(-t / 0.08))) / rate;
    const thump = Math.sin(phase) * Math.exp(-t / 0.18);
    lp += pole(400 + 3000 * Math.exp(-t / 0.1), rate) * (rnd() - lp);
    const burst = lp * Math.exp(-t / 0.2) * 1.5;
    const ring = (Math.sin(TAU * 820 * t) + 0.7 * Math.sin(TAU * 1270 * t)) * Math.exp(-t / 0.3);
    const attack = Math.min(1, i / (rate * 0.003));
    out[i] = (thump + burst + ring * 0.25) * attack;
  }
  return normalize(out, 0.9);
}

/** A soft bell note added at `start` seconds. */
function note(out: Float32Array, rate: number, start: number, f: number, length: number): void {
  const from = Math.round(start * rate);
  const n = Math.min(Math.round(length * rate), out.length - from);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const envelope = Math.min(1, i / (rate * 0.01)) * Math.exp(-t / (length / 4));
    const v = Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * 2 * f * t);
    out[from + i] = out[from + i]! + v * envelope;
  }
}

/** The target met: two rising notes (0.7 s). */
function target(rate: number): Float32Array {
  const out = new Float32Array(Math.round(rate * 0.7));
  note(out, rate, 0, 660, 0.35);
  note(out, rate, 0.12, 990, 0.55);
  return normalize(out, 0.8);
}

/** A nitro canister collected (spec 033 FR-005): two quick bright notes going up (0.3 s). */
function canister(rate: number): Float32Array {
  const out = new Float32Array(Math.round(rate * 0.3));
  note(out, rate, 0, 1174.66, 0.16);
  note(out, rate, 0.07, 1760, 0.23);
  return normalize(out, 0.8);
}

/**
 * A canister passed over with both tanks full (spec 035 FR-003): one soft low blip falling from
 * 330 Hz to 247 Hz (0.2 s), unlike the collect cue's two bright rising notes.
 */
function canisterFull(rate: number): Float32Array {
  const length = 0.2;
  const out = new Float32Array(Math.round(rate * length));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const f = 330 + (247 - 330) * (t / length);
    phase += (TAU * f) / rate;
    const envelope = Math.min(1, i / (rate * 0.005)) * Math.exp(-t / (length / 5));
    out[i] = Math.sin(phase) * envelope;
  }
  return normalize(out, 0.8);
}

/** The turn of the day: three notes going up (1.4 s). */
function dayTurn(rate: number): Float32Array {
  const out = new Float32Array(Math.round(rate * 1.4));
  note(out, rate, 0, 523.25, 0.8);
  note(out, rate, 0.18, 659.25, 0.8);
  note(out, rate, 0.36, 783.99, 1);
  return normalize(out, 0.8);
}

const RENDERERS: Readonly<Record<SynthKey, (rate: number) => Float32Array>> = {
  'sound.wind': wind,
  'sound.tyres.asphalt': squeal,
  'sound.tyres.shoulder': rumble,
  'sound.tyres.snow': crunch,
  'sound.barrier': scrape,
  'sound.crash': crash,
  'sound.target': target,
  'sound.dayTurn': dayTurn,
  'sound.canister': canister,
  'sound.canisterFull': canisterFull,
  'sound.ambience.sunrise': sunrise,
  'sound.ambience.daylight': daylight,
  'sound.ambience.dusk': dusk,
  'sound.ambience.night': night,
};

/** The sound of `key` rendered at `rate` samples a second. */
export function renderSound(key: SynthKey, rate = SYNTH_RATE): Float32Array {
  return RENDERERS[key](rate);
}
