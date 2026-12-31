/**
 * The notices of the achievements earned (spec 021 FR-004, FR-005; plan D9, D10): the queue, one
 * shown at a time for 4 s, and where it goes beside the road. Pure: `main.ts` says which place there
 * is for it now and `award-dom.ts` draws it.
 */
import type { AchievementId } from '../core/achievements';
import type { Rect } from './menu-layout';
import { nearDisc, type Disc } from './radar-sign-layout';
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

/** Clear of the safe area's top and sides and of the horizon line in the sky, px (the photo's band). */
const SKY_EDGE = 6;
/** The sideways search's step in the sky, px. */
const SKY_STEP = 2;

/** Where the race's notice goes (spec 041 FR-005): just under the horizon on a landscape screen. */
export type AwardWhere = 'landscape' | 'under' | 'sky';

/** The widest notice in the typeface ("Comboio de emergência" with the mark and padding), px. */
export const WIDEST_AWARD_PX = 218;

/**
 * Whether a notice `width` wide goes in the sky (spec 041 FR-005, plan D9): on a screen higher than
 * wide where no place under the scoreboard (or beside it under the car's `sweep`) is clear, the
 * small upright phones, where the old last resort would cover the board.
 */
export function awardInSky(
  area: TouchArea,
  sweep: Rect,
  board: Rect,
  avoid: readonly Rect[],
  width = WIDEST_AWARD_PX,
): boolean {
  return awardLayout(area, width, sweep, board, avoid).where === 'sky';
}

/**
 * The notice in the sky (spec 041 FR-005, plan D9): at the top of the band the fine's photo uses
 * (spec 038), 6 px under the safe area's top, centred, else the nearest place along that line clear
 * of every disc that counts; null when the band above the horizon line cannot hold it. A `kept` x
 * (the place drawn on the frame before) stays while it is still clear, so the notice does not step
 * along with a moving disc. With a police notice on the sky's first line (`under`, #211) it goes
 * under that notice.
 */
export function skyAwardLayout(
  area: TouchArea,
  width: number,
  discs: readonly Disc[],
  kept: number | null = null,
  under: Rect | null = null,
): Rect | null {
  const { safe } = area;
  const left = safe.left + SKY_EDGE;
  const right = safe.right - SKY_EDGE;
  const wide = Math.min(width, right - left);
  const y = Math.ceil(under ? under.y + under.height + SKY_EDGE : Math.max(0, safe.top) + SKY_EDGE);
  if (area.horizonY - SKY_EDGE - y < AWARD_HEIGHT_PX) return null;
  const at = (x: number): Rect => ({ x, y, width: wide, height: AWARD_HEIGHT_PX });
  const clear = (x: number): boolean => discs.every((disc) => !nearDisc(at(x), disc));
  const last = right - wide;
  if (kept !== null && kept >= left && kept <= last && clear(kept)) return at(kept);
  const start = Math.max(left, Math.min(last, Math.round((area.width - wide) / 2)));
  if (clear(start)) return at(start);
  for (let d = SKY_STEP; d <= area.width; d += SKY_STEP) {
    for (const x of [start - d, start + d]) if (x >= left && x <= last && clear(x)) return at(x);
  }
  return at(start);
}

/**
 * The notice's place while the player drives, `width` wide as its text needs. On a screen at least
 * as wide as high: just under the horizon, against the right edge, or beside the touch buttons in
 * `avoid` where the window is so low that they reach that high. On a higher one: just under the
 * scoreboard `board`, as near its middle as the touch buttons in `avoid` let it; with no room there,
 * between the car's `sweep` and the scoreboard; with none either, in the sky clear of the sun's and
 * moon's `discs` (spec 041), never over the board, keeping the sky's `keptSkyX` while it is clear.
 */
export function awardLayout(
  area: TouchArea,
  width: number,
  sweep: Rect,
  board: Rect,
  avoid: readonly Rect[],
  discs: readonly Disc[] = [],
  keptSkyX: number | null = null,
  skyLine: Rect | null = null,
): Rect & { readonly where: AwardWhere } {
  const { safe } = area;
  const left = safe.left + EDGE;
  const right = safe.right - EDGE;
  const wide = Math.min(width, right - left);
  const at = (x: number, y: number, where: AwardWhere = 'under') => ({
    x,
    y,
    width: wide,
    height: AWARD_HEIGHT_PX,
    where,
  });
  if (area.width >= area.height) {
    const y = Math.round(Math.max(area.horizonY, safe.top)) + UNDER_HORIZON_PX;
    const edge = at(right - wide, y, 'landscape');
    const inner = avoid.filter((r) => overlaps(edge, r)).map((r) => r.x - SWEEP_MARGIN - wide);
    return { ...edge, x: Math.max(left, Math.min(edge.x, ...inner)) };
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
  // No room under the board (the small upright phones): in the sky (spec 041 FR-005).
  const sky = skyAwardLayout(area, width, discs, keptSkyX, skyLine);
  if (sky) return { ...sky, where: 'sky' };
  // A screen smaller than any phone held upright: at its bottom, behind the car.
  return at(clamp(middle), safe.bottom - SWEEP_MARGIN - AWARD_HEIGHT_PX);
}
