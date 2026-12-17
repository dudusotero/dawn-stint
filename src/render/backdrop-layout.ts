/**
 * Pure layout of the backdrop (sky, sun, moon, stars, mountains), in viewport shares: x from 0
 * (left) to 1 (right), y from 0 (top) to 1 (bottom). No Three.js import, so Vitest can test it. The
 * layout hangs from the horizon line, so a body at elevation 0 stands on it, a body at its highest
 * stands `PEAK_Y` under the top edge, and the mountains always meet it at every aspect (spec 001
 * research R3, spec 004 research R4). Presentation only.
 */

import { E_MOON, E_SUN, type SkyBody, type SkyState } from './day-sky';

/** Horizontal share of a body's centre at its rise and at its set. */
export const SKY_X_RISE = 0.2;
export const SKY_X_SET = 0.8;
/** Share of the viewport height from the top edge to a body's centre at its highest. */
export const PEAK_Y = 0.05;
/** The sun's and the moon's radii as shares of the viewport height. */
export const SUN_RADIUS = 0.035;
export const MOON_RADIUS = 0.028;
/** Height of the highest mountain peak above the horizon line, as a share of the viewport height. */
export const MOUNTAIN_HEIGHT = 0.05;
/** Clear sky between the star band's bottom and the highest peak, as a share of the viewport height. */
export const STAR_GAP = 0.01;

/** A disc in the sky (the sun or the moon). */
export interface DiscPlace {
  /** Centre, in viewport shares (y from the top). */
  readonly x: number;
  readonly y: number;
  /** Radius as a share of the viewport height. */
  readonly radius: number;
  /** The same radius as a share of the viewport width (a round disc on any aspect). */
  readonly radiusX: number;
  /** False once the disc is wholly below the horizon line. */
  readonly visible: boolean;
}

export interface BackdropLayout {
  readonly sun: DiscPlace;
  readonly moon: DiscPlace;
  /** The star band: from the top of the screen down to `bottom`, `STAR_GAP` above the mountains' peak. */
  readonly stars: { readonly bottom: number };
  readonly mountains: {
    /** The strip's base: the horizon line. */
    readonly base: number;
    /** The highest peak's share. */
    readonly peak: number;
  };
}

/**
 * Where the sun, the moon, the stars and the mountains go for a horizon at `horizonShare`, a
 * viewport `aspect` (width / height) and the sky of the moment.
 */
export function backdropLayout(
  horizonShare: number,
  aspect: number,
  sky: SkyState,
): BackdropLayout {
  const peak = horizonShare - MOUNTAIN_HEIGHT;
  return {
    sun: discPlace(sky.sun, E_SUN, SUN_RADIUS, horizonShare, aspect),
    moon: discPlace(sky.moon, E_MOON, MOON_RADIUS, horizonShare, aspect),
    stars: { bottom: peak - STAR_GAP },
    mountains: { base: horizonShare, peak },
  };
}

/**
 * A body's place: across from `SKY_X_RISE` to `SKY_X_SET` as `0.5 − 0.3 cos(π u)` of its progress
 * `up` while up (`u` in [0, 1]); up from the horizon line to `PEAK_Y` in proportion to its elevation
 * over its `highest`. While below (`up` in (1, 2)) it does not slide back across the sky: it stays at
 * the set side for the first half of its time below and waits at the rise side for the second, so
 * the sliver still showing above the horizon line just after a set or just before a rise never
 * drifts (PR #35 review). The switch happens at the lowest point, `E_BELOW` under the horizon, where
 * the disc is far below the horizon line on every camera (FR-006 frees places below the horizon).
 */
function discPlace(
  body: SkyBody,
  highest: number,
  radius: number,
  horizonShare: number,
  aspect: number,
): DiscPlace {
  const x =
    body.up <= 1
      ? SKY_X_RISE + ((SKY_X_SET - SKY_X_RISE) * (1 - Math.cos(Math.PI * body.up))) / 2
      : body.up < 1.5
        ? SKY_X_SET
        : SKY_X_RISE;
  const y = horizonShare - ((horizonShare - PEAK_Y) * body.elevationDeg) / highest;
  return { x, y, radius, radiusX: radius / aspect, visible: y - radius < horizonShare };
}
