/** Prototype: the places' own models, built in code in the game's low-poly style. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Matrix4,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Paint = number | ((x: number, y: number, z: number, face: number) => number);

/** `geometry` moved by `matrix`, one colour a face. */
function part(geometry: BufferGeometry, paint: Paint, matrix = new Matrix4()): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.getAttribute('position');
  const colours = new Float32Array(p.count * 3);
  const c = new Color();
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    c.set(typeof paint === 'number' ? paint : paint(x, y, z, i / 3));
    for (let k = 0; k < 3; k++) colours.set([c.r, c.g, c.b], (i + k) * 3);
  }
  const out = new BufferGeometry();
  out.setAttribute('position', p.clone());
  out.setAttribute('color', new BufferAttribute(colours, 3));
  out.applyMatrix4(matrix);
  return out;
}

const at = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);
const rx = (a: number): Matrix4 => new Matrix4().makeRotationX(a);
const ry = (a: number): Matrix4 => new Matrix4().makeRotationY(a);
const rz = (a: number): Matrix4 => new Matrix4().makeRotationZ(a);
const box = (w: number, h: number, d: number, paint: Paint, x: number, y: number, z: number) =>
  part(new BoxGeometry(w, h, d), paint, at(x, y + h / 2, z));
const tube = (
  top: number,
  bottom: number,
  h: number,
  sides: number,
  paint: Paint,
  x: number,
  y: number,
  z: number,
) => part(new CylinderGeometry(top, bottom, h, sides), paint, at(x, y + h / 2, z));

/** Triangles given as points, seen from both sides (the underside in `under`). */
function sheet(
  points: readonly (readonly [number, number, number])[],
  paint: number,
  under: number,
) {
  const front = new BufferGeometry().setAttribute(
    'position',
    new BufferAttribute(new Float32Array(points.flat()), 3),
  );
  const back: [number, number, number][] = [];
  for (let i = 0; i < points.length; i += 3) {
    back.push([...points[i]!], [...points[i + 2]!], [...points[i + 1]!]);
  }
  const behind = new BufferGeometry().setAttribute(
    'position',
    new BufferAttribute(new Float32Array(back.flat()), 3),
  );
  return [part(front, paint), part(behind, under)];
}

export interface PlaceModel {
  readonly name: string;
  /** Metres: x across the road, y up, z along it; standing on y = 0. */
  readonly size: Vector3;
  /** Fitted to the unit box, as `bake` leaves the kits' models. */
  readonly geometry: BufferGeometry;
  /** The parts that light up at night, in the same unit box. */
  readonly lights: BufferGeometry | null;
}

function model(name: string, parts: BufferGeometry[], lit: BufferGeometry[] = []): PlaceModel {
  const geometry = mergeGeometries(parts)!;
  geometry.computeBoundingBox();
  const b = geometry.boundingBox!;
  const size = b.getSize(new Vector3());
  const fit = new Matrix4()
    .makeScale(1 / size.x, 1 / size.y, 1 / size.z)
    .multiply(at(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2));
  geometry.applyMatrix4(fit);
  geometry.computeVertexNormals();
  const lights = lit.length > 0 ? mergeGeometries(lit)! : null;
  lights?.applyMatrix4(fit);
  return { name, size, geometry, lights };
}

// --- The coast -----------------------------------------------------------------------------------

