/** Spec 025 SC-002 and acceptance scenario US1-3: more lane changes each day up to day 5. */
import { describe, expect, it } from 'vitest';
import { trafficPlan } from '../../src/core/traffic';
import { DAYS, countedChanges } from './lane-change-helpers';

describe('lane changes by day (spec 025)', () => {
  it('grows from day 2 to day 5 in SC-002’s ranges over seeds 1 to 100 (SC-002, US1-3)', () => {
    const totals = new Array<number>(DAYS).fill(0);
    for (let seed = 1; seed <= 100; seed++) {
      countedChanges(trafficPlan(seed)).forEach((list, d) => (totals[d]! += list.length));
    }
    const average = totals.map((n) => n / 100);
    expect(average[0]).toBe(0);
    const ranges: [number, number][] = [
      [6, 12],
      [13, 22],
      [22, 35],
      [33, 52],
    ];
    ranges.forEach(([low, high], i) => {
      expect(average[i + 1]).toBeGreaterThanOrEqual(low);
      expect(average[i + 1]).toBeLessThanOrEqual(high);
    });
    for (let d = 1; d < 4; d++) expect(average[d + 1]).toBeGreaterThan(average[d]!);
    expect(Math.abs(average[5]! - average[4]!) / average[4]!).toBeLessThanOrEqual(0.1);
  }, 120000);
});
