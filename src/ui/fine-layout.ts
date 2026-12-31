/**
 * The speed trap's fine notice (spec 026 FR-006, plan D9): how long it shows and where it goes
 * beside the scoreboard. Pure: `main.ts` gives it the drawn race tick and the boxes on screen, and
 * `fine-dom.ts` draws it.
 */
import { SPEED_LIMIT_SHOWN, type Fine, type Pursuit, type TrapPass } from '../core/police';
import type { Rect } from './menu-layout';
import { EDGE, LABEL_PX, SWEEP_MARGIN, valuePx } from './scoreboard-layout';
import type { TouchArea } from './touch-layout';
import { nearDisc, type Disc } from './radar-sign-layout';

/** The notice shows for 3 s of race time from the fine's tick. */
export const FINE_NOTICE_TICKS = 180;
/** "Radar: OK" shows for 2 s of race time from a pass within the limit (spec 031 FR-005). */
export const OK_NOTICE_TICKS = 120;
/** Its text: the scoreboard's values' size at full size, so never smaller than its texts. */
export const FINE_FONT_PX = valuePx(LABEL_PX);
/** "Radar: OK" is discreet: the scoreboard label's size (spec 031 FR-005). */
export const OK_FONT_PX = LABEL_PX;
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
 * Ticks "Radar: OK" still shows at the drawn `tick` after a wholly clean stretch (spec 036 FR-002),
 * 0 when none.
 */
export function okTicksLeft(pass: TrapPass | null, tick: number): number {
  if (pass === null || pass.top > SPEED_LIMIT_SHOWN || tick < pass.tick) return 0;
  return Math.max(0, pass.tick + OK_NOTICE_TICKS - tick);
}

export type PoliceNoticeKind = 'fine' | 'ok' | 'getaway';

/** The police part of a race that the notices read. */
export interface NoticeSource {
  readonly lastFine: Fine | null;
  readonly lastPass: TrapPass | null;
  readonly pursuit: Pursuit | null;
}

/**
 * Which notice holds the fine notice's place at the drawn `tick` (spec 028 research R9, spec 031
 * FR-005): the fine's, "Radar: OK" or the getaway's, the newest of those inside their time, with its
 * ticks left; or null.
 */
export function policeNotice(
  police: NoticeSource,
  result: { readonly endTick: number } | null,
  tick: number,
): { readonly kind: PoliceNoticeKind; readonly ticksLeft: number } | null {
  const candidates: { kind: PoliceNoticeKind; ticksLeft: number; since: number }[] = [];
  const fineLeft = fineTicksLeft(police.lastFine, tick);
  if (fineLeft > 0) {
    candidates.push({ kind: 'fine', ticksLeft: fineLeft, since: (police.lastFine as Fine).tick });
  }
  const okLeft = okTicksLeft(police.lastPass, tick);
  if (okLeft > 0) {
    candidates.push({ kind: 'ok', ticksLeft: okLeft, since: (police.lastPass as TrapPass).tick });
  }
  const getawayLeft = getawayTicksLeft(police.pursuit, result, tick);
  if (getawayLeft > 0) {
    const since = (police.pursuit as Pursuit).end;
    candidates.push({ kind: 'getaway', ticksLeft: getawayLeft, since });
  }
  let newest: (typeof candidates)[number] | null = null;
  // On a tie the fine wins over the getaway, as before (spec 028 research R9).
  for (const candidate of candidates) {
    if (newest === null || candidate.since > newest.since) newest = candidate;
  }
  return newest && { kind: newest.kind, ticksLeft: newest.ticksLeft };
}

/** The whole seconds left of a pursuit at the drawn `tick`: 15 from `start`, 1 to `end − 1`. */
export function pursuitSeconds(pursuit: Pursuit, tick: number): number {
  return Math.ceil((pursuit.end - tick) / 60);
}