function palm(lean: number, height: number, turn: number): PlaceModel {
  const parts: BufferGeometry[] = [];
  const segments = 6;
  const bend = (t: number): number => lean * t * t;
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const dx = bend(t1) - bend(t0);
    const h = height / segments;
    parts.push(
      part(
        new CylinderGeometry(
          0.13 - 0.04 * t1 + 0.03,
          0.17 - 0.05 * t0,
          Math.hypot(dx, h) * 1.02,
          6,
        ),
        i % 2 ? 0xa9764b : 0x8f6040,
        at((bend(t0) + bend(t1)) / 2, (t0 + t1) * height * 0.5, 0).multiply(rz(-Math.atan2(dx, h))),
      ),
    );
  }
  const x = bend(1);
  const leaves = 8;
  for (let i = 0; i < leaves; i++) {
    const a = turn + (i / leaves) * Math.PI * 2 + (i % 2) * 0.12;
    const long = 1.75 + (i % 3) * 0.18;
    const lift = i % 2 ? 0.34 : 0.12;
    // The leaf's spine: up and out, then down to its tip.
    const spine: [number, number][] = [
      [0.05, 0],
      [long * 0.38, lift],
      [long * 0.74, lift - 0.28],
      [long, lift - 0.95],
    ];
    const half = [0.12, 0.33, 0.27, 0.02];
    const place = (d: number, y: number, side: number): [number, number, number] => [
      x + Math.cos(a) * d - Math.sin(a) * side,
      height + y,
      Math.sin(a) * d + Math.cos(a) * side,
    ];
    const light: [number, number, number][] = [];
    const dark: [number, number, number][] = [];
    for (let k = 0; k < 3; k++) {
      const [d0, y0] = spine[k]!;
      const [d1, y1] = spine[k + 1]!;
      const m0 = place(d0, y0 + 0.05, 0);
      const m1 = place(d1, y1 + 0.05, 0);
      const l0 = place(d0, y0 - 0.1, half[k]!);
      const l1 = place(d1, y1 - 0.1, half[k + 1]!);
      const r0 = place(d0, y0 - 0.1, -half[k]!);
      const r1 = place(d1, y1 - 0.1, -half[k + 1]!);
      light.push(m0, l0, m1, m1, l0, l1);
      dark.push(m0, m1, r0, m1, r1, r0);
    }
    parts.push(...sheet(light, 0x63b98a, 0x2f7f66), ...sheet(dark, 0x3f9a78, 0x2f7f66));
  }
  for (let i = 0; i < 3; i++) {
    const a = turn + i * 2.1;
    parts.push(
      part(
        new IcosahedronGeometry(0.13, 0),
        0x6e4a2c,
        at(x + Math.cos(a) * 0.17, height - 0.14, Math.sin(a) * 0.17),
      ),
    );
  }
  return model('palm', parts);
}

function umbrella(a: number, b: number, towel: number): PlaceModel {
  const canopy = new ConeGeometry(1.25, 0.55, 8, 1, true);
  const top = part(
    canopy,
    (_x, _y, _z, face) => (Math.floor(face / 2) % 2 ? a : b),
    at(0, 1.95, 0),
  );
  const under = part(
    new ConeGeometry(1.22, 0.5, 8, 1, true).scale(1, 1, -1),
    0xcfc6b8,
    at(0, 1.92, 0),
  );
  return model('umbrella', [
    tube(0.035, 0.035, 2.2, 5, 0xf2f3f5, 0, 0, 0),
    top,
    under,
    part(new IcosahedronGeometry(0.07, 0), a, at(0, 2.27, 0)),
    // The towel and a small cooler.
    box(
      0.75,
      0.05,
      1.6,
      (_x, _y, z) => (Math.floor((z + 5) * 3.2) % 2 ? towel : 0xf2f3f5),
      0.75,
      0,
      0.35,
    ),
    box(0.35, 0.3, 0.45, b === 0xf2f3f5 ? a : b, -0.62, 0, -0.35),
  ]);
}

function kiosk(): PlaceModel {
  const straw = (_x: number, _y: number, _z: number, face: number): number =>
    face % 3 ? 0xd2ab66 : 0xb98f4d;
  return model('kiosk', [
    tube(1.05, 1.05, 1, 8, (_x, y) => (y > 0 ? 0xf2f3f5 : 0x4fb3bf), 0, 0, 0),
    tube(1.2, 1.2, 0.1, 8, 0xa9764b, 0, 1, 0),
    tube(0.07, 0.07, 2.6, 5, 0x8f6040, 0, 0, 0),
    ...[0, 1, 2, 3].map((i) =>
      tube(
        0.05,
        0.05,
        2.2,
        5,
        0x8f6040,
        Math.cos(i * 1.571 + 0.785) * 1,
        0,
        Math.sin(i * 1.571 + 0.785) * 1,
      ),
    ),
    part(new ConeGeometry(1.65, 0.75, 10), straw, at(0, 2.35, 0)),
    part(new ConeGeometry(1.05, 0.75, 10), straw, at(0, 2.85, 0).multiply(ry(0.3))),
    // Two stools.
    tube(0.18, 0.12, 0.62, 6, 0xff7f6b, 1.5, 0, 0.3),
    tube(0.18, 0.12, 0.62, 6, 0xffd54f, 1.4, 0, -0.5),
  ]);
}

