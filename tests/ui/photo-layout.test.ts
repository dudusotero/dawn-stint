/**
 * Spec 037 FR-006, SC-002: the photo of the fine stands below the horizon line, clear of the road
 * ahead, the car's sweep, the scoreboard and the touch buttons, with a picture of at least 96 × 64 px,
 * at 1280 × 720, 390 × 844 and 844 × 390, touch on and off, the brake on either side. The road ahead,
 * the sweep and the board are measured on the production build (`tests/ui/fixtures`).
 */
import { describe, expect, it } from 'vitest';
import type { Rect } from '../../src/ui/menu-layout';
import { quickButtonLayout } from '../../src/ui/online-layout';
import { onRoad, photoLayout, type RoadBand } from '../../src/ui/photo-layout';
import { brakeRect, nitroRect, plainArea, ringOverhang } from '../../src/ui/touch-layout';
import screens from './fixtures/photo-screens.json';

type Box = { left: number; top: number; right: number; bottom: number };
const rect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const CASES = [
  { size: '1280x720', touch: false, side: 'left' as const },
  { size: '390x844', touch: false, side: 'left' as const },
  { size: '390x844', touch: true, side: 'left' as const },
  { size: '390x844', touch: true, side: 'right' as const },
  { size: '844x390', touch: true, side: 'left' as const },
  { size: '844x390', touch: true, side: 'right' as const },
];

describe('the photo of the fine (spec 037 FR-006)', () => {
  it.each(CASES)(
    'is clear of everything at $size, touch $touch, brake $side',
    ({ size, touch, side }) => {
      const screen = (screens as Record<string, (typeof screens)['1280x720']>)[size]!;
      const [w, h] = size.split('x').map(Number) as [number, number];
      const area = plainArea(w, h, screen.horizon, side);
      const sweep = rect(screen.sweep);
      let board = rect(screen.board);
      // On a landscape phone the board takes the corner away from the brake (spec 007's layout).
      if (touch && w > h)
        board = side === 'left' ? { ...board, x: w - 12 - board.width } : { ...board, x: 12 };
      const avoid: Rect[] = [];
      if (touch) {
        const brake = brakeRect(area);
        const nitro = nitroRect(area);
        avoid.push(brake, nitro, quickButtonLayout(area, [ringOverhang(area), sweep, board]));
      }
      const road: RoadBand[] = screen.road.map(([top, height, left, right]) => ({
        top: top!,
        height: height!,
        left: left!,
        right: right!,
      }));
      const place = photoLayout({ area, sweep, board, avoid, road });
      expect(place).not.toBeNull();
      const { rect: r, picture } = place!;
      expect(picture.width).toBeGreaterThanOrEqual(96);
      expect(picture.height).toBeGreaterThanOrEqual(64);
      expect(place!.captionPx).toBeGreaterThanOrEqual(12);
      expect(r.y).toBeGreaterThan(screen.horizon);
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(w);
      expect(r.y + r.height).toBeLessThanOrEqual(h);
      expect(onRoad(r, road)).toBe(false);
      for (const other of [sweep, board, ...avoid]) expect(overlap(r, other)).toBe(false);
    },
  );
});
