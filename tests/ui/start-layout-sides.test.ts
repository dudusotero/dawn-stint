/**
 * Spec 056 SC-002 (FR-005 to FR-008): a tip shown alone keeps 8 px from both sides of the safe
 * area, keeps its place and size while that place stays clear, and when the place is taken moves in
 * one step to a clear place that lasts, at spec 049's nine sizes, in both languages, with the brake
 * on each side and the sun and the moon through the day.
 */
import { describe, expect, it } from 'vitest';
import type { Rect } from '../../src/ui/menu-layout';
import { nearDisc } from '../../src/ui/radar-sign-layout';
import { SIDE_GAP_PX, startLayout, type StartArea } from '../../src/ui/start-layout';
import { LANGUAGES } from '../../src/ui/text';
import { tipContent, type TipForm, type TipId } from '../../src/ui/tips';
import { MODES, SIZES, areaAt, expectPlaced, near, type Mode } from './start-screens';

const TIPS: readonly TipId[] = ['steer', 'brake', 'nitro', 'quick'];
/** The day's seconds, every 5 s from sunrise to the next. */
const DAY = Array.from({ length: 36 }, (_, i) => i * 5);
const CASES = SIZES.flatMap((size) => MODES.map((mode) => ({ size, mode })));

const formOf = (mode: Mode): TipForm => (mode === 'keys' ? 'keys' : 'touch');
const sideOf = (mode: Mode) => (mode === 'touch-left' ? ('left' as const) : ('right' as const));
const tipOf = (id: TipId, mode: Mode, language: (typeof LANGUAGES)[number]) => ({
  id,
  form: formOf(mode),
  keys: tipContent(id, formOf(mode), language, sideOf(mode)).keys,
});

/**
 * 8 px from both sides, wherever a size or shape finds such a place: where the tip is nearer a side,
 * no size or shape finds a clear place inside the safe area narrowed by 8 px on each side.
 */
function expectOffSides(
  tip: Rect,
  area: StartArea,
  show: Parameters<typeof startLayout>[1],
  what: string,
): void {
  if (offSides(tip, area)) return;
  const narrowed: StartArea = {
    ...area,
    safe: {
      ...area.safe,
      left: area.safe.left + SIDE_GAP_PX,
      right: area.safe.right - SIDE_GAP_PX,
    },
  };
  expect(startLayout(narrowed, show).tipWaits, `${what}: ${JSON.stringify(tip)}`).toBe(true);
}

const offSides = (tip: Rect, area: StartArea): boolean =>
  tip.x - area.safe.left >= SIDE_GAP_PX && area.safe.right - (tip.x + tip.width) >= SIDE_GAP_PX;

/**
 * Spec 049 FR-003 lets a tip wait where no place is clear. It happens only to the keycaps' steer tip
 * on the narrowest phone with touch off at a few hours (the sun over the only room), as before this
 * change; everywhere else the tip is placed.
 */
const mayWait = (size: string, mode: Mode, id: TipId): boolean =>
  size === '360x640' && mode === 'keys' && id === 'steer';

