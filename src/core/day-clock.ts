/**
 * The day clock (spec 004, research R1): the time of day is a pure function of the race's tick and a
 * debug offset, both whole ticks, reduced modulo one day with integer arithmetic so every phase
 * boundary is exact on every engine. The offset is held by the adapter, never in `RaceState`, so a
 * race with an offset stays deep-equal to one without it. No rule reads the time of day yet.
 */

import { TICKS_PER_SECOND } from './car';

/** One race day, sunrise to sunrise, in seconds of race time (design section 8). */
export const DAY_SECONDS = 180;
/** One race day in ticks: 10 800. */
export const DAY_TICKS = DAY_SECONDS * TICKS_PER_SECOND;

export type DayPhase = 'sunrise' | 'daylight' | 'dusk' | 'night';

/** First tick of each phase within a day, in order: sunrise 10%, daylight 40%, dusk 15%, night 35%. */
export const PHASE_STARTS: readonly { readonly phase: DayPhase; readonly tick: number }[] = [
  { phase: 'sunrise', tick: 0 },
  { phase: 'daylight', tick: 1080 },
  { phase: 'dusk', tick: 5400 },
  { phase: 'night', tick: 7020 },
];

export interface TimeOfDay {
  /** 1 for the first day; +1 at every sunrise after it. */
  readonly day: number;
  /** Ticks into the day, an integer in [0, DAY_TICKS). */
  readonly dayTick: number;
  /** dayTick / DAY_TICKS, in [0, 1). */
  readonly share: number;
  /** dayTick / TICKS_PER_SECOND, in [0, 180). */
  readonly seconds: number;
  readonly phase: DayPhase;
}

/**
 * The time of day at `raceTick` with a debug `offsetTicks` (0 outside debug mode). Both are
 * non-negative integers. Pure: the same inputs give the same bits.
 */
export function timeOfDay(raceTick: number, offsetTicks = 0): TimeOfDay {
  const total = raceTick + offsetTicks;
  const dayTick = total % DAY_TICKS;
  const day = (total - dayTick) / DAY_TICKS + 1;
  let phase: DayPhase = 'sunrise';
  for (const start of PHASE_STARTS) {
    if (dayTick >= start.tick) phase = start.phase;
  }
  return {
    day,
    dayTick,
    share: dayTick / DAY_TICKS,
    seconds: dayTick / TICKS_PER_SECOND,
    phase,
  };
}

/**
 * The offset in [0, DAY_TICKS) that puts `raceTick` at `round(share × DAY_TICKS)` ticks into the day
 * (modulo a day, so a share just under 1 that rounds up lands on the next sunrise).
 */
export function offsetForShare(raceTick: number, share: number): number {
  const target = Math.round(share * DAY_TICKS) % DAY_TICKS;
  const offset = (target - (raceTick % DAY_TICKS)) % DAY_TICKS;
  return offset < 0 ? offset + DAY_TICKS : offset;
}
