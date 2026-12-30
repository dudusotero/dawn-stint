/** Prototype: the beach and the sea on the road's right, and the city's pavements, following the road. */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  Mesh,
  MeshLambertMaterial,
} from 'three';
import type { CentreLineSamples } from '../core/road-path';
import { placeAt, shareOf } from '../core/places';
import { ROAD_LAYOUT } from '../core/road';
import { applyBend, type BendUniforms } from './bend';
import { shoreAt } from './place-scenery';
import { ROAD_ROWS } from './road-window';
import type { Rgb } from './day-sky';

interface Column {
  /** From the shore: positive toward the sea; `inner` columns stand at the beach's inner edge. */
  readonly at: number | 'inner';
  readonly colour: number;
}

const SAND: readonly Column[] = [
  { at: 'inner', colour: 0xe3c78e },
  { at: -3.2, colour: 0xead3a0 },
  { at: -1.2, colour: 0xe0c48c },
  { at: -1.2, colour: 0xc7a873 },
  { at: 0.4, colour: 0xb9986a },
];
const SEA: readonly Column[] = [
  { at: -0.15, colour: 0xf4fbfa },
  { at: 0.4, colour: 0xf4fbfa },
  { at: 0.4, colour: 0x7fd6cf },
  { at: 2.2, colour: 0x4fc0c4 },
  { at: 2.2, colour: 0xd6f3ef },
  { at: 2.6, colour: 0xd6f3ef },
  { at: 2.6, colour: 0x45b4bf },
  { at: 6.5, colour: 0x2f95b4 },
  { at: 10, colour: 0x2a86ac },
  { at: 14, colour: 0x2476a3 },
  { at: 19, colour: 0x2270a0 },
  { at: 24, colour: 0x216a9b },
  { at: 30, colour: 0x1f6596 },
  { at: 36, colour: 0x1e6293 },
  { at: 42, colour: 0x1d5f90 },
  { at: 50, colour: 0x1c5d8d },
  { at: 58, colour: 0x1c5b8b },
  { at: 66, colour: 0x1c5a8a },
  { at: 74, colour: 0x1c5a8a },
  { at: 82, colour: 0x1c5a8a },
  { at: 90, colour: 0x1c5a8a },
  { at: 100, colour: 0x1c5a8a },
];

