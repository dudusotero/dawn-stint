/** Spec 011 FR-003, SC-002 and acceptance scenarios US1-2 and US1-3: the curves by day. */
import { describe, expect, it } from 'vitest';
import { SNOW_STEER_SHARE, TOP_SPEED, YAW_RATE_MAX } from '../../src/core/car';
import { CAP_DAY, DAY_DISTANCE, difficulty, roadDayAt } from '../../src/core/difficulty';
import {
  MAX_HEADING_DEG,
  createRoadPath,
  ensureRoad,
  type RoadSegment,
} from '../../src/core/road-path';

const DAYS = 6;
const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);
const EPS = 1e-9;
const DEG = 180 / Math.PI;

function segmentsOf(seed: number): RoadSegment[] {
  const path = createRoadPath(seed);
  ensureRoad(path, DAYS * DAY_DISTANCE + 400);
  return path.segments;
}

const ROADS = SEEDS.map(segmentsOf);

/** Per day: curves per km and mean peak curvature, averaged over the seeds. */
function stats(): { perKm: number; peak: number }[] {
  return Array.from({ length: DAYS }, (_, d) => {
    let curves = 0;
    let peak = 0;
    for (const road of ROADS) {
      for (const seg of road) {
        if (seg.kind !== 'curve' || roadDayAt(seg.start) !== d + 1) continue;
        curves += 1;
        peak += Math.abs(seg.peakCurvature);
      }
    }
    return { perKm: curves / SEEDS.length / (DAY_DISTANCE / 1000), peak: peak / curves };
  });
}

describe('the road by day (spec 011)', () => {
  it('draws every segment within its start day’s ranges and radius, within ±7° (SC-002)', () => {
    const bound = MAX_HEADING_DEG / DEG + EPS;
    for (const road of ROADS) {
      for (const seg of road) {
        if (seg.start === 0) continue; // the start straight
        if (seg.start >= DAYS * DAY_DISTANCE) break;
        const day = difficulty(roadDayAt(seg.start));
        expect(Math.abs(seg.headingEnd)).toBeLessThanOrEqual(bound);
        if (seg.kind === 'straight') {
          expect(seg.length).toBeGreaterThanOrEqual(day.straight[0]);
          expect(seg.length).toBeLessThanOrEqual(day.straight[1]);
          continue;
        }
        const turn = Math.abs(seg.headingEnd - seg.headingStart);
        const needed = (4 * turn * day.sharpestRadius) / 3;
        expect(seg.length).toBeGreaterThanOrEqual(day.curve[0]);
        expect(seg.length <= day.curve[1] || Math.abs(seg.length - needed) < 1e-6).toBe(true);
        expect(Math.abs(seg.peakCurvature)).toBeLessThanOrEqual(1 / day.sharpestRadius + EPS);
      }
    }
  });

  it('makes each day’s curves more frequent and sharper up to the cap (US1-2, US1-3)', () => {
    const days = stats();
    for (let d = 1; d < CAP_DAY; d++) {
      expect(days[d]!.perKm).toBeGreaterThan(days[d - 1]!.perKm);
      expect(days[d]!.peak).toBeGreaterThan(days[d - 1]!.peak);
    }
    expect(days[4]!.perKm).toBeGreaterThanOrEqual(1.5 * days[0]!.perKm);
    expect(days[4]!.peak).toBeGreaterThanOrEqual(1.5 * days[0]!.peak);
    // Day 6 is as day 5 (the cap).
    expect(days[5]!.perKm).toBeCloseTo(days[4]!.perKm, 0);
    expect(Math.abs(days[5]!.peak / days[4]!.peak - 1)).toBeLessThan(0.05);
    expect(difficulty(6)).toEqual({ ...difficulty(5), day: 6 });
  });

  it('has three curves, one to each side, in every 1 200 m of days 1 to 6', () => {
    const window = TOP_SPEED * 30;
    let worst = Infinity;
    let oneSided = 0;
    for (const road of ROADS) {
      const curves = road.filter((s) => s.kind === 'curve');
      let first = 0;
      for (let from = 0; from + window <= DAYS * DAY_DISTANCE; from += 10) {
        while ((curves[first] as RoadSegment).start < from) first += 1;
        const inside: RoadSegment[] = [];
        for (let i = first; (curves[i] as RoadSegment).start < from + window; i++) {
          inside.push(curves[i] as RoadSegment);
        }
        worst = Math.min(worst, inside.length);
        if (new Set(inside.map((c) => c.side)).size !== 2) oneSided += 1;
      }
    }
    expect(worst).toBeGreaterThanOrEqual(3);
    expect(oneSided).toBe(0);
  });

  it('keeps the sharpest curve followable at top speed, dry and in the snow (FR-003)', () => {
    const needed = (TOP_SPEED / difficulty(CAP_DAY).sharpestRadius) * DEG;
    expect(needed).toBeLessThanOrEqual(11.5);
    expect(YAW_RATE_MAX * SNOW_STEER_SHARE * DEG).toBeCloseTo(22.5, 9);
    expect(YAW_RATE_MAX * DEG).toBeCloseTo(45, 9);
    expect(needed).toBeLessThan(YAW_RATE_MAX * SNOW_STEER_SHARE * DEG);
  });
});
