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
