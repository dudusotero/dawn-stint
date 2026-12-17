/**
 * The best result kept on the device (spec 007 FR-006, research R6), under its own key so the saved
 * settings (`dawn-stint.settings`) load exactly as before. Every storage access is caught as the
 * settings store does: blocked storage keeps the best in memory for the visit, shows no error and
 * never stops the game. Saved text that cannot be read as a best result counts as none.
 */
import type { SettingsStorage } from './settings-store';

export const BEST_KEY = 'dawn-stint.best';

export interface BestResult {
  /** Days completed, a whole number ≥ 0. */
  readonly days: number;
  /** Metres along the road, ≥ 0. */
  readonly distance: number;
  /** Total overtakes, a whole number ≥ 0. */
  readonly overtakes: number;
}

const isWhole = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isDistance = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** The best result from its saved text, or null when the text is missing or not a valid one. */
export function parseBest(raw: string | null): BestResult | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const { days, distance, overtakes } = data as Record<string, unknown>;
  if (!isWhole(days) || !isDistance(distance) || !isWhole(overtakes)) return null;
  return { days, distance, overtakes };
}

export function serializeBest(best: BestResult): string {
  return JSON.stringify({ days: best.days, distance: best.distance, overtakes: best.overtakes });
}

/** The saved best, or null when there is none, it is not valid or reading fails. */
export function loadBest(storage: SettingsStorage | undefined): BestResult | null {
  try {
    return parseBest(storage?.getItem(BEST_KEY) ?? null);
  } catch {
    return null;
  }
}

/** Saves the best; a storage that fails is ignored silently (the best stays in memory). */
export function saveBest(storage: SettingsStorage | undefined, best: BestResult): void {
  try {
    storage?.setItem(BEST_KEY, serializeBest(best));
  } catch {
    // Kept in memory for this visit (FR-006).
  }
}
