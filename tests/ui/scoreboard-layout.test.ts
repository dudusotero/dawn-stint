import { describe, expect, it } from 'vitest';
import {
  EDGE,
  MIN_LABEL_PX,
  MIN_NUMBER_PX,
  SWEEP_MARGIN,
  scoreboardLayout,
  type Box,
  type Measure,
  valuePx,
} from '../../src/ui/scoreboard-layout';
import { TEXT } from '../../src/ui/text';
import { quickButtonLayout } from '../../src/ui/online-layout';
import { brakeRect, nitroRect, plainArea } from '../../src/ui/touch-layout';

// The car's sweep (`view().carSweep`, CSS px: from barrier to barrier at every road heading and
// steering angle) measured on a production build of this branch with `?race=1&debug=1&seed=1`, in
// headless Chromium (spec 005 task T014).
const SIZES: readonly { width: number; height: number; sweep: Box }[] = [
  { width: 1280, height: 720, sweep: { left: 498.0, top: 368.31, right: 831.48, bottom: 536.82 } },
  { width: 390, height: 844, sweep: { left: 52.83, top: 430.46, right: 386.58, bottom: 598.5 } },
  { width: 844, height: 390, sweep: { left: 345.08, top: 199.5, right: 525.72, bottom: 290.78 } },
];

/**
 * The board's size as the stylesheet draws it (spec 007): 14 px of padding each side, 4 above and 6
 * below; the day, the progress bar (4 px and 4 px of gap), the label, the number or "Meta cumprida"
 * and the speed with the distance, at `valuePx`; text widths per character close to Barlow
 * Condensed's measured 0.435 em (600) and 0.45 em (800 italic), with a margin.
 */
function measureFor(label: string): Measure {
  const longest = TEXT.pt.targetMet.length;
  return (numberPx, labelPx) => {
    const value = valuePx(labelPx);
    return {
      width:
        Math.max(
          label.length * 0.48 * labelPx,
          longest * 0.5 * numberPx,
          '200 km/h · 99,9 km'.length * 0.48 * value,
        ) + 28,
      height: numberPx + labelPx + 2 * value + 8 + 10,
    };
  };
}

describe('the scoreboard layout (FR-007, SC-006)', () => {
  for (const { width, height, sweep } of SIZES) {
    for (const language of ['en', 'pt'] as const) {
      it(`fits at ${width} × ${height} in ${language}`, () => {
        const layout = scoreboardLayout(
          { width, height },
          sweep,
          measureFor(TEXT[language].overtakesLeft),
        );
        const right = layout.left + layout.width;
        const bottom = layout.top + layout.height;
        expect(layout.left).toBeGreaterThanOrEqual(0);
        expect(layout.top).toBeGreaterThanOrEqual(0);
        expect(right).toBeLessThanOrEqual(width);
        expect(bottom).toBeLessThanOrEqual(height);
        expect(layout.top).toBeGreaterThanOrEqual(sweep.top);
        const apart =
          right <= sweep.left ||
          layout.left >= sweep.right ||
          bottom <= sweep.top ||
          layout.top >= sweep.bottom;
        expect(apart).toBe(true);
        expect(layout.numberPx).toBeGreaterThanOrEqual(MIN_NUMBER_PX);
        expect(layout.labelPx).toBeGreaterThanOrEqual(MIN_LABEL_PX);
        expect(layout.valuePx).toBeGreaterThanOrEqual(18);
      });
    }
  }

  it('prefers the bottom-left, then the bottom-right corner on a landscape viewport', () => {
    const measure: Measure = () => ({ width: 100, height: 60 });
    const viewport = { width: 800, height: 600 };
    expect(
      scoreboardLayout(viewport, { left: 300, top: 300, right: 500, bottom: 400 }, measure),
    ).toMatchObject({ place: 'left', left: EDGE, top: 600 - EDGE - 60, numberPx: 36 });
    expect(
      scoreboardLayout(viewport, { left: 0, top: 300, right: 500, bottom: 560 }, measure),
    ).toMatchObject({ place: 'right', left: 800 - EDGE - 100 });
  });

  it('prefers under the sweep on a portrait viewport, then the bottom-left and bottom-right corners', () => {
    const measure: Measure = () => ({ width: 100, height: 60 });
    const viewport = { width: 600, height: 800 };
    expect(
      scoreboardLayout(viewport, { left: 200, top: 300, right: 400, bottom: 400 }, measure),
    ).toMatchObject({ place: 'under', top: 400 + SWEEP_MARGIN, left: 250, numberPx: 36 });
    expect(
      scoreboardLayout(viewport, { left: 200, top: 300, right: 400, bottom: 760 }, measure),
    ).toMatchObject({ place: 'left', left: EDGE, top: 800 - EDGE - 60 });
    expect(
      scoreboardLayout(viewport, { left: 0, top: 300, right: 400, bottom: 760 }, measure),
    ).toMatchObject({ place: 'right', left: 600 - EDGE - 100 });
  });

  it('puts the board in a corner at the landscape Web QA sizes and under the car in portrait', () => {
    const places = SIZES.map(
      ({ width, height, sweep }) =>
        scoreboardLayout({ width, height }, sweep, measureFor(TEXT.pt.overtakesLeft)).place,
    );
    expect(places).toEqual(['left', 'under', 'left']);
  });

  it('shrinks the text to no less than 28 and 14 px when nothing fits', () => {
    const measure: Measure = (n, l) => ({ width: 100, height: n + l + 10 });
    const viewport = { width: 300, height: 600 };
    // Portrait. Room for a board 56 px high under the sweep, not 62.
    const layout = scoreboardLayout(
      viewport,
      { left: 0, top: 400, right: 300, bottom: 600 - EDGE - 56 - SWEEP_MARGIN },
      measure,
    );
    expect(layout.place).toBe('under');
    expect(layout.numberPx).toBeLessThan(36);
    expect(layout.numberPx).toBeGreaterThanOrEqual(MIN_NUMBER_PX);
    expect(layout.labelPx).toBeGreaterThanOrEqual(MIN_LABEL_PX);
  });
});

