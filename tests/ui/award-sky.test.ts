/**
 * Spec 041 FR-005 (the owner's layout note): at the five upright sizes an achievement's notice never
 * covers the scoreboard. Where no place under the board is clear (390 × 664, 393 × 659, 360 × 640) it
 * goes in the sky, above the horizon line in the photo's band, clear of the sun's and moon's discs;
 * at 412 × 732 and 390 × 844 it stays under the board. Checked with and without spec 040's safe-area
 * insets, touch on (both brake sides) and off, with the boards recorded from the build.
 */
import { describe, expect, it } from 'vitest';
import { AWARD_HEIGHT_PX, awardInSky, awardLayout, skyAwardLayout } from '../../src/ui/award';
import type { Rect } from '../../src/ui/menu-layout';
import { nearDisc } from '../../src/ui/radar-sign-layout';
import { brakeRect, plainArea, type TouchArea } from '../../src/ui/touch-layout';
import screens from './fixtures/close-word-screens.json';

type Box = { left: number; top: number; right: number; bottom: number };
const rect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const SKY = new Set(['390x664', '393x659', '360x640']);
const UPRIGHT = ['390x664', '393x659', '360x640', '412x732', '390x844'] as const;
/** Spec 040's insets: none, a notch phone (47 top, 34 bottom) and a small one (20 top). */
const INSETS = [
  { top: 0, bottom: 0 },
  { top: 47, bottom: 34 },
  { top: 20, bottom: 0 },
];
const WIDTHS = [160, 218, 262];
type Screen = { horizon: number; sweep: Box; boards: Record<string, Box> };

function areaOf(key: string, side: 'left' | 'right', inset: { top: number; bottom: number }) {
  const [w, h] = key.split('x').map(Number) as [number, number];
  const screen = (screens as Record<string, Screen>)[key]!;
  const plain = plainArea(w, h, screen.horizon, side);
  const area: TouchArea = {
    ...plain,
    safe: { left: 0, top: inset.top, right: w, bottom: h - inset.bottom },
  };
  return { area, screen, w, h };
}

describe('the notice on the upright phones (FR-005, SC-003)', () => {
  for (const key of UPRIGHT)
    for (const mode of ['keys', 'touch-left', 'touch-right'] as const)
      for (const language of ['en', 'pt'] as const)
        it(`never covers the board at ${key}, ${mode}, ${language}`, () => {
          for (const inset of INSETS) {
            const side = mode === 'touch-right' ? 'right' : 'left';
            const { area, screen, h } = areaOf(key, side, inset);
            const boardBox = screen.boards[`${mode}/${language}`]!;
            // The board keeps its own margin from the safe bottom (it moves up with the inset).
            const lift = Math.max(0, boardBox.bottom - (h - inset.bottom - 12));
            const board = rect({
              ...boardBox,
              top: boardBox.top - lift,
              bottom: boardBox.bottom - lift,
            });
            const sweep = rect(screen.sweep);
            const avoid = mode === 'keys' ? [] : [rect(toBox(brakeRect(area)))];
            for (const width of WIDTHS) {
              const place = awardLayout(area, width, sweep, board, avoid);
              expect(overlap(place, board)).toBe(false);
              expect(place.height).toBe(AWARD_HEIGHT_PX);
              if (place.where === 'sky') {
                expect(place.y).toBeGreaterThanOrEqual(inset.top + 6);
                expect(place.y + place.height).toBeLessThanOrEqual(area.horizonY - 6);
              }
              if (inset.top === 0 && inset.bottom === 0) {
                expect(place.where).toBe(SKY.has(key) ? 'sky' : 'under');
                expect(awardInSky(area, sweep, board, avoid, width)).toBe(SKY.has(key));
              }
            }
          }
        });
});

function toBox(r: Rect | Box): Box {
  return 'x' in r ? { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height } : r;
}

describe('the notice in the sky (FR-005)', () => {
  it('is centred, and moves along its line clear of a disc', () => {
    const { area } = areaOf('360x640', 'left', INSETS[0]!);
    const centred = skyAwardLayout(area, 200, []);
    expect(centred).toEqual({ x: 80, y: 6, width: 200, height: AWARD_HEIGHT_PX });
    const sun = { x: 60, y: 30, r: 14 };
    const moved = skyAwardLayout(area, 200, [sun]);
    expect(moved).not.toBeNull();
    expect(nearDisc(moved!, sun)).toBe(false);
  });

  it('keeps the place it had while that place stays clear of a moving disc', () => {
    const { area } = areaOf('360x640', 'left', INSETS[0]!);
    const first = skyAwardLayout(area, 200, [{ x: 100, y: 30, r: 14 }])!;
    expect(first.x).not.toBe(80);
    // The sun moves 2 px: the kept place is still clear, so it stays.
    const next = skyAwardLayout(area, 200, [{ x: 98, y: 30, r: 14 }], first.x);
    expect(next?.x).toBe(first.x);
    // A kept place a disc now covers is given up for a clear one.
    const sun = { x: 300, y: 30, r: 14 };
    const moved = skyAwardLayout(area, 200, [sun], first.x)!;
    expect(moved.x).not.toBe(first.x);
    expect(nearDisc(moved, sun)).toBe(false);
  });

  it('has no place when the band above the horizon is shorter than the notice', () => {
    const { area } = areaOf('360x640', 'left', { top: 80, bottom: 0 });
    expect(skyAwardLayout(area, 200, [])).toBeNull();
  });
});