function sailboat(sail: number, stripe: number): PlaceModel {
  const hull = new BoxGeometry(1.5, 0.7, 4.6, 1, 1, 4);
  const p = hull.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) / 2.3;
    const narrow = z > 0 ? 1 - 0.92 * z * z : 1 - 0.25 * z * z;
    const low = p.getY(i) < 0 ? 0.72 : 1;
    p.setX(i, p.getX(i) * narrow * low);
    if (p.getY(i) > 0 && z > 0.9) p.setY(i, p.getY(i) + 0.18);
  }
  return model('sailboat', [
    part(hull, (_x, y) => (y > 0.1 ? 0xf2f3f5 : y > -0.2 ? stripe : 0xe6e2d8), at(0, 0.2, 0)),
    box(1, 0.1, 2.6, 0xb98f5d, 0, 0.55, -0.4),
    tube(0.05, 0.06, 5.2, 5, 0x8f6040, 0, 0.5, 0.5),
    ...sheet(
      [
        [0, 5.6, 0.45],
        [0.35, 1.2, -1],
        [0, 1.2, 0.45],
        [0.35, 1.2, -1],
        [0, 5.6, 0.45],
        [0.1, 1.2, -2.2],
      ],
      sail,
      sail,
    ),
    ...sheet(
      [
        [0, 5, 0.6],
        [0, 1, 2.3],
        [0.25, 1.2, 0.7],
      ],
      0xf7f3ea,
      0xe8e2d2,
    ),
  ]);
}

function gable(w: number, h: number, d: number, paint: number, x: number, y: number, z: number) {
  const hw = w / 2;
  const hd = d / 2;
  const pts: [number, number, number][] = [
    // Two slopes.
    [-hw, 0, -hd],
    [-hw, 0, hd],
    [0, h, hd],
    [-hw, 0, -hd],
    [0, h, hd],
    [0, h, -hd],
    [hw, 0, hd],
    [hw, 0, -hd],
    [0, h, -hd],
    [hw, 0, hd],
    [0, h, -hd],
    [0, h, hd],
    // Two gables.
    [-hw, 0, hd],
    [hw, 0, hd],
    [0, h, hd],
    [hw, 0, -hd],
    [-hw, 0, -hd],
    [0, h, -hd],
    // The underside.
    [-hw, 0, -hd],
    [hw, 0, -hd],
    [hw, 0, hd],
    [-hw, 0, -hd],
    [hw, 0, hd],
    [-hw, 0, hd],
  ];
  const g = new BufferGeometry().setAttribute(
    'position',
    new BufferAttribute(new Float32Array(pts.flat()), 3),
  );
  return part(g, paint, at(x, y, z));
}

function beachHouse(wall: number, roof: number): PlaceModel {
  const lit = [
    box(0.06, 0.8, 0.8, 0xffd089, 2.53, 1.5, -1.7),
    box(0.06, 0.8, 0.8, 0xffd089, 2.53, 1.5, 1.7),
  ];
  return model(
    'beach-house',
    [
      // Stilts, deck, walls, roof.
      ...[-2.2, 2.2, 3.4].flatMap((x) =>
        [-2.6, 0, 2.6].map((z) => box(0.2, 0.8, 0.2, 0x8f6040, x, 0, z)),
      ),
      box(6.4, 0.16, 6.4, 0xb98f5d, 0.6, 0.72, 0),
      box(5, 2.2, 6, wall, 0, 0.88, 0),
      gable(6, 1.7, 6.9, roof, 0, 3.05, 0),
      box(0.08, 1.7, 0.95, 0xf2f3f5, 2.52, 0.88, 0),
      box(0.08, 0.95, 0.95, 0xf2f3f5, 2.5, 1.43, -1.7),
      box(0.08, 0.95, 0.95, 0xf2f3f5, 2.5, 1.43, 1.7),
      box(0.09, 0.75, 0.75, 0x5a7f9a, 2.52, 1.53, -1.7),
      box(0.09, 0.75, 0.75, 0x5a7f9a, 2.52, 1.53, 1.7),
      // The veranda's rail.
      box(0.08, 0.08, 6.4, 0xf2f3f5, 3.74, 1.5, 0),
      ...[-3.1, -1.6, 0, 1.6, 3.1].map((z) => box(0.08, 0.7, 0.08, 0xf2f3f5, 3.74, 0.88, z)),
    ],
    lit,
  );
}

// --- The desert ----------------------------------------------------------------------------------

const rib = (_x: number, _y: number, _z: number, face: number): number =>
  Math.floor(face / 2) % 2 ? 0x6fae62 : 0x4c8a50;

function limb(r: number, h: number, x: number, y: number, z: number): BufferGeometry[] {
  return [
    part(new CylinderGeometry(r, r, h, 10, 1, true), rib, at(x, y + h / 2, z)),
    part(
      new SphereGeometry(r, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1),
      rib,
      at(x, y + h, z),
    ),
  ];
}

