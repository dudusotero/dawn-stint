/**
 * Fixed ticks from real time: the loop adapter measures the time between animation frames and this
 * accumulator turns it into whole ticks of the race, keeping the remainder for the next frame. It is
 * given the elapsed time and never reads a clock, so the race advances the same at any frame rate.
 */

import { TICKS_PER_SECOND } from './car';

/** Length of one tick in milliseconds. */
export const TICK_MS = 1000 / TICKS_PER_SECOND;

/** The most real time one frame may hand to the race, so a long pause resumes with a short catch-up. */
export const MAX_CATCH_UP_MS = 750;

export interface TickClock {
  /** Real time owed to the race, under one tick. */
  readonly carryMs: number;
}

export function createTickClock(): TickClock {
  return { carryMs: 0 };
}

/** Adds a frame's elapsed time (capped at `MAX_CATCH_UP_MS`) and returns the whole ticks due. */
export function advanceClock(
  clock: TickClock,
  elapsedMs: number,
): { readonly ticks: number; readonly clock: TickClock } {
  const carry = clock.carryMs + Math.min(Math.max(elapsedMs, 0), MAX_CATCH_UP_MS);
  const ticks = Math.floor((carry * TICKS_PER_SECOND) / 1000);
  const carryMs = Math.max(carry - (ticks * 1000) / TICKS_PER_SECOND, 0);
  return { ticks, clock: { carryMs } };
}
