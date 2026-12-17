import { describe, expect, it } from 'vitest';
import { BEAM, beamLevelAt, footprintInBeam, roadLevels } from '../../src/render/beam';

const NOSE = { x: 0, z: 0 };
const FORWARD = { x: 0, z: 1 };
const DEG = Math.PI / 180;

/** A 1 × 1 m square centred on (x, z). */
const square = (x: number, z: number) => [
  { x: x - 0.5, z: z - 0.5 },
  { x: x + 0.5, z: z - 0.5 },
  { x: x + 0.5, z: z + 0.5 },
  { x: x - 0.5, z: z + 0.5 },
];
/** A tiny footprint around one point. */
const at = (x: number, z: number) => [
  { x: x - 0.01, z: z - 0.01 },
  { x: x + 0.01, z: z - 0.01 },
  { x: x + 0.01, z: z + 0.01 },
  { x: x - 0.01, z: z + 0.01 },
];

describe('the beam sector (FR-004, SC-001)', () => {
  it('holds a point 29 m straight ahead, not 31 m ahead nor 31° to the side', () => {
    expect(footprintInBeam(NOSE, FORWARD, at(0, 29))).toBe(true);
    expect(footprintInBeam(NOSE, FORWARD, at(0, 31))).toBe(false);
    const r = 20;
    expect(footprintInBeam(NOSE, FORWARD, at(r * Math.sin(29 * DEG), r * Math.cos(29 * DEG)))).toBe(
      true,
    );
    expect(footprintInBeam(NOSE, FORWARD, at(r * Math.sin(31 * DEG), r * Math.cos(31 * DEG)))).toBe(
      false,
    );
    expect(footprintInBeam(NOSE, FORWARD, at(0, -2))).toBe(false);
  });

  it('holds a footprint with one corner in it', () => {
    // Centred 30.4 m ahead: only its two near corners are within the reach.
    expect(footprintInBeam(NOSE, FORWARD, square(0, 30.4))).toBe(true);
  });

  it('holds a footprint crossed by the sector with no corner in it', () => {
    // A long thin box across the whole beam at 9 m ahead, its corners far outside it.
    const across = [
      { x: -40, z: 9 },
      { x: 40, z: 9 },
      { x: 40, z: 9.1 },
      { x: -40, z: 9.1 },
    ];
    expect(footprintInBeam(NOSE, FORWARD, across)).toBe(true);
    expect(footprintInBeam(NOSE, FORWARD, square(10, 2))).toBe(false);
  });

  it('turns with the car', () => {
    const right = { x: 1, z: 0 };
    expect(footprintInBeam(NOSE, right, at(15, 0))).toBe(true);
    expect(footprintInBeam(NOSE, right, at(0, 15))).toBe(false);
  });
});

describe('the beam light (FR-002, research R2)', () => {
  it('gives at least 0.4 at 10 m and 0.25 at 20 m with the share at 1, the beam alone', () => {
    expect(beamLevelAt(10, 0, 1)).toBeGreaterThanOrEqual(0.4);
    expect(beamLevelAt(20, 0, 1)).toBeGreaterThanOrEqual(0.25);
  });

  it('keeps the road just ahead of the nose under 1.1 and ends near the reach', () => {
    for (let ahead = 0; ahead <= 10; ahead += 0.25) {
      for (let side = -5; side <= 5; side += 0.5) {
        expect(beamLevelAt(ahead, side, 1)).toBeLessThanOrEqual(1.1);
      }
    }
    expect(beamLevelAt(30, 0, 1)).toBeLessThan(0.05);
    expect(beamLevelAt(35, 0, 1)).toBe(0);
  });

  it('scales with the night share and is off by day', () => {
    expect(beamLevelAt(10, 0, 0.5)).toBeCloseTo(beamLevelAt(10, 0, 1) / 2, 12);
    expect(beamLevelAt(10, 0, 0)).toBe(0);
  });

  it('reports the scene level plus the beam', () => {
    const levels = roadLevels(1, 0.08);
    expect(levels.road10).toBeCloseTo(0.08 + beamLevelAt(10, 0, 1), 12);
    expect(levels.road20).toBeGreaterThanOrEqual(0.25);
    expect(BEAM.reach).toBe(30);
    expect(BEAM.halfAngleDeg).toBe(30);
  });
});
