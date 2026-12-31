/**
 * The race's screens at spec 049's nine sizes, as `main.ts` lays out the start's count, goal and tips
 * (shared by spec 049's and spec 056's layout tests): the road ahead, the horizon, the sweep and the
 * board measured on the production build (`fixtures/online-lines-screens.json`, spec 047), the touch
 * buttons from the pure layouts, the sun's and the moon's discs from the drawn sky.
 */
import { expect } from 'vitest';
import { backdropLayout } from '../../src/render/backdrop-layout';
import { skyAt } from '../../src/render/day-sky';
import type { Rect } from '../../src/ui/menu-layout';
import { nearDisc } from '../../src/ui/radar-sign-layout';
import {
  SPOT_CLEAR_PX,
  menuButtonLayout,
  quickButtonLayout,
  raceMenuLayout,
} from '../../src/ui/online-layout';
import {
  CLASS_SIZES,
  GOAL_EMS,
  NUMBER_EMS,
  displayBox,
  sizeClass,
  type StartArea,
  type StartLayout,
} from '../../src/ui/start-layout';
import { brakeRect, nitroRect, plainArea, type Box } from '../../src/ui/touch-layout';
import screens from './fixtures/online-lines-screens.json';

export type Screen = (typeof screens)['1280x720'];
/** Spec 047's and spec 049's nine sizes (spec 050 added 740 × 280 and 640 × 280 to the fixture). */
export const SIZES = Object.keys(screens).filter(
  (size) => size !== '740x280' && size !== '640x280',
);
export const MODES = ['keys', 'touch-left', 'touch-right'] as const;
export type Mode = (typeof MODES)[number];

export const toRect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});
export const near = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width + SPOT_CLEAR_PX &&
  b.x < a.x + a.width + SPOT_CLEAR_PX &&
  a.y < b.y + b.height + SPOT_CLEAR_PX &&
  b.y < a.y + a.height + SPOT_CLEAR_PX;

/** The race's screen at a size, as `main.ts` lays it out, with the discs at each of `seconds`. */
export function areaAt(size: string, mode: Mode, seconds: number | readonly number[]): StartArea {
  const screen = (screens as Record<string, Screen>)[size]!;
  const [w, h] = size.split('x').map(Number) as [number, number];
  const board = toRect((screen.boards as Record<string, Box>)[mode]!);
  const sweep = toRect(screen.sweep);
  const road = screen.road.map(([top, height, left, right]) => ({
    x: left!,
    y: top!,
    width: right! - left!,
    height: height!,
  }));
  const avoid: Rect[] = [...road, board, sweep];
  if (mode !== 'keys') {
    const area = plainArea(w, h, screen.horizon, mode === 'touch-left' ? 'left' : 'right');
    const brake = brakeRect(area);
    const nitro = nitroRect(area);
    const panel = raceMenuLayout(area, []).panel;
    const quick = quickButtonLayout(area, [sweep, board, brake, nitro, panel]);
    const menu = menuButtonLayout(area, quick, [brake, panel, sweep, board]);
    avoid.push(brake, nitro, quick, menu);
  }
  const discs = (typeof seconds === 'number' ? [seconds] : seconds)
    .map((at) => backdropLayout(screen.horizon / h, w / h, skyAt(at)))
    .flatMap((layout) => [layout.sun, layout.moon])
    .filter((d) => d.visible)
    .map((d) => ({ x: d.x * w, y: d.y * h, r: d.radius * h }));
  return {
    viewport: { width: w, height: h },
    safe: { left: 0, top: 0, right: w, bottom: h },
    horizonY: screen.horizon,
    discs,
    avoid,
    upper: sweep.y,
    into: numberIn(board),
  };
}

export function expectPlaced(
  layout: StartLayout,
  area: StartArea,
  count: boolean,
  what = '',
): void {
  const cls = CLASS_SIZES[sizeClass(area.viewport)];
  const placed: Rect[] = [];
  if (count) {
    expect(layout.count).not.toBeNull();
    expect(layout.goal).not.toBeNull();
    expect(layout.numberPx).toBeGreaterThanOrEqual(cls.number.min);
    expect(layout.goalPx).toBeGreaterThanOrEqual(cls.goal.min);
    expect(layout.count!.width).toBeGreaterThanOrEqual(
      displayBox(NUMBER_EMS, layout.numberPx).width,
    );
    expect(layout.goal!.width).toBeGreaterThanOrEqual(displayBox(GOAL_EMS, layout.goalPx).width);
    placed.push(layout.count!, layout.goal!);
  }
  expect(layout.tipWaits, what).toBe(false);
  expect(layout.tip).not.toBeNull();
  expect(layout.tipPx).toBeGreaterThanOrEqual(cls.tip.min);
  expect(layout.capPx).toBeGreaterThanOrEqual(28);
  placed.push(layout.tip!);
  const horizon = { x: 0, y: area.horizonY, width: area.viewport.width, height: 0 };
  for (const [i, rect] of placed.entries()) {
    expect(rect.x).toBeGreaterThanOrEqual(area.safe.left);
    expect(rect.y).toBeGreaterThanOrEqual(area.safe.top);
    expect(rect.x + rect.width).toBeLessThanOrEqual(area.safe.right);
    expect(rect.y + rect.height).toBeLessThanOrEqual(area.safe.bottom);
    for (const other of [...area.avoid, horizon]) {
      expect(near(rect, other), `${JSON.stringify(rect)} near ${JSON.stringify(other)}`).toBe(
        false,
      );
    }
    for (const disc of area.discs) expect(nearDisc(rect, disc), JSON.stringify(disc)).toBe(false);
    for (const other of placed.slice(i + 1)) expect(near(rect, other)).toBe(false);
  }
}

/**
 * The scoreboard's number as `scoreboard-dom.ts` draws it (36 px, centred in the board's number row
 * under the day, the bar and the label): near enough for the goal's way into it.
 */
export const numberIn = (board: Rect): Rect => ({
  x: board.x + board.width / 2 - 20,
  y: board.y + 48,
  width: 40,
  height: 44,
});
