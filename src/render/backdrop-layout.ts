/**
 * Pure layout of the backdrop (sky, sun, mountains), in viewport shares: x from 0 (left) to 1
 * (right), y from 0 (top) to 1 (bottom). No Three.js import, so Vitest can test it. The layout
 * hangs from the horizon line, so the sun always stands above it and the mountains always meet it
 * at every aspect (research R3). Presentation only.
 */

/** Horizontal share of the sun's centre. */
export const SUN_X = 0.62;
/** How far the sun's centre stands above the horizon line, as a share of the viewport height. */
export const SUN_RISE = 0.06;
/** The sun's radius as a share of the viewport height. */
export const SUN_RADIUS = 0.035;
/** Height of the highest mountain peak above the horizon line, as a share of the viewport height. */
export const MOUNTAIN_HEIGHT = 0.05;

export interface BackdropLayout {
  readonly sun: {
    readonly x: number;
    readonly y: number;
    /** Radius as a share of the viewport height. */
    readonly radius: number;
    /** The same radius as a share of the viewport width (a round disc on any aspect). */
    readonly radiusX: number;
  };
  readonly mountains: {
    /** The strip's base: the horizon line. */
    readonly base: number;
    /** The highest peak's share. */
    readonly peak: number;
  };
}

/** Where the sun and the mountains go for a horizon at `horizonShare` and a viewport `aspect` (width / height). */
export function backdropLayout(horizonShare: number, aspect: number): BackdropLayout {
  return {
    sun: {
      x: SUN_X,
      y: horizonShare - SUN_RISE,
      radius: SUN_RADIUS,
      radiusX: SUN_RADIUS / aspect,
    },
    mountains: { base: horizonShare, peak: horizonShare - MOUNTAIN_HEIGHT },
  };
}
