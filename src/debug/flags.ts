import { isPlace, type Place } from '../core/places';
import { isRoomCode } from '../net/room';

/** Options read from the page URL. */
export interface UrlFlags {
  /** `?debug=1` turns on the debug and test mode (see `installDebugApi`). */
  readonly debug: boolean;
  /** `?seed=<n>` fixes the random seed of the game rules (an unsigned 32-bit integer). */
  readonly seed: number | undefined;
  /** `?race=1` opens straight on the race, with no first screen, menu or sound (Web QA of races). */
  readonly race: boolean;
  /**
   * `?tod=<f>` with `?debug=1`: every drive starts its day at share `f` (a decimal, 0 ≤ f < 1;
   * spec 004 research R10). Undefined without debug mode or with any other value.
   */
  readonly tod: number | undefined;
  /**
   * `?target=<n>` with `?debug=1`: day 1's target of every race of the page, a whole number from 1
   * to 150 (spec 007 FR-008). Undefined without debug mode or with any other value.
   */
  readonly target: number | undefined;
  /**
   * `?day=<n>` with `?debug=1`: every race of the page starts at the sunrise of day n, a whole
   * number from 1 to 20 (spec 011 FR-007). Undefined without debug mode or with any other value.
   */
  readonly day: number | undefined;
  /**
   * `?nitro=<n>` with `?debug=1`: every offline race of the page starts with n nitros kept, 0 to 2
   * (spec 035 FR-007). Undefined without debug mode or with any other value.
   */
  readonly nitro: number | undefined;
  /**
   * `?close=<n>` with `?debug=1`: every offline race of the page starts with n close-pass marks lit,
   * 0 to 4 (spec 039 FR-008). Undefined without debug mode or with any other value.
   */
  readonly close: number | undefined;
  /**
   * `?room=<CODE>` opens straight into that online room's lobby (spec 013 FR-001): 4 letters
   * without I and O, case-insensitive. Undefined for any other value. Not a debug flag.
   */
  readonly room: string | undefined;
  /**
   * `?daily=1` is the race of the day's shared link (spec 043 FR-007): the title screen with no
   * first screen and "Race of the day" highlighted; `?room` wins over it. Not a debug flag.
   */
  readonly daily: boolean;
  /**
   * `?place=<country|coast|desert|city>` with `?debug=1`: that place is drawn on the whole page,
   * presentation only (spec 042 FR-008). Undefined without debug mode or with any other value.
   */
  readonly place: Place | undefined;
}

const MAX_SEED = 0xffffffff;
const MAX_TARGET = 150;
const MAX_DAY = 20;
/** A decimal share of the day: `0`, `0.6`, `.97`; never 1 or more. */
const DAY_SHARE = /^(0(\.\d+)?|\.\d+)$/;

export function readUrlFlags(search: string): UrlFlags {
  const params = new URLSearchParams(search);
  const rawSeed = params.get('seed');
  const seed =
    rawSeed !== null && /^\d{1,10}$/.test(rawSeed) && Number(rawSeed) <= MAX_SEED
      ? Number(rawSeed)
      : undefined;
  const debug = params.get('debug') === '1';
  const rawTod = params.get('tod');
  // A long run of nines parses to exactly 1, which is not a share of the day.
  const share = rawTod !== null && DAY_SHARE.test(rawTod) ? Number(rawTod) : undefined;
  const tod = debug && share !== undefined && share < 1 ? share : undefined;
  const rawTarget = params.get('target');
  const target =
    debug && rawTarget !== null && /^\d{1,3}$/.test(rawTarget) ? Number(rawTarget) : undefined;
  const rawDay = params.get('day');
  const day = debug && rawDay !== null && /^\d{1,2}$/.test(rawDay) ? Number(rawDay) : undefined;
  const rawNitro = params.get('nitro');
  const nitro =
    debug && rawNitro !== null && /^[0-2]$/.test(rawNitro) ? Number(rawNitro) : undefined;
  const rawClose = params.get('close');
  const close =
    debug && rawClose !== null && /^[0-4]$/.test(rawClose) ? Number(rawClose) : undefined;
  return {
    debug,
    seed,
    race: params.get('race') === '1',
    tod,
    target: target !== undefined && target >= 1 && target <= MAX_TARGET ? target : undefined,
    day: day !== undefined && day >= 1 && day <= MAX_DAY ? day : undefined,
    nitro,
    close,
    room: roomOf(params.get('room')),
    daily: params.get('daily') === '1',
    place: debug && isPlace(params.get('place')) ? (params.get('place') as Place) : undefined,
  };
}

function roomOf(raw: string | null): string | undefined {
  const code = raw?.toUpperCase();
  return code !== undefined && isRoomCode(code) ? code : undefined;
}
