/**
 * The nitro's sound (spec 033 FR-005): the owner's pick on issue #144, "A, Turbo whoosh", made in
 * code exactly from its recipe: a rush of noise through a band-pass sweeping up into a high
 * hissing jet, an airy high-pass, a faint turbo whistle, a "pssh" at the press, then a sigh away.
 * One shot of 4 s from the press, rendered once per page. Pure: no Web Audio here.
 */

export const NITRO_RATE = 44_100;
/** The sound's length, and its three stretches from the press, in seconds. */
export const NITRO_SECONDS = 4;
const PUSH_END = 1;
const HOLD_END = 3;
/** The gain on the normalized samples in the mix (the recipe's level), before volume and mute. */
export const NITRO_LEVEL = 0.55;
/** How long an early end (a crash, the brake, the race's end) fades the sound, in seconds. */
export const NITRO_FADE_S = 0.25;
const PEAK = 0.8;
const SEED = 1441;
const TAU = 2 * Math.PI;

/** The recipe's noise: the integer hash of `synth.ts`, from −1 to 1. */
function noise(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2147483648 - 1;
  };
}

/** `k²(3 − 2k)` with `k` clamped to 0..1. */
export function smooth(k: number): number {
  const x = Math.min(1, Math.max(0, k));
  return x * x * (3 - 2 * x);
}

/** 1 until the tail, then a half cosine down to 0 at the end. */
export function tail(t: number): number {
  if (t <= HOLD_END) return 1;
  return 0.5 + 0.5 * Math.cos((Math.PI * Math.min(1, t - HOLD_END)) / (NITRO_SECONDS - HOLD_END));
}

/** A frequency sweeping from `low` to `high` over the push-in, held, then to `end` over the tail. */
export function sweep(t: number, low: number, high: number, end: number): number {
  if (t < PUSH_END) return low * Math.pow(high / low, t / PUSH_END);
  if (t < HOLD_END) return high;
  return high * Math.pow(end / high, Math.min(1, t - HOLD_END) / (NITRO_SECONDS - HOLD_END));
}

/** The second-order filter of `engine-sound.ts`, its coefficients recomputed on every sample. */
function sweptBiquad(kind: 'band' | 'high', q: number, rate: number) {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x: number, hz: number): number => {
    const w = (TAU * Math.min(hz, rate * 0.45)) / rate;
    const alpha = Math.sin(w) / (2 * q);
    const c = Math.cos(w);
    const a0 = 1 + alpha;
    const b0 = kind === 'band' ? alpha : (1 + c) / 2;
    const b1 = kind === 'band' ? 0 : -(1 + c);
    const b2 = kind === 'band' ? -alpha : (1 + c) / 2;
    const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - alpha) * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** The nitro's 4 s at `rate`, normalized to a peak of 0.8. */
export function renderNitro(rate = NITRO_RATE): Float32Array {
  const n = Math.round(NITRO_SECONDS * rate);
  const out = new Float32Array(n);
  const next = noise(SEED);
  const whoosh = sweptBiquad('band', 1.2, rate);
  const air = sweptBiquad('high', 0.7, rate);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const x = next();
    // 1. The whoosh, its centre wobbling during the hold only.
    let centre = sweep(t, 600, 4000, 900);
    if (t >= PUSH_END && t < HOLD_END) centre *= 1 + 0.05 * Math.sin(TAU * 5 * t);
    const a = whoosh(x, centre);
    // 2. The air.
    const b = air(x, 5000) * 0.25 * (0.6 + 0.4 * smooth(t / PUSH_END));
    // 3. The whistle.
    phase += (TAU * sweep(t, 2200, 5200, 2600)) / rate;
    const c = Math.sin(phase) * 0.06;
    // 4. The envelope.
    const envelope = Math.min(1, t / 0.06) * (0.55 + 0.45 * smooth(t / PUSH_END)) * tail(t);
    let sample = (a + b + c) * envelope;
    // 5. The pssh at the press, outside the envelope, from the next value of the same noise.
    if (t < 0.15) sample += next() * 0.6 * Math.exp(-t / 0.05) * Math.min(1, t / 0.003);
    out[i] = sample;
  }
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < n; i++) out[i] = (out[i]! / max) * PEAK;
  return out;
}
