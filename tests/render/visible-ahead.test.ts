import { describe, expect, it } from 'vitest';
import { TOP_SPEED } from '../../src/core/car';
import { createRoadPath, sampleCentreLine } from '../../src/core/road-path';
import { frameFor } from '../../src/render/framing';
import { visibleAhead, type CentreLine } from '../../src/render/visible-ahead';

// FR-006: at least one second of road at top speed is visible ahead of the car.
const MIN_AHEAD = TOP_SPEED * 1;
const DEG = Math.PI / 180;

const SIZES: [string, number][] = [
  ['1280 × 720', 1280 / 720],
  ['390 × 844', 390 / 844],
  ['844 × 390', 844 / 390],
];

/** A straight through the anchor at `headingDeg` (positive to the left, +X), sampled every 0.5 m. */
function straight(headingDeg: number): CentreLine {
  const s: number[] = [];
  const x: number[] = [];
  const z: number[] = [];
  for (let i = -40; i <= 240; i += 1) {
    const d = i * 0.5;
    s.push(d);
    x.push(d * Math.sin(headingDeg * DEG));
    z.push(d * Math.cos(headingDeg * DEG));
  }
  return { s, x, z };
}

// Centre-line samples every 1 m from the car to 120 m ahead (contracts/debug-api.md), at every
// 10 m over the first 5 km of seeds 1 to 5.
const ROADS: CentreLine[] = [];
for (let seed = 1; seed <= 5; seed += 1) {
  const path = createRoadPath(seed);
  for (let anchor = 0; anchor <= 5000; anchor += 10) {
    ROADS.push(sampleCentreLine(path, anchor, anchor, 1, 121));
  }
}

describe.each(SIZES)('visibleAhead at %s', (_name, aspect) => {
  const frame = frameFor(aspect);

  it.each([-7, 0, 7])('sees a second of road at top speed on a straight at %d°', (heading) => {
    expect(visibleAhead(straight(heading), frame, aspect)).toBeGreaterThanOrEqual(MIN_AHEAD);
  });

  it('sees a second of road at top speed over the first 5 km of seeds 1 to 5', () => {
    let least = Infinity;
    for (const road of ROADS) least = Math.min(least, visibleAhead(road, frame, aspect));
    expect(least).toBeGreaterThanOrEqual(MIN_AHEAD);
  });
});
