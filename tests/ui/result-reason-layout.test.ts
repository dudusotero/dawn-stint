/**
 * Spec 050 SC-004 (FR-004) and US1 scenarios 3 and 4: the result panel with the reason and the tip
 * at the eleven sizes, both languages, the longest reason and tip, an achievement's line and the
 * buttons: every text inside its box at 16 px or more, every button at least 48 px, nothing over
 * anything; the tip shown at the seven sizes taller than 331 px (stacked in the panel), and beside
 * the rows on the four lowest, where it may be left out.
 */
import { describe, expect, it } from 'vitest';
import { ALL_TIPS, LONGEST_REASONS, wrapLines } from '../../src/ui/end-reason';
import {
  LINE_SHARE,
  MIN_BUTTON_PX,
  MIN_TEXT_PX,
  PANEL_LINES,
  PANEL_PAD_PX,
  RESULT_PAD_X,
  ROW_EMS,
  menuLayout,
  resultSide,
  type Rect,
} from '../../src/ui/menu-layout';

const SIZES: [number, number][] = [
  [1280, 720],
  [844, 390],
  [800, 280],
  [740, 280],
  [640, 280],
  [667, 331],
  [390, 664],
  [393, 659],
  [360, 640],
  [412, 732],
  [390, 844],
];
const LOWEST = new Set(['800x280', '740x280', '640x280', '667x331']);

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inside = (r: Rect, w: number, h: number): boolean =>
  r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;

describe('the result panel with the reason and the tip (FR-004)', () => {
  it.each(SIZES)('fits everything at %d × %d', (w, h) => {
    for (const daily of [false, true]) {
      const layout = menuLayout('result', w, h, true, false, false, undefined, false, daily);
      const panel = layout.panel!;
      const pad = layout.panelPad ?? PANEL_PAD_PX;
      const px = layout.textPx;
      expect(px).toBeGreaterThanOrEqual(MIN_TEXT_PX);
      const buttons = Object.values(layout.buttons) as Rect[];
      const boxes = [panel, ...(layout.side ? [layout.side] : [])];
      for (const r of [...boxes, ...buttons]) expect(inside(r, w, h)).toBe(true);
      for (const b of buttons) {
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
        for (const box of boxes) expect(overlaps(b, box)).toBe(false);
      }
      if (layout.side) expect(overlaps(panel, layout.side)).toBe(false);
      // The rows at their size, never smaller for the tip.
      expect(Math.ceil(ROW_EMS * px) + 2 * RESULT_PAD_X).toBeLessThanOrEqual(panel.width + 8);
      const inner = panel.width - 2 * RESULT_PAD_X;
      const key = `${w}x${h}`;
      if (layout.side === undefined) {
        expect(LOWEST.has(key)).toBe(false);
        // Stacked: the heading, the longest reason and tip, four rows, the mark and the award.
        for (const reason of LONGEST_REASONS)
          for (const tip of ALL_TIPS) {
            const lines =
              PANEL_LINES + LINE_SHARE * (wrapLines(reason, inner, px) + wrapLines(tip, inner, px));
            expect(lines * px + 2 * pad, `${reason} / ${tip}`).toBeLessThanOrEqual(panel.height);
          }
      } else {
        expect(LOWEST.has(key)).toBe(true);
        // Beside the rows: the rows' lines in the panel as spec 044 has them (the heading, four
        // rows, the new best and the achievement: 10.9 em), the reason always beside them.
        expect(10.9 * px + 2 * pad).toBeLessThanOrEqual(panel.height);
        for (const reason of LONGEST_REASONS)
          for (const tip of ALL_TIPS) {
            const fit = resultSide(layout.side, pad, px, reason, tip);
            expect(fit.px).toBeGreaterThanOrEqual(MIN_TEXT_PX);
            const width = layout.side.width - 2 * RESULT_PAD_X;
            const lines =
              wrapLines(reason, width, fit.px) + (fit.tipShown ? wrapLines(tip, width, fit.px) : 0);
            expect(LINE_SHARE * fit.px * lines + 2 * pad).toBeLessThanOrEqual(layout.side.height);
          }
      }
    }
  });

  it('shows the tip at 844 × 390 with the buttons in one row', () => {
    const layout = menuLayout('result', 844, 390);
    expect(layout.side).toBeUndefined();
    expect(layout.buttons.menu!.y).toBe(layout.buttons.raceAgain!.y);
  });

  it('shows the pursuit tip beside the rows at the four lowest sizes', () => {
    for (const [w, h] of SIZES.filter(([w, h]) => LOWEST.has(`${w}x${h}`))) {
      const layout = menuLayout('result', w, h, true);
      const pad = layout.panelPad ?? PANEL_PAD_PX;
      for (const tip of ALL_TIPS) {
        // The target reason with the most digits, then each tip.
        const fit = resultSide(layout.side!, pad, layout.textPx, LONGEST_REASONS[2]!, tip);
        expect(fit.tipShown, `${w}x${h}: ${tip}`).toBe(true);
      }
    }
  });
});
