/**
 * The menu's time of day (spec 053 FR-001): the title screen and every screen over its drive draw
 * the sky from the title drive's tick held at `MENU_HOLD_TICKS`, so the light goes from the
 * sunrise to its 12 s look and stays there while the car keeps driving. Pure; presentation only:
 * the drive's own tick keeps running and no rule reads the held one.
 */
import { TICKS_PER_SECOND } from '../core/car';

/** The menu's look: 12 s into the day. */
export const MENU_HOLD_SECONDS = 12;
export const MENU_HOLD_TICKS = MENU_HOLD_SECONDS * TICKS_PER_SECOND;

/** The tick the sky is drawn from: `tick` itself with no hold, else never later than `hold`. */
export function skyTick(tick: number, hold: number | null): number {
  return hold === null ? tick : Math.min(tick, hold);
}
