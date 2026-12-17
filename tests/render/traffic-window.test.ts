import { describe, expect, it } from 'vitest';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import { EXTRA_OFFSET, SLOT_JITTER, SLOT_SPACING, VEHICLE_SIZE } from '../../src/core/traffic';
import { ROAD_END_Z, ROAD_START_Z, ROW_STEP } from '../../src/render/road-window';
import { TRAFFIC_DRAW_WINDOW, VEHICLE_POOL_PER_MODEL } from '../../src/render/traffic-window';

const LONGEST_HALF = Math.max(...Object.values(VEHICLE_SIZE).map((s) => s.length)) / 2;

describe('the traffic draw window (lesson from #28)', () => {
  it('keeps every drawn vehicle whole inside the road drawn samples', () => {
    expect(-TRAFFIC_DRAW_WINDOW.behind - LONGEST_HALF).toBeGreaterThanOrEqual(ROAD_START_Z);
    expect(TRAFFIC_DRAW_WINDOW.ahead + LONGEST_HALF).toBeLessThanOrEqual(ROAD_END_Z);
    // The centres lie on samples for any car distance (the first row snaps down by < ROW_STEP).
    expect(TRAFFIC_DRAW_WINDOW.ahead).toBeLessThanOrEqual(ROAD_END_Z - ROW_STEP);
  });

  it('puts its near end at the nose of a vehicle 23 m behind the car', () => {
    const half = startCarPlace(ROAD_LAYOUT).length / 2;
    expect(-TRAFFIC_DRAW_WINDOW.behind + LONGEST_HALF).toBe(-23);
    expect(half).toBeLessThan(23);
  });

  it('fits at most the pool of one model', () => {
    const span = TRAFFIC_DRAW_WINDOW.behind + TRAFFIC_DRAW_WINDOW.ahead;
    const sameLaneGap = SLOT_SPACING - 2 * SLOT_JITTER;
    const perLane = Math.floor(span / sameLaneGap) + 1;
    // The middle lane holds a second family half a slot apart from day 2 on (spec 011).
    const middleGap = EXTRA_OFFSET - 2 * SLOT_JITTER;
    const middle = Math.floor(span / middleGap) + 1;
    expect(perLane * (ROAD_LAYOUT.laneCount - 1) + middle).toBeLessThanOrEqual(
      VEHICLE_POOL_PER_MODEL,
    );
  });
});
