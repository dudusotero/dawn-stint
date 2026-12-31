import { describe, expect, it } from 'vitest';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import { EXTRA_OFFSET, SLOT_JITTER, SLOT_SPACING, VEHICLE_SIZE } from '../../src/core/traffic';
import { ROAD_END_Z, ROAD_START_Z, ROW_STEP } from '../../src/render/road-window';
import { bustCar, startArrest, stepArrest } from '../../src/render/arrest';
import { movedVehicles, sceneTraffic } from '../../src/render/arrest-traffic';
import {
  TRAFFIC_DRAW_WINDOW,
  VEHICLE_POOL_PER_MODEL,
  inDrawWindow,
  readWindow,
} from '../../src/render/traffic-window';
import { toBust, type Script } from './arrest-helpers';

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

describe('the window read while the arrest scene moves vehicles (spec 054)', () => {
  it('is the drawn window with nothing moved, and as much wider as the largest move', () => {
    const { behind, ahead } = TRAFFIC_DRAW_WINDOW;
    expect(readWindow([])).toEqual({ behind, ahead });
    expect(readWindow([{ along: 31 }, { along: -4 }])).toEqual({
      behind: behind + 31,
      ahead: ahead + 4,
    });
  });

  /** Onto the right shoulder from the 152nd tick after the hit, at speed into the officer. */
  const shoulder: Script = (since) => ({
    steer: since !== null && since >= 152 && since < 176 ? 15 : 0,
    brake: false,
  });
  /** A nitro under way at the second crash. */
  const nitro: Script = (since) => ({
    steer: 0,
    brake: false,
    nitro: since !== null && since >= 120 && since % 40 === 0,
  });

  for (const [what, seed, script, bust] of [
    ['the parked trap car, pushed on after the officer was hit at 33 m/s', 109, shoulder, 16_091],
    ['a car pushed on at the nitro’s speed', 94, nitro, 14_979],
  ] as const) {
    it(`${what}, is read for as long as it is drawn, though its rule place left the window`, () => {
      const found = toBust(seed, script, 2)!;
      expect(found.race.tick).toBe(bust);
      const traffic = sceneTraffic(found.race, found.pursuer?.id ?? null)!;
      const scene = startArrest(found.race.tick, bustCar(found.race), found.pursuer, traffic);
      let past = 0;
      while (!scene.over) {
        stepArrest(scene);
        const moved = movedVehicles(scene.traffic!).map((m) => ({ index: m.index, along: m.d }));
        const { behind, ahead } = readWindow(moved);
        for (const { index, along } of moved) {
          const drawn = scene.traffic!.boxPlace[index]! - scene.car.place;
          if (Number.isNaN(drawn) || !inDrawWindow(drawn)) continue;
          const rule = drawn - along;
          expect(rule).toBeGreaterThanOrEqual(-behind - 1e-9);
          expect(rule).toBeLessThanOrEqual(ahead + 1e-9);
          if (rule < -TRAFFIC_DRAW_WINDOW.behind) past += 1;
        }
      }
      expect(past).toBeGreaterThan(0);
    });
  }
});
