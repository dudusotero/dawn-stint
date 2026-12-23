/** Spec 028 FR-005, SC-003: the arrest scene's caption over the road ahead of the car. */
import { describe, expect, it } from 'vitest';
import { CAPTION_HEIGHT_PX, CAPTION_PX, captionLayout } from '../../src/ui/arrest-layout';
import type { Rect } from '../../src/ui/menu-layout';
import { TEXT } from '../../src/ui/text';
import { plainArea } from '../../src/ui/touch-layout';

const rect = (left: number, top: number, right: number, bottom: number): Rect => ({
  x: left,
  y: top,
  width: right - left,
  height: bottom - top,
});
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// The car's sweep as drawn (tests/ui/fine-layout.test.ts), with the car anywhere in it and the
// pursuer 6 to 8 m behind it, lower on the screen and partly below its bottom edge.
const SCREENS = [
  { w: 1280, h: 720, horizon: 126, sweep: rect(498, 368, 831, 537) },
  { w: 390, h: 844, horizon: 147.7, sweep: rect(53, 430, 387, 598) },
  { w: 844, h: 390, horizon: 68.25, sweep: rect(345, 200, 526, 291) },
];
const widthOf = (text: string): number => Math.ceil((text.length * 0.5 * CAPTION_PX + 36) * 1.05);

describe('the caption (FR-005)', () => {
  it('is at least 32 px high', () => {
    expect(CAPTION_PX).toBeGreaterThanOrEqual(32);
    expect(CAPTION_HEIGHT_PX).toBeGreaterThan(CAPTION_PX);
  });

  for (const language of ['en', 'pt'] as const) {
    it.each(SCREENS)(
      `stands over the road ahead, clear of both cars, at $w × $h in ${language}`,
      (screen) => {
        const { w, h, horizon, sweep } = screen;
        const area = plainArea(w, h, horizon, 'left');
        const width = widthOf(TEXT[language].busted);
        const carW = sweep.width / 3;
        for (const share of [0, 0.5, 1]) {
          const x = sweep.x + share * (sweep.width - carW);
          const car = rect(x, sweep.y + sweep.height / 3, x + carW, sweep.y + sweep.height);
          const pursuer = rect(x - 10, car.y + car.height * 0.8, x + carW + 10, h + 40);
          const place = captionLayout(area, width, car, pursuer);
          expect(place.height).toBe(CAPTION_HEIGHT_PX);
          expect(place.x).toBeGreaterThanOrEqual(12);
          expect(place.x + place.width).toBeLessThanOrEqual(w - 12);
          expect(place.y).toBeGreaterThan(horizon);
          expect(place.y + place.height).toBeLessThanOrEqual(car.y);
          expect(overlap(place, car)).toBe(false);
          expect(overlap(place, pursuer)).toBe(false);
        }
      },
    );
  }
});
