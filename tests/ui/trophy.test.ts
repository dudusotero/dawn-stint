/** Spec 011 US2: the trophy for five days. */
import { describe, expect, it } from 'vitest';
import { isBetterResult } from '../../src/core/days';
import {
  LINE_SHARE,
  MIN_TEXT_PX,
  PANEL_LINES,
  PANEL_PAD_PX,
  menuLayout,
} from '../../src/ui/menu-layout';
import { TEXT } from '../../src/ui/text';
import { TROPHY_DAYS, hasTrophy } from '../../src/ui/trophy';

describe('the trophy (spec 011)', () => {
  it('shows on a result of 5 days or more with its text in both languages (US2-1)', () => {
    expect(TROPHY_DAYS).toBe(5);
    expect([5, 6, 12].map(hasTrophy)).toEqual([true, true, true]);
    expect(TEXT.en.trophy).toBe('Trophy! 5 days completed');
    expect(TEXT.pt.trophy).toBe('Troféu! 5 dias completos');
  });

  it('does not show under 5 days, whatever the saved best (US2-2)', () => {
    // The result screen reads the ended race's days, never the best's.
    expect([0, 1, 4].map(hasTrophy)).toEqual([false, false, false]);
  });

  it('follows the saved best on the title screen (US2-3)', () => {
    expect(hasTrophy(null)).toBe(false);
    expect(hasTrophy(undefined)).toBe(false);
    // A best of 5 days stays the best against a later race of 4: the mark stays.
    const best = { days: 5, distance: 40000 };
    expect(isBetterResult({ days: 4, distance: 60000 }, best)).toBe(false);
    expect(hasTrophy(best.days)).toBe(true);
  });

  it('leaves room for the trophy line in the result panel at every Web QA size (FR-005)', () => {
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
