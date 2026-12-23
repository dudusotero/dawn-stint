/**
 * The speed camera's sound (spec 031 FR-004), made in code exactly as the owner chose it by ear
 * (sample B, issue #136): two clicks, at 0.010 s (gain 0.9, decay 6 ms, body 900 Hz) and at 0.085 s
 * (gain 0.75, decay 10 ms, body 620 Hz), each 0.12 s of filtered noise and a decaying body tone,
 * then a whine from 0.110 s for 0.55 s rising evenly from 2600 Hz to 5200 Hz; the sum scaled to a
 * peak of 0.7, 0.7 s in all. Rendered at 44.1 kHz, the rate the noise filters were chosen at, with
 * the noise from a fixed seed, so every render is the same. Pure.
 */
import { createRng, nextFloat } from '../core/rng';

/** The camera sound's sample rate: the owner's coefficients hold at this rate. */
export const CAMERA_RATE = 44100;
/** Its length, seconds. */
export const CAMERA_SECONDS = 0.7;
/** The peak the sum is scaled to. */
export const CAMERA_PEAK = 0.7;

/** The two clicks: onset (s), gain, decay (s) and body tone (Hz). */
export const CAMERA_CLICKS = Object.freeze([
  Object.freeze({ at: 0.01, gain: 0.9, decay: 0.006, body: 900 }),
  Object.freeze({ at: 0.085, gain: 0.75, decay: 0.01, body: 620 }),
]);
const CLICK_SECONDS = 0.12;
/** The whine: start (s), length (s), its frequencies' ends (Hz) and gain. */
export const CAMERA_WHINE = Object.freeze({
  at: 0.11,
  length: 0.55,
  from: 2600,
  to: 5200,
  gain: 0.12,
});
const NOISE_SEED = 0x0ca3e7a5;
const LOW_PASS = 0.45;
const HIGH_PASS = 0.8;

export function renderCamera(rate = CAMERA_RATE): Float32Array {
  const out = new Float32Array(Math.round(CAMERA_SECONDS * rate));
  const rng = createRng(NOISE_SEED);
  for (const click of CAMERA_CLICKS) {
    const start = Math.round(click.at * rate);
    const count = Math.round(CLICK_SECONDS * rate);
    let lp = 0;
    let hp = 0;
    for (let i = 0; i < count && start + i < out.length; i++) {
      const t = i / rate;
      const x = 2 * nextFloat(rng) - 1;
      const previous = lp;
      lp += LOW_PASS * (x - lp);
      hp = HIGH_PASS * (hp + lp - previous);
      const noise = 1.6 * hp * Math.exp(-t / click.decay);
      const body =
        0.35 * Math.sin(2 * Math.PI * click.body * t) * Math.exp(-t / (1.5 * click.decay));
      out[start + i] = (out[start + i] ?? 0) + click.gain * (noise + body);
    }
  }
  const whine = CAMERA_WHINE;
  const start = Math.round(whine.at * rate);
  const count = Math.round(whine.length * rate);
  let phase = 0;
  for (let i = 0; i < count && start + i < out.length; i++) {
    const k = i / count;
    const level = whine.gain * Math.sin((Math.PI / 2) * Math.min(1, 8 * k)) * (1 - k);
    out[start + i] = (out[start + i] ?? 0) + level * Math.sin(phase);
    phase += (2 * Math.PI * (whine.from + (whine.to - whine.from) * k)) / rate;
  }
  let peak = 0;
  for (const sample of out) peak = Math.max(peak, Math.abs(sample));
  const scale = peak > 0 ? CAMERA_PEAK / peak : 0;
  for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) * scale;
  return out;
}
