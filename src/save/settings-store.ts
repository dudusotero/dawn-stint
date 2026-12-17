/**
 * The settings kept on the device (research R10): the adapter between the pure settings
 * (`src/ui/settings.ts`) and the browser's storage, under the key `dawn-stint.settings`. Some
 * browsers throw on any storage access (private modes, storage turned off, a full quota), so every
 * access is caught: the visit's settings then live in memory only, with no error shown and nothing
 * written to the console (FR-006). Neither function ever throws.
 */
import { defaultSettings, parseSettings, serializeSettings, type Settings } from '../ui/settings';

export const SETTINGS_KEY = 'dawn-stint.settings';

/** The part of `Storage` the store uses, so a test can pass a fake one. */
export type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The saved settings, field by field falling back to the defaults; the defaults if reading fails. */
export function loadSettings(
  storage: SettingsStorage | undefined,
  browserLanguages: readonly string[],
): Settings {
  try {
    return parseSettings(storage?.getItem(SETTINGS_KEY) ?? null, browserLanguages);
  } catch {
    return defaultSettings(browserLanguages);
  }
}

/** Saves the settings; a storage that fails is ignored silently. */
export function saveSettings(storage: SettingsStorage | undefined, settings: Settings): void {
  try {
    storage?.setItem(SETTINGS_KEY, serializeSettings(settings));
  } catch {
    // Settings stay in memory for this visit (FR-006).
  }
}