/**
 * Phones on their side with the browser's bar: the sweep as `SIZES`, and the board as drawn with the
 * nitro's row (spec 035): 171 × 147 px, 157 × 131 at the minimums.
 */
describe('scoreboardLayout in a window too short for the board beside the sweep', () => {
  const SHORT: readonly { width: number; height: number; sweep: Box }[] = [
    {
      width: 800,
      height: 290,
      sweep: { left: 342.81, top: 148.35, right: 477.12, bottom: 216.22 },
    },
    {
      width: 800,
      height: 280,
      sweep: { left: 344.78, top: 143.23, right: 474.47, bottom: 208.76 },
    },
    { width: 640, height: 260, sweep: { left: 268.72, top: 133.0, right: 389.15, bottom: 193.85 } },
    {
      width: 568,
      height: 250,
      sweep: { left: 234.69, top: 127.89, right: 350.49, bottom: 186.39 },
    },
  ];
  const measure: Measure = (n, l) => ({
    width: 157 + 7 * (l - MIN_LABEL_PX),
    height: 131 + (n - MIN_NUMBER_PX) + 4 * (l - MIN_LABEL_PX),
  });

  for (const { width, height, sweep } of SHORT) {
    it(`stands whole in a bottom corner at ${width} × ${height}, clear of the touch buttons`, () => {
      const alone = scoreboardLayout({ width, height }, sweep, measure);
      expect(alone).toMatchObject({ place: 'left', left: EDGE, numberPx: MIN_NUMBER_PX });
      for (const side of ['left', 'right'] as const) {
        const r = brakeRect(plainArea(width, height, 0.175 * height, side));
        const brake = { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height };
        const layout = scoreboardLayout({ width, height }, sweep, measure, brake);
        expect(layout.place).toBe(side === 'left' ? 'right' : 'left');
        expect(layout.top + layout.height).toBe(height - EDGE);
        expect(layout.left).toBeGreaterThanOrEqual(EDGE);
        expect(layout.left + layout.width).toBeLessThanOrEqual(width - EDGE);
      }
    });
  }

  it('takes the bottom-right corner when nothing is clear, never a place out of the window', () => {
    const layout = scoreboardLayout(
      { width: 320, height: 200 },
      { left: 90, top: 100, right: 230, bottom: 160 },
      measure,
    );
    expect(layout).toMatchObject({ place: 'right', top: 200 - EDGE - 131 });
  });
});

describe('scoreboardLayout with the touch brake button (spec 006 FR-005)', () => {
  const measure = measureFor(TEXT.pt.overtakesLeft);
  const overlaps = (a: Box, b: Box) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

  it('takes the other bottom corner in landscape, and stays put in portrait, clear of the brake', () => {
    for (const { width, height, sweep } of SIZES.slice(1)) {
      for (const side of ['left', 'right'] as const) {
        const r = brakeRect(plainArea(width, height, 0.175 * height, side));
        const brake = { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height };
        const plain = scoreboardLayout({ width, height }, sweep, measure);
        const layout = scoreboardLayout({ width, height }, sweep, measure, brake);
        const box = {
          left: layout.left,
          top: layout.top,
          right: layout.left + layout.width,
          bottom: layout.top + layout.height,
        };
        expect(overlaps(box, brake), `${width}x${height} ${side}`).toBe(false);
        if (width < height || side === 'right') expect(layout).toEqual(plain);
        else expect(layout.place).toBe('right');
      }
    }
  });
});

