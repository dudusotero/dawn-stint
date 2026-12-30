/** Spec 043 SC-001 and SC-003 (the transitions and the achievements): the race of the day's core. */
import { describe, expect, test } from 'vitest';
import {
  dailyEarned,
  dailySeed,
  dateKey,
  nextDaily,
  sameDate,
  type DailyDate,
  type DailyEntry,
} from '../../src/core/daily';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';

const DEC_30: DailyDate = { year: 2026, month: 12, day: 30 };

/** The local calendar date a `Date` gives, as the adapter reads it. */
const localDate = (d: Date): DailyDate => ({
  year: d.getFullYear(),
  month: d.getMonth() + 1,
  day: d.getDate(),
});

/** A key script: steers left and right every 90 ticks, brakes for 30 ticks every 600. */
const keys = (tick: number): InputCommand => ({
  steer: Math.floor(tick / 90) % 2 === 0 ? 6 : -6,
  brake: tick % 600 < 30,
});

describe('dailySeed (FR-001, SC-001)', () => {
  test('one calendar date gives one seed, whatever the time zone it was read in', () => {
    // 10:30 UTC on 30 December is 30 December at UTC−10, UTC, UTC+5:30 and UTC+13: each device
    // passes the same three integers, and the seed reads nothing else (no zone, no language).
    const instant = new Date('2026-12-30T10:30:00Z');
    const zones = ['Pacific/Honolulu', 'UTC', 'Asia/Kolkata', 'Pacific/Tongatapu'];
    const seeds = zones.map((timeZone) => {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      }).formatToParts(instant);
      const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
      return dailySeed({ year: part('year'), month: part('month'), day: part('day') });
    });
    expect(new Set(seeds)).toEqual(new Set([dailySeed(DEC_30)]));
    expect(dailySeed(localDate(new Date(2026, 11, 30, 23, 59)))).toBe(dailySeed(DEC_30));
  });

  test('every pair of neighbouring dates from 2026 to 2030 gives different seeds', () => {
    let previous: number | null = null;
    const seen = new Set<number>();
    for (let d = new Date(2026, 0, 1); d.getFullYear() <= 2030; d.setDate(d.getDate() + 1)) {
      const seed = dailySeed(localDate(d));
      expect(seed).not.toBe(previous);
      expect(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32).toBe(true);
      seen.add(seed);
      previous = seed;
    }
    expect(seen.size).toBe(1826);
  });

  test('two races of one date stepped with the same keys are deep-equal at every tick', () => {
    const seed = dailySeed(DEC_30);
    const path = createRoadPath(seed);
    let a: RaceState = createRace(seed, { path });
    let b: RaceState = createRace(dailySeed({ ...DEC_30 }), { path: createRoadPath(seed) });
    for (let tick = 0; tick < 10_800 && a.result === null; tick += 1) {
      a = stepRace(a, keys(tick), path);
      b = stepRace(b, keys(tick), path);
      expect(b).toEqual(a);
    }
  });

  test('the seed is the start date’s: a date read later changes nothing of the race', () => {
    const seed = dailySeed(DEC_30);
    const later = dailySeed({ year: 2026, month: 12, day: 31 });
    expect(later).not.toBe(seed);
    const race = createRace(seed, { path: createRoadPath(seed) });
    expect(race).toEqual(createRace(seed, { path: createRoadPath(seed) }));
  });

  test('dateKey and sameDate', () => {
    expect(dateKey({ year: 2027, month: 1, day: 5 })).toBe('2027-01-05');
    expect(sameDate(DEC_30, { ...DEC_30 })).toBe(true);
    expect(sameDate(DEC_30, { ...DEC_30, day: 31 })).toBe(false);
  });
});

const entry = (days: number, distance: number, improvements = 0, date = DEC_30): DailyEntry => ({
  date,
  days,
  distance,
  improvements,
});

describe('nextDaily (FR-005)', () => {
  test('no saved best: the try, with no improvement', () => {
    expect(nextDaily(null, entry(1, 9000, 7))).toEqual(entry(1, 9000, 0));
  });

  test('a better try of the same date replaces the best and adds one improvement', () => {
    expect(nextDaily(entry(1, 9000, 1), entry(1, 9400))).toEqual(entry(1, 9400, 2));
  });

  test('an equal or worse try of the same date keeps the saved best', () => {
    const saved = entry(1, 9000, 1);
    expect(nextDaily(saved, entry(1, 9000))).toBe(saved);
    expect(nextDaily(saved, entry(0, 12000))).toBe(saved);
  });

  test('the first try of a newer date replaces the whole record', () => {
    const next = { year: 2026, month: 12, day: 31 };
    expect(nextDaily(entry(3, 30000, 4), entry(0, 100, 0, next))).toEqual(entry(0, 100, 0, next));
  });
});

describe('dailyEarned (FR-008, SC-003)', () => {
  test('Own rival: a try better than the best that existed when it started', () => {
    const before = entry(1, 9000);
    expect(dailyEarned(before, nextDaily(before, entry(1, 9400)), DEC_30)).toEqual(['ownRival']);
  });

  test('not for an equal or worse try, nor for the date’s first try', () => {
    const before = entry(1, 9000);
    expect(dailyEarned(before, nextDaily(before, entry(1, 9000)), DEC_30)).toEqual([]);
    expect(dailyEarned(before, nextDaily(before, entry(0, 9000)), DEC_30)).toEqual([]);
    expect(dailyEarned(null, nextDaily(null, entry(1, 9000)), DEC_30)).toEqual([]);
    const old = entry(5, 1, 2, { year: 2026, month: 12, day: 29 });
    expect(dailyEarned(old, nextDaily(old, entry(1, 9000)), DEC_30)).toEqual([]);
  });

  test('Third time lucky on the 3rd improvement of a date, not on the 2nd', () => {
    const once = entry(1, 9000, 1);
    const twice = nextDaily(once, entry(1, 9100));
    expect(twice.improvements).toBe(2);
    expect(dailyEarned(once, twice, DEC_30)).toEqual(['ownRival']);
    const thrice = nextDaily(twice, entry(1, 9200));
    expect(dailyEarned(twice, thrice, DEC_30)).toEqual(['ownRival', 'thirdTimeLucky']);
    expect(dailyEarned(thrice, nextDaily(thrice, entry(1, 9300)), DEC_30)).toEqual(['ownRival']);
  });
});
