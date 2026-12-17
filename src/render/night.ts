/**
 * The night as drawn (spec 008, research R1, R4, R5): the night share from the seconds into the day,
 * the darkness it brings to the scene's light and the player's car's own light floor. Pure, no
 * Three.js: Vitest tests it over whole days. Presentation only: no rule reads it (FR-006).
 */

import { DAY_SECONDS } from '../core/day-clock';

/** Seconds into the day: the lights start at `duskStart` (the sun 5° up), are full from `full` to `dawnStart`, out at `end`. */
export const NIGHT_TIMES = Object.freeze({
  duskStart: 103.5,
  full: 132,
  dawnStart: 165,
  end: 180,
});

/** The scene's light level outside the beam with the night share at 1, at most (FR-003). */
export const DARK_LEVEL = 0.08;
/** The light level the player's car never falls below (FR-003). */
export const CAR_FLOOR = 0.25;

/** The night share, 0..1, `seconds` into the day (cyclic over the day, like `skyAt`). */
export function nightShare(seconds: number): number {
  const r = seconds % DAY_SECONDS;
  const t = r < 0 ? r + DAY_SECONDS : r;
  const { duskStart, full, dawnStart, end } = NIGHT_TIMES;
  if (t <= duskStart) return 0;
  if (t < full) return (t - duskStart) / (full - duskStart);
  if (t <= dawnStart) return 1;
  return Math.max(0, (end - t) / (end - dawnStart));
}

/**
 * The scene's light level with the night: spec 004's `level0` while the share is 0, at most
 * `DARK_LEVEL` while it is 1, blended evenly between (research R4).
 */
export function darkened(level0: number, share: number): number {
  return (1 - share) * level0 + share * Math.min(level0, DARK_LEVEL);
}

/** The light the player's car adds on its own materials, in light-level units (research R5). */
export function carGlow(level: number): number {
  return Math.max(0, CAR_FLOOR - level);
}