function ribbon(columns: number, colours: (c: number) => number): BufferGeometry {
  const n = ROAD_ROWS * columns;
  const positions = new Float32Array(n * 3);
  const normals = new Float32Array(n * 3);
  const paint = new Float32Array(n * 3);
  const colour = new Color();
  const index: number[] = [];
  for (let r = 0; r < ROAD_ROWS; r++) {
    for (let c = 0; c < columns; c++) {
      const v = r * columns + c;
      normals[v * 3 + 1] = 1;
      colour.set(colours(c));
      paint.set([colour.r, colour.g, colour.b], v * 3);
      if (r + 1 < ROAD_ROWS && c + 1 < columns) {
        const a = v;
        const b = v + columns;
        // Columns go to the right (−x), so the faces wind the other way round from the road's.
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const g = new BufferGeometry();
  const position = new BufferAttribute(positions, 3);
  position.setUsage(DynamicDrawUsage);
  g.setAttribute('position', position);
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('color', new BufferAttribute(paint, 3));
  g.setIndex(index);
  return g;
}

export interface CoastMesh {
  readonly group: Group;
  update(seed: number, samples: CentreLineSamples, anchor: number, tick: number, sky: Rgb): void;
}

export function createCoastMesh(uniforms: BendUniforms): CoastMesh {
  const group = new Group();
  const make = (name: string, geometry: BufferGeometry, offset: number, snow: number): Mesh => {
    const material = new MeshLambertMaterial({ vertexColors: true });
    material.polygonOffset = true;
    material.polygonOffsetFactor = offset;
    material.polygonOffsetUnits = offset;
    applyBend(material, uniforms, { snow: { tint: 0xf2f5fa, mix: snow } });
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const sand = make(
    'beach',
    ribbon(SAND.length, (c) => SAND[c]!.colour),
    -0.5,
    0.85,
  );
  const sea = make(
    'sea',
    ribbon(SEA.length, (c) => SEA[c]!.colour),
    -1,
    0,
  );
  const walks = [1, -1].map((side) => {
    const g = ribbon(5, (c) => (c < 2 ? 0x8f939b : 0xb7bac0));
    if (side > 0) {
      const index = g.getIndex()!;
      const a = index.array as Uint16Array | Uint32Array;
      for (let i = 0; i < a.length; i += 3) {
        const k = a[i + 1]!;
        a[i + 1] = a[i + 2]!;
        a[i + 2] = k;
      }
    }
    return { side, mesh: make(`pavement-${side}`, g, -0.4, 0.85) };
  });
  const seaMaterial = sea.material as MeshLambertMaterial;
  const outer = ROAD_LAYOUT.barrierOffset + 0.3;

  function update(
    seed: number,
    samples: CentreLineSamples,
    anchor: number,
    tick: number,
    sky: Rgb,
  ): void {
    let anyCoast = false;
    let anyCity = false;
    const sandArray = (sand.geometry.getAttribute('position') as BufferAttribute)
      .array as Float32Array;
    const seaArray = (sea.geometry.getAttribute('position') as BufferAttribute)
      .array as Float32Array;
    for (let r = 0; r < ROAD_ROWS; r++) {
      const s = samples.s[r]! + 0;
      const place = placeAt(seed, s);
      if (shareOf(place, 'coast') > 0) anyCoast = true;
      const city = shareOf(place, 'city');
      if (city > 0) anyCity = true;
      const shore = shoreAt(seed, ROAD_LAYOUT, s);
      const wash = 0.45 * Math.sin(tick / 26 + s / 9) + 0.25 * Math.sin(tick / 17 + s / 23);
      const x = samples.x[r]!;
      const z = samples.z[r]!;
      const sin = samples.sin[r]!;
      const cos = samples.cos[r]!;
      const put = (array: Float32Array, v: number, d: number, y: number): void => {
        array[v * 3] = x + d * cos;
        array[v * 3 + 1] = y;
        array[v * 3 + 2] = z - d * sin;
      };
      const inner = Math.max(outer - 0.3, shore - 13);
      SAND.forEach((c, k) =>
        put(
          sandArray,
          r * SAND.length + k,
          -(c.at === 'inner' ? inner : shore + c.at + (c.at > 0 ? 0.7 : 0)),
          0.012,
        ),
      );
      SEA.forEach((c, k) => {
        const a = c.at as number;
        put(
          seaArray,
          r * SEA.length + k,
          -(shore + a + (a < 3 ? wash * (a < 1 ? 1 : 1.5) : 0)),
          0.016,
        );
      });
      for (const { side, mesh } of walks) {
        const array = (mesh.geometry.getAttribute('position') as BufferAttribute)
          .array as Float32Array;
        const w = 3.5 * Math.min(1, city * 1.6);
        [0, 0.25, 0.25, 1.9, 3.5].forEach((d, k) =>
          put(array, r * 5 + k, side * (outer - 0.1 + Math.min(d, w)), 0.014),
        );
      }
    }
    sand.visible = sea.visible = anyCoast;
    for (const g of [sand.geometry, sea.geometry]) g.getAttribute('position').needsUpdate = true;
    for (const { mesh } of walks) {
      mesh.visible = anyCity;
      mesh.geometry.getAttribute('position').needsUpdate = true;
    }
    // The water takes some of the sky's colour.
    seaMaterial.emissive.setRGB(sky.r * 0.13, sky.g * 0.13, sky.b * 0.13, 'srgb');
    void anchor;
  }
  return { group, update };
}
