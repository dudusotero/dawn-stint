/**
 * The photo of the fine's place (spec 037 FR-006, plan D11): below the horizon line, inside the safe
 * area, clear of the road ahead of the car's nose (and so of every vehicle ahead), the car's sweep, the
 * scoreboard and the touch buttons; the largest size that fits, nearest to the scoreboard. Pure: CSS px
 * in, a box out; computed when a photo appears and on resize.
 */
import type { Rect } from './menu-layout';
import { EDGE, SWEEP_MARGIN } from './scoreboard-layout';
import type { Box, TouchArea } from './touch-layout';

/** The print's border around the picture, px. */
export const PHOTO_BORDER = 4;
/** The picture's sizes tried, largest first: 3 : 2, never under 96 × 64 (FR-006). */
export const PHOTO_SIZES: readonly {
  readonly width: number;
  readonly height: number;
  readonly captionPx: number;
}[] = [
  { width: 168, height: 112, captionPx: 16 },
  { width: 144, height: 96, captionPx: 15 },
  { width: 120, height: 80, captionPx: 14 },
  { width: 96, height: 64, captionPx: 12 },
];
/** The caption row's height for its text size, under the picture. */
export const captionHeight = (px: number): number => Math.round(px * 1.35) + 2;
/** The caption column's width for its text size, beside the picture ("200 km/h" over "+10"). */
export const captionWidth = (px: number): number => Math.round(px * 4.2) + 12;

/** The caption under the picture, or beside it where a short band is all there is. */
export type PhotoForm = 'under' | 'beside';
/** Room kept under the horizon line. */
const UNDER_HORIZON_PX = 8;
/** The search's step, px. */
const STEP = 4;

/** A band of screen rows and the x range the road ahead covers in it (the stage's `roadAheadBands`). */
export interface RoadBand {
  readonly top: number;
  readonly height: number;
  readonly left: number;
  readonly right: number;
}

export interface PhotoInput {
  readonly area: TouchArea;
  readonly sweep: Rect;
  readonly board: Rect;
  /** The touch buttons (brake, nitro, pause or menu, quick message). */
  readonly avoid: readonly Rect[];
  readonly road: readonly RoadBand[];
}

export interface PhotoPlace {
  /** The whole print. */
  readonly rect: Rect;
  /** The picture inside it. */
  readonly picture: Rect;
  readonly captionPx: number;
  readonly form: PhotoForm;
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width + SWEEP_MARGIN &&
  b.x < a.x + a.width + SWEEP_MARGIN &&
  a.y < b.y + b.height + SWEEP_MARGIN &&
  b.y < a.y + a.height + SWEEP_MARGIN;

/** Whether `r` (with the margin) covers any of the road ahead. */
export function onRoad(r: Rect, road: readonly RoadBand[]): boolean {
  for (const band of road) {
    if (band.top >= r.y + r.height + SWEEP_MARGIN || band.top + band.height <= r.y - SWEEP_MARGIN) {
      continue;
    }
    if (band.left < r.x + r.width + SWEEP_MARGIN && r.x - SWEEP_MARGIN < band.right) return true;
  }
  return false;
}

export const boxRect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});

/** The photo's place, or null when no size fits anywhere (a screen smaller than any phone). */
export function photoLayout(input: PhotoInput): PhotoPlace | null {
  const { area, sweep, board, avoid, road } = input;
  const { safe } = area;
  const left = safe.left + EDGE;
  const right = safe.right - EDGE;
  const top = Math.max(area.horizonY + UNDER_HORIZON_PX, safe.top + EDGE);
  const bottom = safe.bottom - EDGE;
  const others = [...avoid, sweep, board];
  const bx = board.x + board.width / 2;
  const by = board.y + board.height / 2;
  const tries = PHOTO_SIZES.flatMap((size) =>
    (['under', 'beside'] as const).map((form) => ({ size, form })),
  );
  for (const { size, form } of tries) {
    const beside = form === 'beside';
    const width = size.width + PHOTO_BORDER * 2 + (beside ? captionWidth(size.captionPx) : 0);
    const height = size.height + PHOTO_BORDER * 2 + (beside ? 0 : captionHeight(size.captionPx));
    let best: Rect | null = null;
    let bestScore = Infinity;
    for (let y = top; y + height <= bottom; y += STEP) {
      for (let x = left; x + width <= right; x += STEP) {
        const cx = x + width / 2 - bx;
        const cy = y + height / 2 - by;
        const score = cx * cx + cy * cy;
        if (score >= bestScore) continue;
        const r = { x, y, width, height };
        if (onRoad(r, road) || others.some((o) => overlaps(r, o))) continue;
        best = r;
        bestScore = score;
      }
    }
    if (best !== null) {
      return {
        rect: best,
        picture: {
          x: best.x + PHOTO_BORDER,
          y: best.y + PHOTO_BORDER,
          width: size.width,
          height: size.height,
        },
        captionPx: size.captionPx,
        form,
      };
    }
  }
  return null;
}
