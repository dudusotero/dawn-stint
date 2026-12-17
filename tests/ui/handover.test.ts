import { describe, expect, it } from 'vitest';
import { transitionAt } from '../../src/ui/handover';

describe('transitionAt', () => {
  it('fades the overlay from 1 to 0 over 250 ms', () => {
    expect(transitionAt(0, false).overlayOpacity).toBe(1);
    expect(transitionAt(125, false).overlayOpacity).toBeCloseTo(0.5);
    expect(transitionAt(0, false).phase).toBe('crossfade');
    expect(transitionAt(249, false).phase).toBe('crossfade');
    expect(transitionAt(250, false).overlayOpacity).toBe(0);
    expect(transitionAt(800, false).overlayOpacity).toBe(0);
  });

  it('eases the camera from 0 to 1 between 250 and 1250 ms, monotone', () => {
    expect(transitionAt(0, false).cameraT).toBe(0);
    expect(transitionAt(250, false).cameraT).toBe(0);
    expect(transitionAt(250, false).phase).toBe('camera');
    expect(transitionAt(750, false).cameraT).toBeCloseTo(0.5);
    expect(transitionAt(300, false).cameraT).toBeLessThan(0.05); // eased: slow at the start
    expect(transitionAt(1250, false).cameraT).toBe(1);
    let last = -1;
    for (let ms = 0; ms <= 1500; ms += 10) {
      const { cameraT } = transitionAt(ms, false);
      expect(cameraT).toBeGreaterThanOrEqual(last);
      last = cameraT;
    }
  });

  it('lets the race tick only at none', () => {
    for (let ms = 0; ms <= 2000; ms += 10) {
      const frame = transitionAt(ms, false);
      expect(frame.raceMayTick).toBe(frame.phase === 'none');
      expect(frame.phase === 'none').toBe(ms >= 1250);
    }
  });

  it('with reduced motion puts the camera at the race from 0 and lets the race tick from 250 ms', () => {
    for (let ms = 0; ms <= 1000; ms += 10) {
      const frame = transitionAt(ms, true);
      expect(frame.cameraT).toBe(1);
      expect(frame.raceMayTick).toBe(ms >= 250);
      expect(frame.phase).toBe(ms >= 250 ? 'none' : 'crossfade');
    }
    expect(transitionAt(0, true).overlayOpacity).toBe(1);
  });
});
