/**
 * The day's best of the race of the day with its ghost (spec 043 FR-005, constitution 1.4.0's saved
 * data): one record, for one date only, under its own key. Every storage access is caught, as the
 * best's store does: blocked storage keeps the record in memory for the visit and says nothing. Text
 * that is not exactly a record in every field counts as none.
 */
import { CAR_IDS, type CarId } from '../assets/cars';
import { sameDate, type DailyDate } from '../core/daily';
import { decodeTrack, encodeTrack, trackEnd, type Track } from './ghost-track';
import type { SettingsStorage } from './settings-store';

export const DAILY_KEY = 'dawn-stint.daily';

export interface DailyRecord {
  /** The date of the race of the day (its start date). */
  readonly date: DailyDate;
  /** The best try's days completed, distance (m) and overtakes. */
  readonly days: number;
  readonly distance: number;
  readonly overtakes: number;
  /** The tick the best try ended on: the track's last tick. */
  readonly end: number;
  /** The car of the best try, drawn as its ghost. */
  readonly car: CarId;
  /** Times the day's best was improved on its date. */
  readonly improvements: number;
  readonly track: Track;
}

/** The record's format: 2 since spec 049 (a try from the rolling start; FR-007, research R14). */
export const DAILY_FORMAT = 2;

/** The record's keys and its track's, exactly: any other key is a damaged record. */
const RECORD_KEYS = [
  'v',
  'date',
  'days',
  'distance',
  'overtakes',
  'end',
  'car',
  'improvements',
  'track',
];
const TRACK_KEYS = ['t', 'd', 'x', 'h'];
/**
 * The most kept ticks a track may have: a ten-day race keeps about 8 500, so this leaves room for any
 * real race and refuses a text no try could have written.
 */
export const MAX_KEPT = 50_000;

const hasExactKeys = (data: object, keys: readonly string[]): boolean => {
  const own = Object.keys(data);
  return own.length === keys.length && keys.every((key) => Object.hasOwn(data, key));
};

/** Days in a month of the Gregorian calendar. */
const daysIn = (year: number, month: number): number =>
  month === 2
    ? (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
      ? 29
      : 28
    : [4, 6, 9, 11].includes(month)
      ? 30
      : 31;

const isWhole = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value);
const isDistance = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isInts = (value: unknown): value is number[] => Array.isArray(value) && value.every(isInt);

function dateOf(value: unknown): DailyDate | null {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(isInt)) return null;
  const [year, month, day] = value as [number, number, number];
  if (year < 1970 || year > 9999 || month < 1 || month > 12) return null;
  if (day < 1 || day > daysIn(year, month)) return null;
  return { year, month, day };
}

function trackOf(value: unknown, end: number): Track | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  if (!hasExactKeys(value, TRACK_KEYS)) return null;
  const { t, d, x, h } = value as Record<string, unknown>;
  if (!Array.isArray(t) || t.length > MAX_KEPT) return null;
  if (!isInts(t) || !isInts(d) || !isInts(x) || !isInts(h)) return null;
  const n = t.length;
  if (n < 2 || d.length !== n || x.length !== n || h.length !== n) return null;
  const track = decodeTrack({ t, d, x, h });
  if (track.t[0] !== 0 || trackEnd(track) !== end) return null;
  for (let i = 1; i < n; i += 1) if (track.t[i]! <= track.t[i - 1]!) return null;
  if (track.d.some((v) => v < 0)) return null;
  return track;
}

/** The record from its saved text, or null when the text is missing or not exactly a record. */
export function parseDaily(raw: string | null): DailyRecord | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  if (!hasExactKeys(data, RECORD_KEYS)) return null;
  const { v, date, days, distance, overtakes, end, car, improvements, track } = data as Record<
    string,
    unknown
  >;
  // Format 2 since spec 049's rolling start: a format 1 ghost (a car from rest) reads as none.
  if (v !== DAILY_FORMAT) return null;
  const when = dateOf(date);
  if (when === null || !isWhole(days) || !isDistance(distance) || !isWhole(overtakes)) return null;
  if (!isWhole(end) || end < 1 || !isWhole(improvements)) return null;
  const carId = CAR_IDS.find((id) => id === car);
  if (carId === undefined) return null;
  const places = trackOf(track, end);
  if (places === null) return null;
  return { date: when, days, distance, overtakes, end, car: carId, improvements, track: places };
}

export function serializeDaily(record: DailyRecord): string {
  const { date } = record;
  return JSON.stringify({
    v: DAILY_FORMAT,
    date: [date.year, date.month, date.day],
    days: record.days,
    distance: record.distance,
    overtakes: record.overtakes,
    end: record.end,
    car: record.car,
    improvements: record.improvements,
    track: encodeTrack(record.track),
  });
}

/** The saved text, or null when there is none or reading fails. */
export function loadDailyText(storage: SettingsStorage | undefined): string | null {
  try {
    return storage?.getItem(DAILY_KEY) ?? null;
  } catch {
    return null;
  }
}

/** The saved record of `date`, or null: none, damaged, of another date, or storage that fails. */
export function loadDaily(
  storage: SettingsStorage | undefined,
  date: DailyDate,
): DailyRecord | null {
  const record = parseDaily(loadDailyText(storage));
  return record !== null && sameDate(record.date, date) ? record : null;
}

/** Saves the record; a storage that fails is ignored silently (the record stays in memory). */
export function saveDaily(storage: SettingsStorage | undefined, record: DailyRecord): void {
  try {
    storage?.setItem(DAILY_KEY, serializeDaily(record));
  } catch {
    // Kept in memory for this visit (FR-005).
  }
}