function saguaro(two: boolean): PlaceModel {
  const arm = (side: number, y: number, h: number): BufferGeometry[] => [
    part(
      new CylinderGeometry(0.19, 0.19, 0.62, 8),
      0x4c8a50,
      at(side * 0.42, y, 0).multiply(rz(Math.PI / 2)),
    ),
    part(new IcosahedronGeometry(0.21, 1), 0x4c8a50, at(side * 0.72, y, 0)),
    ...limb(0.2, h, side * 0.72, y, 0),
  ];
  return model('saguaro', [
    ...limb(0.32, 3.1, 0, 0, 0),
    ...arm(1, 1.25, 1.15),
    ...(two ? arm(-1, 1.75, 0.8) : []),
    part(new ConeGeometry(0.1, 0.16, 5), 0xff8fb0, at(0, 3.45, 0)),
  ]);
}

function barrelCacti(): PlaceModel {
  const ball = (r: number, x: number, z: number, flower: number): BufferGeometry[] => [
    part(new SphereGeometry(r, 10, 5).scale(1, 0.95, 1), rib, at(x, r * 0.8, z)),
    part(new ConeGeometry(r * 0.3, r * 0.35, 5), flower, at(x, r * 1.85, z)),
  ];
  return model('barrel-cacti', [
    ...ball(0.55, 0, 0, 0xff8fb0),
    ...ball(0.38, 0.75, 0.35, 0xffd54f),
    ...ball(0.3, -0.2, 0.78, 0xff8fb0),
    part(new IcosahedronGeometry(0.2, 0), 0xc26b45, at(-0.7, 0.1, -0.2)),
  ]);
}

function redRocks(tall: boolean): PlaceModel {
  const strata = [0xa9502f, 0xc96b40, 0xdf9560, 0xb95a36, 0xe6ae7a];
  const parts: BufferGeometry[] = [];
  let y = 0;
  const layers = tall ? 6 : 3;
  for (let i = 0; i < layers; i++) {
    const h = tall ? 0.52 + (i % 2) * 0.22 : 0.42;
    const r =
      (tall ? 1.25 - i * 0.12 + (i === layers - 1 ? 0.28 : 0) : 1.35 - i * 0.28) *
      (i % 2 ? 0.93 : 1);
    parts.push(
      part(
        new CylinderGeometry(r * 0.94, r, h, 7),
        strata[i % strata.length]!,
        at(((i * 37) % 5) * 0.04 - 0.08, y + h / 2, ((i * 53) % 7) * 0.03 - 0.09).multiply(
          ry(i * 0.7),
        ),
      ),
    );
    y += h;
  }
  parts.push(part(new IcosahedronGeometry(0.42, 0), 0xc96b40, at(1.3, 0.25, 0.7)));
  parts.push(part(new IcosahedronGeometry(0.28, 0), 0xdf9560, at(-1.2, 0.16, -0.8)));
  return model(tall ? 'rock-tower' : 'red-rock', parts);
}

function dryBush(): PlaceModel {
  const parts: BufferGeometry[] = [
    part(new IcosahedronGeometry(0.42, 0).scale(1, 0.7, 1), 0xa9803f, at(0, 0.3, 0)),
  ];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698;
    const tilt = 0.75 + (i % 3) * 0.2;
    parts.push(
      part(
        new ConeGeometry(0.09, 0.95, 4),
        i % 2 ? 0xc49a55 : 0x94713a,
        at(Math.cos(a) * 0.4, 0.42, Math.sin(a) * 0.4)
          .multiply(ry(-a))
          .multiply(rz(-tilt)),
      ),
    );
  }
  return model('dry-bush', parts);
}

