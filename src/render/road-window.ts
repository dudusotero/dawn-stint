import { SCENERY_WINDOW } from '../core/scenery';

/**
 * The stretch of road the render draws around the car, in metres of road distance relative to it
 * (negative behind). The road strips, the barrier and the scenery all sit on the centre line's
 * samples of this window, so it starts at least `SCENERY_WINDOW.behind` behind the car: an item
 * outside the samples is not drawn, and trees and rocks beside the camera must not vanish on screen.
 * Plain numbers, without Three.js, so unit tests can check them.
 */
export const ROAD_START_Z = -SCENERY_WINDOW.behind;
export const ROAD_END_Z = 120;
/** One vertex row every 2 m of road distance, so the bend and the curves are smooth. */
export const ROW_STEP = 2;
/** Rows of the drawn window: 150 m in steps of 2 m. `update` takes exactly this many samples. */
export const ROAD_ROWS = (ROAD_END_Z - ROAD_START_Z) / ROW_STEP + 1;

/**
 * The road distance of the first row for a car at `distance`: the window's start snapped down to
 * the grid fixed to the road, so a row stays at the same road distance from frame to frame and the
 * picture does not shimmer. The stage samples the centre line with
 * `sampleCentreLine(path, distance, roadRowsFrom(distance), ROW_STEP, ROAD_ROWS)`.
 */
export function roadRowsFrom(distance: number): number {
  return Math.floor((distance + ROAD_START_Z) / ROW_STEP) * ROW_STEP;
}

/** Things standing every `step` metres of road distance that fit in the window's samples at most. */
export function perWindow(step: number): number {
  return Math.floor((ROAD_END_Z - ROAD_START_Z) / step) + 1;
}
