/** Spec 043 SC-003: the day's best kept on the device, its transitions and its strict reading. */
import { describe, expect, it } from 'vitest';
import { nextDaily, type DailyDate } from '../../src/core/daily';
import {
  DAILY_KEY,
  MAX_KEPT,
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

describe('the record of format 2 (spec 049 FR-007, US4 scenario 3)', () => {
  it('writes v 2 and reads it back', () => {
    const good = record(9000);
    expect(JSON.parse(serializeDaily(good)).v).toBe(2);
    expect(parseDaily(serializeDaily(good))).toEqual(good);
  });

  it('reads a stored record of format 1 (a ghost from rest) as none, once, and the next try replaces it', () => {
    const old = edited(record(9000, DEC_31), (d) => (d.v = 1));
    expect(parseDaily(old)).toBeNull();
    const storage = memoryStorage({ [DAILY_KEY]: old });
    expect(loadDaily(storage, DEC_31)).toBeNull();
    const first = nextDaily(loadDaily(storage, DEC_31), record(4000, DEC_31));
    saveDaily(storage, first);
    expect(loadDaily(storage, DEC_31)).toEqual(record(4000, DEC_31));
  });

  it('a format 2 record of another date still reads as none', () => {
    const storage = memoryStorage({ [DAILY_KEY]: serializeDaily(record(9000, DEC_30)) });
    expect(loadDaily(storage, DEC_31)).toBeNull();
  });
});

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
      edited(good, (d) => (d.v = 3)),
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
      // A key the record does not have, at the top or in the track.
      edited(good, (d) => (d.extra = 1)),
      edited(good, (d) => ((d.track as Record<string, unknown>).y = [0, 0, 0])),
      // A date no calendar has: 31 February, 29 February of a common year, 31 April.
      edited(good, (d) => (d.date = [2026, 2, 31])),
      edited(good, (d) => (d.date = [2027, 2, 29])),
      edited(good, (d) => (d.date = [2026, 4, 31])),
      // More kept ticks than any race could keep.
      edited(good, (d) => {
        const n = MAX_KEPT + 1;
        d.end = n - 1;
        d.track = {
          t: [0, ...Array<number>(n - 1).fill(1)],
          d: Array<number>(n).fill(0),
          x: Array<number>(n).fill(0),
          h: Array<number>(n).fill(0),
        };
      }),
    ];
    for (const text of damaged) expect(parseDaily(text)).toBeNull();
    // A leap day is a date.
    expect(parseDaily(edited(good, (d) => (d.date = [2028, 2, 29])))?.date).toEqual({
      year: 2028,
      month: 2,
      day: 29,
    });
    expect(loadDaily(memoryStorage({ [DAILY_KEY]: serializeDaily(good) }), DEC_31)).toBeNull();
  });

  it('with storage that throws, nothing breaks and nothing is read', () => {
    expect(() => saveDaily(throwing, record(9000))).not.toThrow();
    expect(loadDaily(throwing, DEC_30)).toBeNull();
    expect(loadDaily(undefined, DEC_30)).toBeNull();
  });
});
