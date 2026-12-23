/**
 * The speed trap's sign as drawn (spec 031 FR-001, plan D7): a speed limit sign built in code from
 * the palette, no asset: a post, a round face 1.6 m across (white with a red ring) and a plate under
 * it, all turned to the oncoming cars, its top 2.35 m above the ground. "120" and "Radar" are DOM
 * labels over the face and the plate (`ui/trap-sign-dom.ts`), so they read at every size, by night
 * and in fog. One geometry with vertex colours, made once at load and shared.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Matrix4,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { swatch } from '../assets/palette';
import { TRAP_SIGN } from '../core/scenery';

/** The face's radius and centre height, metres; its top is the sign's top. */
export const SIGN_FACE = Object.freeze({ radius: 0.8, y: TRAP_SIGN.height - 0.8 });
/** The ring's share of the face's radius left white inside it. */
const RING_INNER = 0.78;
/** The plate under the face: its width and its bottom and top heights, metres. */
export const SIGN_PLATE = Object.freeze({ width: 1.1, bottom: 0.24, top: 0.66 });
const DEPTH = 0.04;
const POST = 0.08;

/** One part: `geometry` moved by `matrix`, every vertex coloured `hex` (sRGB), non-indexed. */
export function colouredPart(
  geometry: BufferGeometry,
  hex: number,
  matrix: Matrix4,
): BufferGeometry {
  const part = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  geometry.dispose();
  part.applyMatrix4(matrix);
  part.deleteAttribute('uv');
  part.deleteAttribute('normal');
  const colour = new Color().setHex(hex);
  const count = part.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([colour.r, colour.g, colour.b], i * 3);
  part.setAttribute('color', new BufferAttribute(colours, 3));
  return part;
}

/** The parts merged into one geometry with its normals; the parts are disposed. */
export function mergeParts(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts) ?? new BufferGeometry();
  for (const part of parts) part.dispose();
  merged.computeVertexNormals();
  return merged;
}

const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/**
 * The sign in metres, standing on y = 0 at its footprint's centre: x across the road (+x the road's
 * left, toward the road for a sign on the right), z along it; the face looks toward −z, at the cars
 * coming.
 */
export function trapSignGeometry(): BufferGeometry {
  const face = new Matrix4().makeRotationX(Math.PI / 2);
  const parts = [
    colouredPart(
      new BoxGeometry(POST, SIGN_FACE.y, POST),
      swatch('steel'),
      at(0, SIGN_FACE.y / 2, POST),
    ),
    colouredPart(
      new CylinderGeometry(SIGN_FACE.radius, SIGN_FACE.radius, DEPTH, 32),
      swatch('player1'),
      at(0, SIGN_FACE.y, 0).multiply(face),
    ),
    colouredPart(
      new CylinderGeometry(SIGN_FACE.radius * RING_INNER, SIGN_FACE.radius * RING_INNER, DEPTH, 32),
      swatch('paper'),
      at(0, SIGN_FACE.y, -DEPTH / 2 - 0.005).multiply(face),
    ),
    colouredPart(
      new BoxGeometry(SIGN_PLATE.width, SIGN_PLATE.top - SIGN_PLATE.bottom, DEPTH),
      swatch('paper'),
      at(0, (SIGN_PLATE.top + SIGN_PLATE.bottom) / 2, 0),
    ),
  ];
  return mergeParts(parts);
}
