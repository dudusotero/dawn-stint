/**
 * Watching an online race after being eliminated (spec 014 FR-003; research R12): whom the view
 * follows, the keys that switch, and the race state drawn for the followed player. Pure and
 * presentation only: no rule reads it.
 */
import { DAY_TICKS } from '../core/day-clock';
import { dayTarget } from '../core/days';
import type { RaceState } from '../core/race';
import type { Place } from './ghost';

/**
 * The player to follow: `current` while they race, else the leader, the first of `racing` (the
 * racing players in the scoreboard's order); null with nobody racing.
 */
export function followed(racing: readonly number[], current: number | null): number | null {
  if (current !== null && racing.includes(current)) return current;
  return racing[0] ?? null;
}

/** The next (`step` 1) or the previous (−1) racing player in the scoreboard's order, around its ends. */
export function followNext(
  racing: readonly number[],
  current: number | null,
  step: 1 | -1,
): number | null {
  const at = current === null ? -1 : racing.indexOf(current);
  if (at < 0) return followed(racing, null);
  return racing[(at + step + racing.length) % racing.length] ?? null;
}

export type WatchAction = 'next' | 'previous' | 'menu';

const WATCH_KEYS: Readonly<Record<string, WatchAction>> = {
  ArrowRight: 'next',
  KeyD: 'next',
  ArrowLeft: 'previous',
  KeyA: 'previous',
};

/**
 * What the key `code` (`KeyboardEvent.code`) does while watching, or null. Esc and P open the menu
 * of an online race instead (spec 023 FR-005).
 */
export function watchKey(code: string): WatchAction | null {
  return WATCH_KEYS[code] ?? null;
}

/** The followed player's car, as their ghost is placed. */
export interface WatchedCar {
  readonly place: Place;
  readonly speed: number;
  /** The overtakes left in their day. */
  readonly left: number;
}

/**
 * The race as drawn at the whole tick `tick` with the followed player's car where the viewer's own
 * was: `base` is the room's race at its first tick, so the traffic, the weather and the targets are
 * the room's.
 */
export function watchRace(base: RaceState, tick: number, watched: WatchedCar): RaceState {
  const { place, speed, left } = watched;
  const number = Math.floor(tick / DAY_TICKS) + 1;
  return {
    ...base,
    tick,
    car: { ...base.car, ...place, speed },
    day: base.day && {
      ...base.day,
      number,
      target: dayTarget(number, base.day.firstTarget),
      left,
      met: left === 0,
    },
    result: null,
  };
}