/** The main place's notice: the pursuit's countdown, or spec 028's newest. */
export type MainNotice =
  | { readonly kind: 'pursuit'; readonly seconds: number; readonly ticksLeft: number }
  | { readonly kind: PoliceNoticeKind; readonly ticksLeft: number };

/** What the two places hold at the drawn `tick` (spec 050 research R1, data-model PoliceNotices). */
export interface PoliceNotices {
  readonly main: MainNotice | null;
  /** A fine's notice or "Radar: OK" during a pursuit, in a place of its own. */
  readonly second: { readonly kind: 'fine' | 'ok'; readonly ticksLeft: number } | null;
}

/**
 * The notices at the drawn `tick` (spec 050 FR-001): during the player's own pursuit, from `start`
 * to `end − 1` on a race still on, "Police! Don't crash: {s}" in the main place and the newest fine
 * notice or "Radar: OK" in the second; else spec 028's newest in the main place alone.
 */
export function policeNotices(
  police: NoticeSource,
  result: { readonly endTick: number } | null,
  tick: number,
): PoliceNotices {
  const pursuit = police.pursuit;
  const on = result === null || result.endTick > tick;
  if (pursuit !== null && on && tick >= pursuit.start && tick < pursuit.end) {
    const fineLeft = fineTicksLeft(police.lastFine, tick);
    const okLeft = okTicksLeft(police.lastPass, tick);
    const fineSince = fineLeft > 0 ? (police.lastFine as Fine).tick : -1;
    const okSince = okLeft > 0 ? (police.lastPass as TrapPass).tick : -1;
    const second =
      fineLeft === 0 && okLeft === 0
        ? null
        : fineSince >= okSince
          ? { kind: 'fine' as const, ticksLeft: fineLeft }
          : { kind: 'ok' as const, ticksLeft: okLeft };
    const main = {
      kind: 'pursuit' as const,
      seconds: pursuitSeconds(pursuit, tick),
      ticksLeft: pursuit.end - tick,
    };
    return { main, second };
  }
  return { main: policeNotice(police, result, tick), second: null };
}

/** The pursuit notice fades in on its first frame, never with Reduce effects (research R3). */
export function noticeEntering(firstFrame: boolean, reduced: boolean): boolean {
  return firstFrame && !reduced;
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
  return (
    fineSpot(area, width, sweep, board, avoid, award) ??
    fallback(area, width, board, Math.round(board.y - SWEEP_MARGIN - FINE_HEIGHT_PX))
  );
}

/** Above the board, clamped to the screen: where no place is clear (a screen smaller than any phone). */
function fallback(area: TouchArea, width: number, board: Rect, above: number): Rect {
  const { safe } = area;
  const left = safe.left + EDGE;
  const right = safe.right - EDGE;
  const wide = Math.min(width, right - left);
  const top = Math.max(area.horizonY + UNDER_HORIZON_PX, safe.top + EDGE);
  const bottom = safe.bottom - EDGE;
  const x = Math.round(Math.max(left, Math.min(right - wide, board.x)));
  return {
    x,
    y: Math.max(top, Math.min(bottom - FINE_HEIGHT_PX, above)),
    width: wide,
    height: FINE_HEIGHT_PX,
  };
}

/**
 * `fineLayout`'s search alone: the first clear place, or null where there is none (spec 050 R4).
 * With `far` off it keeps to the rows beside the board and never climbs over the road (#211).
 */
export function fineSpot(
  area: TouchArea,
  width: number,
  sweep: Rect,
  board: Rect,
  avoid: readonly Rect[],
  award: Rect | null,
  far = true,
): Rect | null {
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
  // Then further up, to the horizon line, over the road far ahead: only where neither the board's
  // side nor the sky has room (#211).
  for (let k = 3; far && above - k * step >= top; k++) rows.push(above - k * step);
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
  return null;
}