function windPump(): PlaceModel {
  const steel = 0xb9bec4;
  const parts: BufferGeometry[] = [];
  const leg = (x: number, z: number): void => {
    const h = 4.5;
    parts.push(
      part(
        new BoxGeometry(0.1, h * 1.02, 0.1),
        0x8f6040,
        at(x * 0.6, h / 2, z * 0.6)
          .multiply(rz(x * 0.16))
          .multiply(rx(-z * 0.16)),
      ),
    );
  };
  for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) leg(x, z);
  for (const [y, w] of [
    [1.1, 1.62],
    [2.4, 1.15],
    [3.5, 0.74],
  ] as const) {
    parts.push(
      box(w, 0.07, 0.07, 0xa9764b, 0, y, w / 2),
      box(w, 0.07, 0.07, 0xa9764b, 0, y, -w / 2),
    );
    parts.push(
      box(0.07, 0.07, w, 0xa9764b, w / 2, y, 0),
      box(0.07, 0.07, w, 0xa9764b, -w / 2, y, 0),
    );
  }
  parts.push(box(0.5, 0.1, 0.5, 0x8f6040, 0, 4.45, 0));
  // The wheel faces the road (+x), with its tail behind.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    parts.push(
      part(
        new BoxGeometry(0.05, 0.62, 0.24),
        i % 2 ? steel : 0xe3e6e8,
        at(0.45, 4.95 + Math.cos(a) * 0.56, Math.sin(a) * 0.56)
          .multiply(rx(a))
          .multiply(ry(0.45)),
      ),
    );
  }
  parts.push(
    part(
      new CylinderGeometry(0.12, 0.12, 0.4, 6),
      0xc96b40,
      at(0.35, 4.95, 0).multiply(rz(Math.PI / 2)),
    ),
  );
  parts.push(
    box(1.1, 0.06, 0.06, steel, -0.4, 4.92, 0),
    box(0.55, 0.5, 0.05, 0xc96b40, -1.05, 4.7, 0),
  );
  // The trough.
  parts.push(tube(0.62, 0.62, 0.5, 9, (_x, y) => (y > 0.2 ? 0x4fb3bf : steel), 1.35, 0, 0.6));
  return model('wind-pump', parts);
}

function adobe(): PlaceModel {
  const wall = 0xd99a63;
  const dark = 0xb9794a;
  return model(
    'adobe',
    [
      box(5.4, 2.6, 7.4, wall, 0, 0, 0),
      box(3.6, 1.9, 4, 0xe3aa74, -0.6, 2.6, -1.2),
      box(5.6, 0.22, 7.6, dark, 0, 2.5, 0),
      box(3.8, 0.2, 4.2, dark, -0.6, 4.4, -1.2),
      ...[-3, -2, -1, 0, 1, 2, 3].map((z) => box(0.5, 0.16, 0.16, 0x8f6040, 2.85, 2.2, z)),
      box(0.1, 1.8, 0.95, 0x3f8f98, 2.72, 0, 0.6),
      box(0.1, 0.8, 0.8, 0x5b4632, 2.72, 1, -1.9),
      box(0.1, 0.8, 0.8, 0x5b4632, 2.72, 1, 2.6),
      box(0.1, 0.7, 0.7, 0x5b4632, 1.22, 3.1, -1.2),
      part(new CylinderGeometry(0.3, 0.2, 0.6, 7), 0xb5583a, at(3.1, 0.3, -0.5)),
    ],
    [
      box(0.05, 0.7, 0.7, 0xffb95e, 2.79, 1.05, -1.9),
      box(0.05, 0.7, 0.7, 0xffb95e, 2.79, 1.05, 2.6),
      box(0.05, 0.6, 0.6, 0xffb95e, 1.29, 3.15, -1.2),
    ],
  );
}

// --- The city ------------------------------------------------------------------------------------

/** A block's windows on the side that faces the road and on the two ends, and the lit ones at night. */
function windows(
  w: number,
  d: number,
  rows: readonly number[],
  size: readonly [number, number],
  gap: number,
  glass: number,
  frame: number,
  lit: BufferGeometry[],
  salt: number,
): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  let n = salt;
  const on = (): boolean => {
    n = (n * 73 + 41) % 101;
    return n % 5 < 3;
  };
  for (const y of rows) {
    const count = Math.floor((d - 0.8) / gap);
    for (let i = 0; i < count; i++) {
      const z = (i - (count - 1) / 2) * gap;
      out.push(box(0.08, size[1] + 0.16, size[0] + 0.16, frame, w / 2, y - 0.08, z));
      out.push(box(0.1, size[1], size[0], glass, w / 2 + 0.02, y, z));
      if (on())
        lit.push(box(0.04, size[1], size[0], n % 2 ? 0xffd089 : 0xffe6b0, w / 2 + 0.08, y, z));
    }
    const ends = Math.floor((w - 0.8) / gap);
    for (let i = 0; i < ends; i++) {
      const x = (i - (ends - 1) / 2) * gap;
      out.push(box(size[0] + 0.16, size[1] + 0.16, d + 0.08, frame, x, y - 0.08, 0));
      out.push(box(size[0], size[1], d + 0.14, glass, x, y, 0));
      if (on()) lit.push(box(size[0], size[1], d + 0.2, 0xffd089, x, y, 0));
    }
  }
  return out;
}

