/** Spec 011 FR-006: the mark beside the best of five days, and the panels' room for a notice. */
import { describe, expect, it } from 'vitest';
import { isBetterResult } from '../../src/core/days';
import {
  LINE_SHARE,
  MIN_TEXT_PX,
  PANEL_LINES,
  PANEL_PAD_PX,
  menuLayout,
} from '../../src/ui/menu-layout';
import { TROPHY_DAYS, hasTrophy } from '../../src/ui/trophy';

describe('the trophy’s mark (spec 011)', () => {
  it('follows the saved best on the title screen (US2-3)', () => {
    expect(TROPHY_DAYS).toBe(5);
    expect([0, 4, 5, 12].map(hasTrophy)).toEqual([false, false, true, true]);
    expect(hasTrophy(null)).toBe(false);
    expect(hasTrophy(undefined)).toBe(false);
    // A best of 5 days stays the best against a later race of 4: the mark stays.
    const best = { days: 5, distance: 40000 };
    expect(isBetterResult({ days: 4, distance: 60000 }, best)).toBe(false);
    expect(hasTrophy(best.days)).toBe(true);
  });

  it('leaves room for a notice in the result panel at every Web QA size (spec 021 FR-006)', () => {
    expect(PANEL_LINES).toBeCloseTo(8 * LINE_SHARE, 12);
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [844, 390],
    ] as const) {
      const { panel, textPx } = menuLayout('result', width, height);
      expect(textPx).toBeGreaterThanOrEqual(MIN_TEXT_PX);
      expect(panel!.height).toBeGreaterThanOrEqual(PANEL_LINES * textPx + 2 * PANEL_PAD_PX);
    }
  });
});
