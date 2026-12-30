/**
 * The coast's models (spec 042 FR-003), built in code for this game: palm trees, umbrellas, a
 * kiosk, sailing boats, beach houses, a rope fence and a dune bush. No text, sign or logo. Each
 * builder gives its variants, parametric where the prototype had copies.
 */
import { BoxGeometry, BufferAttribute, IcosahedronGeometry, type BufferGeometry } from 'three';
import { at, box, cone, gable, lit, model, part, rz, sheet, tube, type Paint } from './parts';

type Point = [number, number, number];

function palm(): BufferGeometry {
  const lean = 0.8;
  const height = 4.8;
  const turn = 0.3;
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
        new BoxGeometry(0.3 - 0.08 * t1, Math.hypot(dx, h) * 1.02, 0.3 - 0.08 * t1),
        'coast.trunk',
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
    const spine: [number, number][] = [
      [0.05, 0],
      [long * 0.38, lift],
      [long * 0.74, lift - 0.28],
      [long, lift - 0.95],
    ];
    const half = [0.12, 0.33, 0.27, 0.02];
    const place = (d: number, y: number, side: number): Point => [
      x + Math.cos(a) * d - Math.sin(a) * side,
      height + y,
      Math.sin(a) * d + Math.cos(a) * side,
    ];
    const light: Point[] = [];
    const dark: Point[] = [];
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
    parts.push(
      ...sheet(light, 'coast.palmLeaf', 'coast.palmShade'),
      ...sheet(dark, 'coast.palmShade', 'coast.palmShade'),
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = turn + i * 2.1;
    parts.push(
      part(
        new IcosahedronGeometry(0.13, 0),
        'coast.trunk',
        at(x + Math.cos(a) * 0.17, height - 0.14, Math.sin(a) * 0.17),
      ),
    );
  }
  return model(parts);
}

function umbrella(a: Paint, b: Paint, towel: Paint): BufferGeometry {
  const stripes = (_x: number, _y: number, _z: number, face: number): Paint =>
    Math.floor(face / 2) % 2 ? a : b;
  return model([
    tube(0.035, 0.035, 2.2, 5, 'paper', 0, 0, 0),
    cone(1, 0.5, 8, stripes, 0, 2.2, 0),
    tube(0.97, 0.97, 0.02, 8, 'steel', 0, 1.94, 0),
    box(
      0.7,
      0.05,
      1.5,
      (_x, _y, z) => (Math.floor((z + 5) * 3.2) % 2 ? towel : 'paper'),
      0.55,
      0,
      0.3,
    ),
    box(0.35, 0.3, 0.45, a, -0.55, 0, -0.35),
  ]);
}

function kiosk(): BufferGeometry {
  const straw = (_x: number, _y: number, _z: number, face: number): Paint =>
    face % 3 ? 'coast.straw' : 'coast.wetSand';
  return model([
    tube(1.05, 1.05, 1, 8, (_x, y) => (y > 0 ? 'paper' : 'coast.shallowSea'), 0, 0, 0),
    tube(1.15, 1.15, 0.1, 8, 'coast.trunk', 0, 1, 0),
    ...[0, 1, 2, 3].map((i) =>
      tube(
        0.05,
        0.05,
        2.2,
        5,
        'coast.trunk',
        Math.cos(i * 1.571 + 0.785),
        0,
        Math.sin(i * 1.571 + 0.785),
      ),
    ),
    cone(1.2, 0.75, 10, straw, 0, 2.55, 0),
    cone(0.8, 0.75, 10, straw, 0, 3.0, 0),
  ]);
}

function sailboat(sail: Paint, stripe: Paint): BufferGeometry {
  // Two rows of faces, so the stripe along the waterline is a straight band.
  const hull = new BoxGeometry(1.5, 0.7, 4.6, 1, 2, 4);
  const p = hull.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) / 2.3;
    const narrow = z > 0 ? 1 - 0.92 * z * z : 1 - 0.25 * z * z;
    const low = p.getY(i) < 0 ? 0.72 : 1;
    p.setX(i, p.getX(i) * narrow * low);
    if (p.getY(i) > 0 && z > 0.9) p.setY(i, p.getY(i) + 0.18);
  }
  return model([
    part(hull, (_x, y) => (y > 0 ? 'paper' : y > -0.3 ? stripe : 'steel'), at(0, 0.35, 0)),
    box(1, 0.1, 2.6, 'coast.straw', 0, 0.7, -0.4),
    tube(0.05, 0.06, 5.2, 5, 'coast.trunk', 0, 0.6, 0.5),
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
      'paper',
      'steel',
    ),
  ]);
}

function beachHouse(): BufferGeometry {
  return model([
    ...[-2.2, 2.2].flatMap((x) =>
      [-2.6, 0, 2.6].map((z) => box(0.2, 0.8, 0.2, 'coast.trunk', x, 0, z)),
    ),
    box(6.0, 0.16, 6.4, 'coast.straw', 0.5, 0.72, 0),
    box(5, 2.2, 6, 'glow', 0, 0.88, 0),
    gable(6, 1.7, 6.9, 'coast.roofTile', 0, 3.05, 0),
    box(0.08, 1.7, 0.95, 'paper', 2.52, 0.88, 0),
    ...[-1.7, 1.7].flatMap((z) => [
      box(0.08, 0.95, 0.95, 'paper', 2.5, 1.43, z),
      ...lit(box(0.09, 0.75, 0.75, 'mountainDay', 2.52, 1.53, z)),
    ]),
    box(0.08, 0.08, 6.4, 'paper', 3.45, 1.5, 0),
    ...[-3.1, -1.6, 0, 1.6, 3.1].map((z) => box(0.08, 0.7, 0.08, 'paper', 3.45, 0.88, z)),
  ]);
}

function ropeFence(): BufferGeometry {
  return model([
    ...[-1.9, 0, 1.9].map((z) => tube(0.06, 0.07, 0.9, 5, 'coast.trunk', 0, 0, z)),
    box(0.04, 0.04, 4, 'coast.straw', 0, 0.75, 0),
    box(0.04, 0.04, 4, 'coast.straw', 0, 0.42, 0),
  ]);
}

function duneBush(): BufferGeometry {
  return model([
    part(new IcosahedronGeometry(0.6, 0), 'coast.palmShade', at(0, 0.45, 0)),
    part(new IcosahedronGeometry(0.45, 0), 'coast.palmLeaf', at(0.45, 0.35, 0.3)),
    part(new IcosahedronGeometry(0.4, 0), 'coast.palmLeaf', at(-0.4, 0.3, -0.35)),
  ]);
}

/** The coast's builders by manifest builder name: each gives its variants. */
export const COAST_BUILDERS = {
  // One palm and one house: a model more each would take a change of place over FR-008's 12 draw
  // calls; the palms differ by their size and by standing at any turn (`turnOf`).
  'coast.palm': () => [palm()],
  'coast.umbrella': () => [
    umbrella('player1', 'paper', 'player2'),
    umbrella('player2', 'player3', 'player8'),
  ],
  'coast.kiosk': () => [kiosk()],
  'coast.boat': () => [sailboat('paper', 'player2'), sailboat('amber', 'dusk')],
  'coast.beachHouse': () => [beachHouse()],
  'coast.ropeFence': () => [ropeFence()],
  'coast.duneBush': () => [duneBush()],
} as const satisfies Record<string, () => BufferGeometry[]>;
