/**
 * The shadow of a vehicle on the ground (spec 005, FR-007), drawn as a soft parallelogram under
 * every vehicle rather than through the key light's shadow map, whose box covers only the player's
 * car (`SHADOW_BOX`): a vehicle has its shadow wherever it is drawn, with no cut edge. The shadow
 * is the vehicle's footprint swept along the ground by where its roof's shadow falls, so it
 * lengthens and turns with the sun like the player's car's. Pure, no Three.js: Vitest tests it.
 */

import type { Vec3 } from './framing';

/** The sweep's longest reach in metres, for a sun close to the horizon. */
export const MAX_SHADOW_SWEEP = 10;

/** The key light's direct share at midday: the sun's highest elevation is 40°, sin 40° ≈ 0.643. */
const MIDDAY_DIRECT = 0.643;
/** Fitted so a vehicle's shadow darkens the road by about 37% at midday, as the player's car's does. */
const SHADOW_GAIN = 0.59;

/**
 * Opacity of a vehicle's shadow: the share of the ground's light the key light gives there, so it
 * stays as dark as the player's car's shadow-map shadow through the day (faint at sunrise and before
 * nightfall, about 0.37 at midday). `strength` is the key light's 0..1, `upward` the y of the unit
 * direction toward it, `visibility` the sky's shadow visibility.
 */
export function shadowOpacity(strength: number, upward: number, visibility: number): number {
  const direct = (strength * Math.max(0, upward)) / MIDDAY_DIRECT;
  return visibility * (1 - 1 / (1 + SHADOW_GAIN * direct));
}

/**
 * The parallelogram on the ground (x, z): its centre and its two edge vectors. The unit square
 * `centre + u·first + v·second` with u, v in [−0.5, 0.5] is the shadow.
 */
export interface ShadowShape {
  cx: number;
  cz: number;
  firstX: number;
  firstZ: number;
  secondX: number;
  secondZ: number;
}

/**
 * Writes into `out` the shadow of a vehicle standing at (x, z), turned by `yaw` about +Y (so it
 * faces `(sin yaw, cos yaw)`), `length` × `width` on the ground and `height` tall, under a light in
 * `direction` (a unit vector toward the light). The footprint is swept by the roof's shadow
 * offset, capped at `MAX_SHADOW_SWEEP`: the footprint's edge most across the sweep is kept and the
 * other is sheared by the sweep, so the near edge and the roof's shadow are covered exactly and the
 * soft edges hide the corners a true sweep would add. A light at or under the horizon gives the bare footprint.
 */
export function vehicleShadow(
  x: number,
  z: number,
  yaw: number,
  length: number,
  width: number,
  height: number,
  direction: Vec3,
  out: ShadowShape,
): ShadowShape {
  const ax = Math.sin(yaw);
  const az = Math.cos(yaw);
  // The vehicle's left, as the road's left normal: (cos, −sin).
  const cx = az;
  const cz = -ax;
  let sx = 0;
  let sz = 0;
  if (direction.y > 0) {
    sx = (-direction.x / direction.y) * height;
    sz = (-direction.z / direction.y) * height;
    const reach = Math.hypot(sx, sz);
    if (reach > MAX_SHADOW_SWEEP) {
      sx *= MAX_SHADOW_SWEEP / reach;
      sz *= MAX_SHADOW_SWEEP / reach;
    }
  }
  const along = (sx * ax + sz * az) / length;
  const across = (sx * cx + sz * cz) / width;
  out.cx = x + sx / 2;
  out.cz = z + sz / 2;
  if (Math.abs(across) >= Math.abs(along)) {
    out.firstX = ax * length;
    out.firstZ = az * length;
    const side = across < 0 ? -1 : 1;
    out.secondX = side * cx * width + sx;
    out.secondZ = side * cz * width + sz;
  } else {
    const side = along < 0 ? -1 : 1;
    out.firstX = side * ax * length + sx;
    out.firstZ = side * az * length + sz;
    out.secondX = cx * width;
    out.secondZ = cz * width;
  }
  return out;
}
