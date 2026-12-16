import { describe, expect, it } from 'vitest';
import { createRng, nextFloat, nextInt } from '../../src/core/rng';

describe('seeded rng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = createRng(1234);
    const b = createRng(1234);
    const seqA = Array.from({ length: 50 }, () => nextFloat(a));
    const seqB = Array.from({ length: 50 }, () => nextFloat(b));
    expect(seqA).toEqual(seqB);
  });

  it('gives different sequences for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(nextFloat(a)).not.toEqual(nextFloat(b));
  });

  it('keeps known values for seed 42, so replays stay valid across versions', () => {
    const rng = createRng(42);
    expect([nextFloat(rng), nextFloat(rng), nextFloat(rng)]).toEqual([
      0.6011037519201636, 0.44829055899754167, 0.8524657934904099,
    ]);
  });

  it('returns floats in [0, 1) and integers in [0, max)', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const f = nextFloat(rng);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const n = nextInt(rng, 3);
      expect([0, 1, 2]).toContain(n);
    }
  });

  it('keeps its whole state in one serializable number', () => {
    const rng = createRng(99);
    nextFloat(rng);
    const copy = JSON.parse(JSON.stringify(rng)) as typeof rng;
    expect(nextFloat(copy)).toEqual(nextFloat(rng));
  });
});
