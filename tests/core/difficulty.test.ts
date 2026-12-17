import { describe, expect, it } from 'vitest';
import { TOP_SPEED } from '../../src/core/car';
import { DAY_SECONDS } from '../../src/core/day-clock';
import { dayTarget } from '../../src/core/days';
import {
  CAP_DAY,
  DAY_DISTANCE,
  PACE_SPEED,
  difficulty,
  meetingDay,
  roadDayAt,
} from '../../src/core/difficulty';

describe('the harder days table (spec 011 FR-001, SC-001)', () => {
  it('has the rows of FR-001 for days 1 to 8, capped at day 5 and the target at day 7', () => {
    const rows = [1, 2, 3, 4, 5, 6, 7, 8].map((day) => {
      const row = difficulty(day);
      return [day, dayTarget(day), row.density, row.straight, row.curve, row.sharpestRadius];
    });
    expect(rows).toEqual([
      [1, 60, 1, [40, 120], [80, 200], 250],
      [2, 75, 1.1, [36, 108], [72, 180], 237.5],
      [3, 90, 1.2, [32, 96], [64, 160], 225],
      [4, 105, 1.3, [28, 84], [56, 140], 212.5],
      [5, 120, 1.4, [24, 72], [48, 120], 200],
      [6, 135, 1.4, [24, 72], [48, 120], 200],
      [7, 150, 1.4, [24, 72], [48, 120], 200],
      [8, 150, 1.4, [24, 72], [48, 120], 200],
    ]);
    expect(CAP_DAY).toBe(5);
  });

  it('paces the days at top speed: 7 200 m a day', () => {
    expect(PACE_SPEED).toBe(TOP_SPEED);
    expect(DAY_DISTANCE).toBe(TOP_SPEED * DAY_SECONDS);
    expect([0, 7199.9, 7200, 14399, 14400, 36000].map(roadDayAt)).toEqual([1, 1, 2, 2, 3, 6]);
    expect(roadDayAt(-50)).toBe(1);
  });

  it('gives a vehicle the day the pace point meets it', () => {
    // 20 m/s slower than the pace: met after nominal / 20 seconds.
    expect(meetingDay(3599, 20)).toBe(1);
    expect(meetingDay(3600, 20)).toBe(2);
    expect(meetingDay(7200 * 2, 20)).toBe(5);
    expect(meetingDay(-300, 25)).toBe(1);
  });
});
