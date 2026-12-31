/**
 * Spec 050 SC-003 and US2 scenarios 1 to 3 (FR-005): the result is saved as the best whenever it
 * beats the one before or there is none, as before; "New best!" only when there was a best to beat;
 * on the race of the day, "New best of the day!" only over a best of the same date (spec 043).
 * `main.ts`'s `saveIfBest` and `endDaily` run exactly these steps.
 */
import { describe, expect, it } from 'vitest';
import { isBetterResult, type ResultScore } from '../../src/core/days';
import { nextDaily, type DailyEntry } from '../../src/core/daily';
import { newBestFlag } from '../../src/ui/end-reason';

/** `saveIfBest`: the best after the race and whether the mark shows. */
function save(best: ResultScore | null, result: ResultScore) {
  if (!isBetterResult(result, best)) return { best, mark: false };
  return { best: result, mark: newBestFlag(best, result) };
}

/** `endDaily`: the day's best after a try and whether "New best of the day!" shows. */
function endDaily(saved: DailyEntry | null, tried: DailyEntry) {
  const after = nextDaily(saved, tried);
  return { saved: after, beat: saved !== null && after !== saved };
}

const date = { year: 2026, month: 12, day: 31 };
const tryOf = (days: number, distance: number): DailyEntry => ({
  date,
  days,
  distance,
  improvements: 0,
});

describe('"New best!" means something (FR-005)', () => {
  it('saves the first result without the mark (US2-1)', () => {
    const first = save(null, { days: 0, distance: 480 });
    expect(first.best).toEqual({ days: 0, distance: 480 });
    expect(first.mark).toBe(false);
  });

  it('marks a better result only (US2-2)', () => {
    const best = { days: 0, distance: 480 };
    expect(save(best, { days: 0, distance: 900 })).toEqual({
      best: { days: 0, distance: 900 },
      mark: true,
    });
    expect(save(best, { days: 0, distance: 480 })).toEqual({ best, mark: false });
    expect(save(best, { days: 0, distance: 200 })).toEqual({ best, mark: false });
  });

  it('says neither mark on a first race of the day, and the day mark on a better try (US2-3)', () => {
    const first = endDaily(null, tryOf(0, 480));
    expect(first.beat).toBe(false);
    expect(save(null, { days: 0, distance: 480 }).mark).toBe(false);
    const better = endDaily(first.saved, tryOf(0, 700));
    expect(better.beat).toBe(true);
    const worse = endDaily(better.saved, tryOf(0, 100));
    expect(worse.beat).toBe(false);
  });
});
