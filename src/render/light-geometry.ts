/**
 * Pure geometry of the key light and its shadow camera (spec 004, research R6, R7): the light's
 * direction from the sky's elevation and side angle, the shadow camera's box, and where a shadow
 * falls. No Three.js import, so Vitest can test it. Presentation only.
 */

import type { Vec3 } from './framing';

const DEG = Math.PI / 180;

/**
 * The shadow camera: an orthographic box `halfSize` metres to each side of the light's axis, from
 * `near` to `far` metres in front of the light, which stands `lightDistance` metres from its target
 * (the car) toward the light. Consumers: the stage's shadow camera and light place, this module's
 * `inShadowBox` and its test.
 */
export const SHADOW_BOX = {
  halfSize: 8,
  near: 1,
  far: 120,
  lightDistance: 60,
} as const;

/**
 * Unit vector from the ground toward the light, for the camera's ground `heading` (x, z unit
 * vector), the light's `elevationDeg` above the horizon and its `sideDeg` from the heading toward
 * the camera's right (negative: to the left). The camera's right is `(−heading.z, 0, heading.x)`,
 * as in `projectShare`.
 */
export function lightDirection(
  heading: { readonly x: number; readonly z: number },
  elevationDeg: number,
  sideDeg: number,
): Vec3 {
  const elevation = elevationDeg * DEG;
  const side = sideDeg * DEG;
  const ground = Math.cos(elevation);
  const ahead = Math.cos(side);
  const right = Math.sin(side);
  return {
    x: ground * (ahead * heading.x - right * heading.z),
    y: Math.sin(elevation),
    z: ground * (ahead * heading.z + right * heading.x),
  };
}

/**
 * True when `point` lies inside the shadow camera's box for a light in `direction` (a unit vector
 * toward the light) aimed at `target`, with the light `SHADOW_BOX.lightDistance` from the target.
 * The box's axes follow Three's `lookAt` with the world's up: x = up × direction, y = direction × x.
 */
export function inShadowBox(point: Vec3, target: Vec3, direction: Vec3): boolean {
  const d = { x: point.x - target.x, y: point.y - target.y, z: point.z - target.z };
  const depth =
    SHADOW_BOX.lightDistance - (d.x * direction.x + d.y * direction.y + d.z * direction.z);
  if (depth < SHADOW_BOX.near || depth > SHADOW_BOX.far) return false;
  // x axis: (0, 1, 0) × direction, normalized.
  const xLength = Math.sqrt(direction.z * direction.z + direction.x * direction.x);
  const ax = { x: direction.z / xLength, y: 0, z: -direction.x / xLength };
  // y axis: direction × x.
  const ay = {
    x: direction.y * ax.z - direction.z * ax.y,
    y: direction.z * ax.x - direction.x * ax.z,
    z: direction.x * ax.y - direction.y * ax.x,
  };
  const across = d.x * ax.x + d.y * ax.y + d.z * ax.z;
  const up = d.x * ay.x + d.y * ay.y + d.z * ay.z;
  return Math.abs(across) <= SHADOW_BOX.halfSize && Math.abs(up) <= SHADOW_BOX.halfSize;
}

/** Where the shadow of the point `top` falls on the ground (y = 0) under a light in `direction` (y > 0). */
export function shadowTip(top: Vec3, direction: Vec3): Vec3 {
  const t = top.y / direction.y;
  return { x: top.x - direction.x * t, y: 0, z: top.z - direction.z * t };
}
