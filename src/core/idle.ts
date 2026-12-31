/**
 * The idle count and the mark of an online race (spec 047 FR-002): only distance someone drove
 * counts. The count is the ticks in a row with no command (steering, braking, a nitro press, or one
 * of those controls held); the mark is the car's day and distance on the last tick the car was
 * driven (a command on it or in the 599 ticks before, and one since the start). 1 800 idle ticks
 * (30 s) end the race. Plain data and integer arithmetic only; present only in an online race.
 */

/** What a player's driven race reached: the day under way and the metres along the road. */
export interface Mark {
  readonly day: number;
  readonly distance: number;
}

export interface IdleState {
  /** Ticks in a row with no command: 0 to 1 799 while the race runs, 1 800 on its ending tick. */
  readonly count: number;
  /** A command was given since the start. */
  readonly ever: boolean;
  /** Follows the car on every driven tick; the start day at 0 m for a car never driven. */
  readonly mark: Mark;
}

/** Idle ticks after which the mark stops (10 s). */
export const DRIVEN_TICKS = 600;
/** Idle ticks from which the player's page warns "Still there?" (20 s). */
export const WARN_TICKS = 1200;
/** Idle ticks that end the race (30 s). */
export const IDLE_OUT_TICKS = 1800;

/** The idle state at the start of a race whose first day is `startDay`. */
export function createIdle(startDay: number): IdleState {
  return { count: 0, ever: false, mark: { day: startDay, distance: 0 } };
}

/** The command fields the rule reads. */
export interface CommandLike {
  readonly steer: number;
  readonly brake: boolean;
  readonly nitro?: boolean;
  readonly held?: boolean;
}

/** True when a tick's command counts as driving: a control held, steering, braking or a nitro. */
export function isCommand(command: CommandLike): boolean {
  return (
    command.held === true ||
    (Number.isFinite(command.steer) && command.steer !== 0) ||
    command.brake === true ||
    command.nitro === true
  );
}

/** True when the car is driven after a tick that left `idle`: a command since the start, and in the last 600 ticks. */
export function isDriven(idle: IdleState): boolean {
  return idle.ever && idle.count < DRIVEN_TICKS;
}

/**
 * The idle state after a tick: `given` tells whether the tick had a command; on a driven tick the
 * mark becomes the car's `day` and `distance` after that tick. On a tick of the rolling start's count
 * (`counting`, spec 049 FR-006) the count stays 0, while a command still drives and moves the mark.
 */
export function stepIdle(
  idle: IdleState,
  given: boolean,
  day: number,
  distance: number,
  counting = false,
): IdleState {
  const count = given || counting ? 0 : idle.count + 1;
  const ever = idle.ever || given;
  const driven = ever && count < DRIVEN_TICKS;
  const mark = driven ? { day, distance } : idle.mark;
  return { count, ever, mark };
}

/** The whole seconds until the idle end, rounded up (1 to 30 while the race runs). */
export function secondsLeft(count: number): number {
  return Math.ceil((IDLE_OUT_TICKS - count) / 60);
}

/** The warning's number: null below 1 200 idle ticks, else the seconds left (10 down to 1). */
export function warningSeconds(count: number): number | null {
  return count < WARN_TICKS ? null : secondsLeft(count);
}

/**
 * The idle state a page takes up again from what the room last heard of it (spec 047 FR-004): the
 * count (below the end), whether the car was driven, and the mark. A mark past 0 m was driven.
 */
export function resumeIdle(count: number, driven: boolean, mark: Mark): IdleState {
  return {
    count: Math.max(0, Math.min(IDLE_OUT_TICKS - 1, count)),
    ever: driven || mark.distance > 0,
    mark,
  };
}
