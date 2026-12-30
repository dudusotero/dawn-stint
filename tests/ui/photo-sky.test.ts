/**
 * Spec 038: the photo of the fine on upright phones. One test per acceptance scenario: the sky print
 * at every upright size and fine time (US1 1, SC-001, SC-002), clear of the sun at 360 × 640 (US1 2),
 * the other screens' place unchanged (US1 3), the written notice when nothing has room (US2 1) and
 * the online strips clear of the photo (US3 1). The discs come from the pure sky layout, as drawn.
 */
import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import { layoutMarkers } from '../../src/net/markers';
import { backdropLayout } from '../../src/render/backdrop-layout';
import { skyAt } from '../../src/render/day-sky';
import { HORIZON_SHARE } from '../../src/render/framing';
import { PHOTO_TICKS } from '../../src/render/radar-look';
import { FINE_NOTICE_TICKS, fineTicksLeft } from '../../src/ui/fine-layout';
import { photoTexts } from '../../src/ui/format';
import type { Rect } from '../../src/ui/menu-layout';
import {
  photoLayout,
  photoPlaceFor,
  skyPhotoLayout,
  uprightPhone,
  type RoadBand,
} from '../../src/ui/photo-layout';
import { nearDisc, type Disc } from '../../src/ui/radar-sign-layout';
import { plainArea } from '../../src/ui/touch-layout';
import screens from './fixtures/photo-screens.json';

const UPRIGHT = [
  [320, 568],
  [360, 640],
  [360, 740],
  [375, 553],
  [375, 667],
  [390, 664],
  [393, 659],
  [412, 732],
  [412, 783],
  [430, 739],
  [390, 844],
  [412, 915],
] as const;

