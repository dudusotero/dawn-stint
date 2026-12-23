/**
 * The speed trap's fine notice (spec 026 FR-006, plan D9): how long it shows and where it goes
 * beside the scoreboard. Pure: `main.ts` gives it the drawn race tick and the boxes on screen, and
 * `fine-dom.ts` draws it.
 */
import type { Fine, Pursuit } from '../core/police';
import type { Rect } from './menu-layout';
import { EDGE, LABEL_PX, SWEEP_MARGIN, valuePx } from './scoreboard-layout';
import type { TouchArea } from './touch-layout';

/** The notice shows for 3 s of race time from the fine's tick. */
export const FINE_NOTICE_TICKS = 180;
/** Its text: the scoreboard's values' size at full size, so never smaller than its texts. */
export const FINE_FONT_PX = valuePx(LABEL_PX);
export const FINE_HEIGHT_PX = 32;
/** Room kept under the horizon line. */
const UNDER_HORIZON_PX = 8;

/** Ticks the notice of `fine` still shows at the drawn `tick`, 0 when none. */
export function fineTicksLeft(fine: Fine | null, tick: number): number {
  if (fine === null || tick < fine.tick) return 0;
  return Math.max(0, fine.tick + FINE_NOTICE_TICKS - tick);
}

/**
 * Ticks the getaway notice (spec 028 FR-004) still shows at the drawn `tick`: 180 race ticks from a
 * pursuit's clean end, the race not ended on its end tick; 0 when none.
 */
export function getawayTicksLeft(
  pursuit: Pursuit | null,
  result: { readonly endTick: number } | null,
  tick: number,
): number {
  if (pursuit === null || tick < pursuit.end) return 0;
  if (result !== null && result.endTick <= pursuit.end) return 0;
  return Math.max(0, pursuit.end + FINE_NOTICE_TICKS - tick);
}

/**
 * Which notice holds the fine notice's place at the drawn `tick` (spec 028 research R9): the fine's
 * or the getaway's, the newer when both are inside their 180 ticks, with its ticks left; or null.
 */
export function policeNotice(
  fine: Fine | null,
  pursuit: Pursuit | null,
  result: { readonly endTick: number } | null,
  tick: number,
): { readonly kind: 'fine' | 'getaway'; readonly ticksLeft: number } | null {
  const fineLeft = fineTicksLeft(fine, tick);
  const getawayLeft = getawayTicksLeft(pursuit, result, tick);
  if (fineLeft > 0 && (getawayLeft === 0 || (fine as Fine).tick >= (pursuit as Pursuit).end)) {
    return { kind: 'fine', ticksLeft: fineLeft };
  }
  return getawayLeft > 0 ? { kind: 'getaway', ticksLeft: getawayLeft } : null;
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width + SWEEP_MARGIN &&
  b.x < a.x + a.width + SWEEP_MARGIN &&
  a.y < b.y + b.height + SWEEP_MARGIN &&
  b.y < a.y + a.height + SWEEP_MARGIN;

/**
 * The notice's place, `width` wide as its text needs, beside the scoreboard `board`: above it, else
 * under it, else to either side of it; each place inside the safe area, below the horizon line and
 * clear of the car's `sweep`, the touch buttons in `avoid` and an achievement's notice `award`.
 * With no room anywhere (a screen smaller than any phone), above the board, clamped to the screen.
 */
export function fineLayout(
  area: TouchArea,
  width: number,
  sweep: Rect,
  board: Rect,
  avoid: readonly Rect[],
  award: Rect | null,
): Rect {
  const { safe } = area;
  const left = safe.left + EDGE;
  const right = safe.right - EDGE;
  const wide = Math.min(width, right - left);
  const height = FINE_HEIGHT_PX;
  const top = Math.max(area.horizonY + UNDER_HORIZON_PX, safe.top + EDGE);
  const bottom = safe.bottom - EDGE;
  const others = [...avoid, sweep, board, ...(award ? [award] : [])];
  const clampX = (x: number): number => Math.max(left, Math.min(right - wide, x));
  const at = (x: number, y: number): Rect => ({
    x: Math.round(clampX(x)),
    y,
    width: wide,
    height,
  });
  const fits = (r: Rect): boolean =>
    r.y >= top && r.y + r.height <= bottom && others.every((other) => !overlaps(r, other));
  const above = board.y - SWEEP_MARGIN - height;
  const under = board.y + board.height + SWEEP_MARGIN;
  const middle = board.x + (board.width - wide) / 2;
  // Rows stacked away from the board, nearest first, up to three each way (an award notice may
  // take the first row under it).
  const step = height + SWEEP_MARGIN;
  const rows = [0, 1, 2].flatMap((k) => [above - k * step, under + k * step]);
  if (award) rows.push(award.y - SWEEP_MARGIN - height, award.y + award.height + SWEEP_MARGIN);
  // Against the board's edges or its middle, else beside a touch button.
  const beside = avoid.flatMap((r) => [r.x + r.width + SWEEP_MARGIN, r.x - SWEEP_MARGIN - wide]);
  const xs = [board.x, board.x + board.width - wide, middle, ...beside];
  for (const y of rows) {
    for (const x of xs) {
      const place = at(x, y);
      if (fits(place)) return place;
    }
  }
  const middleY = board.y + (board.height - height) / 2;
  for (const x of [board.x - SWEEP_MARGIN * 2 - wide, board.x + board.width + SWEEP_MARGIN * 2]) {
    const place = at(x, middleY);
    if (fits(place)) return place;
  }
  return at(board.x, Math.max(top, Math.min(bottom - height, above)));
}
