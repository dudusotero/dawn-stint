import { describe, expect, it } from 'vitest';
import { isDayShare } from '../../src/debug/api';

describe('isDayShare', () => {
  it('accepts a finite number in [0, 1)', () => {
    expect(isDayShare(0)).toBe(true);
    expect(isDayShare(0.6)).toBe(true);
    expect(isDayShare(0.999)).toBe(true);
  });

  it('refuses anything else', () => {
    for (const bad of [1, -0.1, Number.NaN, Number.POSITIVE_INFINITY, '0.5', undefined, null]) {
      expect(isDayShare(bad)).toBe(false);
    }
  });
});
