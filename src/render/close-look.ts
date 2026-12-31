/**
 * The close pass as seen (spec 039 FR-004, FR-006, plan D10, D11): the word's timeline and the
 * streak's place beside the car, from the race state and the drawn tick; the chain's number and size
 * on the word and the total of a chain that ended (spec 052 FR-004, FR-005). Pure and presentation only: it
 * reads states and never writes them; the views are written in place, made once.
 */
import type { ClosePass, CloseSide, CloseState } from '../core/close-passes';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';

/** The word shows this many race ticks (about 0.7 s). */
export const WORD_TICKS = 42;
/** It fades out over its last this many ticks (none with Reduce effects). */
export const WORD_FADE_TICKS = 18;
/** The streak fades over this many race ticks from the close pass (none with Reduce effects). */
export const STREAK_TICKS = 18;
/** The word's size for a single close pass, px; it grows 2 px a link up to the fifth (spec 052). */
export const WORD_BASE_PX = 20;
const WORD_STEP_PX = 2;
const WORD_GROWS_TO = 5;
/** The total shows this many race ticks (1 s) at this size, px (spec 052 FR-005). */
export const TOTAL_TICKS = 60;
export const TOTAL_PX = 16;
/** A chain shorter than this shows no total. */
export const TOTAL_FROM = 3;

const CAR = startCarPlace(ROAD_LAYOUT);

export interface CloseWordLook {
  shown: boolean;
  /** The chain number the word shows: 1 for "Close!", n for "Close! ×n"; 0 while hidden. */
  chain: number;
  /** The size it asks for, px: 20 to 28 (20 with Reduce effects). */
  px: number;
  /** The passed vehicle's side of the car, or null while hidden. */
  side: CloseSide | null;
  /** Race ticks left, 0 while hidden. */
  ticksLeft: number;
  opacity: number;
}

export function createCloseWordLook(): CloseWordLook {
  return { shown: false, chain: 0, px: WORD_BASE_PX, side: null, ticksLeft: 0, opacity: 0 };
}

/** The word's size for a chain of `chain` (spec 052 FR-004): 20, 22, 24, 26, then 28 px. */
export function wordPx(chain: number, reduced: boolean): number {
  if (reduced || chain <= 1) return WORD_BASE_PX;
  return WORD_BASE_PX + WORD_STEP_PX * (Math.min(chain, WORD_GROWS_TO) - 1);
}

/** The chain's length at its link on `tick`: the chain now, or the one a crash ended since. */
function chainAt(close: CloseState, tick: number): number {
  if (close.chain.last === tick) return close.chain.length;
  const ended = close.ended;
  return ended !== null && ended.tick >= tick ? ended.length : 1;
}

/**
 * The word on `tick` (plan D10): whole for `WORD_TICKS` from the last close pass, fading over the
 * last `WORD_FADE_TICKS` (at once with Reduce effects); hidden at once on an ended race. A newer
 * close pass restarts it on its own side.
 */
export function closeWordLook(
  out: CloseWordLook,
  close: CloseState | null,
  tick: number,
  reduced: boolean,
  ended: boolean,
): CloseWordLook {
  const last = close?.last ?? null;
  const since = last === null ? -1 : tick - last.tick;
  if (close === null || last === null || ended || since < 0 || since >= WORD_TICKS) {
    out.shown = false;
    out.chain = 0;
    out.px = WORD_BASE_PX;
    out.side = null;
    out.ticksLeft = 0;
    out.opacity = 0;
    return out;
  }
  out.shown = true;
  out.chain = chainAt(close, last.tick);
  out.px = wordPx(out.chain, reduced);
  out.side = last.side;
  out.ticksLeft = WORD_TICKS - since;
  out.opacity = reduced ? 1 : Math.min(1, out.ticksLeft / WORD_FADE_TICKS);
  return out;
}

export interface CloseTotalLook {
  shown: boolean;
  /** The ended chain's length, 0 while hidden. */
  chain: number;
  /** The last link's side, or null while hidden. */
  side: CloseSide | null;
  /** Race ticks left, `TOTAL_TICKS` down to 1, 0 while hidden. */
  ticksLeft: number;
  opacity: number;
}

export function createCloseTotalLook(): CloseTotalLook {
  return { shown: false, chain: 0, side: null, ticksLeft: 0, opacity: 0 };
}

/**
 * The total on `tick` (spec 052 FR-005, plan D11): "{n} in a row" for `TOTAL_TICKS` from the end of
 * a chain of `TOTAL_FROM` or more that ended by time, fading over the last `WORD_FADE_TICKS` (at once
 * with Reduce effects), on the last link's side; never after a crash, never once a newer close pass
 * came, hidden at once on an ended race.
 */
export function closeTotalLook(
  out: CloseTotalLook,
  close: CloseState | null,
  tick: number,
  reduced: boolean,
  ended: boolean,
): CloseTotalLook {
  const done = close?.ended ?? null;
  const last = close?.last ?? null;
  const since = done === null ? -1 : tick - done.tick;
  if (
    done === null ||
    last === null ||
    ended ||
    done.by !== 'time' ||
    done.length < TOTAL_FROM ||
    since < 0 ||
    since >= TOTAL_TICKS ||
    last.tick >= done.tick
  ) {
    out.shown = false;
    out.chain = 0;
    out.side = null;
    out.ticksLeft = 0;
    out.opacity = 0;
    return out;
  }
  out.shown = true;
  out.chain = done.length;
  out.side = last.side;
  out.ticksLeft = TOTAL_TICKS - since;
  out.opacity = reduced ? 1 : Math.min(1, out.ticksLeft / WORD_FADE_TICKS);
  return out;
}

export interface CloseStreakLook {
  shown: boolean;
  opacity: number;
  /** Race ticks since the close pass, for the strips' growth; 0 while hidden. */
  since: number;
  /** The drawn car's middle along the road, metres. */
  place: number;
  /** The offset of the car's side facing the passed vehicle (offsets are positive to the left). */
  edge: number;
  /** 1 when that side is the left, -1 when it is the right. */
  toward: 1 | -1;
}

export function createCloseStreakLook(): CloseStreakLook {
  return { shown: false, opacity: 0, since: 0, place: 0, edge: 0, toward: 1 };
}

/**
 * The streak on `tick` (plan D11): wind along the car's side facing the passed vehicle, 1 at the
 * pass falling to 0 over `STREAK_TICKS`; hidden on an ended race. It follows the car alone, never
 * the passed vehicle, so it cannot look like a line that ties the two. Reduce effects is the
 * stage's (it never draws it then).
 */
export function closeStreakLook(
  out: CloseStreakLook,
  close: CloseState | null,
  car: { readonly distance: number; readonly offset: number },
  tick: number,
  ended: boolean,
): CloseStreakLook {
  const last: ClosePass | null = close?.last ?? null;
  const since = last === null ? -1 : tick - last.tick;
  out.shown = false;
  out.opacity = 0;
  out.since = 0;
  if (last === null || ended || since < 0 || since >= STREAK_TICKS) return out;
  out.toward = last.side === 'left' ? 1 : -1;
  out.shown = true;
  out.opacity = 1 - since / STREAK_TICKS;
  out.since = since;
  out.place = car.distance;
  out.edge = car.offset + (out.toward * CAR.width) / 2;
  return out;
}
