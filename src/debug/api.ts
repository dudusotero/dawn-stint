import type { Language } from '../ui/text';

/** Read-only view of the game for automated checks and developers. */
export interface DebugSnapshot {
  /** The screen on top, for example `title`. */
  readonly scene: string;
  /** Seed of the game rules (`?seed=<n>`, or picked at load). */
  readonly seed: number;
  /** Language the texts are shown in. */
  readonly language: Language;
}

/**
 * Debug and test API, installed only with `?debug=1` as `window.__dawn`. Features extend the
 * snapshot with the race state and add pause and step controls.
 */
export interface DebugApi {
  snapshot(): DebugSnapshot;
}

declare global {
  interface Window {
    __dawn?: DebugApi;
  }
}

export function installDebugApi(read: () => DebugSnapshot): DebugApi {
  const api: DebugApi = Object.freeze({ snapshot: () => Object.freeze(read()) });
  window.__dawn = api;
  return api;
}
