/** Spec 021 FR-004, FR-005: the notices' queue and their place beside the road. */
import { describe, expect, it } from 'vitest';
import {
  AWARD_HEIGHT_PX,
  AWARD_MS,
  NO_AWARDS,
  addAwards,
  awardLayout,
  stepAwards,
} from '../../src/ui/award';
import type { Rect } from '../../src/ui/menu-layout';
import {
  MAX_ROWS_PX,
  noticeLayout,
  quickButtonLayout,
  quickChoiceLayout,
  rowsLayout,
} from '../../src/ui/online-layout';
import { brakeRect, nitroRect, plainArea, ringOverhang } from '../../src/ui/touch-layout';

describe('the queue (FR-004)', () => {
  const two = addAwards(NO_AWARDS, ['day1', 'cleanDay']);

  it('shows one after the other for 4 s each (US1-2)', () => {
    let awards = stepAwards(two, 1000, 'race');
    expect(awards).toEqual({ queue: ['day1', 'cleanDay'], place: 'race', since: 1000 });
    awards = stepAwards(awards, 1000 + AWARD_MS - 1, 'race');
    expect(awards.queue[0]).toBe('day1');
    awards = stepAwards(awards, 1000 + AWARD_MS, 'race');
    expect(awards).toEqual({ queue: ['cleanDay'], place: 'race', since: 1000 + AWARD_MS });
    expect(stepAwards(awards, 1000 + 2 * AWARD_MS, 'race')).toEqual(NO_AWARDS);
  });

  it('waits with no place, and one interrupted shows again whole', () => {
    const waiting = stepAwards(two, 1000, null);
    expect(waiting).toMatchObject({ queue: two.queue, place: null });
    const shown = stepAwards(waiting, 2000, 'race');
    const paused = stepAwards(shown, 5000, null);
    expect(paused).toMatchObject({ queue: two.queue, place: null });
    expect(stepAwards(paused, 9000, 'race')).toMatchObject({ queue: two.queue, since: 9000 });
    // The race ends under it: it starts again in the result's panel.
    expect(stepAwards(shown, 5000, 'result')).toEqual({
      queue: two.queue,
      place: 'result',
      since: 5000,
    });
  });

  it('costs nothing while empty', () => {
    expect(stepAwards(NO_AWARDS, 5000, 'race')).toBe(NO_AWARDS);
    expect(addAwards(NO_AWARDS, [])).toBe(NO_AWARDS);
  });
});

const rect = (left: number, top: number, right: number, bottom: number): Rect => ({
  x: left,
  y: top,
  width: right - left,
  height: bottom - top,
});
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// As drawn by the production build: the horizon, the car's sweep and the scoreboard with the brake
// on either side (none at 1280 × 720, by keyboard).
const LEFT = 'left' as const;
const RIGHT = 'right' as const;
const SCREENS = [
  {
    w: 1280,
    h: 720,
    horizon: 126,
    side: LEFT,
    touch: false,
    sweep: rect(498, 368, 831, 537),
    board: rect(12, 594, 183, 708),
  },
  {
    w: 390,
    h: 844,
    horizon: 147.7,
    side: LEFT,
    touch: true,
    sweep: rect(53, 430, 387, 598),
    board: rect(134, 604, 305, 718),
  },
  {
    w: 390,
    h: 844,
    horizon: 147.7,
    side: RIGHT,
    touch: true,
    sweep: rect(53, 430, 387, 598),
    board: rect(134, 604, 305, 718),
  },
  {
    w: 844,
    h: 390,
    horizon: 68.25,
    side: LEFT,
    touch: true,
    sweep: rect(345, 200, 526, 291),
    board: rect(661, 264, 832, 378),
  },
  {
    w: 844,
    h: 390,
    horizon: 68.25,
    side: RIGHT,
    touch: true,
    sweep: rect(345, 200, 526, 291),
    board: rect(12, 264, 183, 378),
  },
  // Other phones held upright, where the scoreboard may be in a corner.
  {
    w: 375,
    h: 667,
    horizon: 116.7,
    side: LEFT,
    touch: true,
    sweep: rect(71, 340, 345, 478),
    board: rect(122, 484, 294, 598),
  },
  {
    w: 375,
    h: 667,
    horizon: 116.7,
    side: RIGHT,
    touch: true,
    sweep: rect(71, 340, 345, 478),
    board: rect(12, 541, 183, 655),
  },
  {
    w: 360,
    h: 640,
    horizon: 112,
    side: RIGHT,
    touch: true,
    sweep: rect(68, 327, 331, 459),
    board: rect(12, 514, 183, 628),
  },
];
/**
 * Phones held sideways with the browser's bars on screen, as drawn: with the brake on the right the
 * touch buttons reach up to the notice's line.
 */
