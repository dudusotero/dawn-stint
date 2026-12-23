/** Spec 031 FR-004, SC-003: the speed camera's sound is the owner's sample B as written. */
import { describe, expect, it } from 'vitest';
import {
  CAMERA_CLICKS,
  CAMERA_PEAK,
  CAMERA_RATE,
  CAMERA_SECONDS,
  CAMERA_WHINE,
  renderCamera,
} from '../../src/audio/camera';

const sound = renderCamera();

/** The first sample at or after `from` seconds whose magnitude reaches `level`. */
function onset(from: number, level: number): number {
  for (let i = Math.round(from * CAMERA_RATE); i < sound.length; i++) {
    if (Math.abs(sound[i] as number) >= level) return i / CAMERA_RATE;
  }
  return Infinity;
}

/** The frequency from upward zero crossings in `[from, to)` seconds. */
function frequency(from: number, to: number): number {
  const crossings: number[] = [];
  for (let i = Math.round(from * CAMERA_RATE) + 1; i < Math.round(to * CAMERA_RATE); i++) {
    const a = sound[i - 1] as number;
    const b = sound[i] as number;
    if (a < 0 && b >= 0) crossings.push(i - 1 + -a / (b - a));
  }
  const first = crossings[0] as number;
  const last = crossings[crossings.length - 1] as number;
  return ((crossings.length - 1) * CAMERA_RATE) / (last - first);
}

describe('the camera sound (spec 031 FR-004, SC-003)', () => {
  it('is 0.7 s at 44.1 kHz with a peak of 0.7', () => {
    expect(CAMERA_RATE).toBe(44100);
    expect(sound.length).toBe(Math.round(CAMERA_SECONDS * CAMERA_RATE));
    let peak = 0;
    for (const s of sound) peak = Math.max(peak, Math.abs(s));
    expect(peak).toBeCloseTo(CAMERA_PEAK, 6);
  });

  it('starts its two clicks at 0.010 s and 0.085 s', () => {
    expect(CAMERA_CLICKS.map((c) => c.at)).toEqual([0.01, 0.085]);
    // Silence before the first click.
    for (let i = 0; i < Math.round(0.01 * CAMERA_RATE); i++) expect(sound[i]).toBe(0);
    expect(onset(0, 0.05)).toBeGreaterThanOrEqual(0.01);
    expect(onset(0, 0.05)).toBeLessThan(0.0105);
    // The first click has died away (6 ms decay) well before the second comes in.
    expect(Math.abs(sound[Math.round(0.084 * CAMERA_RATE)] as number)).toBeLessThan(0.02);
    expect(onset(0.08, 0.05)).toBeGreaterThanOrEqual(0.085);
    expect(onset(0.08, 0.05)).toBeLessThan(0.0855);
  });

  it('rises its whine from 2 600 Hz after 0.110 s to 5 200 Hz before 0.660 s', () => {
    expect(CAMERA_WHINE.at + CAMERA_WHINE.length).toBeCloseTo(0.66, 9);
    // After the clicks have died away, the whine alone.
    expect(frequency(0.22, 0.24)).toBeGreaterThan(2600);
    // The even rise: at 0.23 s the whine is 0.12 / 0.55 of the way from 2 600 to 5 200 Hz.
    const at = (t: number) =>
      CAMERA_WHINE.from +
      ((CAMERA_WHINE.to - CAMERA_WHINE.from) * (t - CAMERA_WHINE.at)) / CAMERA_WHINE.length;
    expect(Math.abs(frequency(0.22, 0.24) - at(0.23))).toBeLessThan(10);
    expect(Math.abs(frequency(0.62, 0.65) - at(0.635))).toBeLessThan(10);
    expect(frequency(0.62, 0.65)).toBeGreaterThan(5000);
    expect(frequency(0.62, 0.65)).toBeLessThan(5200);
    for (let i = Math.round(0.661 * CAMERA_RATE); i < sound.length; i++) {
      expect(Math.abs(sound[i] as number)).toBeLessThan(1e-3);
    }
  });

  it('is the same on every render', () => {
    expect(renderCamera()).toEqual(sound);
  });
});
