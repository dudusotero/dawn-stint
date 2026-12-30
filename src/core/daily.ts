/**
 * The race of the day (spec 043): one race per calendar date, the same for everyone on that date.
 * Pure: the adapter reads the device's local date once when a race of the day is created and passes
 * its three numbers here; nothing in this module reads a clock, and `RaceState` gains nothing.
 */
import type { AchievementId } from './achievements';
import { isBetterResult } from './days';

/** A calendar date as the device's local calendar gives it. */
export interface DailyDate {
  /** 1970 to 9999. */
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
  /** 1 to 31. */
  readonly day: number;
}

export function sameDate(a: DailyDate, b: DailyDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

const two = (n: number): string => (n < 10 ? `0${n}` : `${n}`);

/** 'YYYY-MM-DD'. */
export function dateKey(date: DailyDate): string {
  return `${date.year}-${two(date.month)}-${two(date.day)}`;
}

/** The seed's own salt, so it shares no stream with anything else that hashes numbers. */
const DAILY_SALT = 0x5ee1da7e;

/**
 * The race's seed for a date (FR-001): the date as one integer (20 261 230), mixed by two rounds
 * of xorshift-multiply with a salt of its own. Neighbouring dates give unrelated seeds.
 */
export function dailySeed(date: DailyDate): number {
  let h = (date.year * 10000 + date.month * 100 + date.day) ^ DAILY_SALT;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  h = Math.imul(h ^ DAILY_SALT, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** What the record's transitions and the achievements read of a day's best or of a try. */
export interface DailyEntry {
  readonly date: DailyDate;
  readonly days: number;
  readonly distance: number;
  /** Times the day's best was improved on its date; ignored on a try. */
  readonly improvements: number;
}

/**
 * The day's best after a try ended (FR-005): with no saved best of the try's date, the try with no
 * improvement; with one, the try with one more improvement when it is better, else the saved best
 * itself (the same object, so the caller can tell nothing changed).
 */
export function nextDaily<R extends DailyEntry>(saved: R | null, tried: R): R {
  if (saved === null || !sameDate(saved.date, tried.date)) return { ...tried, improvements: 0 };
  if (!isBetterResult(tried, saved)) return saved;
  return { ...tried, improvements: saved.improvements + 1 };
}

/** The improvements of the day's best that "Third time lucky" asks for. */
export const IMPROVEMENTS_NEEDED = 3;

/**
 * The achievements a try of the race of the day earns when it ends (FR-008), from the day's best
 * before and after it: `ownRival` when it beat a best of its date that existed when it started,
 * `thirdTimeLucky` when its date's improvements reach 3.
 */
export function dailyEarned(
  before: DailyEntry | null,
  after: DailyEntry,
  date: DailyDate,
): AchievementId[] {
  if (!sameDate(after.date, date)) return [];
  const had = before !== null && sameDate(before.date, date) ? before : null;
  const earned: AchievementId[] = [];
  if (had !== null && after.improvements === had.improvements + 1) earned.push('ownRival');
  const was = had?.improvements ?? 0;
  if (was < IMPROVEMENTS_NEEDED && after.improvements >= IMPROVEMENTS_NEEDED)
    earned.push('thirdTimeLucky');
  return earned;
}
