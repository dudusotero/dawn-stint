/**
 * The race days (spec 007, research R1 to R3; spec 041): each day has a target of overtakes to reach
 * before the next sunrise. The overtakes left start at the target, go down by one for each pass and
 * up by one for each vehicle passing the player, never above the target; at 0 the target is met and
 * stays met until the next sunrise. On a met day each further pass adds one to the day's surplus and
 * each vehicle passing the player takes one from it (never below 0); at the sunrise the next day
 * starts with its target less the surplus, at least 1 left (spec 041 FR-001, FR-002). The result of
 * a race is its days completed, its distance and its total overtakes, compared by days, then
 * distance. Plain data and pure functions only.
 */

/** The targets of days 1 to 7 (spec 049 FR-005); every later day has the last one. */
export const TARGETS: readonly number[] = [40, 60, 80, 100, 120, 135, 150];
/** Day 1's target (design section 8, spec 049). */
export const DAY_ONE_TARGET = TARGETS[0] as number;
/** The highest target a day can have. */
export const TARGET_CAP = 150;

/**
 * The target of day `day` (1 for the first) of a race whose day 1 has the target `first`. The only
 * place the rule lives: the table 40, 60, 80, 100, 120, 135, 150, then 150 (spec 049 FR-005), every
 * day shifted by a debug day 1 target's difference from 40 and capped at 150.
 */
export function dayTarget(day: number, first = DAY_ONE_TARGET): number {
  const index = Math.min(Math.max(day, 1), TARGETS.length) - 1;
  return Math.min(TARGET_CAP, (TARGETS[index] as number) + first - DAY_ONE_TARGET);
}

export interface DayState {
  /** 1 for the first day. */
  readonly number: number;
  readonly target: number;
  /** Overtakes still needed this day, 0 ≤ left ≤ target. */
  readonly left: number;
  /** The target was met this day; nothing changes it until the next sunrise. */
  readonly met: boolean;
  /** Day 1's target of this race (40, or a debug value), from which every day's target follows. */
  readonly firstTarget: number;
  /** The overtakes beyond the target this day (spec 041 FR-001): 0 until it is met, never below 0. */
  readonly surplus: number;
  /** The surplus of the day before, carried into this one at its sunrise (0 on a race's first day). */
  readonly carried: number;
}

/** Day `number` at its sunrise, with its full target left. */
export function startDay(number: number, firstTarget: number): DayState {
  const target = dayTarget(number, firstTarget);
  return { number, target, left: target, met: false, firstTarget, surplus: 0, carried: 0 };
}

/**
 * The day after a met day `day`, at its sunrise (spec 041 FR-002): its own target, the surplus taken
 * off it with at least 1 left, and the whole surplus kept as `carried`.
 */
export function nextDay(day: DayState): DayState {
  const next = startDay(day.number + 1, day.firstTarget);
  return { ...next, left: Math.max(1, next.target - day.surplus), carried: day.surplus };
}

/**
 * The day after a tick with `passes` vehicles passed by the player and `passedBy` vehicles passing
 * the player: the passes first (the target met at 0, the passes beyond it going to the surplus), then
 * the vehicles that passed (never above the target before it is met; taken from the surplus, never
 * below 0, once it is). A met day only counts its surplus (spec 041 FR-001).
 */
export function countDay(day: DayState, passes: number, passedBy: number): DayState {
  if (passes === 0 && passedBy === 0) return day;
  if (day.met) {
    const surplus = Math.max(0, day.surplus + passes - passedBy);
    return surplus === day.surplus ? day : { ...day, surplus };
  }
  const afterPasses = day.left - passes;
  if (afterPasses <= 0) {
    return { ...day, left: 0, met: true, surplus: Math.max(0, -afterPasses - passedBy) };
  }
  const left = Math.min(day.target, afterPasses + passedBy);
  return left === day.left ? day : { ...day, left };
}

/** A race's result, fixed on the tick it ends. */
export interface RaceResult {
  /** The days whose target was met: the ended day's number minus 1. */
  readonly days: number;
  /** Metres along the road. */
  readonly distance: number;
  /** The race's total overtakes (spec 005's count). */
  readonly overtakes: number;
  /** The tick the race ended on. */
  readonly endTick: number;
  /**
   * How it ended (spec 026): `busted` by a crash during a police pursuit, else `sunrise` (a missed
   * target, and a race given up, spec 017), or `stopped` by 30 s with no command in an online race
   * (spec 047 FR-002). The saved best ignores it.
   */
  readonly reason: EndReason;
}

export type EndReason = 'sunrise' | 'busted' | 'stopped';

/** The result of `race` as if it ended at its current tick: the day under way does not count. */
export function resultNow(
  race: {
    readonly tick: number;
    readonly day: DayState | null;
    readonly car: { readonly distance: number };
    readonly overtakes: { readonly count: number };
  },
  reason: EndReason = 'sunrise',
): RaceResult {
  return {
    days: (race.day?.number ?? 1) - 1,
    distance: race.car.distance,
    overtakes: race.overtakes.count,
    endTick: race.tick,
    reason,
  };
}

/** What two results are compared by. */
export interface ResultScore {
  readonly days: number;
  readonly distance: number;
}

/** True when `result` beats `best`: more days, or as many days and more distance; any beats none. */
export function isBetterResult(result: ResultScore, best: ResultScore | null): boolean {
  if (best === null) return true;
  if (result.days !== best.days) return result.days > best.days;
  return result.distance > best.distance;
}
