import { describe, expect, it } from 'vitest';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import { frameFor, projectShare, type Vec3 } from '../../src/render/framing';
import {
  SHADOW_BOX,
  inShadowBox,
  lightDirection,
  shadowTip,
} from '../../src/render/light-geometry';

const ASPECT = 1280 / 720;
const RACE = frameFor(ASPECT);
const ORIGIN = { x: 0, y: 0, z: 0 };
/** The car model's height (the stage's `CAR_HEIGHT`) and the core's footprint. */
const CAR_HEIGHT = 1.65;
const CAR = startCarPlace(ROAD_LAYOUT);
const TREE_HEIGHT = 6;
/** A tree 1 m beyond the barrier; the road's edge (5.25 m from the centre line). */
const TREE_OFFSET = ROAD_LAYOUT.barrierOffset + 1;
const ROAD_EDGE = (ROAD_LAYOUT.laneCount * ROAD_LAYOUT.laneWidth) / 2;

describe('lightDirection', () => {
  it('is a unit vector at the given elevation', () => {
    for (const e of [0, 5, 40, 90]) {
      for (const side of [-60, 0, 60]) {
        const d = lightDirection(RACE.heading, e, side);
        expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 12);
        expect(d.y).toBeCloseTo(Math.sin((e * Math.PI) / 180), 12);
      }
    }
  });

  it('casts an upright pole’s shadow down the screen, away from the side of the light', () => {
    for (const e of [5, 15, 40]) {
      for (const side of [-60, -30, 30, 60]) {
        const d = lightDirection(RACE.heading, e, side);
        const foot = projectShare(ORIGIN, RACE, ASPECT);
        const tip = projectShare(shadowTip({ x: 0, y: 1, z: 0 }, d), RACE, ASPECT);
        expect(tip.y).toBeGreaterThan(foot.y);
        if (side < 0) expect(tip.x).toBeGreaterThan(foot.x);
        else expect(tip.x).toBeLessThan(foot.x);
      }
    }
  });
});

describe('shadowTip', () => {
  it('lies on the ground along the light from the top', () => {
    const d = lightDirection(RACE.heading, 30, -45);
    const top = { x: 2, y: 3, z: -1 };
    const tip = shadowTip(top, d);
    expect(tip.y).toBe(0);
    const t = top.y / d.y;
    expect(tip.x).toBeCloseTo(top.x - d.x * t, 12);
    expect(Math.hypot(tip.x - top.x, tip.z - top.z)).toBeCloseTo(3 / Math.tan(Math.PI / 6), 9);
  });
});

describe('the shadow box', () => {
  it('has the plan’s numbers', () => {
    expect(SHADOW_BOX).toEqual({ halfSize: 8, near: 1, far: 120, lightDistance: 60 });
  });

  const corners: Vec3[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      corners.push({ x: (sx * CAR.width) / 2, y: CAR_HEIGHT, z: (sz * CAR.length) / 2 });
    }
  }
  /**
   * The tree beside the road whose shadow crosses it toward the car: it stands 1 m beyond the
   * barrier on the light's side, on the ground line from the car toward the light, so its shadow
   * falls back along that line over the road; `roadEdge` is where the shadow enters the road.
   * Scenery farther than 8 m from the light's axis casts no shadow, as on main (research R7).
   */
  function treeToward(d: Vec3): { top: Vec3; roadEdge: Vec3; reachesRoad: boolean } {
    const ground = Math.hypot(d.x, d.z);
    const across = Math.abs(d.x / ground);
    const toTree = TREE_OFFSET / across;
    const toEdge = ROAD_EDGE / across;
    const along = (k: number, y: number): Vec3 => ({
      x: (d.x / ground) * k,
      y,
      z: (d.z / ground) * k,
    });
    const shadowLength = TREE_HEIGHT * (ground / d.y);
    return {
      top: along(toTree, TREE_HEIGHT),
      roadEdge: along(toEdge, 0),
      reachesRoad: shadowLength >= toTree - toEdge,
    };
  }

  for (const e of [5, 15, 40]) {
    for (const side of [-60, 0, 60]) {
      it(`holds the car’s shadow at elevation ${e}° and side ${side}°`, () => {
        const d = lightDirection(RACE.heading, e, side);
        for (const top of corners) {
          expect(inShadowBox(top, ORIGIN, d)).toBe(true);
          expect(inShadowBox(shadowTip(top, d), ORIGIN, d)).toBe(true);
        }
      });

      it(`holds a 6 m tree’s shadow across the road near the car at elevation ${e}° and side ${side}°`, () => {
        const d = lightDirection(RACE.heading, e, side);
        const tree = treeToward(d);
        if (e === 40 && side === 0) {
          // A high sun straight ahead: the 7.2 m shadow of any tree beside the road ends before it.
          expect(tree.reachesRoad).toBe(false);
          return;
        }
        expect(tree.reachesRoad).toBe(true);
        for (const point of [tree.top, tree.roadEdge, shadowTip(tree.top, d)]) {
          expect(inShadowBox(point, ORIGIN, d)).toBe(true);
        }
      });
    }
  }

  it('leaves out what is beyond its sides or its depth', () => {
    const d = lightDirection(RACE.heading, 40, 0);
    expect(inShadowBox({ x: 0, y: 0, z: 0 }, ORIGIN, d)).toBe(true);
    expect(inShadowBox({ x: 30, y: 0, z: 0 }, ORIGIN, d)).toBe(false);
    expect(inShadowBox({ x: 0, y: 70, z: 0 }, ORIGIN, d)).toBe(false);
  });
});
