/**
 * Play's handover as a pure timeline (data-model.md Transition, research R4), counted from Play's
 * action: the title's last picture fades out over the race at rest, then the camera glides from the
 * title's frame to the race's, then the race may tick. With reduced motion the camera is at the
 * race's frame from the action, under the fading picture.
 */

export type TransitionPhase = 'none' | 'crossfade' | 'camera';

export interface Transition {
  readonly phase: TransitionPhase;
  readonly sinceActionMs: number;
  readonly reducedMotion: boolean;
}

export interface TransitionFrame {
  readonly phase: TransitionPhase;
  /** Opacity of the title's last picture over the race, 1 → 0 during the cross-fade. */
  readonly overlayOpacity: number;
  /** 0 at the title's camera, 1 at the race's; eased (smoothstep) and monotone. */
  readonly cameraT: number;
  readonly raceMayTick: boolean;
}

export const CROSSFADE_MS = 250;
export const CAMERA_MOVE_MS = 1000;

const clamp01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** Smoothstep easing of `t`, clamped to [0, 1]; monotone, 0 at 0 and exactly 1 at 1: the camera move's curve, the only one. */
export function ease(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function transitionAt(sinceActionMs: number, reducedMotion: boolean): TransitionFrame {
  const overlayOpacity = 1 - clamp01(sinceActionMs / CROSSFADE_MS);
  if (sinceActionMs < CROSSFADE_MS) {
    return {
      phase: 'crossfade',
      overlayOpacity,
      cameraT: reducedMotion ? 1 : 0,
      raceMayTick: false,
    };
  }
  if (!reducedMotion && sinceActionMs < CROSSFADE_MS + CAMERA_MOVE_MS) {
    const cameraT = ease((sinceActionMs - CROSSFADE_MS) / CAMERA_MOVE_MS);
    return { phase: 'camera', overlayOpacity: 0, cameraT, raceMayTick: false };
  }
  return { phase: 'none', overlayOpacity: 0, cameraT: 1, raceMayTick: true };
}
