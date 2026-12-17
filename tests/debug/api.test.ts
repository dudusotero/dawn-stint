import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDebugApi, isDayShare } from '../../src/debug/api';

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

describe('installDebugApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('passes setTimeOfDay to the game only with a share of the day', () => {
    vi.stubGlobal('window', {});
    const shares: number[] = [];
    const controls = {
      pause: () => undefined,
      resume: () => undefined,
      step: () => undefined,
      setTimeOfDay: (share: number) => void shares.push(share),
    };
    const api = installDebugApi(
      () => ({ scene: 'no-webgl', seed: 1, language: 'en', ready: false }),
      controls,
    );
    for (const share of [0.8, 1, -0.1, Number.NaN, '0.5' as unknown as number, 0]) {
      api.setTimeOfDay(share);
    }
    expect(shares).toEqual([0.8, 0]);
  });
});
