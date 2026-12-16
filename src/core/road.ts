/**
 * The road's cross-section and the car's place on it, in metres. The road runs along +Z; x is
 * across the road, 0 on the centre line, positive to the car's left as it faces +Z.
 */
export interface RoadLayout {
  readonly laneCount: number;
  readonly laneWidth: number;
  readonly shoulderWidth: number;
  /** Distance from the centre line to each barrier's inner face. */
  readonly barrierOffset: number;
}

const LANE_COUNT = 3;
const LANE_WIDTH = 3.5;
const SHOULDER_WIDTH = 2.5;
/** Gap between the shoulder's outer edge and the barrier's inner face. */
const BARRIER_GAP = 0.25;

export const ROAD_LAYOUT: RoadLayout = Object.freeze({
  laneCount: LANE_COUNT,
  laneWidth: LANE_WIDTH,
  shoulderWidth: SHOULDER_WIDTH,
  barrierOffset: (LANE_COUNT * LANE_WIDTH) / 2 + SHOULDER_WIDTH + BARRIER_GAP,
});

/** Centre x of a lane; lane 0 is the leftmost as the car faces +Z (largest x). */
export function laneCentre(layout: RoadLayout, lane: number): number {
  return ((layout.laneCount - 1) / 2 - lane) * layout.laneWidth;
}

/** Where the car stands on the road, and its footprint. */
export interface CarPlace {
  readonly lane: number;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly length: number;
}

const CAR_WIDTH = 1.95;
const CAR_LENGTH = 3.83;

/** The car at the start: centre of the middle lane, at z = 0. */
export function startCarPlace(layout: RoadLayout): CarPlace {
  const lane = (layout.laneCount - 1) / 2;
  return { lane, x: laneCentre(layout, lane), z: 0, width: CAR_WIDTH, length: CAR_LENGTH };
}
