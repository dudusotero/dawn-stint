/** Spec 028 FR-004, SC-003: "You got away!" in the fine notice's place, for 180 race ticks. */
import { describe, expect, it } from 'vitest';
import { awardLayout } from '../../src/ui/award';
import {
  FINE_FONT_PX,
  FINE_HEIGHT_PX,
  FINE_NOTICE_TICKS,
  fineLayout,
  getawayTicksLeft,
  policeNotice,
} from '../../src/ui/fine-layout';
import type { Fine } from '../../src/core/police';
import type { Rect } from '../../src/ui/menu-layout';
import { quickButtonLayout } from '../../src/ui/online-layout';
import { TEXT } from '../../src/ui/text';
import { brakeRect, plainArea, ringOverhang } from '../../src/ui/touch-layout';

const rect = (left: number, top: number, right: number, bottom: number): Rect => ({
  x: left,
  y: top,
  width: right - left,
  height: bottom - top,
});
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// As drawn by the production build (tests/ui/fine-layout.test.ts's measures).
const SCREENS = [
  {
    w: 1280,
    h: 720,
    horizon: 126,
    side: 'left' as const,
    touch: false,
    sweep: rect(498, 368, 831, 537),
    board: rect(12, 594, 183, 708),
  },
  {
    w: 390,
    h: 844,
    horizon: 147.7,
    side: 'left' as const,
    touch: true,
    sweep: rect(53, 430, 387, 598),
    board: rect(134, 604, 305, 718),
  },
  {
    w: 390,
    h: 844,
    horizon: 147.7,
    side: 'right' as const,
    touch: true,
    sweep: rect(53, 430, 387, 598),
    board: rect(134, 604, 305, 718),
  },
  {
    w: 844,
    h: 390,
    horizon: 68.25,
    side: 'left' as const,
    touch: true,
    sweep: rect(345, 200, 526, 291),
    board: rect(661, 264, 832, 378),
  },
  {
    w: 844,
    h: 390,
    horizon: 68.25,
    side: 'right' as const,
    touch: true,
    sweep: rect(345, 200, 526, 291),
    board: rect(12, 264, 183, 378),
  },
];
const widthOf = (text: string): number =>
  Math.ceil((text.length * 0.45 * FINE_FONT_PX + 28) * 1.05);

describe('the getaway notice (FR-004)', () => {
  const pursuit = { vehicleId: 7, start: 445, end: 1345 };

  it('shows for 180 race ticks from a clean end, never for a race ended on that tick', () => {
    expect(getawayTicksLeft(null, null, 1400)).toBe(0);
    expect(getawayTicksLeft(pursuit, null, 1344)).toBe(0);
    expect(getawayTicksLeft(pursuit, null, 1345)).toBe(FINE_NOTICE_TICKS);
    expect(getawayTicksLeft(pursuit, null, 1524)).toBe(1);
    expect(getawayTicksLeft(pursuit, null, 1525)).toBe(0);
    expect(getawayTicksLeft(pursuit, { endTick: 1345 }, 1345)).toBe(0);
    expect(getawayTicksLeft(pursuit, { endTick: 1400 }, 1400)).toBe(125);
  });

  it('gives the place to the newer of a fine and a getaway', () => {
    const notice = (lastFine: Fine | null, p: typeof pursuit | null) =>
      policeNotice({ lastFine, lastPass: null, pursuit: p }, null, 1400);
    expect(notice(null, pursuit)).toEqual({ kind: 'getaway', ticksLeft: 125 });
    const before = { tick: 1300, roadDay: 2, added: 10, shown: 160 };
    expect(notice(before, pursuit)?.kind).toBe('getaway');
    const after = { tick: 1380, roadDay: 2, added: 10, shown: 160 };
    expect(notice(after, pursuit)).toEqual({ kind: 'fine', ticksLeft: 160 });
    expect(notice(before, null)).toEqual({ kind: 'fine', ticksLeft: 80 });
    expect(notice(null, null)).toBeNull();
  });

  for (const language of ['en', 'pt'] as const) {
    it.each(SCREENS)(`is clear of everything at $w × $h, brake $side, in ${language}`, (screen) => {
      const { w, h, horizon, side, touch, sweep, board } = screen;
      const area = plainArea(w, h, horizon, side);
      const avoid = touch
        ? [brakeRect(area), quickButtonLayout(area, [ringOverhang(area), sweep, board])]
        : [];
      // The "Clean getaway" achievement's notice, earned on the same tick.
      const award = awardLayout(area, 262, sweep, board, avoid);
      const width = widthOf(TEXT[language].gotAway);
      const place = fineLayout(area, width, sweep, board, avoid, award);
      expect(place.height).toBe(FINE_HEIGHT_PX);
      expect(place.x).toBeGreaterThanOrEqual(12);
      expect(place.x + place.width).toBeLessThanOrEqual(w - 12);
      expect(place.y).toBeGreaterThan(horizon);
      expect(place.y + place.height).toBeLessThanOrEqual(h - 12);
      for (const other of [...avoid, sweep, board, award])
        expect(overlap(place, other), JSON.stringify({ place, other })).toBe(false);
    });
  }
});
