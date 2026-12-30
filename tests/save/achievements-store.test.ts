/** Spec 021 SC-002: what is kept on the device. */
import { describe, expect, it } from 'vitest';
import { earnedByDays } from '../../src/core/achievements';
import { ACHIEVEMENTS_KEY, createAchievementsStore } from '../../src/save/achievements-store';
import { BEST_KEY } from '../../src/save/best-store';
import { SETTINGS_KEY, type SettingsStorage } from '../../src/save/settings-store';

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}
const blocked = (): never => {
  throw new Error('blocked');
};

describe('the achievements kept on the device (spec 021 FR-003)', () => {
  it('takes what a best of 0, 1, 5, 6, 7 and 10 days gives, with nothing saved before (US3-1, spec 045 SC-002)', () => {
    const given = [0, 1, 5, 6, 7, 10].map((days) => {
      const store = createAchievementsStore(memoryStorage());
      store.earn(earnedByDays(days));
      return store.earned();
    });
    const five = ['day1', 'days5'];
    const ten = [...five, 'days10'];
    expect(given).toEqual([[], ['day1'], five, five, ten, ten]);
  });

  it('keeps days10 saved before spec 045 earned, whatever the best (spec 045 US1-3)', () => {
    const storage = memoryStorage({ [ACHIEVEMENTS_KEY]: '["day1","days5","days10"]' });
    const store = createAchievementsStore(storage);
    expect(store.earn(earnedByDays(2))).toEqual([]);
    expect(createAchievementsStore(storage).earned()).toEqual(['day1', 'days5', 'days10']);
  });

  it('saves at once, under its own key, and a reload has them (US3-2)', () => {
    const others = { [BEST_KEY]: '{"days":0}', [SETTINGS_KEY]: '{"volume":40}' };
    const storage = memoryStorage(others);
    expect(createAchievementsStore(storage).earn(['snow', 'day1'])).toEqual(['snow', 'day1']);
    expect(JSON.parse(storage.items.get(ACHIEVEMENTS_KEY)!)).toEqual(['snow', 'day1']);
    expect(createAchievementsStore(storage).earned()).toEqual(['day1', 'snow']);
    expect(storage.items.get(BEST_KEY)).toBe(others[BEST_KEY]);
    expect(storage.items.get(SETTINGS_KEY)).toBe(others[SETTINGS_KEY]);
  });

  it('reads what it can and never throws; unknown identifiers are kept, not given', () => {
    for (const raw of ['', 'not json', 'null', '{}', '{"day1":true}', '7', '"day1"', '[1,null]']) {
      const storage = memoryStorage({ [ACHIEVEMENTS_KEY]: raw });
      const store = createAchievementsStore(storage);
      expect(store.earned(), raw).toEqual([]);
      store.earn(earnedByDays(1));
      expect(createAchievementsStore(storage).earned(), raw).toEqual(['day1']);
    }
    const storage = memoryStorage({ [ACHIEVEMENTS_KEY]: '["fog","later","fog",3]' });
    const store = createAchievementsStore(storage);
    expect(store.earned()).toEqual(['fog']);
    store.earn(['snow']);
    expect(JSON.parse(storage.items.get(ACHIEVEMENTS_KEY)!)).toEqual(['fog', 'later', 'snow']);
  });

  it('keeps them for the visit where storage throws or is missing (US3-3)', () => {
    const cases: (SettingsStorage | undefined)[] = [
      undefined,
      { getItem: blocked, setItem: blocked },
      { getItem: () => null, setItem: blocked },
    ];
    for (const storage of cases) {
      const store = createAchievementsStore(storage);
      expect(store.earn(['day1'])).toEqual(['day1']);
      expect(store.earn(['day1'])).toEqual([]);
      expect(store.earned()).toEqual(['day1']);
    }
  });

  it('gives one earned twice only once, also when another page earned it (US1-3)', () => {
    const storage = memoryStorage();
    const here = createAchievementsStore(storage);
    const there = createAchievementsStore(storage);
    expect(here.earn(['day1'])).toEqual(['day1']);
    expect(here.earn(['day1', 'cleanDay'])).toEqual(['cleanDay']);
    expect(there.earn(['day1', 'fog'])).toEqual(['fog']);
    // What each saved is still there, whoever wrote last.
    here.earn(['snow']);
    const all = ['day1', 'cleanDay', 'snow', 'fog'];
    expect(createAchievementsStore(storage).earned()).toEqual(all);
  });

  it('writes nothing over what a failed read could not see', () => {
    const storage = memoryStorage({ [ACHIEVEMENTS_KEY]: '["fog"]' });
    const store = createAchievementsStore({ getItem: blocked, setItem: storage.setItem });
    expect(store.earn(['day1'])).toEqual(['day1']);
    expect(storage.items.get(ACHIEVEMENTS_KEY)).toBe('["fog"]');
  });

  it('keeps them all when the saved best is lost', () => {
    const storage = memoryStorage();
    createAchievementsStore(storage).earn(earnedByDays(5));
    storage.items.delete(BEST_KEY);
    expect(createAchievementsStore(storage).earned()).toEqual(['day1', 'days5']);
  });
});
