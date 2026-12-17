import { describe, expect, it } from 'vitest';
import { SCENERY_WINDOW } from '../../src/core/scenery';
import { PRUNE_BEHIND } from '../../src/core/title-drive';
import {
  perWindow,
  ROAD_END_Z,
  ROAD_ROWS,
  ROAD_START_Z,
  ROW_STEP,
  roadRowsFrom,
} from '../../src/render/road-window';

const DISTANCES = [0, 0.37, 1.99, 2, 505.67, 506.11, 1234.5, 35999.9];

describe('the drawn road window', () => {
  it('reaches at least as far behind and ahead as the scenery window', () => {
    expect(SCENERY_WINDOW.behind).toBeLessThanOrEqual(-ROAD_START_Z);
    expect(SCENERY_WINDOW.ahead).toBeLessThanOrEqual(ROAD_END_Z - ROW_STEP);
  });

  it('has centre-line samples under every scenery item the render asks for', () => {
    for (const distance of DISTANCES) {
      const first = roadRowsFrom(distance);
      const last = first + (ROAD_ROWS - 1) * ROW_STEP;
      expect(first).toBeLessThanOrEqual(distance - SCENERY_WINDOW.behind);
      expect(last).toBeGreaterThanOrEqual(distance + SCENERY_WINDOW.ahead);
    }
  });

  it('starts on the 2 m grid fixed to the road', () => {
    for (const distance of DISTANCES) {
      const first = roadRowsFrom(distance);
      expect(Math.abs(first % ROW_STEP)).toBe(0);
      expect(distance + ROAD_START_Z - first).toBeGreaterThanOrEqual(0);
      expect(distance + ROAD_START_Z - first).toBeLessThan(ROW_STEP);
    }
  });

  it('counts every post the samples can hold: 38 posts per side, one every 4 m over 150 m', () => {
    expect(ROAD_ROWS).toBe(76);
    expect(perWindow(4)).toBe(38);
    for (let first = 0; first < 4; first += ROW_STEP) {
      const last = first + (ROAD_ROWS - 1) * ROW_STEP;
      let posts = 0;
      for (let s = Math.ceil(first / 4) * 4; s <= last; s += 4) posts++;
      expect(posts).toBeLessThanOrEqual(perWindow(4));
    }
  });
});

describe("the stage's reach behind the car on the title drive's pruned road", () => {
  // The stage samples the road rows from `roadRowsFrom` and `view()` from 1 m behind the pose; the
  // title drive keeps PRUNE_BEHIND metres behind its car, so neither may reach farther back.
  it('never samples more than PRUNE_BEHIND metres behind the car', () => {
    for (const distance of DISTANCES) {
      expect(distance - roadRowsFrom(distance)).toBeLessThanOrEqual(PRUNE_BEHIND);
    }
    expect(-ROAD_START_Z + ROW_STEP).toBeLessThanOrEqual(PRUNE_BEHIND);
  });
});