function roofTop(w: number, d: number, h: number, wall: number, floor: number): BufferGeometry[] {
  const t = 0.22;
  return [
    box(w - 0.1, 0.05, d - 0.1, floor, 0, h, 0),
    box(t, 0.4, d, wall, w / 2 - t / 2, h, 0),
    box(t, 0.4, d, wall, -w / 2 + t / 2, h, 0),
    box(w, 0.4, t, wall, 0, h, d / 2 - t / 2),
    box(w, 0.4, t, wall, 0, h, -d / 2 + t / 2),
  ];
}

function shop(wall: number, awning: number, trim: number): PlaceModel {
  const w = 7;
  const d = 9.4;
  const h = 5;
  const lit: BufferGeometry[] = [];
  const parts = [
    box(w, h, d, (_x, y) => (y < -1.2 ? trim : wall), 0, 0, 0),
    box(w + 0.16, 0.16, d + 0.16, 0xf2f3f5, 0, 2.55, 0),
    ...windows(w, d, [3.15], [0.85, 1.15], 1.75, 0x6d8fa6, 0xf2f3f5, lit, 7),
    ...roofTop(w, d, h, wall, 0x8b8f96),
    // Shop windows and the striped awning.
    box(0.1, 1.5, 3.4, 0x7fb0c0, w / 2 + 0.02, 0.45, -2.3),
    box(0.1, 1.5, 3.4, 0x7fb0c0, w / 2 + 0.02, 0.45, 2.3),
    box(0.12, 1.95, 0.9, 0x5b4632, w / 2 + 0.02, 0, 0),
    box(1.3, 0.75, 1.5, 0xc9ccd1, -1.6, h, -2.2),
    box(1, 0.5, 1, 0xb9bec4, 1.2, h, 2.4),
    tube(0.12, 0.12, 0.9, 6, 0x8b8f96, -2, h, 2.6),
  ];
  const stripes = 9;
  for (let i = 0; i < stripes; i++) {
    const z0 = -4.4 + (i * 8.8) / stripes;
    const z1 = -4.4 + ((i + 1) * 8.8) / stripes;
    parts.push(
      ...sheet(
        [
          [w / 2, 2.5, z0],
          [w / 2, 2.5, z1],
          [w / 2 + 1.1, 2, z1],
          [w / 2, 2.5, z0],
          [w / 2 + 1.1, 2, z1],
          [w / 2 + 1.1, 2, z0],
          [w / 2 + 1.1, 2, z0],
          [w / 2 + 1.1, 2, z1],
          [w / 2 + 1.1, 1.8, z1],
          [w / 2 + 1.1, 2, z0],
          [w / 2 + 1.1, 1.8, z1],
          [w / 2 + 1.1, 1.8, z0],
        ],
        i % 2 ? 0xf7f3ea : awning,
        0x8d8579,
      ),
    );
  }
  lit.push(
    box(0.04, 1.5, 3.4, 0xffe6b0, w / 2 + 0.09, 0.45, -2.3),
    box(0.04, 1.5, 3.4, 0xffe6b0, w / 2 + 0.09, 0.45, 2.3),
  );
  return model('shop', parts, lit);
}

function flats(wall: number, slab: number): PlaceModel {
  const w = 7.6;
  const d = 9;
  const h = 6.3;
  const lit: BufferGeometry[] = [];
  const parts = [
    box(w, h, d, wall, 0, 0, 0),
    ...windows(w, d, [0.8, 2.75, 4.7], [0.95, 1], 1.65, 0x587a94, 0xe6e2d8, lit, 23),
    ...[2.15, 4.1].map((y) => box(w + 0.2, 0.18, d + 0.2, slab, 0, y, 0)),
    // Balconies.
    ...[2.25, 4.2].flatMap((y) => [
      box(0.9, 0.12, 2.6, slab, w / 2 + 0.45, y, -2.4),
      box(0.06, 0.55, 2.6, 0x4a5160, w / 2 + 0.87, y + 0.1, -2.4),
    ]),
    ...roofTop(w, d, h, slab, 0x9a958a),
    // The water tank on its legs and the stairs' hut.
    ...[-0.5, 0.5].flatMap((x) =>
      [-0.5, 0.5].map((z) => box(0.12, 0.6, 0.12, 0x6b5a4a, -1.8 + x, h, 2.3 + z)),
    ),
    tube(0.75, 0.8, 1, 9, 0xb98f5d, -1.8, h + 0.6, 2.3),
    part(new ConeGeometry(0.9, 0.4, 9), 0x7a5b40, at(-1.8, h + 1.8, 2.3)),
    box(2, 1.1, 2, wall, 1, h, -2.2),
  ];
  return model('flats', parts, lit);
}

