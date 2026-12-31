/**
 * A page reloaded during an online race with no away state on the relay (spec 047 FR-004, spec 013
 * FR-006): it rebuilds its car from tick 0 and catches it up to the room's tick. Nobody drove that
 * catch-up, so it neither counts idle ticks nor moves the mark: the car's idle state stays what the
 * room last heard (the seat's last status), and the count goes on from there once caught up. The
 * rebuilt car is not where the player's was, so the mark never falls below the one the room had
 * either. So a reload can never end the race with less than the mark the player had.
 */
import { resumeIdle, type IdleState, type Mark } from '../core/idle';
import { stepRace, type InputCommand, type RaceState } from '../core/race';
import type { RoadPath } from '../core/road-path';
import type { Status } from './protocol';

export interface Resume {
  /** The first tick the player drives again: the room's tick at the welcome, or the status's. */
  readonly tick: number;
  /** The idle state held through the catch-up and taken up after it. */
  readonly idle: IdleState;
}

/**
 * The catch-up of a resumed car from `start`, the room's tick `tick` and the seat's `last` status;
 * null for a race with no idle rule.
 */
export function resumeOf(start: RaceState, tick: number, last: Status | null): Resume | null {
  if (start.idle === undefined) return null;
  if (last === null) return { tick: Math.max(start.tick, tick), idle: start.idle };
  return {
    tick: Math.max(start.tick, tick, last.tick),
    idle: resumeIdle(last.idle, last.driven, { day: last.markDay, distance: last.markDistance }),
  };
}

/** The further of two marks: the later day, then the longer distance. */
const furtherMark = (a: Mark, b: Mark): Mark =>
  a.day > b.day || (a.day === b.day && a.distance >= b.distance) ? a : b;

/**
 * One tick of an online car: during a resume's catch-up the idle state is held as it is, and after
 * it the mark is never below the resumed one.
 */
export function stepOnline(
  current: RaceState,
  command: InputCommand,
  road: RoadPath,
  resume: Resume | null,
): RaceState {
  if (resume === null) return stepRace(current, command, road);
  if (current.tick >= resume.tick) {
    const next = stepRace(current, command, road);
    if (next === current || next.idle === undefined) return next;
    const mark = furtherMark(next.idle.mark, resume.idle.mark);
    return mark === next.idle.mark ? next : { ...next, idle: { ...next.idle, mark } };
  }
  // Held, so the rules' own count cannot reach the end inside the catch-up; then put back.
  const next = stepRace(current, { ...command, held: true }, road);
  return next.idle === undefined ? next : { ...next, idle: resume.idle };
}