const LOW_WINDOWS = [
  { w: 800, h: 280, horizon: 49, sweep: rect(344, 143, 475, 209), boardW: 157, boardH: 131 },
  { w: 740, h: 280, horizon: 49, sweep: rect(314, 143, 445, 209), boardW: 157, boardH: 131 },
  { w: 667, h: 331, horizon: 57.93, sweep: rect(268, 169, 422, 247), boardW: 172, boardH: 147 },
  { w: 640, h: 280, horizon: 49, sweep: rect(264, 143, 395, 209), boardW: 157, boardH: 131 },
].flatMap(({ boardW, boardH, ...screen }) => [
  {
    ...screen,
    side: LEFT,
    board: rect(screen.w - 12 - boardW, screen.h - 12 - boardH, screen.w - 12, screen.h - 12),
  },
  {
    ...screen,
    side: RIGHT,
    board: rect(12, screen.h - 12 - boardH, 12 + boardW, screen.h - 12),
  },
]);
/**
 * The longest name at 18 px with the mark and the padding: in the typeface ("Comboio de emergência",
 * spec 027, measured 211 px), and in the fallback for spec 021's names, while the typeface loads.
 */
const WIDTH = 218;
const FALLBACK_WIDTH = 262;
const QA_WIDTHS = new Set([1280, 390, 844]);

describe('the place beside the road (FR-005, SC-004)', () => {
  it.each(SCREENS)('is clear of everything at $w × $h, brake $side', (screen) => {
    const { w, h, horizon, side, touch, sweep, board } = screen;
    const area = plainArea(w, h, horizon, side);
    const viewport = { width: w, height: h };
    const rows = rowsLayout(viewport, horizon, MAX_ROWS_PX, 8);
    const brake = touch ? [brakeRect(area)] : [];
    // The pause button of a race alone and the messages button of one online, one at a time.
    const pause = quickButtonLayout(area, [ringOverhang(area), sweep, board]);
    const messages = quickButtonLayout(area, [sweep, rows, board, ...brake]);
    for (const width of QA_WIDTHS.has(w) ? [WIDTH, FALLBACK_WIDTH] : [WIDTH])
      for (const button of touch ? [pause, messages] : []) {
        const avoid = [...brake, button];
        const place = awardLayout(area, width, sweep, board, avoid);
        expect(place).toMatchObject({ width, height: AWARD_HEIGHT_PX });
        expect(place.x).toBeGreaterThanOrEqual(12);
        expect(place.x + width).toBeLessThanOrEqual(w - 12);
        expect(place.y).toBeGreaterThan(horizon);
        expect(place.y + place.height).toBeLessThanOrEqual(h);
        for (const other of [...avoid, sweep, board, rows])
          expect(overlap(place, other)).toBe(false);
        if (w < h) expect(place.y).toBeGreaterThan(sweep.y + sweep.height);
        else {
          const { panel } = quickChoiceLayout(area, {
            left: sweep.x,
            top: sweep.y,
            right: sweep.x + sweep.width,
            bottom: sweep.y + sweep.height,
          });
          expect(overlap(place, panel)).toBe(false);
        }
      }
  });

  it.each(LOW_WINDOWS)('is clear of the touch buttons at $w × $h, brake $side', (screen) => {
    const { w, h, horizon, side, sweep, board } = screen;
    const area = plainArea(w, h, horizon, side);
    const brake = brakeRect(area);
    const nitro = nitroRect(area);
    const buttons = [
      // One box, as the race gives it.
      rect(
        Math.min(brake.x, nitro.x),
        nitro.y,
        Math.max(brake.x + brake.width, nitro.x + nitro.width),
        brake.y + brake.height,
      ),
      quickButtonLayout(area, [ringOverhang(area), sweep, board]),
    ];
    const place = awardLayout(area, WIDTH, sweep, board, buttons);
    expect(place).toMatchObject({ width: WIDTH, height: AWARD_HEIGHT_PX, where: 'landscape' });
    expect(place.x).toBeGreaterThanOrEqual(12);
    expect(place.x + place.width).toBeLessThanOrEqual(w - 12);
    expect(place.y).toBeGreaterThan(horizon);
    for (const other of [...buttons, sweep, board]) expect(overlap(place, other)).toBe(false);
    // The right edge, as on every wide screen, where no button is in the way.
    if (side === LEFT) expect(place.x + place.width).toBe(w - 12);
  });

  it('keeps right of the road at the two wide sizes, in the spec’s bounds', () => {
    for (const { w, h, horizon, side, sweep, board } of SCREENS.filter((s) => s.w > s.h)) {
      const place = awardLayout(plainArea(w, h, horizon, side), 262, sweep, board, []);
      expect(place.x).toBeGreaterThanOrEqual(w === 1280 ? 760 : 500);
      expect(place.y + place.height).toBeLessThanOrEqual(w === 1280 ? 200 : 140);
    }
  });

  it('stays inside a phone’s safe area held sideways', () => {
    const area = {
      ...plainArea(844, 390, 68.25, LEFT),
      safe: { left: 47, top: 0, right: 797, bottom: 369 },
    };
    const place = awardLayout(area, 200, rect(345, 200, 526, 291), rect(661, 264, 832, 378), []);
    expect(place.x + place.width).toBe(785);
  });

  it('fits the out notice’s box while watching, with 8 rows', () => {
    for (const { w, h, horizon } of SCREENS) {
      const viewport = { width: w, height: h };
      const out = noticeLayout(viewport, horizon, rowsLayout(viewport, horizon, MAX_ROWS_PX, 8));
      expect(out.width).toBeGreaterThanOrEqual(FALLBACK_WIDTH);
      expect(out.height).toBeGreaterThanOrEqual(AWARD_HEIGHT_PX);
    }
  });
});
