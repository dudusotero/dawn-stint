/**
 * What the page does about an ended race on each frame (spec 028 FR-005, FR-006): save the best
 * once, on the first frame after the end, before any arrest scene; open the result once the scene
 * is over (its 180th tick or a skip), or at once for a race that ended any other way. Pure: `main.ts`
 * acts on the answer.
 */
export interface EndStep {
  /** Compare the result with the best and save it when better: true once per ended race. */
  readonly save: boolean;
  /** Open the result screen now. */
  readonly open: boolean;
  /** The scene was skipped by a pointer press: the result takes the tap guard (spec 017). */
  readonly tap: boolean;
  /** Fade the result in over the scene's last picture. */
  readonly fade: boolean;
}

export function endStep(
  saved: boolean,
  scene: { readonly over: boolean; readonly skipped: boolean } | null,
  skippedByTap: boolean,
): EndStep {
  const running = scene !== null && !scene.over;
  return {
    save: !saved,
    open: !running,
    tap: !running && scene !== null && scene.skipped && skippedByTap,
    fade: !running && scene !== null,
  };
}

/**
 * The pointer that skipped the arrest scene (spec 028 FR-006): its release and the click that
 * follows reach nothing. Cleared at its release or cancel, so a dragged or cancelled touch never
 * leaves it set, and never by another finger; only a pointer's own click within `SKIP_CLICK_MS` of
 * the release is swallowed, never a keyboard's (`detail` 0).
 */
export interface SkipPointer {
  /** The skipping pointer while it is down. */
  id: number | null;
  /** The event time of its release, until the next click. */
  releasedAt: number | null;
}

export const SKIP_CLICK_MS = 500;

export const createSkipPointer = (): SkipPointer => ({ id: null, releasedAt: null });

/** A pointer press: true when it skips the running scene (stop the event). */
export function skipPointerDown(state: SkipPointer, id: number, running: boolean): boolean {
  if (!running) return false;
  state.id = id;
  state.releasedAt = null;
  return true;
}

/** A pointer's release or cancel: true when it is the skipping pointer's (stop the event). */
export function skipPointerUp(
  state: SkipPointer,
  id: number,
  time: number,
  cancelled: boolean,
): boolean {
  if (state.id === null || state.id !== id) return false;
  state.id = null;
  state.releasedAt = cancelled ? null : time;
  return true;
}

/** A click: true when it is the skipping pointer's own (stop the event). */
export function skipClick(state: SkipPointer, time: number, detail: number): boolean {
  const released = state.releasedAt;
  state.releasedAt = null;
  return released !== null && detail > 0 && time - released <= SKIP_CLICK_MS;
}
