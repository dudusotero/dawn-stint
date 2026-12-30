/**
 * The close pass's streak on the road (spec 039 FR-004, plan D11): one thin white quad, made once at
 * load and drawn by the stage through an unlit bent material that fades in the fog; its four corners
 * are written per draw from the two ends the loop's look gives, and it is parked under the ground
 * when unused, so nothing is created per frame (the mesh is never culled, so no bounds are kept). Presentation only: no rule reads it.
 */
import { BufferAttribute, BufferGeometry } from 'three';

/** The streak's width, metres. */
export const STREAK_WIDTH = 0.12;
/** Its height above the ground: over the road's lines (0.04 m) and the stretch mark (0.07 m). */
export const STREAK_Y = 0.08;

/** Two triangles over four corners, their places written by `placeStreak`. */
export function streakGeometry(): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  return geometry;
}

/**
 * Writes the quad from world point (ax, az) to (bx, bz), `STREAK_WIDTH` wide at `y`; parked at `y`
 * under the ground when the two ends meet. Returns its length.
 */
export function placeStreak(
  geometry: BufferGeometry,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  y: number,
): number {
  const position = geometry.getAttribute('position') as BufferAttribute;
  const dx = bx - ax;
  const dz = bz - az;
  const length = Math.hypot(dx, dz);
  const half = STREAK_WIDTH / 2;
  const nx = length > 0 ? (-dz / length) * half : half;
  const nz = length > 0 ? (dx / length) * half : 0;
  position.setXYZ(0, ax + nx, y, az + nz);
  position.setXYZ(1, ax - nx, y, az - nz);
  position.setXYZ(2, bx + nx, y, bz + nz);
  position.setXYZ(3, bx - nx, y, bz - nz);
  position.needsUpdate = true;
  return length;
}
