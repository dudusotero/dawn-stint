/**
 * The close pass's own sound (spec 052 FR-002, the owner's sample C, issue #213): a rush of air and a
 * small crystal bell, made in code at five steps of the chain. Pure: one buffer of samples per step,
 * rendered raw at the recipe's own levels, never normalised. Nothing in the core reads it.
 *
 * Air (a 0.42 s curve): white noise through a resonant state-variable band-pass (damping 0.55)
 * whose centre goes from 380·r Hz up to 1 630·r Hz and back, then two one-pole low-passes at
 * 3 200·r Hz; under it, at 0.15 of its level, a soft-clipped sine falling from 260·r Hz by 32 %; its
 * envelope a half sine to the power 1.4 falling 15 % faster in its second half. The buffer starts
 * 0.14 s into the curve, where the sample's bell starts. Crystal (0.7 s): three sines at
 * 1 046.5·r Hz × 1, 2.76 and 5.4, at 1, 0.42 and 0.18, fading as e^(−7t), e^(−13t) and e^(−26t),
 * with a 2 ms attack. The air at 0.46, the crystal at 0.24; r = 2^(step / 12).
 */
import { noise } from './synth';

/** The rate the recipe is rendered at: the bell's fifth partial at step 9 reaches 9.5 kHz. */
export const CLOSE_RATE = 44100;
/** The whole sound's gain (FR-003): 1, never below 0.9. */
export const CLOSE_GAIN = 1;
/**
 * Each step's noise seed, by step in semitones, chosen for low peaks (FR-003): of the seeds 1 to 300
 * of `noise()` (`synth.ts`), the one whose sound kept the race at top speed lowest at 700 offsets
 * with each engine and the delayed collect cue (worst peaks 0.957, 0.960, 0.986, 0.995 and 0.997 at
 * a gain of 1; the spec's reference seeds 67, 208, 203, 380 and 294 reached 1.05).
 */
export const CLOSE_SEEDS: Readonly<Record<number, number>> = {
  0: 62,
  2: 36,
  4: 254,
  7: 130,
  9: 93,
};

const TAU = Math.PI * 2;
const AIR_S = 0.42;
/** Where the buffer starts in the air's curve, seconds. */
export const AIR_START_S = 0.14;
const AIR_LEVEL = 0.46;
const CRYSTAL_S = 0.7;
const CRYSTAL_LEVEL = 0.24;
const DAMPING = 0.55;
const SWEEP_LOW = 380;
const SWEEP_HIGH = 1630;
const LOW_PASS = 3200;
const THUMP_SHARE = 0.15;
const THUMP_HZ = 260;
const THUMP_FALL = 0.32;
const THUMP_DRIVE = 1.8;
/** The envelope's second half runs this much faster. */
const TAIL_SPEED = 1.15;
const BELL_HZ = 1046.5;
const PARTIALS = [
  { ratio: 1, level: 1, decay: 7 },
  { ratio: 2.76, level: 0.42, decay: 13 },
  { ratio: 5.4, level: 0.18, decay: 26 },
] as const;
const ATTACK_S = 0.002;

/** The air's envelope at `t` seconds into its curve. */
export function airEnvelope(t: number): number {
  const half = AIR_S / 2;
  const u = t <= half ? t / AIR_S : Math.min(1, 0.5 + (TAIL_SPEED * (t - half)) / AIR_S);
  const s = Math.sin(Math.PI * u);
  return s <= 0 ? 0 : Math.pow(s, 1.4);
}

/** The air's curve, 0.42 s from its start, at `rate`, unscaled. */
function airCurve(r: number, seed: number, rate: number): Float32Array {
  const out = new Float32Array(Math.round(AIR_S * rate));
  const next = noise(seed);
  const pole = 1 - Math.exp((-TAU * LOW_PASS * r) / rate);
  let low = 0;
  let band = 0;
  let lp1 = 0;
  let lp2 = 0;
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const centre =
      SWEEP_LOW * r + (SWEEP_HIGH - SWEEP_LOW) * r * ((1 - Math.cos((TAU * t) / AIR_S)) / 2);
    // Chamberlin's state-variable filter: the band output.
    const f = 2 * Math.sin((Math.PI * centre) / rate);
    low += f * band;
    const high = next() - low - DAMPING * band;
    band += f * high;
    lp1 += pole * (band - lp1);
    lp2 += pole * (lp1 - lp2);
    phase += (TAU * THUMP_HZ * r * (1 - (THUMP_FALL * t) / AIR_S)) / rate;
    const thump = THUMP_SHARE * Math.tanh(THUMP_DRIVE * Math.sin(phase));
    out[i] = (lp2 + thump) * airEnvelope(t);
  }
  return out;
}

/** The bell at `t` seconds, unscaled. */
export function crystalAt(t: number, r: number): number {
  const attack = Math.min(1, t / ATTACK_S);
  let sum = 0;
  for (const p of PARTIALS) {
    sum += p.level * Math.sin(TAU * BELL_HZ * r * p.ratio * t) * Math.exp(-p.decay * t);
  }
  return sum * attack;
}

/** The sound at `step` semitones (0, 2, 4, 7 or 9) with the air's noise from `seed`, raw. */
export function renderCloseStep(
  step: number,
  seed = CLOSE_SEEDS[step] ?? 1,
  rate = CLOSE_RATE,
): Float32Array {
  const r = Math.pow(2, step / 12);
  const air = airCurve(r, seed, rate);
  const skip = Math.round(AIR_START_S * rate);
  const out = new Float32Array(Math.round(CRYSTAL_S * rate));
  for (let i = 0; i < out.length; i++) {
    const a = skip + i < air.length ? (air[skip + i] as number) : 0;
    out[i] = AIR_LEVEL * a + CRYSTAL_LEVEL * crystalAt(i / rate, r);
  }
  return out;
}
