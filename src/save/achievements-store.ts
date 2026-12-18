/**
 * The achievements earned on the device (spec 021 FR-003), under a key of their own that holds only
 * their identifiers, so the best result and the settings load exactly as before. Storage is read
 * again at each save, so what another tab saved meanwhile stays. Every access is caught as the best
 * result's store does: with blocked storage the achievements last for the visit. Never throws.
 */
import { ACHIEVEMENTS, type AchievementId } from '../core/achievements';
import type { SettingsStorage } from './settings-store';

export const ACHIEVEMENTS_KEY = 'dawn-stint.achievements';

/** The identifiers of a saved text, unknown ones included; none when it cannot be read. */
export function parseAchievements(raw: string | null): string[] {
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  return Array.isArray(data) ? data.filter((id): id is string => typeof id === 'string') : [];
}

export interface AchievementsStore {
  /** The ones earned, in the list's order. */
  earned(): AchievementId[];
  /** Saves `ids` at once and gives back the ones nobody had earned on this device. */
  earn(ids: readonly AchievementId[]): AchievementId[];
}

export function createAchievementsStore(storage: SettingsStorage | undefined): AchievementsStore {
  /** Everything known, with the identifiers of a later version, which are saved again as they were. */
  const known = new Set<string>();
  const read = (): void => {
    for (const id of parseAchievements(storage?.getItem(ACHIEVEMENTS_KEY) ?? null)) known.add(id);
  };
  try {
    read();
  } catch {
    // Blocked storage: kept in memory for this visit.
  }
  return {
    earned: () => ACHIEVEMENTS.filter((id) => known.has(id)),
    earn(ids) {
      let fresh = ids.filter((id) => !known.has(id));
      if (fresh.length === 0) return fresh;
      try {
        // One try for both: where reading fails nothing is written over.
        read();
        fresh = fresh.filter((id) => !known.has(id));
        for (const id of fresh) known.add(id);
        storage?.setItem(ACHIEVEMENTS_KEY, JSON.stringify([...known]));
      } catch {
        for (const id of fresh) known.add(id);
      }
      return fresh;
    },
  };
}
