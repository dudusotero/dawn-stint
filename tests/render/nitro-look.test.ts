/**
 * The nitro's look (spec 033 FR-005, plan D12, D13): the share, the flames, the camera's pull-back
 * with the horizon kept, and the speed lines at the sides only, all softer with Reduce effects.
 */
import { describe, expect, it } from 'vitest';
import { BASE_DISTANCE, RACE_CAMERA, frameFor } from '../../src/render/framing';
import {
  SPEED_LINES,
  SPEED_LINES_REDUCED,
  SPEED_LINE_BAND,
  boostShare,
  flameSize,
  speedLines,
  widenFor,
} from '../../src/render/nitro-look';

describe('the nitro look', () => {
  it('follows the drawn speed: nothing at 200 km/h, all of it at 280', () => {
    expect(boostShare(40)).toBe(0);
    expect(boostShare(48)).toBe(0.5);
    expect(boostShare(56)).toBe(1);
    expect(flameSize(40)).toBe(0);
    expect(flameSize(30)).toBe(0);
    expect(flameSize(56)).toBe(1);
    expect(flameSize(56, true)).toBeCloseTo(0.6);
    expect(widenFor(40)).toBe(1);
    expect(widenFor(56)).toBeCloseTo(1.1);
    expect(widenFor(56, true)).toBeCloseTo(1.05);
  });

  it('pulls the camera back with the horizon line where it was (constitution VIII)', () => {
    for (const aspect of [1280 / 720, 390 / 844, 844 / 390]) {
      const normal = frameFor(aspect);
      const wide = frameFor(aspect, { ...RACE_CAMERA, baseDistance: BASE_DISTANCE * widenFor(56) });
      expect(wide.horizonShare).toBe(normal.horizonShare);
      expect(wide.distance).toBeCloseTo(normal.distance * 1.1);
      expect(wide.fovDeg).toBeLessThan(normal.fovDeg);
    }
  });

  it('draws the speed lines in the outer bands below the horizon only, fewer and fainter with Reduce effects', () => {
    const [w, h, horizon] = [390, 844, 148];
    expect(speedLines(40, 0, w, h, horizon)).toEqual([]);
    for (const distance of [0, 37.5, 1234]) {
      const full = speedLines(56, distance, w, h, horizon);
      const soft = speedLines(56, distance, w, h, horizon, true);
      expect(full).toHaveLength(SPEED_LINES);
      expect(soft).toHaveLength(SPEED_LINES_REDUCED);
      expect(soft[0]!.opacity).toBeCloseTo(full[0]!.opacity / 2);
      for (const line of [...full, ...soft]) {
        for (const x of [line.x1, line.x2]) {
          expect(x <= w * SPEED_LINE_BAND + 1e-9 || x >= w * (1 - SPEED_LINE_BAND) - 1e-9).toBe(
            true,
          );
        }
        expect(Math.min(line.y1, line.y2)).toBeGreaterThanOrEqual(horizon);
        expect(Math.max(line.y1, line.y2)).toBeLessThanOrEqual(h);
      }
    }
    expect(speedLines(48, 0, w, h, horizon).length).toBe(SPEED_LINES / 2);
  });
});
