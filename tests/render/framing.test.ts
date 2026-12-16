import { describe, expect, it } from 'vitest';
import { frameFor, projectShare, type Frame } from '../../src/render/framing';

// The car's box as the render scales it (1.95 × 3.83 × 1.65 m: the GLB at scale 1.5) and the barriers' inner faces
// (ROAD_LAYOUT.barrierOffset, data-model.md), with the car standing at the origin.
const CAR = { width: 1.95, length: 3.83, height: 1.65 };
const BARRIER_OFFSET = 8;
const FARTHEST_SCENERY = 90;
const ROAD_END = 120;

const SIZES: [string, number][] = [
  ['1280 × 720', 1280 / 720],
  ['390 × 844', 390 / 844],
  ['844 × 390', 844 / 390],
  ['aspect 0.55', 0.55],
  ['aspect 0.75', 0.75],
  ['aspect 1', 1],
  ['aspect 1.4', 1.4],
  ['aspect 1.9', 1.9],
];

function carCorners(): { x: number; y: number; z: number }[] {
  const corners = [];
  for (const x of [-CAR.width / 2, CAR.width / 2])
    for (const y of [0, CAR.height])
      for (const z of [-CAR.length / 2, CAR.length / 2]) corners.push({ x, y, z });
  return corners;
}

function horizonY(frame: Frame, aspect: number): number {
  const f = frame.horizonDistance;
  return projectShare({ x: f * frame.heading.x, y: 0, z: f * frame.heading.z }, frame, aspect).y;
}

describe.each(SIZES)('frameFor at %s', (_name, aspect) => {
  const frame = frameFor(aspect);

  it('keeps the orientation fixed', () => {
    expect(frame.tiltDeg).toBe(58);
    expect(frame.rotationDeg).toBe(12);
  });

  it('puts the horizon line in the band', () => {
    const y = horizonY(frame, aspect);
    expect(y).toBeGreaterThanOrEqual(0.15);
    expect(y).toBeLessThanOrEqual(0.2);
  });

  it('shows the whole car in the bottom half', () => {
    const shares = carCorners().map((corner) => projectShare(corner, frame, aspect));
    for (const share of shares) {
      expect(share.depth).toBeGreaterThan(0);
      expect(share.x).toBeGreaterThanOrEqual(0);
      expect(share.x).toBeLessThanOrEqual(1);
      expect(share.y).toBeGreaterThanOrEqual(0);
      expect(share.y).toBeLessThanOrEqual(1);
    }
    expect(Math.min(...shares.map((share) => share.y))).toBeGreaterThan(0.5);
  });

  it('shows both barriers at the car line', () => {
    for (const x of [BARRIER_OFFSET, -BARRIER_OFFSET]) {
      const share = projectShare({ x, y: 0, z: 0 }, frame, aspect);
      expect(share.x).toBeGreaterThanOrEqual(0);
      expect(share.x).toBeLessThanOrEqual(1);
    }
  });

  it('draws the road leaning toward the top left at an angle from the vertical', () => {
    const behind = projectShare({ x: 0, y: 0, z: -1 }, frame, aspect);
    const ahead = projectShare({ x: 0, y: 0, z: 1 }, frame, aspect);
    // Shares to CSS pixels: x is scaled by the aspect so both axes use the height as the unit.
    const dx = (ahead.x - behind.x) * aspect;
    const dy = ahead.y - behind.y;
    expect(dx).toBeLessThan(0);
    expect(dy).toBeLessThan(0);
    const angle = (Math.atan(Math.abs(dx) / Math.abs(dy)) * 180) / Math.PI;
    expect(angle).toBeGreaterThanOrEqual(5);
    expect(angle).toBeLessThanOrEqual(45);
  });

  it('hides the road end and the farthest scenery behind the horizon', () => {
    expect(frame.horizonDistance).toBeLessThan(FARTHEST_SCENERY);
    expect(frame.horizonDistance).toBeLessThan(ROAD_END);
  });
});
