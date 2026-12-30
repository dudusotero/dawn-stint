/**
 * The city's models (spec 042 FR-003), built in code for this game after the prototype #170: the
 * blocks (a shop with its striped awning, flats with balconies and a water tank, an office), a small
 * square with trees, a planted tree, a street lamp, a bus stop, a bench and a hedge. No text, sign
 * or logo. The blocks keep to 6 m by lower floors (the owner's decision); their walls are painted
 * `paper` and marked (`walls`), so each block takes its own colour from the landscape's
 * `instanceColor`; the windows marked `lit` glow at night. x is across the road (the road on +x), z
 * along it.
 */
import { BoxGeometry, ConeGeometry, IcosahedronGeometry, type BufferGeometry } from 'three';
import { at, box, lit, model, part, rz, sheet, tube, walls, type Paint } from './parts';

/** A fixed sequence deciding which windows are lit, as the prototype's. */
function lighting(salt: number): () => boolean {
  let n = salt;
  return () => {
    n = (n * 73 + 41) % 101;
    return n % 5 < 3;
  };
}

/** A block's windows on the side facing the road and on its two ends; about three in five glow. */
function windows(
  w: number,
  d: number,
  rows: readonly number[],
  size: readonly [number, number],
  gap: number,
  salt: number,
): BufferGeometry[] {
  const on = lighting(salt);
  const out: BufferGeometry[] = [];
  const pane = (g: BufferGeometry): BufferGeometry[] => (on() ? lit(g) : [g]);
  for (const y of rows) {
    const count = Math.floor((d - 0.8) / gap);
    for (let i = 0; i < count; i++) {
      const z = (i - (count - 1) / 2) * gap;
      out.push(box(0.08, size[1] + 0.16, size[0] + 0.16, 'paper', w / 2, y - 0.08, z));
      out.push(...pane(box(0.1, size[1], size[0], 'city.glass', w / 2 + 0.02, y, z)));
    }
    const ends = Math.floor((w - 0.8) / gap);
    for (let i = 0; i < ends; i++) {
      const x = (i - (ends - 1) / 2) * gap;
      out.push(box(size[0] + 0.16, size[1] + 0.16, d + 0.08, 'paper', x, y - 0.08, 0));
      out.push(...pane(box(size[0], size[1], d + 0.14, 'city.glass', x, y, 0)));
    }
  }
  return out;
}

/** A flat roof with its low parapet. */
function roofTop(w: number, d: number, h: number, wall: boolean): BufferGeometry[] {
  const t = 0.22;
  const rim = [
    box(t, 0.4, d, 'paper', w / 2 - t / 2, h, 0),
    box(t, 0.4, d, 'paper', -w / 2 + t / 2, h, 0),
    box(w, 0.4, t, 'paper', 0, h, d / 2 - t / 2),
    box(w, 0.4, t, 'paper', 0, h, -d / 2 + t / 2),
  ];
  return [box(w - 0.1, 0.05, d - 0.1, 'city.roof', 0, h, 0), ...(wall ? walls(...rim) : rim)];
}

/** Two floors over a shop front with a striped awning. */
function shop(): BufferGeometry {
  const w = 7;
  const d = 9.4;
  const h = 5;
  const parts = [
    ...walls(box(w, h - 1.3, d, 'paper', 0, 1.3, 0)),
    box(w, 1.3, d, 'city.kerb', 0, 0, 0),
    box(w + 0.16, 0.16, d + 0.16, 'paper', 0, 2.55, 0),
    ...windows(w, d, [3.15], [0.85, 1.15], 1.75, 7),
    ...roofTop(w, d, h, true),
    ...lit(
      box(0.1, 1.5, 3.4, 'city.glass', w / 2 + 0.02, 0.45, -2.3),
      box(0.1, 1.5, 3.4, 'city.glass', w / 2 + 0.02, 0.45, 2.3),
    ),
    box(0.12, 1.95, 0.9, 'desert.wood', w / 2 + 0.02, 0, 0),
    box(1.3, 0.6, 1.5, 'steel', -1.6, h, -2.2),
    box(1, 0.5, 1, 'steel', 1.2, h, 2.4),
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
        i % 2 ? 'paper' : 'player1',
        'city.roof',
      ),
    );
  }
  return model(parts);
}

