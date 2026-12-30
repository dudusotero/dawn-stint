/** Spec 043 SC-003: the day's best kept on the device, its transitions and its strict reading. */
import { describe, expect, it } from 'vitest';
import { nextDaily, type DailyDate } from '../../src/core/daily';
import {
  DAILY_KEY,
  loadDaily,
  parseDaily,
  saveDaily,
  serializeDaily,
  type DailyRecord,
} from '../../src/save/daily-store';

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

const throwing = {
  getItem: (): string | null => {
    throw new Error('blocked');
  },
  setItem: (): void => {
    throw new Error('blocked');
  },
};

const DEC_30: DailyDate = { year: 2026, month: 12, day: 30 };
const DEC_31: DailyDate = { year: 2026, month: 12, day: 31 };

const record = (distance: number, date = DEC_30, improvements = 0): DailyRecord => ({
  date,
  days: 1,
  distance,
  overtakes: 70,
  end: 120,
  car: 'heavyweight',
  improvements,
  track: { t: [0, 60, 120], d: [0, 2000, 4100], x: [0, -350, 0], h: [0, 12, -3] },
});

/** The saved JSON of `r`, changed by `edit`. */
function edited(r: DailyRecord, edit: (data: Record<string, unknown>) => void): string {
  const data = JSON.parse(serializeDaily(r)) as Record<string, unknown>;
  edit(data);
  return JSON.stringify(data);
}

describe('the day’s best kept on the device (FR-005, SC-003)', () => {
  it('keeps a date’s best under its own key and reads it back', () => {
    const storage = memoryStorage();
    saveDaily(storage, record(9000));
    expect(storage.items.has(DAILY_KEY)).toBe(true);
    expect(loadDaily(storage, DEC_30)).toEqual(record(9000));
  });

  it('a better try of the same date replaces it with one more improvement; a worse or equal one does not', () => {
    const storage = memoryStorage();
    saveDaily(storage, record(9000));
    const better = nextDaily(loadDaily(storage, DEC_30), record(9400));
    saveDaily(storage, better);
    expect(loadDaily(storage, DEC_30)).toEqual(record(9400, DEC_30, 1));
    const saved = loadDaily(storage, DEC_30);
    expect(nextDaily(saved, record(9400))).toBe(saved);
    expect(nextDaily(saved, record(8000))).toBe(saved);
  });

  it('the first try of a newer date replaces the whole record', () => {
    const storage = memoryStorage();
    saveDaily(storage, record(9400, DEC_30, 2));
    expect(loadDaily(storage, DEC_31)).toBeNull();
    saveDaily(storage, nextDaily(loadDaily(storage, DEC_31), record(100, DEC_31)));
    expect(loadDaily(storage, DEC_31)).toEqual(record(100, DEC_31, 0));
    expect(loadDaily(storage, DEC_30)).toBeNull();
  });

  it('counts a record of another date and every damaged text as no record', () => {
    const good = record(9000);
    expect(parseDaily(serializeDaily(good))).toEqual(good);
    const damaged = [
      '{',
      'null',
      '[]',
      edited(good, (d) => delete d.track),
      edited(good, (d) => delete d.days),
      edited(good, (d) => (d.v = 2)),
      edited(good, (d) => (d.days = '1')),
      edited(good, (d) => (d.distance = -1)),
      edited(good, (d) => (d.end = 0)),
      edited(good, (d) => (d.date = [2026, 13, 30])),
      edited(good, (d) => (d.date = '2026-12-30')),
      edited(good, (d) => (d.car = 'rocket')),
      edited(good, (d) => ((d.track as { x: number[] }).x = [0, 1])),
      edited(good, (d) => ((d.track as { t: unknown[] }).t = [0, 'a', 60])),
      // Delta-coded: 0, 60, 60 is not increasing; 1, 59, 60 does not start at 0.
      edited(good, (d) => ((d.track as { t: number[] }).t = [0, 60, 0])),
      edited(good, (d) => ((d.track as { t: number[] }).t = [1, 59, 60])),
      // Its last tick is not the end.
      edited(good, (d) => (d.end = 121)),
    ];
    for (const text of damaged) expect(parseDaily(text)).toBeNull();
    expect(loadDaily(memoryStorage({ [DAILY_KEY]: serializeDaily(good) }), DEC_31)).toBeNull();
  });

  it('with storage that throws, nothing breaks and nothing is read', () => {
    expect(() => saveDaily(throwing, record(9000))).not.toThrow();
    expect(loadDaily(throwing, DEC_30)).toBeNull();
    expect(loadDaily(undefined, DEC_30)).toBeNull();
  });
});
