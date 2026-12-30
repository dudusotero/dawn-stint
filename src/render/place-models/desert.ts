/**
 * The desert's models (spec 042 FR-003), built in code for this game after the prototype #170:
 * saguaros, barrel cacti, red rocks and rock towers, a dry bush, a wind pump, an adobe house and a
 * wire fence. No text, sign or logo. Each is built to `PLACE_SIZES`' proportions (x across the
 * road, the road on +x, z along it).
 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { at, box, lit, model, part, rx, ry, rz, tube, type Paint } from './parts';

const rib = (_x: number, _y: number, _z: number, face: number): Paint =>
  Math.floor(face / 2) % 2 ? 'desert.cactus' : 'desert.cactusDark';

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

/** One saguaro with three arms a third of a turn apart, so it stands at any turn (`turnOf`). */
function saguaro(): BufferGeometry {
  const arm = (angle: number, y: number, h: number): BufferGeometry[] => {
    const turn = ry(angle);
    return [
      part(
        new CylinderGeometry(0.19, 0.19, 0.62, 8),
        'desert.cactusDark',
        turn
          .clone()
          .multiply(at(0.42, y, 0))
          .multiply(rz(Math.PI / 2)),
      ),
      part(
        new IcosahedronGeometry(0.21, 1),
        'desert.cactusDark',
        turn.clone().multiply(at(0.72, y, 0)),
      ),
      ...limb(0.2, h, 0.72, y, 0).map((g) => g.applyMatrix4(turn)),
    ];
  };
  return model([
    ...limb(0.32, 3.1, 0, 0, 0),
    ...arm(0, 1.25, 1.15),
    ...arm((Math.PI * 2) / 3, 1.75, 0.8),
    ...arm((Math.PI * 4) / 3, 1.5, 0.6),
    part(new ConeGeometry(0.1, 0.16, 5), 'player8', at(0, 3.45, 0)),
  ]);
}

function barrelCacti(): BufferGeometry {
  const ball = (r: number, x: number, z: number, flower: Paint): BufferGeometry[] => [
    part(new SphereGeometry(r, 10, 5).scale(1, 0.95, 1), rib, at(x, r * 0.8, z)),
    part(new ConeGeometry(r * 0.3, r * 0.35, 5), flower, at(x, r * 1.85, z)),
  ];
  return model([
    ...ball(0.55, 0, 0, 'player8'),
    ...ball(0.38, 0.75, 0.35, 'player3'),
    ...ball(0.3, -0.2, 0.78, 'player8'),
    part(new IcosahedronGeometry(0.2, 0), 'desert.redRock', at(-0.7, 0.1, -0.2)),
  ]);
}

/** Layers of red rock: low and wide, or a tower of six (`tall`). */
function redRocks(tall: boolean): BufferGeometry {
  const strata: Paint[] = [
    'desert.redRockDark',
    'desert.redRock',
    'desert.redRockLight',
    'desert.redRock',
    'desert.adobeLight',
  ];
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
  parts.push(part(new IcosahedronGeometry(0.42, 0), 'desert.redRock', at(1.1, 0.25, 0.6)));
  parts.push(part(new IcosahedronGeometry(0.28, 0), 'desert.redRockLight', at(-1.05, 0.16, -0.7)));
  return model(parts);
}

function dryBush(): BufferGeometry {
  const parts: BufferGeometry[] = [
    part(new IcosahedronGeometry(0.42, 0).scale(1, 0.7, 1), 'desert.dryBush', at(0, 0.3, 0)),
  ];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698;
    const tilt = 0.75 + (i % 3) * 0.2;
    parts.push(
      part(
        new ConeGeometry(0.09, 0.95, 4),
        i % 2 ? 'desert.dryBush' : 'desert.dryBushDark',
        at(Math.cos(a) * 0.4, 0.42, Math.sin(a) * 0.4)
          .multiply(ry(-a))
          .multiply(rz(-tilt)),
      ),
    );
  }
  return model(parts);
}

