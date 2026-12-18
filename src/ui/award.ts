/**
 * The notices of the achievements earned (spec 021 FR-004, FR-005; plan D9, D10): the queue, one
 * shown at a time for 4 s, and where it goes beside the road. Pure: `main.ts` says which place there
 * is for it now and `award-dom.ts` draws it.
 */
import type { AchievementId } from '../core/achievements';
import type { Rect } from './menu-layout';
import { EDGE, SWEEP_MARGIN } from './scoreboard-layout';
import type { TouchArea } from './touch-layout';

export const AWARD_MS = 4000;

/** Where a notice shows: beside the road, over a watched race, or in the old trophy line's place. */
export type AwardPlace = 'race' | 'watch' | 'result' | 'standings';

export interface Awards {
  /** The one showing, or next to show, first. */
  readonly queue: readonly AchievementId[];
  /** Where the first one shows since `since` (the menu clock), or null while it waits. */
  readonly place: AwardPlace | null;
  readonly since: number;
}

export const NO_AWARDS: Awards = { queue: [], place: null, since: 0 };

export function addAwards(awards: Awards, ids: readonly AchievementId[]): Awards {
  return ids.length === 0 ? awards : { ...awards, queue: [...awards.queue, ...ids] };
}

/**
 * The queue at the menu clock `now`, with the `place` there is (null while something else is on
 * screen). The first one leaves after its 4 s; one whose place changes or goes starts again, whole.
 */
export function stepAwards(awards: Awards, now: number, place: AwardPlace | null): Awards {
  if (awards.queue.length === 0) return awards.place === null ? awards : NO_AWARDS;
  if (place !== awards.place) return { ...awards, place, since: now };
  if (place === null || now - awards.since < AWARD_MS) return awards;
  const queue = awards.queue.slice(1);
  return queue.length === 0 ? NO_AWARDS : { queue, place, since: now };
}

export const AWARD_HEIGHT_PX = 40;
export const AWARD_FONT_PX = 18;
/** Room between the horizon and the notice under it. */
const UNDER_HORIZON_PX = 8;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width + SWEEP_MARGIN &&
  b.x < a.x + a.width + SWEEP_MARGIN &&
  a.y < b.y + b.height + SWEEP_MARGIN &&
  b.y < a.y + a.height + SWEEP_MARGIN;

/**
 * The notice's place while the player drives, `width` wide as its text needs. On a screen at least
 * as wide as high: just under the horizon, against the right edge. On a higher one: just under the
 * scoreboard `board`, as near its middle as the touch buttons in `avoid` let it; with no room there,
 * between the car's `sweep` and the scoreboard.
 */
export function awardLayout(
  area: TouchArea,
  width: number,
  sweep: Rect,
  board: Rect,
  avoid: readonly Rect[],
): Rect {
  const { safe } = area;
  const left = safe.left + EDGE;
  const right = safe.right - EDGE;
  const wide = Math.min(width, right - left);
  const at = (x: number, y: number): Rect => ({ x, y, width: wide, height: AWARD_HEIGHT_PX });
  if (area.width >= area.height) {
    return at(right - wide, Math.round(Math.max(area.horizonY, safe.top)) + UNDER_HORIZON_PX);
  }
  const under = sweep.y + sweep.height;
  const middle = Math.round(board.x + (board.width - wide) / 2);
  const clamp = (x: number): number => Math.max(left, Math.min(right - wide, x));
  // Centred under the board, or beside a button; the nearest to the middle first.
  const beside = avoid.flatMap((r) => [r.x + r.width + SWEEP_MARGIN, r.x - SWEEP_MARGIN - wide]);
  const xs = [middle, ...beside].map(clamp);
  xs.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  const others = [...avoid, sweep, board];
  const clear = (r: Rect): boolean =>
    r.y + r.height <= safe.bottom - SWEEP_MARGIN && others.every((other) => !overlaps(r, other));
  const ys = [Math.max(under, board.y + board.height) + SWEEP_MARGIN, under + SWEEP_MARGIN];
  for (const y of ys)
    for (const x of xs) {
      const place = at(x, Math.ceil(y));
      if (clear(place)) return place;
    }
  // A screen smaller than any phone held upright: at its bottom, behind the car.
  return at(clamp(middle), safe.bottom - SWEEP_MARGIN - AWARD_HEIGHT_PX);
}