describe('a tip shown alone off the sides, kept while clear (spec 056 SC-002)', () => {
  it.each(CASES)(
    'FR-005: keeps 8 px from both sides through the day at $size, $mode',
    ({ size, mode }) => {
      for (const language of LANGUAGES) {
        for (const id of TIPS) {
          const tip = tipOf(id, mode, language);
          let kept: Rect | null = null;
          for (const seconds of DAY) {
            const area = areaAt(size, mode, seconds);
            const what = `${language} ${id} at ${seconds} s`;
            // Placed afresh, and carried on from the frame before.
            const fresh = startLayout(area, { count: false, tip });
            if (fresh.tipWaits && mayWait(size, mode, id)) {
              kept = null;
              continue;
            }
            expectPlaced(fresh, area, false, what);
            expectOffSides(fresh.tip!, area, { count: false, tip }, what);
            const carried = startLayout(area, { count: false, tip }, kept);
            expectPlaced(carried, area, false, `${what}, kept`);
            expectOffSides(carried.tip!, area, { count: false, tip }, `${what}, kept`);
            kept = carried.tip;
          }
        }
      }
    },
  );

  it('AS-3: keeps its rectangle and size while clear, also where a larger size would fit', () => {
    for (const size of SIZES) {
      const area = areaAt(size, 'touch-right', 45);
      const tip = tipOf('nitro', 'touch-right', 'pt');
      const first = startLayout(area, { count: false, tip });
      // The same frame again: the same place and size.
      const again = startLayout(area, { count: false, tip }, first.tip);
      expect(again.tip, size).toEqual(first.tip);
      expect(again.tipPx, size).toBe(first.tipPx);
      // A block over its place pushes it to a smaller size or another place; once the block is
      // gone the tip stays where it went, at its size.
      const blocked: StartArea = {
        ...area,
        avoid: [...area.avoid, first.tip!],
      };
      const pushed = startLayout(blocked, { count: false, tip }, first.tip);
      expect(pushed.tip, size).not.toEqual(first.tip);
      expect(offSides(pushed.tip!, area), size).toBe(true);
      const stays = startLayout(area, { count: false, tip }, pushed.tip);
      expect(stays.tip, size).toEqual(pushed.tip);
      expect(stays.tipPx, size).toBe(pushed.tipPx);
    }
  });

  it('FR-006: a place nearer a side than 8 px is not kept', () => {
    for (const size of SIZES) {
      const area = areaAt(size, 'keys', 45);
      const tip = tipOf('steer', 'keys', 'en');
      const placed = startLayout(area, { count: false, tip }).tip!;
      const against = { ...placed, x: area.safe.left + 2 };
      const moved = startLayout(area, { count: false, tip }, against);
      expectPlaced(moved, area, false, size);
      expectOffSides(moved.tip!, area, { count: false, tip }, size);
    }
  });

  it('AS-4: moves in one step, clear of everything, when a disc or a notice takes its place', () => {
    for (const size of SIZES) {
      for (const mode of MODES) {
        const area = areaAt(size, mode, 45);
        const tip = tipOf('nitro', mode, 'en');
        const placed = startLayout(area, { count: false, tip }).tip!;
        const centre = { x: placed.x + placed.width / 2, y: placed.y + placed.height / 2 };
        const notice = { x: placed.x + 10, y: placed.y, width: 120, height: 30 };
        const takers: StartArea[] = [
          { ...area, discs: [...area.discs, { ...centre, r: 12 }] },
          { ...area, avoid: [...area.avoid, notice] },
        ];
        for (const [i, taken] of takers.entries()) {
          const what = `${size} ${mode} ${i === 0 ? 'disc' : 'notice'}`;
          const moved = startLayout(taken, { count: false, tip }, placed);
          expectPlaced(moved, taken, false, what);
          expect(moved.tip, what).not.toEqual(placed);
          if (i === 0) expect(nearDisc(moved.tip!, { ...centre, r: 12 }), what).toBe(false);
          else expect(near(moved.tip!, notice), what).toBe(false);
        }
      }
    }
  });

  it('FR-007: follows the sun in few moves, not 4 px at a time', () => {
    // Ticks 1 216 to 5 401 (20.3 s to 90 s), one sample every 0.25 s, the place carried on.
    const moves = (size: string): number => {
      const tip = tipOf('nitro', 'touch-right', 'en');
      let kept: Rect | null = null;
      let count = 0;
      for (let seconds = 20.25; seconds <= 90; seconds += 0.25) {
        const area = areaAt(size, 'touch-right', seconds);
        const placed: Rect = startLayout(area, { count: false, tip }, kept).tip!;
        if (kept !== null && JSON.stringify(placed) !== JSON.stringify(kept)) count += 1;
        kept = placed;
      }
      return count;
    };
    expect(moves('390x664')).toBeLessThanOrEqual(6);
    expect(moves('412x732')).toBeLessThanOrEqual(3);
  });
});
