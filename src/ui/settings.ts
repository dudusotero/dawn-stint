/**
 * The player's settings as plain data (data-model.md Settings, research R10): the language, the
 * volume, the mute, the brake's side on touch (spec 006 FR-004), the effects, the nickname and the
 * car. Pure: the storage adapter (`src/save/settings-store.ts`) reads and writes the
 * text these functions parse and give.
 */
import { CAR_IDS, carOr, type CarId } from '../assets/cars';
import { isValidNickname, normalizeNickname } from '../net/nickname';
import { LANGUAGES, pickLanguage, type Language } from './text';

export interface Settings {
  readonly language: Language;
  /** 0 to 100, in steps of `VOLUME_STEP`. */
  readonly volume: number;
  readonly muted: boolean;
  /** Where the touch brake button sits; the joystick takes the other half (spec 006). */
  readonly brakeSide: BrakeSide;
  /** Reduce effects (spec 008 FR-007): draws less, changes no rule. */
  readonly reduceEffects: boolean;
  /** The nickname for online rooms (spec 013 FR-001), '' until one is typed. */
  readonly nickname: string;
  /** The player's car (spec 022 FR-004). */
  readonly car: CarId;
  /** The player wants full screen (spec 040 FR-004); off by default. */
  readonly fullScreen: boolean;
}

export type BrakeSide = 'left' | 'right';

export const DEFAULT_VOLUME = 80;
export const VOLUME_STEP = 10;
const MAX_VOLUME = 100;

/**
 * A first visit's settings: the browser's language, volume 80, the sound on, the brake on the left,
 * full effects, the first car, no full screen.
 */
export function defaultSettings(browserLanguages: readonly string[]): Settings {
  return {
    language: pickLanguage(browserLanguages),
    volume: DEFAULT_VOLUME,
    muted: false,
    brakeSide: 'left',
    reduceEffects: false,
    nickname: '',
    car: CAR_IDS[0],
    fullScreen: false,
  };
}

const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

const isVolume = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= MAX_VOLUME &&
  value % VOLUME_STEP === 0;

/**
 * Settings from their saved text; each field that is missing or not valid falls back to its
 * default, and text that is not a JSON object gives the defaults.
 */
export function parseSettings(raw: string | null, browserLanguages: readonly string[]): Settings {
  const defaults = defaultSettings(browserLanguages);
  if (raw === null) return defaults;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return defaults;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return defaults;
  const fields = data as Record<string, unknown>;
  return {
    language: isLanguage(fields.language) ? fields.language : defaults.language,
    volume: isVolume(fields.volume) ? fields.volume : defaults.volume,
    muted: typeof fields.muted === 'boolean' ? fields.muted : defaults.muted,
    brakeSide:
      fields.brakeSide === 'left' || fields.brakeSide === 'right'
        ? fields.brakeSide
        : defaults.brakeSide,
    reduceEffects: fields.reduceEffects === true,
    nickname:
      typeof fields.nickname === 'string' && isValidNickname(normalizeNickname(fields.nickname))
        ? normalizeNickname(fields.nickname)
        : '',
    car: carOr(fields.car),
    fullScreen: fields.fullScreen === true,
  };
}

export function serializeSettings(settings: Settings): string {
  return JSON.stringify({
    language: settings.language,
    volume: settings.volume,
    muted: settings.muted,
    brakeSide: settings.brakeSide,
    reduceEffects: settings.reduceEffects,
    nickname: settings.nickname,
    car: settings.car,
    fullScreen: settings.fullScreen,
  });
}

/** The volume one step down (−1) or up (+1), kept within 0 and 100. */
export function stepVolume(volume: number, direction: -1 | 1): number {
  const next = volume + direction * VOLUME_STEP;
  return next < 0 ? 0 : next > MAX_VOLUME ? MAX_VOLUME : next;
}
