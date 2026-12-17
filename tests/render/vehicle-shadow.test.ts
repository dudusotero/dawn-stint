import { describe, expect, it } from 'vitest';
import {
  MAX_SHADOW_SWEEP,
  shadowOpacity,
  vehicleShadow,
  type ShadowShape,
} from '../../src/render/vehicle-shadow';

function shape(): ShadowShape {
  return { cx: 0, cz: 0, firstX: 0, firstZ: 0, secondX: 0, secondZ: 0 };
}

/** The four corners of the parallelogram. */
function corners(s: ShadowShape): { x: number; z: number }[] {
  return [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ].map(([u, v]) => ({
    x: s.cx + (u as number) * s.firstX + (v as number) * s.secondX,
    z: s.cz + (u as number) * s.firstZ + (v as number) * s.secondZ,
  }));
}

/** True when (x, z) lies inside the parallelogram (with a small tolerance). */
function inside(s: ShadowShape, x: number, z: number): boolean {
  const det = s.firstX * s.secondZ - s.firstZ * s.secondX;
  const dx = x - s.cx;
  const dz = z - s.cz;
  const u = (dx * s.secondZ - dz * s.secondX) / det;
  const v = (s.firstX * dz - s.firstZ * dx) / det;
  return Math.abs(u) <= 0.5 + 1e-9 && Math.abs(v) <= 0.5 + 1e-9;
}

describe('a vehicle shadow', () => {
  it('is the bare footprint under a light straight overhead or under the horizon', () => {
    for (const direction of [
      { x: 0, y: 1, z: 0 },
      { x: 0.6, y: -0.2, z: 0.77 },
    ]) {
      const s = vehicleShadow(3, 4, 0, 4.6, 2, 1.6, direction, shape());
      expect(s.cx).toBeCloseTo(3, 9);
      expect(s.cz).toBeCloseTo(4, 9);
      expect(Math.hypot(s.firstX, s.firstZ)).toBeCloseTo(4.6, 9);
      expect(Math.hypot(s.secondX, s.secondZ)).toBeCloseTo(2, 9);
    }
  });

  it("covers the footprint and its roof's shadow and falls away from the light", () => {
    const elevation = (30 * Math.PI) / 180;
    // Light from the vehicle's front right, high in the sky.
    const direction = {
      x: -Math.cos(elevation) * 0.6,
      y: Math.sin(elevation),
      z: Math.cos(elevation) * 0.8,
    };
    const yaw = 0.3;
    const s = vehicleShadow(0, 0, yaw, 4.2, 2.1, 1.5, direction, shape());
    const t = 1.5 / direction.y;
    const roofX = -direction.x * t;
    const roofZ = -direction.z * t;
    const ax = Math.sin(yaw);
    const az = Math.cos(yaw);
    for (const [u, v] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ]) {
      const x = (u as number) * 4.2 * ax + (v as number) * 2.1 * az;
      const z = (u as number) * 4.2 * az - (v as number) * 2.1 * ax;
      // The footprint's corners on the light's side and the roof's shadow's corners away from it.
      if ((v as number) * (-direction.x * az + direction.z * ax) <= 0) {
        expect(inside(s, x, z)).toBe(true);
      } else {
        expect(inside(s, x + roofX, z + roofZ)).toBe(true);
      }
    }
    // The centre moves away from the light, by half the roof's shadow offset.
    expect(s.cx).toBeCloseTo((-direction.x * t) / 2, 9);
    expect(s.cz).toBeCloseTo((-direction.z * t) / 2, 9);
    expect(corners(s).every((c) => Number.isFinite(c.x) && Number.isFinite(c.z))).toBe(true);
  });

  it('caps the sweep for a sun close to the horizon', () => {
    const elevation = (1 * Math.PI) / 180;
    const direction = { x: Math.cos(elevation), y: Math.sin(elevation), z: 0 };
    const s = vehicleShadow(0, 0, 0, 6, 2.4, 3, direction, shape());
    expect(Math.hypot(s.cx, s.cz)).toBeCloseTo(MAX_SHADOW_SWEEP / 2, 9);
  });
});

describe('shadowOpacity', () => {
  const sin = (deg: number): number => Math.sin((deg * Math.PI) / 180);

  it('is about as dark as the car shadow at midday and fades with the key light', () => {
    expect(shadowOpacity(1, sin(40), 1)).toBeCloseTo(0.371, 2);
    // A low sun at sunrise or before nightfall: the key light gives little of the ground's light.
    expect(shadowOpacity(0.5, sin(10), 1)).toBeLessThan(0.1);
    expect(shadowOpacity(1, sin(10), 1)).toBeLessThan(shadowOpacity(1, sin(25), 1));
  });

  it('is nothing with no key light, a light below the horizon or no shadow visibility', () => {
    expect(shadowOpacity(0, sin(40), 1)).toBe(0);
    expect(shadowOpacity(1, -0.2, 1)).toBe(0);
    expect(shadowOpacity(1, sin(40), 0)).toBe(0);
    expect(shadowOpacity(1, sin(40), 0.5)).toBeCloseTo(0.371 / 2, 2);
  });
});
