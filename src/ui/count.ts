/**
 * The rolling start's count and the day's goal on screen (spec 049 FR-002, research R8): "3", "2",
 * "1" and "Go!" a second each from race tick 0, each fading in over its first 9 ticks and out over
 * its last 9, and the goal "Day 1: overtake 40" from tick 0, moving and shrinking into the
 * scoreboard's number over ticks 180 to 209. Timed by the drawn race tick, so a pause freezes them
 * and `step()` moves them; with Reduce effects they appear and go at once. Pure: `count-dom.ts`
 * draws them.
 */
import { COUNT_TICKS } from '../core/count';
import { TEXT, type Language } from './text';

export type CountMark = '3' | '2' | '1' | 'go';

export interface CountLook {
  /** What shows at the tick, or null once "Go!" has gone. */
  readonly mark: CountMark | null;
  /** 0 to 1. */
  readonly opacity: number;
  /** Ticks until "Go!" goes (240 − tick), 0 after. */
  readonly ticksLeft: number;
}

export type GoalPhase = 'shown' | 'shrinking' | 'gone';

export interface GoalLook {
  readonly phase: GoalPhase;
  /** 0 to 1 over the shrink. */
  readonly share: number;
}

/** Each mark shows a second of race ticks. */
export const MARK_TICKS = 60;
/** The ticks a mark takes to fade in, and to fade out. */
export const MARK_FADE_TICKS = 9;
/** The ticks the goal takes to move and shrink into the scoreboard after "Go!". */
export const GOAL_SHRINK_TICKS = 30;
/** The tick "Go!" goes: the count's last tick drawn. */
export const COUNT_END_TICK = COUNT_TICKS + MARK_TICKS;
/** The tick the goal is gone. */
export const GOAL_END_TICK = COUNT_TICKS + GOAL_SHRINK_TICKS;

const MARKS: readonly CountMark[] = ['3', '2', '1', 'go'];

/** The count at the drawn race `tick` (fractional between ticks). */
export function countLook(tick: number, reduced: boolean): CountLook {
  const ticksLeft = Math.max(0, COUNT_END_TICK - tick);
  if (tick < 0 || tick >= COUNT_END_TICK) return { mark: null, opacity: 0, ticksLeft };
  const index = Math.floor(tick / MARK_TICKS);
  const mark = MARKS[index] as CountMark;
  if (reduced) return { mark, opacity: 1, ticksLeft };
  const into = tick - index * MARK_TICKS;
  const edge = Math.min(into, MARK_TICKS - into);
  const opacity = Math.min(1, edge / MARK_FADE_TICKS);
  return { mark, opacity, ticksLeft };
}

/** The goal at the drawn race `tick`. */
export function goalLook(tick: number, reduced: boolean): GoalLook {
  if (tick < 0) return { phase: 'gone', share: 0 };
  if (tick < COUNT_TICKS) return { phase: 'shown', share: 0 };
  if (reduced || tick >= GOAL_END_TICK) return { phase: 'gone', share: 1 };
  return { phase: 'shrinking', share: (tick - COUNT_TICKS) / GOAL_SHRINK_TICKS };
}

/** A mark's text: the numerals, or "Go!" / "Já!". */
export function markText(mark: CountMark, language: Language): string {
  return mark === 'go' ? TEXT[language].countGo : mark;
}

/** The goal's text: "Day {d}: overtake {n}" with the race's day and its target. */
export function goalText(day: number, target: number, language: Language): string {
  return TEXT[language].goal.replace('{d}', String(day)).replace('{n}', String(target));
}