function office(glass: number): PlaceModel {
  const w = 8;
  const d = 10;
  const h = 6.6;
  const lit: BufferGeometry[] = [];
  const parts = [box(w - 0.5, h, d - 0.5, glass, 0, 0, 0)];
  for (let i = 0; i <= 4; i++)
    parts.push(box(w, 0.42, d, 0xe6e8ec, 0, i * 1.55 - (i ? 0.02 : 0), 0));
  for (const z of [-4.8, -2.4, 0, 2.4, 4.8])
    parts.push(box(0.2, h, 0.2, 0xe6e8ec, w / 2 - 0.12, 0, z));
  parts.push(...roofTop(w, d, h, 0xe6e8ec, 0x7d8a86), box(2.4, 0.9, 3, 0xb9bec4, -1.2, h, 1.8));
  parts.push(
    tube(0.05, 0.05, 1.6, 5, 0xff6b5e, 1.8, h, -3),
    box(3, 0.12, 2.2, 0x5d9a68, 1.4, h + 0.05, 2.4),
  );
  let n = 11;
  for (let floor = 0; floor < 4; floor++) {
    for (let i = 0; i < 4; i++) {
      n = (n * 73 + 41) % 101;
      if (n % 5 < 3)
        lit.push(
          box(
            0.04,
            1.05,
            2.1,
            n % 2 ? 0xfff0cc : 0xffd9a0,
            w / 2 - 0.22,
            floor * 1.55 + 0.44,
            -3.6 + i * 2.4,
          ),
        );
    }
    for (let i = 0; i < 3; i++) {
      n = (n * 73 + 41) % 101;
      if (n % 5 < 3)
        lit.push(box(2, 1.05, d - 0.44, 0xffe6b0, -2.5 + i * 2.5, floor * 1.55 + 0.44, 0));
    }
  }
  return model('office', parts, lit);
}

function cityTree(): PlaceModel {
  return model('city-tree', [
    box(1.3, 0.4, 1.3, 0xc9ccd1, 0, 0, 0),
    box(1.1, 0.06, 1.1, 0x6b4a33, 0, 0.38, 0),
    tube(0.09, 0.12, 1.3, 6, 0x9b6b43, 0, 0.4, 0),
    part(
      new IcosahedronGeometry(1.05, 1).scale(1, 0.95, 1),
      (_x, y, _z, f) => (y > 0.25 ? 0x74c5a4 : f % 2 ? 0x4aa08c : 0x3f9282),
      at(0, 2.55, 0),
    ),
  ]);
}

function streetLamp(): PlaceModel {
  const steel = 0x4a5160;
  return model(
    'street-lamp',
    [
      tube(0.16, 0.2, 0.35, 8, steel, 0, 0, 0),
      tube(0.06, 0.09, 4.7, 6, steel, 0, 0.3, 0),
      part(new BoxGeometry(1.1, 0.08, 0.1), steel, at(0.48, 5.08, 0).multiply(rz(0.22))),
      box(0.75, 0.12, 0.26, 0x6a7280, 1.15, 5.14, 0),
    ],
    [box(0.62, 0.07, 0.2, 0xffe6b0, 1.15, 5.08, 0)],
  );
}