/**
 * Spec 044 US1: a phone held sideways under the browser's bar. The sweeps were measured on a
 * production build of this branch (`?race=1&debug=1&seed=1`, headless Chromium), and the board is
 * measured as drawn there with the nitro's row in Portuguese: 157 × 131 px at the minimums, 171 ×
 * 147 at the full size.
 */
describe('scoreboardLayout on a phone held sideways (spec 044)', () => {
  const measure: Measure = (n, l) => ({
    width: 157 + 7 * (l - MIN_LABEL_PX),
    height: 131 + (n - MIN_NUMBER_PX) + 4 * (l - MIN_LABEL_PX),
  });
  const LOW: Readonly<Record<string, { width: number; height: number; sweep: Box }>> = {
    '800 × 280': {
      width: 800,
      height: 280,
      sweep: { left: 344.78, top: 143.23, right: 474.47, bottom: 208.76 },
    },
    '740 × 280': {
      width: 740,
      height: 280,
      sweep: { left: 314.78, top: 143.23, right: 444.47, bottom: 208.76 },
    },
    '640 × 280': {
      width: 640,
      height: 280,
      sweep: { left: 264.78, top: 143.23, right: 394.47, bottom: 208.76 },
    },
    '667 × 331': {
      width: 667,
      height: 331,
      sweep: { left: 268.22, top: 169.32, right: 421.53, bottom: 246.79 },
    },
  };
  const overlaps = (a: Box, b: Box) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const box = (r: { x: number; y: number; width: number; height: number }): Box => ({
    left: r.x,
    top: r.y,
    right: r.x + r.width,
    bottom: r.y + r.height,
  });

  /** The board whole, clear of the sweep and of the whole touch column, the brake on each side. */
  function checkSideways(size: string, corner: boolean): void {
    const { width, height, sweep } = LOW[size]!;
    const alone = scoreboardLayout({ width, height }, sweep, measure);
    if (corner) expect(alone.place).toBe('left');
    for (const side of ['left', 'right'] as const) {
      const area = plainArea(width, height, 0.175 * height, side);
      const brake = box(brakeRect(area));
      const nitro = box(nitroRect(area));
      const column = {
        left: Math.min(brake.left, nitro.left),
        top: nitro.top,
        right: Math.max(brake.right, nitro.right),
        bottom: brake.bottom,
      };
      const layout = scoreboardLayout({ width, height }, sweep, measure, column);
      const board = {
        left: layout.left,
        top: layout.top,
        right: layout.left + layout.width,
        bottom: layout.top + layout.height,
      };
      // The pause button is placed after the board, clear of it (`pausePlace` in `main.ts`).
      const pause = box(
        quickButtonLayout(area, [
          {
            x: sweep.left,
            y: sweep.top,
            width: sweep.right - sweep.left,
            height: sweep.bottom - sweep.top,
          },
          {
            x: board.left,
            y: board.top,
            width: board.right - board.left,
            height: board.bottom - board.top,
          },
        ]),
      );
      if (corner) expect(layout.place, `${size} ${side}`).toBe(side === 'left' ? 'right' : 'left');
      expect(board.left).toBeGreaterThanOrEqual(EDGE);
      expect(board.top).toBeGreaterThanOrEqual(EDGE);
      expect(board.right).toBeLessThanOrEqual(width - EDGE);
      expect(board.bottom).toBeLessThanOrEqual(height - EDGE);
      expect(overlaps(board, sweep), `${size} ${side} sweep`).toBe(false);
      for (const button of [brake, nitro, pause]) {
        expect(overlaps(board, button), `${size} ${side} touch`).toBe(false);
      }
      expect(layout.numberPx).toBeGreaterThanOrEqual(MIN_NUMBER_PX);
      expect(layout.labelPx).toBeGreaterThanOrEqual(MIN_LABEL_PX);
    }
  }

  it('US1 AS1: whole in the bottom corner away from the touch buttons at 800, 740 and 640 × 280', () => {
    for (const size of ['800 × 280', '740 × 280', '640 × 280']) checkSideways(size, true);
  });

  it('US1 AS2: whole and clear of the sweep and the touch buttons at 667 × 331', () => {
    checkSideways('667 × 331', false);
  });
});