/** Two floors of flats with balconies, a water tank on its legs and the stairs' hut. */
function flats(): BufferGeometry {
  const w = 7.6;
  const d = 9;
  const h = 4.1;
  return model([
    ...walls(box(w, h, d, 'paper', 0, 0, 0), box(2, 1.1, 2, 'paper', 1, h, -2.2)),
    ...windows(w, d, [0.8, 2.75], [0.95, 1], 1.65, 23),
    box(w + 0.2, 0.18, d + 0.2, 'paper', 0, 2.15, 0),
    box(0.9, 0.12, 2.6, 'paper', w / 2 + 0.45, 2.25, -2.4),
    box(0.06, 0.55, 2.6, 'city.post', w / 2 + 0.87, 2.35, -2.4),
    ...roofTop(w, d, h, false),
    ...[-0.5, 0.5].flatMap((x) =>
      [-0.5, 0.5].map((z) => box(0.12, 0.6, 0.12, 'desert.wood', -1.8 + x, h, 2.3 + z)),
    ),
    tube(0.75, 0.8, 1, 9, 'coast.straw', -1.8, h + 0.6, 2.3),
    part(new ConeGeometry(0.9, 0.4, 9), 'desert.wood', at(-1.8, h + 1.8, 2.3)),
  ]);
}

/** Three floors of glass between white slabs, with a roof box, an antenna and a roof garden. */
function office(): BufferGeometry {
  const w = 8;
  const d = 10;
  const floor = 1.55;
  // The roof lies on the top slab, not inside it.
  const h = floor * 3 + 0.4;
  const parts = [box(w - 0.5, h, d - 0.5, 'city.glass', 0, 0, 0)];
  for (let i = 0; i <= 3; i++)
    parts.push(box(w, 0.42, d, 'paper', 0, i * floor - (i ? 0.02 : 0), 0));
  for (const z of [-4.8, -2.4, 0, 2.4, 4.8])
    parts.push(box(0.2, h, 0.2, 'paper', w / 2 - 0.12, 0, z));
  parts.push(
    ...roofTop(w, d, h, false),
    box(2.4, 0.9, 3, 'steel', -1.2, h, 1.8),
    tube(0.05, 0.05, 0.9, 5, 'player1', 1.8, h, -3),
    box(3, 0.12, 2.2, 'city.leafDark', 1.4, h + 0.05, 2.4),
  );
  const on = lighting(11);
  for (let f = 0; f < 3; f++) {
    for (let i = 0; i < 4; i++) {
      if (on()) {
        parts.push(
          ...lit(
            box(0.04, 1.05, 2.1, 'city.glass', w / 2 - 0.22, f * floor + 0.44, -3.6 + i * 2.4),
          ),
        );
      }
    }
    for (let i = 0; i < 3; i++) {
      if (on()) {
        parts.push(
          ...lit(box(2, 1.05, d - 0.44, 'city.glass', -2.5 + i * 2.5, f * floor + 0.44, 0)),
        );
      }
    }
  }
  return model(parts);
}

/** A crown of leaves, lighter on top. */
function crown(radius: number, x: number, y: number, z: number): BufferGeometry {
  return part(
    new IcosahedronGeometry(radius, 1).scale(1, 0.95, 1),
    (_x, cy, _z, f): Paint =>
      cy > 0.25 ? 'city.leaf' : f % 2 ? 'coast.palmShade' : 'city.leafDark',
    at(x, y, z),
  );
}

/** A tree in its planter on the pavement. */
function treeParts(x: number, z: number): BufferGeometry[] {
  return [
    box(1.3, 0.4, 1.3, 'city.pavement', x, 0, z),
    box(1.1, 0.06, 1.1, 'coast.trunk', x, 0.38, z),
    tube(0.09, 0.12, 1.3, 6, 'coast.trunk', x, 0.4, z),
    crown(1.05, x, 2.55, z),
  ];
}

