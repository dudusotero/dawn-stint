/**
 * The pieces the places' models are built from (spec 042 FR-003): boxes, cylinders, cones and
 * sheets, each painted one palette swatch per face, merged into one vertex-coloured geometry in the
 * landscape's format (x across the road, y up, z along it, fitted to the unit box standing on
 * y = 0 and centred on its footprint), so the landscape draws them through its one material.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Matrix4,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { swatch, type PlaceSwatchName, type SwatchName } from '../../assets/palette';

/** A swatch's name: every colour of a place model is one (spec 042 FR-006). */
export type Paint = SwatchName | PlaceSwatchName;
/** One paint, or a paint per face from the face's centre and index. */
export type Painter = Paint | ((x: number, y: number, z: number, face: number) => Paint);

/** Every paint used since load, for the palette's test. */
export const PAINTS_USED = new Set<Paint>();

/** `geometry` moved by `matrix`, one paint a face. */
export function part(
  geometry: BufferGeometry,
  paint: Painter,
  matrix = new Matrix4(),
): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.getAttribute('position');
  const colours = new Float32Array(p.count * 3);
  const c = new Color();
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const name = typeof paint === 'string' ? paint : paint(x, y, z, i / 3);
    PAINTS_USED.add(name);
    c.set(swatch(name));
    for (let k = 0; k < 3; k++) colours.set([c.r, c.g, c.b], (i + k) * 3);
  }
  const out = new BufferGeometry();
  out.setAttribute('position', p.clone());
  out.setAttribute('color', new BufferAttribute(colours, 3));
  out.setAttribute(PAINT_ATTRIBUTE, new BufferAttribute(new Float32Array(p.count * 2), 2));
  out.applyMatrix4(matrix);
  return out;
}

/**
 * The landscape's per-vertex marks (spec 042): x, how much of the object's own wall colour
 * (`instanceColor`) the vertex takes; y, how much it glows with the windows' light at night. Every
 * landscape geometry has it (zeros for the kits' models), so no draw reads a missing attribute.
 */
export const PAINT_ATTRIBUTE = 'aPaint';

function mark(parts: BufferGeometry[], index: 0 | 1): BufferGeometry[] {
  for (const g of parts) {
    const a = g.getAttribute(PAINT_ATTRIBUTE) as BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setComponent(i, index, 1);
  }
  return parts;
}

/** The parts as walls: painted `paper`, they take the object's own wall colour. */
export const walls = (...parts: BufferGeometry[]): BufferGeometry[] => mark(parts, 0);
/** The parts as lit windows: they glow with the windows' light at night. */
export const lit = (...parts: BufferGeometry[]): BufferGeometry[] => mark(parts, 1);

export const at = (x: number, y: number, z: number): Matrix4 =>
  new Matrix4().makeTranslation(x, y, z);
export const ry = (a: number): Matrix4 => new Matrix4().makeRotationY(a);
export const rx = (a: number): Matrix4 => new Matrix4().makeRotationX(a);
export const rz = (a: number): Matrix4 => new Matrix4().makeRotationZ(a);

/** A box `w` × `h` × `d` standing on `y` at (`x`, `z`). */
export function box(
  w: number,
  h: number,
  d: number,
  paint: Painter,
  x: number,
  y: number,
  z: number,
) {
  return part(new BoxGeometry(w, h, d), paint, at(x, y + h / 2, z));
}

/** A cylinder (or cone, with `top` 0) standing on `y` at (`x`, `z`). */
export function tube(
  top: number,
  bottom: number,
  h: number,
  sides: number,
  paint: Painter,
  x: number,
  y: number,
  z: number,
) {
  return part(new CylinderGeometry(top, bottom, h, sides), paint, at(x, y + h / 2, z));
}

/** A cone of `radius` and `h` centred at (`x`, `y`, `z`). */
export function cone(
  radius: number,
  h: number,
  sides: number,
  paint: Painter,
  x: number,
  y: number,
  z: number,
) {
  return part(new ConeGeometry(radius, h, sides), paint, at(x, y, z));
}

type Point = readonly [number, number, number];

/** Triangles given as points, seen from both sides (the underside in `under`). */
export function sheet(points: readonly Point[], paint: Paint, under: Paint): BufferGeometry[] {
  const geometry = (list: readonly Point[]) =>
    new BufferGeometry().setAttribute(
      'position',
      new BufferAttribute(new Float32Array(list.flat()), 3),
    );
  const back: Point[] = [];
  for (let i = 0; i < points.length; i += 3) back.push(points[i]!, points[i + 2]!, points[i + 1]!);
  return [part(geometry(points), paint), part(geometry(back), under)];
}

/** A gable roof `w` across, `h` high and `d` along, its eaves at `y`. */
export function gable(
  w: number,
  h: number,
  d: number,
  paint: Paint,
  x: number,
  y: number,
  z: number,
) {
  const a = w / 2;
  const b = d / 2;
  const pts: Point[] = [
    [-a, 0, -b],
    [-a, 0, b],
    [0, h, b],
    [-a, 0, -b],
    [0, h, b],
    [0, h, -b],
    [a, 0, b],
    [a, 0, -b],
    [0, h, -b],
    [a, 0, b],
    [0, h, -b],
    [0, h, b],
    [-a, 0, b],
    [a, 0, b],
    [0, h, b],
    [a, 0, -b],
    [-a, 0, -b],
    [0, h, -b],
    [-a, 0, -b],
    [a, 0, -b],
    [a, 0, b],
    [-a, 0, -b],
    [a, 0, b],
    [-a, 0, b],
  ];
  const g = new BufferGeometry().setAttribute(
    'position',
    new BufferAttribute(new Float32Array(pts.flat()), 3),
  );
  return part(g, paint, at(x, y, z));
}

/** The parts merged and fitted to the unit box standing on y = 0, centred on its footprint. */
export function model(parts: BufferGeometry[]): BufferGeometry {
  const geometry = mergeGeometries(parts) ?? new BufferGeometry();
  for (const p of parts) p.dispose();
  geometry.computeBoundingBox();
  const b = geometry.boundingBox;
  if (b) {
    const size = b.getSize(new Vector3());
    geometry.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    geometry.scale(1 / (size.x || 1), 1 / (size.y || 1), 1 / (size.z || 1));
  }
  geometry.computeVertexNormals();
  return geometry;
}
