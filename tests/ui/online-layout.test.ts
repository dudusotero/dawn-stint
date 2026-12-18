import { describe, expect, it } from 'vitest';
import type { Rect } from '../../src/ui/menu-layout';
import {
  MIN_ROW_PX,
  STANDINGS_EMS,
  STANDINGS_LINES,
  noticeLayout,
  rowsLayout,
  standingsLayout,
  watchLayout,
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
    expect(buttons.open).toBeUndefined();
  });

  it.each(SIZES)('with the host’s switch too, at %d × %d (spec 015)', (width, height) => {
    const { panel, message, buttons, textPx } = standingsLayout(width, height, true);
    const rects = [panel, buttons.rematch, buttons.menu, buttons.open!];
    rects.forEach((r, i) => {
      expect(Math.min(r.x, r.y)).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(width);
      expect(r.y + r.height).toBeLessThanOrEqual(height);
      expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(48);
      for (const other of rects.slice(i + 1)) expect(overlap(r, other)).toBe(false);
    });
    expect(message).toEqual(buttons.rematch);
    expect(textPx).toBeGreaterThanOrEqual(MIN_ROW_PX);
    expect(STANDINGS_LINES * 1.4 * textPx).toBeLessThanOrEqual(panel.height - 24);
  });
});

// As drawn by the production build (research R14): the horizon, the car's sweep, spec 007's
// scoreboard in a race and while watching (no brake button then), and the brake button.
const rect = (left: number, top: number, right: number, bottom: number): Rect => ({
  x: left,
  y: top,
  width: right - left,
  height: bottom - top,
});
const SCREENS = [
  {
    viewport: { width: 1280, height: 720 },
    horizonY: 126,
    sweep: rect(498, 368, 831, 537),
    board: rect(12, 594, 184, 708),
    watchBoard: rect(12, 594, 184, 708),
    brake: null,
  },
  {
    viewport: { width: 390, height: 844 },
    horizonY: 148,
    sweep: rect(53, 430, 387, 598),
    board: rect(134, 604, 305, 718),
    watchBoard: rect(134, 604, 305, 718),
    brake: rect(16, 740, 104, 828),
  },
  {
    viewport: { width: 844, height: 390 },
    horizonY: 68,
    sweep: rect(345, 200, 526, 291),
    board: rect(660, 264, 832, 378),
    watchBoard: rect(12, 264, 184, 378),
    brake: rect(16, 286, 104, 374),
  },
];
/** 8 rows of "8. WWWWWWWWWWWW Out · day 12" at 14 px. */
const ROWS_WIDTH = 204;

function expectInside(
  r: Rect,
  viewport: { width: number; height: number },
  horizonY: number,
): void {
  expect(r.x).toBeGreaterThanOrEqual(0);
  expect(r.y).toBeGreaterThan(horizonY);
  expect(r.x + r.width).toBeLessThanOrEqual(viewport.width);
  expect(r.y + r.height).toBeLessThanOrEqual(viewport.height);
}

describe('the panels over an online race (spec 014 FR-002 to FR-004, SC-001)', () => {
  it.each(SCREENS)(
    'keep 8 rows clear of the race at $viewport.width × $viewport.height (US2-3)',
    ({ viewport, horizonY, sweep, board, brake }) => {
      const rows = rowsLayout(viewport, horizonY, ROWS_WIDTH, 8);
      expectInside(rows, viewport, horizonY);
      expect(rows.height).toBeGreaterThanOrEqual(8 * 18);
      for (const other of [sweep, board, brake])
        if (other) expect(overlap(rows, other)).toBe(false);
    },
  );

  it.each(SCREENS)(
    'keep the notice and the watch bar clear at $viewport.width × $viewport.height',
    ({ viewport, horizonY, sweep, watchBoard }) => {
      const rows = rowsLayout(viewport, horizonY, ROWS_WIDTH, 8);
      const notice = noticeLayout(viewport, horizonY, rows);
      const { left, top } = { left: watchBoard.x, top: watchBoard.y };
      const bar = watchLayout(viewport, {
        left,
        top,
        right: left + watchBoard.width,
        bottom: top + watchBoard.height,
      });
      const { label, previous, next, menu } = bar;
      const boxes = [notice, label, previous, next, menu];
      for (const box of boxes) expectInside(box, viewport, horizonY);
      for (const button of [previous, next, menu]) {
        expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(48);
      }
      const all = [rows, sweep, watchBoard, ...boxes];
      all.forEach((a, i) => {
        for (const b of all.slice(i + 1)) expect(overlap(a, b)).toBe(false);
      });
    },
  );
});
