import { describe, expect, it } from 'vitest';
import {
  MAX_CURVATURE,
  MAX_HEADING_DEG,
  createRoadPath,
  curvatureAt,
  curvesUntil,
  dropRoadBefore,
  ensureRoad,
  headingAt,
  roadAt,
  sampleCentreLine,
  segmentAt,
  type RoadPath,
  type RoadSegment,
} from '../../src/core/road-path';
import { TOP_SPEED } from '../../src/core/car';
import { CAP_DAY, difficulty } from '../../src/core/difficulty';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const ROAD_LENGTH = 20000;
const WINDOW = TOP_SPEED * 30;
const EPSILON = 1e-12;

function roadFor(seed: number): RoadPath {
  const path = createRoadPath(seed);
  ensureRoad(path, ROAD_LENGTH);
  return path;
}

function segmentsUntil(path: RoadPath, s: number): RoadSegment[] {
  return path.segments.filter((seg) => seg.start < s);
}

describe('road path', () => {
  it('keeps the heading within ±7° at every metre', () => {
    const bound = (MAX_HEADING_DEG * Math.PI) / 180 + EPSILON;
    for (const seed of SEEDS) {
      const path = roadFor(seed);
      let largest = 0;
      for (let s = 0; s <= ROAD_LENGTH; s += 1) {
        largest = Math.max(largest, Math.abs(headingAt(path, s)));
      }
      expect(largest).toBeLessThanOrEqual(bound);
    }
  });

  it('changes the heading without corners and the curvature gradually', () => {
    for (const seed of SEEDS) {
      const path = roadFor(seed);
      let heading = headingAt(path, 0);
      let curvature = curvatureAt(path, 0);
      let headingStep = 0;
      let curvatureStep = 0;
      for (let s = 0.5; s <= ROAD_LENGTH; s += 0.5) {
        const nextHeading = headingAt(path, s);
        const nextCurvature = curvatureAt(path, s);
        headingStep = Math.max(headingStep, Math.abs(nextHeading - heading));
        curvatureStep = Math.max(curvatureStep, Math.abs(nextCurvature - curvature));
        heading = nextHeading;
        curvature = nextCurvature;
      }
      // Over 20 km (days 1 to 3) the bounds are the cap's (spec 011): radius 200 m, quarter ≥ 12 m.
      const cap = difficulty(CAP_DAY);
      const sharpest = 1 / cap.sharpestRadius;
      expect(headingStep).toBeLessThanOrEqual(sharpest * 0.5 + EPSILON);
      expect(curvatureStep).toBeLessThanOrEqual((sharpest / (cap.curve[0] / 4)) * 0.5 + EPSILON);
      if (seed === 1) expect(MAX_CURVATURE).toBe(1 / 250);
    }
  });

  it('meets at least three curves with both sides in every 30 s at top speed', () => {
    for (const seed of SEEDS) {
      const curves = curvesUntil(roadFor(seed), ROAD_LENGTH);
      for (let from = 0; from + WINDOW <= ROAD_LENGTH; from += 10) {
        const inside = curves.filter((c) => c.start >= from && c.start < from + WINDOW);
        expect(inside.length).toBeGreaterThanOrEqual(3);
        expect(new Set(inside.map((c) => c.side)).size).toBe(2);
      }
    }
  });

  it('draws curves of different lengths and sharpness', () => {
    for (const seed of SEEDS) {
      const curves = segmentsUntil(roadFor(seed), ROAD_LENGTH).filter((s) => s.kind === 'curve');
      expect(new Set(curves.map((c) => c.length)).size).toBeGreaterThan(1);
      expect(new Set(curves.map((c) => c.peakCurvature)).size).toBeGreaterThan(1);
    }
  });

  it('never makes three curves in a row to one side, and follows every curve with a straight', () => {
    for (const seed of SEEDS) {
      const segments = segmentsUntil(roadFor(seed), ROAD_LENGTH);
      const sides = segments.filter((s) => s.kind === 'curve').map((s) => s.side);
      for (let i = 2; i < sides.length; i += 1) {
        expect(sides[i] === sides[i - 1] && sides[i] === sides[i - 2]).toBe(false);
      }
      segments.forEach((seg, i) => {
        const next = segments[i + 1];
        if (seg.kind === 'curve' && next) expect(next.kind).toBe('straight');
      });
    }
  });

  it('gives the same road for one seed and different roads for two seeds', () => {
    const a = createRoadPath(1);
    const b = createRoadPath(1);
    expect(curvesUntil(a, 2000)).toEqual(curvesUntil(b, 2000));
    expect(a.segments).toEqual(b.segments);
    expect(curvesUntil(createRoadPath(2), 2000)).not.toEqual(curvesUntil(a, 2000));
  });

  it('lists exactly the curve segments, and roadAt agrees with the segments', () => {
    const path = roadFor(1);
    const curves = curvesUntil(path, ROAD_LENGTH);
    const curveSegments = segmentsUntil(path, ROAD_LENGTH).filter((s) => s.kind === 'curve');
    expect(curves).toEqual(
      curveSegments.map((s) => ({
        side: s.side === 1 ? 'left' : 'right',
        start: s.start,
        length: s.length,
      })),
    );
    for (const seg of segmentsUntil(path, ROAD_LENGTH)) {
      const expected = seg.kind === 'straight' ? 'straight' : seg.side === 1 ? 'left' : 'right';
      expect(roadAt(path, seg.start + seg.length / 2)).toBe(expected);
    }
  });

  it('samples the centre line relative to the anchor', () => {
    const path = roadFor(1);
    const anchor = 1000;
    const atAnchor = sampleCentreLine(path, anchor, anchor - 20, 2, 71);
    expect(atAnchor.x[10]).toBeCloseTo(0, 9);
    expect(atAnchor.z[10]).toBeCloseTo(0, 9);
    for (let i = 1; i < atAnchor.z.length; i += 1) {
      expect(atAnchor.z[i]).toBeGreaterThan(atAnchor.z[i - 1] as number);
    }
    // The same grid seen from another anchor: the same relative positions between grid points.
    const other = sampleCentreLine(path, anchor + 7.3, anchor - 20, 2, 71);
    for (let i = 1; i < 71; i += 1) {
      const dxA = (atAnchor.x[i] as number) - (atAnchor.x[0] as number);
      const dxB = (other.x[i] as number) - (other.x[0] as number);
      const dzA = (atAnchor.z[i] as number) - (atAnchor.z[0] as number);
      const dzB = (other.z[i] as number) - (other.z[0] as number);
      expect(dxB).toBeCloseTo(dxA, 9);
      expect(dzB).toBeCloseTo(dzA, 9);
    }
  });

  it('gives the same road at and after the cut when the road behind is dropped', () => {
    const full = createRoadPath(3);
    const pruned = createRoadPath(3);
    for (let cut = 1000; cut < 50000; cut += 1000) {
      ensureRoad(full, cut);
      ensureRoad(pruned, cut);
      dropRoadBefore(pruned, cut);
      const first = pruned.segments[0] as RoadSegment;
      expect(first.start).toBeLessThanOrEqual(cut);
      expect(first.start + first.length).toBeGreaterThanOrEqual(cut);
      expect(pruned.segments.length).toBeGreaterThanOrEqual(1);
      expect(pruned.segments.at(-1)).toEqual(full.segments.at(-1));
      for (let s = cut; s < cut + 1000; s += 10) {
        expect(segmentAt(pruned, s)).toEqual(segmentAt(full, s));
        expect(headingAt(pruned, s)).toBe(headingAt(full, s));
        expect(curvatureAt(pruned, s)).toBe(curvatureAt(full, s));
        expect(roadAt(pruned, s)).toBe(roadAt(full, s));
      }
      expect(sampleCentreLine(pruned, cut, cut, 10, 100)).toEqual(
        sampleCentreLine(full, cut, cut, 10, 100),
      );
      expect(pruned.segments).toEqual(full.segments.slice(-pruned.segments.length));
      expect(pruned.rng).toEqual(full.rng);
    }
  });
});
