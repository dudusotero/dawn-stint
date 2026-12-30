/**
 * The coast's shore as drawn (spec 042 FR-002, FR-003, FR-005): two ribbons on the right of the
 * road over the road's window, following its curves, their columns placed from the core's
 * waterline (`shoreOffset`), so the sea comes in from the right as the coast's share grows and goes
 * out the same way. The beach ribbon (the wet sand and the foam) whitens in the snow; the sea
 * ribbon keeps its colours. The foam moves back and forth with the drawn tick and stands still with
 * Reduce effects. Both meshes are made at load and drawn on the first frame, then hidden while no
 * coast is in the window (no geometry or program is created later). Presentation only.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  Mesh,
  MeshLambertMaterial,
} from 'three';
import { swatch, type PlaceSwatchName } from '../assets/palette';
import { shoreOffset, type PlaceSource } from '../core/place-scenery';
import { ROAD_LAYOUT } from '../core/road';
import type { CentreLineSamples } from '../core/road-path';
import { applyBend, type BendUniforms } from './bend';
import { LANDSCAPE_SNOW } from './landscape-fit';
import { foamShift } from './place-look';
import { ROAD_ROWS } from './road-window';

/** A column: its distance from the waterline (positive toward the sea) and its colour. */
interface Column {
  readonly at: number;
  readonly colour: PlaceSwatchName;
  /** Moves with the foam. */
  readonly foam?: boolean;
}

const BEACH: readonly Column[] = [
  { at: -3, colour: 'coast.sand' },
  { at: -0.9, colour: 'coast.wetSand' },
  { at: -0.15, colour: 'coast.wetSand', foam: true },
  { at: -0.1, colour: 'coast.foam', foam: true },
  { at: 0.45, colour: 'coast.foam', foam: true },
];
const SEA: readonly Column[] = [
  { at: 0.4, colour: 'coast.shallowSea', foam: true },
  { at: 3, colour: 'coast.sea' },
  // Columns every 6 m out to 90 m, so the bent sea follows the bent ground (no ground shows through).
  ...Array.from({ length: 14 }, (_, i) => ({ at: 12 + i * 6, colour: 'coast.deepSea' as const })),
];

/** Heights above the ground: over it, under every object. */
const BEACH_Y = 0.03;
const SEA_Y = 0.05;
/** The shore is hidden while it lies this far from the centre line or more everywhere in the window. */
const FAR = 120;

export interface ShoreMesh {
  readonly group: Group;
  /** Places the ribbons on the window's samples; returns the waterline's offset at the car. */
  update(
    samples: CentreLineSamples,
    seed: number,
    source: PlaceSource,
    tick: number,
    distance: number,
  ): number | null;
  setReduced(on: boolean): void;
  /** The foam's shift as last drawn, metres (0 with Reduce effects). */
  foam(): number;
  shown(): boolean;
}

function ribbon(columns: readonly Column[], y: number): BufferGeometry {
  const count = ROAD_ROWS * columns.length;
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  const c = new Color();
  for (let r = 0; r < ROAD_ROWS; r++) {
    columns.forEach((column, k) => {
      const v = r * columns.length + k;
      positions[v * 3 + 1] = y;
      c.set(swatch(column.colour));
      colours.set([c.r, c.g, c.b], v * 3);
    });
  }
  const index: number[] = [];
  const n = columns.length;
  for (let r = 0; r + 1 < ROAD_ROWS; r++) {
    for (let k = 0; k + 1 < n; k++) {
      const a = r * n + k;
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(positions, 3);
  position.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  const normals = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) normals[v * 3 + 1] = 1;
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

export function createShoreMesh(uniforms: BendUniforms): ShoreMesh {
  const group = new Group();
  group.name = 'shore';
  const parts = [
    { columns: BEACH, geometry: ribbon(BEACH, BEACH_Y), snow: true },
    { columns: SEA, geometry: ribbon(SEA, SEA_Y), snow: false },
  ].map((part) => {
    const material = new MeshLambertMaterial({ vertexColors: true });
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -4;
    applyBend(material, uniforms, part.snow ? { snow: LANDSCAPE_SNOW } : {});
    const mesh = new Mesh(part.geometry, material);
    mesh.name = part.snow ? 'shore-beach' : 'shore-sea';
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return { ...part, mesh };
  });
  const shores = new Float32Array(ROAD_ROWS);
  let reduced = false;
  let lastFoam = 0;
  // Drawn on the first frame whatever the place, so the geometry and the program exist from load.
  let primed = false;

  function update(
    samples: CentreLineSamples,
    seed: number,
    source: PlaceSource,
    tick: number,
    distance: number,
  ): number | null {
    let nearest = Number.POSITIVE_INFINITY;
    let atCar: number | null = null;
    for (let r = 0; r < ROAD_ROWS; r++) {
      const s = samples.s[r] ?? 0;
      const shore = shoreOffset(seed, ROAD_LAYOUT, s, source);
      shores[r] = shore;
      nearest = Math.min(nearest, shore);
      if (atCar === null && s >= distance) atCar = shore;
    }
    const shown = nearest < FAR;
    const visible = shown || !primed;
    primed = true;
    lastFoam = foamShift(tick, reduced);
    for (const part of parts) {
      part.mesh.visible = visible;
      if (!visible) continue;
      const position = part.geometry.getAttribute('position') as BufferAttribute;
      const array = position.array as Float32Array;
      const n = part.columns.length;
      for (let r = 0; r < ROAD_ROWS; r++) {
        const x = samples.x[r] ?? 0;
        const z = samples.z[r] ?? 0;
        const sin = samples.sin[r] ?? 0;
        const cos = samples.cos[r] ?? 1;
        const shore = shores[r] ?? FAR;
        part.columns.forEach((column, k) => {
          // On the right: negative offsets; the foam's columns move toward the land by the shift.
          const d = -(shore + column.at - (column.foam ? lastFoam + FOAM_BASE : 0));
          const v = (r * n + k) * 3;
          array[v] = x + d * cos;
          array[v + 2] = z - d * sin;
        });
      }
      position.needsUpdate = true;
    }
    return shown ? atCar : null;
  }

  return {
    group,
    update,
    setReduced(on) {
      reduced = on;
    },
    foam: () => lastFoam,
    shown: () => parts[0]!.mesh.visible,
  };
}

/** The foam's middle place toward the land, metres (it moves by `FOAM_REACH` either side). */
const FOAM_BASE = 0.6;