/** Clear of the safe area's top in the sky, px (#211). */
export const SKY_TOP_PX = 8;
/** Between two lines in the sky and clear of the horizon line, px. */
const SKY_GAP_PX = 6;
/** The sideways search's step along a sky line, px. */
const SKY_STEP_PX = 2;

/**
 * A notice's line in the sky (#211): the first, `SKY_TOP_PX` under the safe area's top, or the one
 * under the notice `under`; centred, else the nearest place along that line clear of the sun's and
 * the moon's `discs`, keeping `kept` (the x drawn on the frame before) while it is clear. Null on a
 * screen at least as wide as high or where the sky is too low for it.
 */
export function skyNotice(
  area: TouchArea,
  width: number,
  discs: readonly Disc[],
  kept: number | null = null,
  under: Rect | null = null,
): Rect | null {
  const { safe } = area;
  if (area.width >= area.height) return null;
  const left = safe.left + SKY_TOP_PX;
  const right = safe.right - SKY_TOP_PX;
  const wide = Math.min(width, right - left);
  const y = Math.ceil(
    under ? under.y + under.height + SKY_GAP_PX : Math.max(0, safe.top) + SKY_TOP_PX,
  );
  if (area.horizonY - SKY_GAP_PX - y < FINE_HEIGHT_PX) return null;
  const last = right - wide;
  const at = (x: number): Rect => ({ x, y, width: wide, height: FINE_HEIGHT_PX });
  const clear = (x: number): boolean => discs.every((disc) => !nearDisc(at(x), disc));
  if (kept !== null && kept >= left && kept <= last && clear(kept)) return at(kept);
  const start = Math.max(left, Math.min(last, Math.round((area.width - wide) / 2)));
  if (clear(start)) return at(start);
  for (let d = SKY_STEP_PX; d <= area.width; d += SKY_STEP_PX) {
    for (const x of [start - d, start + d]) if (x >= left && x <= last && clear(x)) return at(x);
  }
  return at(start);
}

/** A notice's place and whether it stands in the sky. */
export interface NoticePlace {
  readonly rect: Rect;
  readonly sky: boolean;
}

/**
 * The main notice's place (the pursuit's countdown, the getaway's, "Radar: OK" or a fine's text;
 * #211), decided before every other notice of the frame: beside the scoreboard, up to three rows
 * each way; where none is clear on an upright screen, the sky's first line; only with no sky,
 * `fineLayout`'s place over the road far ahead.
 */
export function mainNoticePlace(
  area: TouchArea,
  width: number,
  sweep: Rect,
  board: Rect,
  avoid: readonly Rect[],
  discs: readonly Disc[],
  keptSkyX: number | null = null,
): NoticePlace {
  const beside = fineSpot(area, width, sweep, board, avoid, null, false);
  if (beside) return { rect: beside, sky: false };
  const sky = skyNotice(area, width, discs, keptSkyX);
  if (sky) return { rect: sky, sky: true };
  return { rect: fineLayout(area, width, sweep, board, avoid, null), sky: false };
}

/**
 * The second place (a fine's text or "Radar: OK" during a pursuit, spec 050 R4): beside the
 * scoreboard clear of the main notice in `avoid`; else on an upright screen the sky's line under
 * `skyLine` (the main notice in the sky) or its first; else over the road far ahead; null with no
 * room at all.
 */
export function secondNoticePlace(
  area: TouchArea,
  width: number,
  sweep: Rect,
  board: Rect,
  avoid: readonly Rect[],
  discs: readonly Disc[],
  skyLine: Rect | null,
): NoticePlace | null {
  const beside = fineSpot(area, width, sweep, board, avoid, null, false);
  if (beside) return { rect: beside, sky: false };
  const sky = skyNotice(area, width, discs, null, skyLine);
  if (sky) return { rect: sky, sky: true };
  const far = fineSpot(area, width, sweep, board, avoid, null);
  return far && { rect: far, sky: false };
}
