/**
 * The police siren (spec 026 FR-007, research R8), made in code as the owner chose it by ear (sample
 * C, issue #111): 740 Hz and 990 Hz for half a second each in turn, a 10 ms glide into the next
 * tone; each tone a sine with its 3rd harmonic at 0.35 and its 5th at 0.15, driven into
 * `tanh(2.2 · x)`, then a one-pole high-pass (0.97) and a one-pole low-pass (0.35) at 44.1 kHz.
 * Pure: one second of samples that loops with no click.
 */

/** The siren's sample rate: the owner's coefficients hold at this rate. */
export const SIREN_RATE = 44100;
/** The two tones, Hz, and the glide's share of a second. */
export const SIREN_LOW = 740;
export const SIREN_HIGH = 990;
const GLIDE = 0.01;
const HALF = 0.5;
const DRIVE = 2.2;
const HIGH_PASS = 0.97;
const LOW_PASS = 0.35;

/** The tone's frequency at `t` seconds into a period: low, a glide up, high, a glide down. */
export function sirenFrequency(t: number): number {
  const p = t - Math.floor(t);
  const hold = HALF - GLIDE;
  if (p < hold) return SIREN_LOW;
  if (p < HALF) return SIREN_LOW + ((SIREN_HIGH - SIREN_LOW) * (p - hold)) / GLIDE;
  if (p < 1 - GLIDE) return SIREN_HIGH;
  return SIREN_HIGH + ((SIREN_LOW - SIREN_HIGH) * (p - (1 - GLIDE))) / GLIDE;
}

/**
 * One period (1 s) of the siren at `rate`: two periods are rendered and the second kept, so the
 * filters have settled at the loop point; a period holds 865 whole cycles, so the phase meets
 * itself there.
 */
export function renderSiren(rate = SIREN_RATE): Float32Array {
  const n = Math.round(rate);
  const out = new Float32Array(n);
  let phase = 0;
  let xPrev = 0;
  let high = 0;
  let low = 0;
  for (let i = 0; i < 2 * n; i++) {
    const t = i / rate;
    const s = Math.sin(phase) + 0.35 * Math.sin(3 * phase) + 0.15 * Math.sin(5 * phase);
    const x = Math.tanh(DRIVE * s);
    high = HIGH_PASS * (high + x - xPrev);
    xPrev = x;
    low = low + LOW_PASS * (high - low);
    if (i >= n) out[i - n] = low;
    phase += (2 * Math.PI * sirenFrequency(t)) / rate;
    if (phase > 2 * Math.PI) phase -= 2 * Math.PI;
  }
  return out;
}
