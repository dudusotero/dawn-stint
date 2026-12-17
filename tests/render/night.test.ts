import { describe, expect, it } from 'vitest';
import { DAY_SECONDS } from '../../src/core/day-clock';
import { skyAt } from '../../src/render/day-sky';
import { CAR_FLOOR, DARK_LEVEL, carGlow, darkened, nightShare } from '../../src/render/night';

/** Every quarter second of a day and the next one's first. */
const SAMPLES = Array.from({ length: DAY_SECONDS * 4 + 1 }, (_, i) => i / 4);

describe('the night share (FR-001, SC-001)', () => {
  it.each([
    [0, 0],
    [50, 0],
    [103.5, 0],
    [117.75, 0.5],
    [132, 1],
    [148.5, 1],
    [165, 1],
    [172.5, 0.5],
    [180, 0],
  ])('is %d s → %d', (seconds, share) => {
    expect(nightShare(seconds)).toBeCloseTo(share, 12);
  });

  it('changes by no more than 0.1 per second over the day', () => {
    for (let i = 1; i < SAMPLES.length; i++) {
      const a = SAMPLES[i - 1] as number;
      const b = SAMPLES[i] as number;
      expect(Math.abs(nightShare(b) - nightShare(a)) / (b - a)).toBeLessThanOrEqual(0.1);
    }
  });
});

describe('the darkness and the car (FR-003, SC-001)', () => {
  const level = (s: number) => darkened(skyAt(s).light.level, nightShare(s));

  it('keeps spec 004 by day and falls to at most 0.08 at night', () => {
    for (const s of SAMPLES) {
      const share = nightShare(s);
      if (share === 0) expect(level(s)).toBeCloseTo(skyAt(s).light.level, 12);
      if (share === 0) expect(level(s)).toBeGreaterThanOrEqual(0.25);
      if (share === 1) expect(level(s)).toBeLessThanOrEqual(DARK_LEVEL);
    }
  });

  it('changes by no more than 0.1 per second', () => {
    for (let i = 1; i < SAMPLES.length; i++) {
      const a = SAMPLES[i - 1] as number;
      const b = SAMPLES[i] as number;
      expect(Math.abs(level(b) - level(a)) / (b - a)).toBeLessThanOrEqual(0.1);
    }
  });

  it('keeps the player car at 0.25 or more', () => {
    for (const s of SAMPLES) expect(level(s) + carGlow(level(s))).toBeGreaterThanOrEqual(CAR_FLOOR);
  });
});