/** A bench: three slats, a back and two frames. */
function benchParts(x: number, z: number): BufferGeometry[] {
  return [
    ...[0, 0.17, 0.34].map((dx) => box(0.13, 0.06, 1.9, 'coast.straw', x + dx - 0.1, 0.42, z)),
    ...[0.62, 0.82].map((y) => box(0.05, 0.14, 1.9, 'coast.straw', x - 0.24, y, z)),
    box(0.55, 0.42, 0.08, 'city.post', x, 0, z + 0.75),
    box(0.55, 0.42, 0.08, 'city.post', x, 0, z - 0.75),
    box(0.06, 0.9, 0.08, 'city.post', x - 0.28, 0, z + 0.75),
    box(0.06, 0.9, 0.08, 'city.post', x - 0.28, 0, z - 0.75),
  ];
}

/** A small paved square with trees, low hedges and benches, standing in for a block. */
function square(): BufferGeometry {
  const w = 8;
  const d = 9.5;
  const hedge = (x: number, z: number, along: number, across: number): BufferGeometry =>
    box(across, 0.6, along, 'city.leafDark', x, 0.15, z);
  return model([
    box(w, 0.15, d, 'city.pavement', 0, 0, 0),
    box(w - 2.4, 0.03, d - 2.4, 'city.kerb', 0, 0.15, 0),
    hedge(-w / 2 + 0.35, 0, d - 0.4, 0.6),
    hedge(0, d / 2 - 0.35, 0.6, w - 1.6),
    hedge(0, -d / 2 + 0.35, 0.6, w - 1.6),
    ...treeParts(-2, -2.6),
    ...treeParts(-2, 2.6),
    ...treeParts(1.6, 0),
    ...benchParts(3.2, -2.8),
    ...benchParts(3.2, 2.8),
  ]);
}

function cityTree(): BufferGeometry {
  return model(treeParts(0, 0));
}

/** A street lamp at the kerb, its head over the road's side; the lamp glows at night. */
function streetLamp(): BufferGeometry {
  return model([
    tube(0.16, 0.2, 0.35, 8, 'city.post', 0, 0, 0),
    tube(0.06, 0.09, 4.7, 6, 'city.post', 0, 0.3, 0),
    part(new BoxGeometry(0.75, 0.08, 0.1), 'city.post', at(0.3, 5.08, 0).multiply(rz(0.22))),
    box(0.55, 0.12, 0.26, 'city.post', 0.72, 5.14, 0),
    ...lit(box(0.46, 0.07, 0.2, 'paper', 0.72, 5.08, 0)),
  ]);
}

/** A bus shelter: a roof on four posts, a glass back, a seat and a blank panel. */
function busStop(): BufferGeometry {
  return model([
    box(1.5, 0.1, 3.8, 'city.pavement', 0, 0, 0),
    ...[-1.7, 1.7].flatMap((z) => [
      box(0.09, 2.3, 0.09, 'city.post', -0.6, 0.1, z),
      box(0.09, 2.3, 0.09, 'city.post', 0.55, 0.1, z),
    ]),
    box(1.6, 0.12, 4, 'player1', 0, 2.4, 0),
    box(0.05, 1.5, 3.3, 'player2', -0.6, 0.6, 0),
    box(0.4, 0.08, 2.4, 'coast.straw', -0.3, 0.5, 0.2),
    box(0.95, 1.7, 0.1, 'paper', -0.1, 0.45, 1.75),
    ...lit(box(0.75, 1.5, 0.12, 'player3', -0.1, 0.55, 1.75)),
  ]);
}

function bench(): BufferGeometry {
  return model(benchParts(0, 0));
}

function hedge(): BufferGeometry {
  return model([
    box(0.7, 0.18, 4, 'city.pavement', 0, 0, 0),
    box(
      0.55,
      0.62,
      3.85,
      (_x, y, _z, f): Paint =>
        y > 0.2 ? 'city.leaf' : f % 2 ? 'coast.palmShade' : 'city.leafDark',
      0,
      0.16,
      0,
    ),
  ]);
}

/** The city's builders by manifest builder name, one model each (FR-008's draw calls). */
export const CITY_BUILDERS = {
  'city.shop': () => [shop()],
  'city.flats': () => [flats()],
  'city.office': () => [office()],
  'city.square': () => [square()],
  'city.cityTree': () => [cityTree()],
  'city.streetLamp': () => [streetLamp()],
  'city.busStop': () => [busStop()],
  'city.bench': () => [bench()],
  'city.hedge': () => [hedge()],
} as const satisfies Record<string, () => BufferGeometry[]>;
