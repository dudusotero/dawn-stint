/**
 * The rolling start (spec 049 FR-001): every race that starts at race tick 0 with a day's target
 * starts with the car at `ROLL_SPEED` and keeps it capped there on the road on the steps to ticks 1
 * to `COUNT_TICKS` (the count: "3", "2", "1" on screen, "Go!" at its end). A nitro press does nothing
 * then, and an online race's idle count stays 0. Derived from the tick and the day alone, with no
 * field in the race state: a debug `?day` start begins past the count, at a later sunrise.
 */

/** The count's ticks: the steps to ticks 1 to 180 (3 s). */
export const COUNT_TICKS = 180;

/** The car's speed at tick 0 and its road cap during the count, m/s (150 km/h shown). */
export const ROLL_SPEED = 30;

/** True when the step to `tick` of a race with the day `day` (null with no target) is in the count. */
export function inCount(day: object | null, tick: number): boolean {
  return day !== null && tick <= COUNT_TICKS;
}