/** Every disc that counts over the photo's 2 s from `tick`, as `main.ts` collects them (no fog). */
function discsOver(width: number, height: number, tick: number): Disc[] {
  const out: Disc[] = [];
  for (let t = tick; t < tick + PHOTO_TICKS; t++) {
    const sky = skyAt((t % DAY_TICKS) / TICKS_PER_SECOND);
    const layout = backdropLayout(HORIZON_SHARE, width / height, sky);
    for (const place of [layout.sun, layout.moon]) {
      if (place.visible)
        out.push({ x: place.x * width, y: place.y * height, r: place.radius * height });
    }
  }
  return out;
}

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the photo of the fine on upright phones (spec 038)', () => {
  it('stands in the sky at every upright size and fine time, clear of the discs where it can be (US1 1)', () => {
    for (const [w, h] of UPRIGHT) {
      expect(uprightPhone(w, h)).toBe(true);
      const horizon = HORIZON_SHARE * h;
      for (let seconds = 0; seconds < 180; seconds += 5) {
        const discs = discsOver(w, h, seconds * TICKS_PER_SECOND);
        const sky = () =>
          skyPhotoLayout({
            width: w,
            safe: { top: 0, left: 0, right: w },
            horizonY: horizon,
            discs,
          });
        const place = photoPlaceFor(true, sky, () => null);
        expect(place, `${w}x${h} at ${seconds} s`).not.toBeNull();
        const { rect, picture, captionPx, where } = place!;
        expect(where).toBe('sky');
        expect(picture.width).toBeGreaterThanOrEqual(96);
        expect(picture.height).toBeGreaterThanOrEqual(64);
        expect(captionPx).toBeGreaterThanOrEqual(12);
        expect(rect.y + rect.height).toBeLessThanOrEqual(horizon - 6);
        expect(rect.y).toBeGreaterThanOrEqual(6);
        expect(rect.x).toBeGreaterThanOrEqual(6);
        expect(rect.x + rect.width).toBeLessThanOrEqual(w - 6);
        const clearAt = (x: number) => discs.every((d) => !nearDisc({ ...rect, x }, d));
        let exists = false;
        for (let x = 6; x + rect.width <= w - 6; x += 1) if (clearAt(x)) exists = true;
        if (exists) expect(clearAt(rect.x), `${w}x${h} at ${seconds} s`).toBe(true);
      }
    }
  });

  it('keeps 4 px clear of the sun right of the centre at 360 × 640 (US1 2)', () => {
    const [w, h] = [360, 640];
    // `?debug=1&day=2&seed=9` is fined at tick 15 130, 72 s into its day.
    const discs = discsOver(w, h, 15130);
    expect(discs.some((d) => d.x > w / 2)).toBe(true);
    const place = skyPhotoLayout({
      width: w,
      safe: { top: 0, left: 0, right: w },
      horizonY: HORIZON_SHARE * h,
      discs,
    });
    expect(place).not.toBeNull();
    for (const disc of discs) expect(nearDisc(place!.rect, disc)).toBe(false);
    expect(place!.rect.x + place!.rect.width / 2).toBeLessThan(w / 2);
  });

  it("keeps spec 037's place below on landscape screens, tablets and desktops (US1 3)", () => {
    expect(uprightPhone(768, 1024)).toBe(false);
    expect(uprightPhone(740, 360)).toBe(false);
    for (const size of ['1280x720', '844x390'] as const) {
      const screen = screens[size];
      const [w, h] = size.split('x').map(Number) as [number, number];
      const road: RoadBand[] = screen.road.map(([top, height, left, right]) => ({
        top: top!,
        height: height!,
        left: left!,
        right: right!,
      }));
      const r = (b: { left: number; top: number; right: number; bottom: number }): Rect => ({
        x: b.left,
        y: b.top,
        width: b.right - b.left,
        height: b.bottom - b.top,
      });
      const input = {
        area: plainArea(w, h, screen.horizon, 'left'),
        sweep: r(screen.sweep),
        board: r(screen.board),
        avoid: [],
        road,
      };
      const below = photoLayout(input);
      const sky = () =>
        skyPhotoLayout({
          width: w,
          safe: { top: 0, left: 0, right: w },
          horizonY: screen.horizon,
          discs: [],
        });
      const place = photoPlaceFor(uprightPhone(w, h), sky, () => photoLayout(input));
      expect(place).toEqual(below);
      expect(place!.where).toBe('below');
    }
  });

  it('gives the written notice for 180 ticks when neither place has room (US2 1)', () => {
    const [w, h] = [160, 140];
    const area = plainArea(w, h, HORIZON_SHARE * h, 'left');
    const board = { x: 6, y: 100, width: 100, height: 34 };
    const place = photoPlaceFor(
      true,
      () => skyPhotoLayout({ width: w, safe: area.safe, horizonY: area.horizonY, discs: [] }),
      () => photoLayout({ area, sweep: board, board, avoid: [], road: [] }),
    );
    expect(place).toBeNull();
    const fine = { tick: 15130, shown: 200, added: 3 } as const;
    expect(photoTexts(fine, 'en').notice).toBe('200 km/h: +3');
    expect(photoTexts(fine, 'pt').notice).toBe('200 km/h: +3');
    expect(FINE_NOTICE_TICKS).toBe(180);
    const asFine = fine as unknown as Parameters<typeof fineTicksLeft>[0];
    expect(fineTicksLeft(asFine, fine.tick)).toBe(180);
    expect(fineTicksLeft(asFine, fine.tick + 179)).toBe(1);
    expect(fineTicksLeft(asFine, fine.tick + 180)).toBe(0);
  });

  it("keeps the strips clear of the photo, the behind player's strip drawn whole (US3 1)", () => {
    const [w, h] = [390, 664];
    const horizonY = HORIZON_SHARE * h;
    const sky = skyPhotoLayout({
      width: w,
      safe: { top: 0, left: 0, right: w },
      horizonY,
      discs: [],
    })!;
    // Also a print where the behind strip would stand (the place below on another screen).
    const low = { x: w / 2 - 83, y: h - 12 - 72, width: 166, height: 72 };
    for (const photo of [sky.rect, low]) {
      for (let others = 1; others <= 7; others++) {
        const items = Array.from({ length: others }, (_, i) => ({
          side: i === 0 ? ('behind' as const) : ('ahead' as const),
          tall: false,
        }));
        const boxes = layoutMarkers(items, {
          width: w,
          height: h,
          horizonY,
          margin: 12,
          avoid: [photo],
        });
        expect(boxes[0]).not.toBeNull();
        for (const box of boxes) if (box) expect(overlap(box, photo)).toBe(false);
      }
    }
  });
});