function hydrant(): PlaceModel {
  const red = 0xe2503f;
  return model('hydrant', [
    tube(0.2, 0.24, 0.12, 8, red, 0, 0, 0),
    tube(0.15, 0.16, 0.55, 8, red, 0, 0.1, 0),
    part(new SphereGeometry(0.17, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0xf06a55, at(0, 0.65, 0)),
    part(
      new CylinderGeometry(0.07, 0.07, 0.5, 6),
      0xf2f3f5,
      at(0, 0.45, 0).multiply(rx(Math.PI / 2)),
    ),
  ]);
}

function bench(): PlaceModel {
  return model('bench', [
    ...[0, 0.17, 0.34].map((x) => box(0.13, 0.06, 1.9, 0xb98f5d, x - 0.1, 0.42, 0)),
    ...[0.62, 0.82].map((y) => box(0.05, 0.14, 1.9, 0xb98f5d, -0.24, y, 0)),
    box(0.55, 0.42, 0.08, 0x4a5160, 0, 0, 0.75),
    box(0.55, 0.42, 0.08, 0x4a5160, 0, 0, -0.75),
    box(0.06, 0.9, 0.08, 0x4a5160, -0.28, 0, 0.75),
    box(0.06, 0.9, 0.08, 0x4a5160, -0.28, 0, -0.75),
  ]);
}

function busStop(): PlaceModel {
  const steel = 0x4a5160;
  return model(
    'bus-stop',
    [
      box(1.5, 0.1, 3.8, 0xc9ccd1, 0, 0, 0),
      ...[-1.7, 1.7].flatMap((z) => [
        box(0.09, 2.3, 0.09, steel, -0.6, 0.1, z),
        box(0.09, 2.3, 0.09, steel, 0.55, 0.1, z),
      ]),
      box(1.6, 0.12, 4, 0xff7f6b, 0, 2.4, 0),
      box(0.05, 1.5, 3.3, 0x9fd0dc, -0.6, 0.6, 0),
      box(0.4, 0.08, 2.4, 0xb98f5d, -0.3, 0.5, 0.2),
      box(0.95, 1.7, 0.1, 0xf2f3f5, -0.1, 0.45, 1.75),
      box(0.75, 1.5, 0.12, (_x, y) => (y > 0.1 ? 0x4fb3bf : 0xffd54f), -0.1, 0.55, 1.75),
    ],
    [box(1.2, 0.03, 3.2, 0xfff0cc, 0, 2.36, 0), box(0.75, 1.5, 0.16, 0xffe6b0, -0.1, 0.55, 1.75)],
  );
}

function hedge(): PlaceModel {
  return model('hedge', [
    box(0.7, 0.18, 4, 0xc9ccd1, 0, 0, 0),
    box(
      0.55,
      0.62,
      3.85,
      (_x, y, _z, f) => (y > 0.2 ? 0x6fc0a0 : f % 2 ? 0x4aa08c : 0x3f9282),
      0,
      0.16,
      0,
    ),
  ]);
}

/** Posts and ropes along the beach. */
function ropeFence(): PlaceModel {
  return model('rope-fence', [
    ...[-1.9, 0, 1.9].map((z) => tube(0.07, 0.09, 0.95, 6, 0xb98f5d, 0, 0, z)),
    ...[0.45, 0.78].map((y) => box(0.05, 0.05, 3.9, 0xf2ead8, 0, y, 0)),
  ]);
}

/** Posts and two wires. */
function wireFence(): PlaceModel {
  return model('wire-fence', [
    ...[-1.9, 0, 1.9].map((z) => box(0.13, 1.1, 0.13, 0x8f6040, 0, 0, z)),
    ...[0.45, 0.85].map((y) => box(0.03, 0.03, 3.9, 0xb9bec4, 0, y, 0)),
  ]);
}

export interface PlaceModels {
  readonly coast: Record<'palm' | 'umbrella' | 'kiosk' | 'boat' | 'house' | 'fence', PlaceModel[]>;
  readonly desert: Record<'cactus' | 'low' | 'rock' | 'pump' | 'house' | 'fence', PlaceModel[]>;
  readonly city: Record<'block' | 'tree' | 'lamp' | 'small' | 'stop' | 'hedge', PlaceModel[]>;
}

export function placeModels(): PlaceModels {
  return {
    coast: {
      palm: [palm(0.9, 4.7, 0.2), palm(-0.6, 4.2, 0.9), palm(0.35, 3.6, 1.7)],
      umbrella: [
        umbrella(0xff6b5e, 0xf2f3f5, 0x4fb3bf),
        umbrella(0x36a3b5, 0xf2f3f5, 0xffb067),
        umbrella(0xffc94f, 0xff8f5e, 0xff6b5e),
      ],
      kiosk: [kiosk()],
      boat: [sailboat(0xf7f3ea, 0xff6b5e), sailboat(0xffc94f, 0x36a3b5)],
      house: [
        beachHouse(0x9fd3cc, 0xc8643f),
        beachHouse(0xf6e2b8, 0xb5583a),
        beachHouse(0xf3b7a4, 0xa84f38),
      ],
      fence: [ropeFence()],
    },
    desert: {
      cactus: [saguaro(true), saguaro(false)],
      low: [barrelCacti(), dryBush()],
      rock: [redRocks(true), redRocks(false)],
      pump: [windPump()],
      house: [adobe()],
      fence: [wireFence()],
    },
    city: {
      block: [
        shop(0xf0c9a2, 0xff6b5e, 0xc98f6a),
        flats(0xd9785a, 0xf2ead8),
        office(0x4f8fa8),
        shop(0x8fc7bd, 0xffc94f, 0x5e9a92),
        flats(0xe9c46a, 0xf7f3ea),
      ],
      tree: [cityTree()],
      lamp: [streetLamp()],
      small: [hydrant(), bench()],
      stop: [busStop()],
      hedge: [hedge()],
    },
  };
}
