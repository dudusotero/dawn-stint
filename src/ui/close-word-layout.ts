/**
 * Where the word of a close pass stands (spec 039 FR-004, plan D9): beside the rear half of the car
 * on the passed vehicle's side, clear of the road ahead, the scoreboard, the touch buttons and the
 * photo of a fine, under the horizon line and inside the safe area. A fixed handful of candidate
 * boxes per side, the first clear one wins; else the same on the other side; else none. Spec 052
 * (FR-004, plan D10): the word of a chain asks for a larger size, and each size, largest first, is
 * tried on both sides before the next smaller one. Pure: it writes into a view made once, so nothing
 * is allocated per frame.
 */
import type { CloseSide } from '../core/close-passes';
import type { RoadBand } from './photo-layout';
import type { Box } from './touch-layout';

/** The word's text size, CSS px (at least 16, FR-004). */
export const WORD_PX = 20;
/** Room between the car's side and the word, px. */
export const WORD_GAP = 6;
/** Room kept between the word and anything it avoids, px. */
const CLEAR = 4;
/** The candidates step outward and down from the first place by this much, px. */
const STEP = 8;
const OUT_MAX = 48;
const DOWN_MAX = 24;

export interface CloseWordInput {
  readonly width: number;
  readonly height: number;
  readonly safe: Box;
  readonly horizonY: number;
  /** The car's box on screen as drawn. */
  readonly car: Box;
  readonly side: CloseSide;
  /** The word's measured size at `WORD_PX`, px. */
  readonly word: { readonly width: number; readonly height: number };
  /** The text sizes to try, px, largest first (spec 052); `[WORD_PX]` when absent. */
  readonly sizes?: readonly number[];
  readonly road: readonly RoadBand[];
  /** The scoreboard, the touch buttons, the photo and the written notice: every box to keep clear. */
  readonly avoid: readonly (Box | null)[];
}

export interface CloseWordLayout {
  shown: boolean;
  /** The side it stands on, null when none had room. */
  side: CloseSide | null;
  left: number;
  top: number;
  width: number;
  height: number;
  /** The text size it stands at, px (0 when none had room). */
  px: number;
}

export function createCloseWordLayout(): CloseWordLayout {
  return { shown: false, side: null, left: 0, top: 0, width: 0, height: 0, px: 0 };
}

const ONE_SIZE: readonly number[] = [WORD_PX];

/**
 * The text sizes from `px` down to `WORD_PX` in 2 px steps, largest first (one entry at or below
 * `WORD_PX`), made once per size and kept, so a frame allocates nothing.
 */
const steps = new Map<number, readonly number[]>();
export function sizesFrom(px: number): readonly number[] {
  if (px <= WORD_PX) return px === WORD_PX ? ONE_SIZE : [px];
  let out = steps.get(px);
  if (out === undefined) {
    const list: number[] = [];
    for (let p = px; p > WORD_PX; p -= 2) list.push(p);
    list.push(WORD_PX);
    out = Object.freeze(list);
    steps.set(px, out);
  }
  return out;
}

function overlaps(left: number, top: number, right: number, bottom: number, box: Box): boolean {
  return (
    left < box.right + CLEAR &&
    box.left - CLEAR < right &&
    top < box.bottom + CLEAR &&
    box.top - CLEAR < bottom
  );
}

function onRoad(
  left: number,
  top: number,
  right: number,
  bottom: number,
  road: readonly RoadBand[],
) {
  for (const band of road) {
    if (
      top < band.top + band.height &&
      band.top < bottom &&
      left < band.right + CLEAR &&
      band.left - CLEAR < right
    )
      return true;
  }
  return false;
}

/** The first clear box on `side` with the word `scale` times its measured size; false when none. */
function trySide(
  input: CloseWordInput,
  side: CloseSide,
  scale: number,
  out: CloseWordLayout,
): boolean {
  const { car, safe } = input;
  const word = {
    width: Math.ceil(input.word.width * scale),
    height: Math.ceil(input.word.height * scale),
  };
  const rearMiddle = car.top + ((car.bottom - car.top) * 3) / 4;
  const firstTop = rearMiddle - word.height / 2;
  for (let down = 0; down <= DOWN_MAX; down += STEP) {
    for (let outward = 0; outward <= OUT_MAX; outward += STEP) {
      const left =
        side === 'right'
          ? car.right + WORD_GAP + outward
          : car.left - WORD_GAP - outward - word.width;
      const top = firstTop + down;
      const right = left + word.width;
      const bottom = top + word.height;
      if (left < safe.left || right > safe.right || bottom > safe.bottom) continue;
      if (left < 0 || right > input.width || bottom > input.height) continue;
      if (top < input.horizonY || top < safe.top) continue;
      if (onRoad(left, top, right, bottom, input.road)) continue;
      let clear = true;
      for (const box of input.avoid) {
        if (box !== null && overlaps(left, top, right, bottom, box)) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      out.shown = true;
      out.side = side;
      out.left = left;
      out.top = top;
      out.width = word.width;
      out.height = word.height;
      return true;
    }
  }
  return false;
}

/**
 * Places the word for `input` into `out` (plan D9; spec 052 plan D10): at each size, largest first,
 * the passed side, else the other; else the next smaller size; else none.
 */
export function closeWordLayout(input: CloseWordInput, out: CloseWordLayout): CloseWordLayout {
  const other: CloseSide = input.side === 'left' ? 'right' : 'left';
  for (const px of input.sizes ?? ONE_SIZE) {
    const scale = px / WORD_PX;
    if (trySide(input, input.side, scale, out) || trySide(input, other, scale, out)) {
      out.px = px;
      return out;
    }
  }
  out.shown = false;
  out.side = null;
  out.px = 0;
  return out;
}
