/**
 * Spec 039 plan D15, D16 (the owner's notes on #166): during an online race on an upright phone with
 * touch, the ahead and behind strips never cover the Menu button, and the messages button's avoid
 * list holds no photo, so it keeps its place while a photo shows. The board and the car's sweep are
 * measured on the production build (`tests/ui/fixtures`); the buttons come from the pure layouts, as
 * `main.ts` places them.
 */
import { describe, expect, it } from 'vitest';
import { layoutMarkers, type MarkerItem } from '../../src/net/markers';
import { MAX_PLAYERS } from '../../src/net/room';
import type { Rect } from '../../src/ui/menu-layout';
import {
  MAX_ROWS_PX,
  menuButtonLayout,
  quickButtonLayout,
  raceMenuLayout,
  rowsLayout,
  stripAvoidList,
} from '../../src/ui/online-layout';
import { brakeRect, nitroRect, plainArea, type Box } from '../../src/ui/touch-layout';
import screens from './fixtures/close-word-screens.json';

type Screen = (typeof screens)['390x664'];
const SIZES = ['390x664', '393x659', '360x640', '412x732', '390x844'];

const toRect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Every mix of 7 strips ahead and behind, short and tall. */
const MIXES: MarkerItem[][] = [];
for (let ahead = 0; ahead <= 7; ahead++) {
  for (const tall of [false, true]) {
    const items: MarkerItem[] = [];
    for (let i = 0; i < 7; i++) items.push({ side: i < ahead ? 'ahead' : 'behind', tall });
    MIXES.push(items);
  }
}

describe('the online strips and the Menu button (plan D15, D16)', () => {
  it.each(SIZES.flatMap((size) => (['left', 'right'] as const).map((side) => ({ size, side }))))(
    'never overlap at $size with the brake on the $side',
    ({ size, side }) => {
      const screen = (screens as Record<string, Screen>)[size]!;
      const [w, h] = size.split('x').map(Number) as [number, number];
      const area = plainArea(w, h, screen.horizon, side);
      const board = toRect((screen.boards as Record<string, Box>)[`touch-${side}/en`]!);
      const sweep = toRect(screen.sweep);
      const brake = brakeRect(area);
      const nitro = nitroRect(area);
      const brakeBox: Rect = {
        x: Math.min(brake.x, nitro.x),
        y: nitro.y,
        width: Math.max(brake.x + brake.width, nitro.x + nitro.width) - Math.min(brake.x, nitro.x),
        height: brake.y + brake.height - nitro.y,
      };
      const rows = rowsLayout({ width: w, height: h }, area.horizonY, MAX_ROWS_PX, MAX_PLAYERS);
      const panel = raceMenuLayout(area, []).panel;
      // The messages button: no photo and no notice in its list (D16).
      const quick = quickButtonLayout(area, [sweep, rows, board, brakeBox, panel]);
      const menu = menuButtonLayout(area, quick, [rows, brake, panel, sweep, board]);
      const avoid = [
        ...stripAvoidList({ board, brake: brakeBox, menu, photo: null, notice: null }),
        quick,
      ];
      expect(avoid).toContainEqual(menu);
      for (const items of MIXES) {
        const boxes = layoutMarkers(items, {
          width: w,
          height: h,
          horizonY: area.horizonY,
          margin: 12,
          avoid,
        });
        for (const box of boxes) if (box !== null) expect(overlap(box, menu)).toBe(false);
      }
    },
  );

  it('lists the photo and the notice for the strips only', () => {
    const photo = { x: 10, y: 10, width: 166, height: 72 };
    const notice = { x: 20, y: 300, width: 120, height: 32 };
    const list = stripAvoidList({ board: null, brake: null, menu: null, photo, notice });
    expect(list).toEqual([photo, notice]);
    expect(
      stripAvoidList({ board: null, brake: null, menu: null, photo: null, notice: null }),
    ).toEqual([]);
  });
});
