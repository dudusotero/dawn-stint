import { describe, expect, it } from 'vitest';
import type { Rect } from '../../src/ui/menu-layout';
import {
  MIN_ROW_PX,
  STANDINGS_EMS,
  STANDINGS_LINES,
  standingsLayout,
} from '../../src/ui/online-layout';

const SIZES = [
  [1280, 720],
  [390, 844],
  [844, 390],
] as const;

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the standings (spec 014 FR-006, SC-001)', () => {
  it.each(SIZES)('fit 8 rows and 12-character names at %d × %d', (width, height) => {
    const { panel, message, buttons, textPx } = standingsLayout(width, height);
    const { rematch, menu } = buttons;
    for (const r of [panel, rematch, menu]) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(width);
      expect(r.y + r.height).toBeLessThanOrEqual(height);
    }
    expect(overlap(panel, rematch) || overlap(panel, menu) || overlap(rematch, menu)).toBe(false);
    for (const r of [rematch, menu]) expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(48);
    expect(message).toEqual(rematch);
    expect(textPx).toBeGreaterThanOrEqual(MIN_ROW_PX);
    expect(STANDINGS_LINES * 1.4 * textPx).toBeLessThanOrEqual(panel.height - 24);
    expect(STANDINGS_EMS * textPx).toBeLessThanOrEqual(panel.width - 24);
  });
});
