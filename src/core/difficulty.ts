/**
 * The harder days (spec 011): one table by day number for the traffic's density, the straights' and
 * the curves' length ranges and the sharpest curve, growing from day 1 (the game of specs 002 and
 * 005) to a cap on day 5. The target is spec 007's `dayTarget`, not repeated here.
 *
 * Each day's difficulty lies along the road at the pace of a car kept at top speed from the start
 * (research R1): a road segment takes the day of its start place and a vehicle slot the day on which
 * the pace point reaches its nominal place, so the road and the traffic stay functions of the seed
 * and the race time only, and day 1 stays exactly the game before this slice. Plain arithmetic only.
 */

/** The pace's speed, metres per second: the car's `TOP_SPEED` (tested; not imported, see below). */
export const PACE_SPEED = 40;
/** Metres the pace covers in a race day: `PACE_SPEED × DAY_SECONDS` (tested). */
export const DAY_DISTANCE = 7200;
/** Seconds of a race day (`DAY_SECONDS` of `day-clock.ts`, which imports `car.ts`, which imports the road). */
const DAY_SECONDS = 180;
/** The day from which the density and the curves stop growing. */
export const CAP_DAY = 5;

/** Day 1's ranges and sharpest radius (spec 002). */
const STRAIGHT_ONE: readonly [number, number] = [40, 120];
const CURVE_ONE: readonly [number, number] = [80, 200];
const RADIUS_ONE = 250;
/**
 * Per day after the first: the lengths shrink by a tenth of day 1's, the radius by 12.5 m and the
 * density grows by a tenth of day 1's.
 */
const RADIUS_STEP = 12.5;

export interface DayDifficulty {
  readonly day: number;
  /** Vehicles per kilometre relative to day 1. */
  readonly density: number;
  /** The range a straight's length is drawn from, metres. */
  readonly straight: readonly [number, number];
  /** The range a curve's length is drawn from, metres (longer only where the radius needs it). */
  readonly curve: readonly [number, number];
  /** No curve is sharper than this radius, metres. */
  readonly sharpestRadius: number;
}

/** `[low, high]` shortened by `tenths` tenths, in exact arithmetic for whole metres. */
function scaled([low, high]: readonly [number, number], tenths: number): readonly [number, number] {
  return [(low * (10 - tenths)) / 10, (high * (10 - tenths)) / 10];
}

const TABLE: readonly DayDifficulty[] = Array.from({ length: CAP_DAY }, (_, index) => {
  return Object.freeze({
    day: index + 1,
    density: (10 + index) / 10,
    straight: Object.freeze(scaled(STRAIGHT_ONE, index)),
    curve: Object.freeze(scaled(CURVE_ONE, index)),
    sharpestRadius: RADIUS_ONE - RADIUS_STEP * index,
  }) as DayDifficulty;
});

/** Day `day`'s row (1 for the first); days after the cap have the cap's values. */
export function difficulty(day: number): DayDifficulty {
  const capped = Math.min(CAP_DAY, Math.max(1, Math.floor(day)));
  const row = TABLE[capped - 1] as DayDifficulty;
  return capped === day ? row : { ...row, day };
}

/** The day whose road holds road distance `s`: the pace's day there, 1 before the start. */
export function roadDayAt(s: number): number {
  return s < DAY_DISTANCE ? 1 : Math.floor(s / DAY_DISTANCE) + 1;
}

/**
 * The day on which the pace point (from 0 at tick 0, at `PACE_SPEED`) reaches a vehicle whose
 * nominal place at tick 0 is `nominal` and which moves at `laneSpeed` (< `PACE_SPEED`): 1 for a
 * vehicle behind the start, which is never met.
 */
export function meetingDay(nominal: number, laneSpeed: number): number {
  const seconds = nominal / (PACE_SPEED - laneSpeed);
  return seconds < DAY_SECONDS ? 1 : Math.floor(seconds / DAY_SECONDS) + 1;
}
