/**
 * Spec 026 FR-006: the fine's notice beside the scoreboard, for 180 ticks of the race; spec 031
 * FR-004, FR-005: its text with the speed read, and "Radar: OK" in its place for 120 ticks.
 */
import { describe, expect, it } from 'vitest';
import { awardLayout } from '../../src/ui/award';
import {
  FINE_FONT_PX,
  FINE_HEIGHT_PX,
  FINE_NOTICE_TICKS,
  OK_FONT_PX,
  OK_NOTICE_TICKS,
  fineLayout,
  fineTicksLeft,
  okTicksLeft,
  policeNotice,
} from '../../src/ui/fine-layout';
import { photoTexts } from '../../src/ui/format';
import type { Rect } from '../../src/ui/menu-layout';
import { quickButtonLayout } from '../../src/ui/online-layout';
import { LABEL_PX, valuePx } from '../../src/ui/scoreboard-layout';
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
 * The notice's width for its text: Barlow Condensed's 800 italic at 0.45 em a character (spec 007's
 * measure), its 14 px of padding each side, and 5 % to spare.
 */
const widthsOf = (text: string): number[] => [
  Math.ceil((text.length * 0.45 * FINE_FONT_PX + 28) * 1.05),
];

/** The screens FR-006 names. */
const REQUIRED = new Set(['1280×720', '390×844', '844×390']);

describe('the fine notice beside the scoreboard (FR-006)', () => {
  it('shows for 180 ticks of the race from the fine', () => {
    const fine = { tick: 1000, roadDay: 2, added: 10, shown: 168 };
    expect(fineTicksLeft(null, 1000)).toBe(0);
    expect(fineTicksLeft(fine, 999)).toBe(0);
    expect(fineTicksLeft(fine, 1000)).toBe(FINE_NOTICE_TICKS);
    expect(fineTicksLeft(fine, 1179)).toBe(1);
    expect(fineTicksLeft(fine, 1180)).toBe(0);
  });

  it('the photo reads the speed and the overtakes added, capped by the target (spec 037 FR-005)', () => {
    expect(photoTexts({ shown: 168, added: 10 }, 'en')).toEqual({
      speed: '168 km/h',
      added: '+10',
      accessible: 'Fined: 168 km/h, +10',
      notice: '168 km/h: +10',
    });
    expect(photoTexts({ shown: 152, added: 3 }, 'pt')).toEqual({
      speed: '152 km/h',
      added: '+3',
      accessible: 'Multado: 152 km/h, +3',
      notice: '152 km/h: +3',
    });
    for (const language of ['en', 'pt'] as const) expect(TEXT[language].radarOk).toBe('Radar: OK');
  });

  it('shows "Radar: OK" for 120 ticks after a wholly clean stretch, smaller (spec 031 FR-005, spec 036 FR-002)', () => {
    const pass = { tick: 2000, roadDay: 2, shown: 120, top: 120, reward: 1 };
    expect(OK_NOTICE_TICKS).toBe(120);
    expect(okTicksLeft(pass, 1999)).toBe(0);
    expect(okTicksLeft(pass, 2000)).toBe(120);
    expect(okTicksLeft(pass, 2119)).toBe(1);
    expect(okTicksLeft(pass, 2120)).toBe(0);
    // Above the limit, met day or not, no "Radar: OK".
    expect(okTicksLeft({ ...pass, shown: 121, top: 121 }, 2000)).toBe(0);
    // A stretch over only before the line: no "Radar: OK" (spec 036).
    expect(okTicksLeft({ ...pass, shown: 102, top: 164, reward: 0 }, 2000)).toBe(0);
    // Full tanks: clean, no nitro added, still "Radar: OK".
    expect(okTicksLeft({ ...pass, reward: 0 }, 2000)).toBe(120);
    expect(OK_FONT_PX).toBe(LABEL_PX);
    expect(OK_FONT_PX).toBeLessThan(FINE_FONT_PX);
  });

  it('gives the place to the newest of a fine, "Radar: OK" and a getaway', () => {
    const fine = { tick: 1000, roadDay: 2, added: 10, shown: 168 };
    const pass = { tick: 1100, roadDay: 3, shown: 100, top: 100, reward: 1 };
    const pursuit = { vehicleId: 3, start: 150, end: 1050 };
    const at = (tick: number, lastFine = fine as typeof fine | null) =>
      policeNotice({ lastFine, lastPass: pass, pursuit }, null, tick);
    expect(at(1020)).toEqual({ kind: 'fine', ticksLeft: 160 });
    expect(at(1060)).toEqual({ kind: 'getaway', ticksLeft: 170 });
    expect(at(1100)).toEqual({ kind: 'ok', ticksLeft: 120 });
    expect(at(1230)).toBeNull();
    // A fine's pass is above the limit: no "Radar: OK" with it.
    const fined = {
      lastFine: fine,
      lastPass: { tick: 1000, roadDay: 2, shown: 168, top: 168, reward: 0 },
      pursuit: null,
    };
    expect(policeNotice(fined, null, 1000)).toEqual({ kind: 'fine', ticksLeft: 180 });
  });

  it("is at least as large as the scoreboard's texts", () => {
    expect(FINE_FONT_PX).toBeGreaterThanOrEqual(valuePx(LABEL_PX));
    expect(FINE_HEIGHT_PX).toBeGreaterThan(FINE_FONT_PX);
  });

  for (const language of ['en', 'pt'] as const) {
    it.each(SCREENS.filter((s) => REQUIRED.has(`${s.w}×${s.h}`)))(
      `is clear of everything at $w × $h, brake $side, in ${language}`,
      (screen) => {
        const { w, h, horizon, side, touch, sweep, board } = screen;
        const area = plainArea(w, h, horizon, side);
        const brake = touch ? [brakeRect(area)] : [];
        const pause = quickButtonLayout(area, [ringOverhang(area), sweep, board]);
        const avoid = touch ? [...brake, pause] : [];
        const award = awardLayout(area, 262, sweep, board, avoid);
        for (const width of widthsOf(TEXT[language].gotAway)) {
          for (const shown of [null, award]) {
            const place = fineLayout(area, width, sweep, board, avoid, shown);
            expect(place.height).toBe(FINE_HEIGHT_PX);
            expect(place.width).toBe(width);
            expect(place.x).toBeGreaterThanOrEqual(12);
            expect(place.x + place.width).toBeLessThanOrEqual(w - 12);
            expect(place.y).toBeGreaterThan(horizon);
            expect(place.y + place.height).toBeLessThanOrEqual(h - 12);
            for (const other of [...avoid, sweep, board, ...(shown ? [shown] : [])])
              expect(overlap(place, other), JSON.stringify({ place, other })).toBe(false);
            // Beside the scoreboard: within a row of it, up or down.
            const gap = Math.max(
              board.y - (place.y + place.height),
              place.y - (board.y + board.height),
            );
            expect(gap).toBeLessThanOrEqual(3 * (FINE_HEIGHT_PX + 6));
          }
        }
      },
    );
  }
});
