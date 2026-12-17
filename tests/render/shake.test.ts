import { describe, expect, it } from 'vitest';
import { SHAKE_OFFSET, SHAKE_YAW, shakeAt } from '../../src/render/shake';

describe('the crash shake', () => {
  it('is zero outside the 30 ticks without control', () => {
    for (const t of [-1, 30, 31, 100]) expect(shakeAt(t)).toEqual({ offset: 0, yaw: 0 });
    expect(shakeAt(0)).toEqual({ offset: 0, yaw: 0 });
  });

  it('stays within 0.12 m and 2.5° and fades', () => {
    let early = 0;
    let late = 0;
    for (let t = 0; t < 30; t += 0.25) {
      const { offset, yaw } = shakeAt(t);
      expect(Math.abs(offset)).toBeLessThanOrEqual(SHAKE_OFFSET);
      expect(Math.abs(yaw)).toBeLessThanOrEqual(SHAKE_YAW);
      if (t < 10) early = Math.max(early, Math.abs(offset));
      if (t >= 20) late = Math.max(late, Math.abs(offset));
    }
    expect(SHAKE_YAW).toBeCloseTo((2.5 * Math.PI) / 180, 12);
    expect(early).toBeGreaterThan(0.05);
    expect(late).toBeLessThan(early / 2);
  });
});
