/** Options read from the page URL. */
export interface UrlFlags {
  /** `?debug=1` turns on the debug and test mode (see `installDebugApi`). */
  readonly debug: boolean;
  /** `?seed=<n>` fixes the random seed of the game rules (an unsigned 32-bit integer). */
  readonly seed: number | undefined;
  /** `?race=1` opens straight on the race, with no first screen, menu or sound (Web QA of races). */
  readonly race: boolean;
}

const MAX_SEED = 0xffffffff;

export function readUrlFlags(search: string): UrlFlags {
  const params = new URLSearchParams(search);
  const rawSeed = params.get('seed');
  const seed =
    rawSeed !== null && /^\d{1,10}$/.test(rawSeed) && Number(rawSeed) <= MAX_SEED
      ? Number(rawSeed)
      : undefined;
  return { debug: params.get('debug') === '1', seed, race: params.get('race') === '1' };
}
