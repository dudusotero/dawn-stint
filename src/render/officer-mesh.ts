/**
 * The speed trap's officer as drawn (spec 031 FR-003, plan D8): about 1.8 m tall, built in code from
 * boxes in the game's low-poly style with colours of the palette (a dark uniform and cap, a
 * high-visibility vest, the radar gun), facing the oncoming cars and pointing the gun at the road.
 * No asset; one geometry with vertex colours, made once at load and shared.
 */
import { BoxGeometry, Matrix4, type BufferGeometry } from 'three';
import { swatch } from '../assets/palette';
import { colouredPart, mergeParts } from './trap-sign-mesh';

/** The radar gun's muzzle in the officer's own frame (metres; the officer faces −z, +x the road). */
export const RADAR_GUN = Object.freeze({ x: 0.16, y: 1.32, z: -0.5 });

const box = (
  w: number,
  h: number,
  d: number,
  hex: number,
  x: number,
  y: number,
  z: number,
  turn = 0,
) =>
  colouredPart(
    new BoxGeometry(w, h, d),
    hex,
    new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationY(turn)),
  );

/** The officer standing on y = 0 at its footprint's centre. */
export function officerGeometry(): BufferGeometry {
  const uniform = swatch('night');
  const vest = swatch('player3');
  const skin = swatch('peach');
  const dark = swatch('asphalt');
  return mergeParts([
    // Boots and legs.
    box(0.14, 0.1, 0.24, dark, -0.1, 0.05, -0.03),
    box(0.14, 0.1, 0.24, dark, 0.1, 0.05, -0.03),
    box(0.14, 0.78, 0.16, uniform, -0.1, 0.49, 0),
    box(0.14, 0.78, 0.16, uniform, 0.1, 0.49, 0),
    // The body under the vest, the vest, its reflective band.
    box(0.44, 0.6, 0.24, uniform, 0, 1.18, 0),
    box(0.47, 0.42, 0.27, vest, 0, 1.2, 0),
    box(0.48, 0.05, 0.28, swatch('paper'), 0, 1.1, 0),
    // The left arm down, the right arm forward holding the gun toward the road.
    box(0.11, 0.56, 0.12, uniform, -0.29, 1.12, 0),
    box(0.11, 0.11, 0.42, uniform, 0.16, 1.3, -0.2),
    // The radar gun: a body and a grip.
    box(0.11, 0.12, 0.24, dark, RADAR_GUN.x, RADAR_GUN.y, RADAR_GUN.z + 0.12),
    box(0.06, 0.12, 0.07, dark, RADAR_GUN.x, RADAR_GUN.y - 0.1, RADAR_GUN.z + 0.2),
    // The head and the cap with its peak toward the cars.
    box(0.2, 0.22, 0.2, skin, 0, 1.6, 0),
    box(0.24, 0.1, 0.24, uniform, 0, 1.75, 0),
    box(0.22, 0.03, 0.12, uniform, 0, 1.71, -0.16),
  ]);
}