/** A wind pump: a wooden tower, the wheel facing the road with its tail behind, and a trough. */
function windPump(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const h = 4.5;
  for (const x of [-0.95, 0.95]) {
    for (const z of [-0.95, 0.95]) {
      parts.push(
        part(
          new BoxGeometry(0.1, h * 1.02, 0.1),
          'desert.wood',
          at(x * 0.6, h / 2, z * 0.6)
            .multiply(rz(x * 0.16))
            .multiply(rx(-z * 0.16)),
        ),
      );
    }
  }
  for (const [y, w] of [
    [1.1, 1.62],
    [2.4, 1.15],
    [3.5, 0.74],
  ] as const) {
    parts.push(
      box(w, 0.07, 0.07, 'desert.wood', 0, y, w / 2),
      box(w, 0.07, 0.07, 'desert.wood', 0, y, -w / 2),
      box(0.07, 0.07, w, 'desert.wood', w / 2, y, 0),
      box(0.07, 0.07, w, 'desert.wood', -w / 2, y, 0),
    );
  }
  parts.push(box(0.5, 0.1, 0.5, 'desert.wood', 0, 4.45, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    parts.push(
      part(
        new BoxGeometry(0.05, 0.62, 0.24),
        i % 2 ? 'steel' : 'paper',
        at(0.45, 4.95 + Math.cos(a) * 0.56, Math.sin(a) * 0.56)
          .multiply(rx(a))
          .multiply(ry(0.45)),
      ),
    );
  }
  parts.push(
    part(
      new CylinderGeometry(0.12, 0.12, 0.4, 6),
      'desert.redRock',
      at(0.35, 4.95, 0).multiply(rz(Math.PI / 2)),
    ),
    box(1.1, 0.06, 0.06, 'steel', -0.4, 4.92, 0),
    box(0.55, 0.5, 0.05, 'desert.redRock', -1.05, 4.7, 0),
    tube(0.62, 0.62, 0.5, 9, (_x, y) => (y > 0.2 ? 'player2' : 'steel'), 1.35, 0, 0.6),
  );
  return model(parts);
}

/** An adobe house, its door and windows facing the road; the windows light up at night. */
function adobe(): BufferGeometry {
  return model([
    box(5.4, 2.6, 7.4, 'desert.adobe', 0, 0, 0),
    box(3.6, 1.9, 4, 'desert.adobeLight', -0.6, 2.6, -1.2),
    box(5.6, 0.22, 7.6, 'desert.adobeDark', 0, 2.5, 0),
    box(3.8, 0.2, 4.2, 'desert.adobeDark', -0.6, 4.4, -1.2),
    ...[-3, -2, -1, 0, 1, 2, 3].map((z) => box(0.5, 0.16, 0.16, 'desert.wood', 2.85, 2.2, z)),
    box(0.1, 1.8, 0.95, 'player2', 2.72, 0, 0.6),
    box(0.1, 0.8, 0.8, 'desert.wood', 2.72, 1, -1.9),
    box(0.1, 0.8, 0.8, 'desert.wood', 2.72, 1, 2.6),
    box(0.1, 0.7, 0.7, 'desert.wood', 1.22, 3.1, -1.2),
    ...lit(
      box(0.05, 0.7, 0.7, 'mountainNight', 2.79, 1.05, -1.9),
      box(0.05, 0.7, 0.7, 'mountainNight', 2.79, 1.05, 2.6),
      box(0.05, 0.6, 0.6, 'mountainNight', 1.29, 3.15, -1.2),
    ),
    part(new CylinderGeometry(0.3, 0.2, 0.6, 7), 'desert.redRockDark', at(3.1, 0.3, -0.5)),
  ]);
}

/** Posts and two wires. */
function wireFence(): BufferGeometry {
  return model([
    ...[-1.9, 0, 1.9].map((z) => box(0.13, 1.1, 0.13, 'desert.wood', 0, 0, z)),
    ...[0.45, 0.85].map((y) => box(0.03, 0.03, 3.9, 'steel', 0, y, 0)),
  ]);
}

/**
 * The desert's builders by manifest builder name, one model each (FR-008's draw calls: the desert
 * keeps to eight models and the countryside's pole).
 */
export const DESERT_BUILDERS = {
  'desert.saguaro': () => [saguaro()],
  'desert.barrelCactus': () => [barrelCacti()],
  'desert.dryBush': () => [dryBush()],
  'desert.windPump': () => [windPump()],
  'desert.redRock': () => [redRocks(false)],
  'desert.rockTower': () => [redRocks(true)],
  'desert.adobe': () => [adobe()],
  'desert.wireFence': () => [wireFence()],
} as const satisfies Record<string, () => BufferGeometry[]>;
