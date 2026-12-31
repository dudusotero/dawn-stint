/**
 * The light and dark bands that show the speed: across the ground, the shoulders and the barrier's
 * rails, fixed to the ground, so they come toward the car exactly as fast as it drives. They run
 * across the world's z, like the camera, which never turns: the road turns at most 7° through them,
 * so nothing slides in a curve and no curvature is needed. Pure numbers and the formula the shader
 * draws (`BANDS_FRAGMENT` in `bend.ts`: change both together), no Three.js: Vitest tests it.
 * Presentation only: no rule reads it.
 */

export interface Bands {
  /** Metres of one light and one dark band together. */
  readonly period: number;
  /** How much lighter and darker than the surface's own colour, as a share of it. */
  readonly amount: number;
  /** The share of `amount` that stays under full snow. */
  readonly inSnow: number;
}

/** Wide bands, like a mown field. */
export const GROUND_BANDS: Bands = Object.freeze({ period: 16, amount: 0.12, inSnow: 0.25 });
/** Slabs of 3 m. */
export const SHOULDER_BANDS: Bands = Object.freeze({ period: 6, amount: 0.12, inSnow: 0.25 });
/** Segments of 4 m, one post (every 4 m) in the middle of each. The snow only darkens the rails. */
export const RAIL_BANDS: Bands = Object.freeze({ period: 8, amount: 0.22, inSnow: 1 });

/** The shift starts again after this many metres, a whole number of every period. */
export const BAND_WRAP = 48;

/**
 * Where the bands fade to the plain colour, as the share of a period one pixel covers: they are
 * whole up to `FADE_FROM` and gone from `FADE_TO` on, before they could shimmer near the horizon.
 */
export const FADE_FROM = 0.12;
export const FADE_TO = 0.35;
/** The edge between two bands is this many pixels wide to each side. */
export const EDGE = 0.7;

const smoothstep = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** The bands' shift for a car at `distance`: added to a point's z ahead of the car. */
export function bandShift(distance: number): number {
  return distance % BAND_WRAP;
}

/**
 * What the surface's colour is multiplied by at `ahead` metres in front of the car, under `cover` of
 * snow (0..1), where one pixel covers `pixel` metres along the road.
 */
export function bandFactor(
  bands: Bands,
  ahead: number,
  distance: number,
  cover = 0,
  pixel = 0.01,
): number {
  const u = (ahead + bandShift(distance)) / bands.period;
  const w = pixel / bands.period;
  const light = smoothstep(0.25 - EDGE * w, 0.25 + EDGE * w, Math.abs(u - Math.floor(u) - 0.5));
  const near = 1 - smoothstep(FADE_FROM, FADE_TO, w);
  const amount = bands.amount * (1 + (bands.inSnow - 1) * cover);
  return 1 + amount * near * (2 * light - 1);
}
