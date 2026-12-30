/**
 * The coast's shore as drawn (spec 042 FR-002, FR-003, FR-005): two ribbons on the right of the
 * road over the road's window, following its curves, their columns (`shore-look.ts`) placed from
 * the core's waterline (`shoreOffset`), so the beach and the sea come in from the right as the
 * coast's share grows and go out the same way. The beach (dry and wet sand) whitens in the snow as
 * the ground does; the sea keeps its colours and takes a little of the sky's. The foam's waves move
 * with the drawn tick and stand still with Reduce effects. Both meshes are made at load and drawn
 * on the first frame, then hidden while no coast is in the window (no geometry or program is
 * created later). Presentation only.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
} from 'three';
import { shoreOffset, type PlaceSource } from '../core/place-scenery';
import { ROAD_LAYOUT } from '../core/road';
import type { CentreLineSamples } from '../core/road-path';
import { applyBend, type BendUniforms } from './bend';
import type { Rgb } from './day-sky';
import { SNOW } from './road-mesh';
import { ROAD_ROWS } from './road-window';
import {
  BEACH,
  SEA,
  SEA_SKY,
  columnAt,
  columnColour,
  foamShift,
  type ShoreColumn,
} from './shore-look';

/**
 * The ribbons' heights above the ground and their polygon offsets, the sea over the beach's wet
 * sand and both under the soft shadows (`SHADOW_LIFT` 0.05 at offset −1).
 */
const BEACH_LAYER = { y: 0.015, offset: -0.5 } as const;
const SEA_LAYER = { y: 0.02, offset: -1 } as const;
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
  /** The sky's colour at the horizon, which the sea takes a little of. */
  setSky(horizon: Rgb): void;
  setReduced(on: boolean): void;
  /** The foam's shift at the road's start as last drawn, metres (one value with Reduce effects). */
  foam(): number;
  shown(): boolean;
}

function ribbon(columns: readonly ShoreColumn[], y: number): BufferGeometry {
  const count = ROAD_ROWS * columns.length;
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  const c = new Color();
  for (let r = 0; r < ROAD_ROWS; r++) {
    columns.forEach((column, k) => {
      const v = r * columns.length + k;
      positions[v * 3 + 1] = y;
      c.set(columnColour(column));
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
  const layer = (
    name: string,
    columns: readonly ShoreColumn[],
    { y, offset }: { readonly y: number; readonly offset: number },
    snow: boolean,
  ) => {
    const material = new MeshLambertMaterial({ vertexColors: true });
    material.polygonOffset = true;
    material.polygonOffsetFactor = offset;
    material.polygonOffsetUnits = offset;
    applyBend(material, uniforms, snow ? { snow: SNOW.ground } : {});
    const geometry = ribbon(columns, y);
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return { columns, geometry, material, mesh };
  };
  const beach = layer('shore-beach', BEACH, BEACH_LAYER, true);
  const sea = layer('shore-sea', SEA, SEA_LAYER, false);
  const parts = [beach, sea];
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
    lastFoam = foamShift(tick, 0, reduced);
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
        const shift = foamShift(tick, samples.s[r] ?? 0, reduced);
        for (let k = 0; k < n; k++) {
          // On the right: negative offsets.
          const d = -columnAt(part.columns[k]!, shore, shift);
          const v = (r * n + k) * 3;
          array[v] = x + d * cos;
          array[v + 2] = z - d * sin;
        }
      }
      position.needsUpdate = true;
    }
    return shown ? atCar : null;
  }

  return {
    group,
    update,
    setSky(horizon) {
      sea.material.emissive.setRGB(
        horizon.r * SEA_SKY,
        horizon.g * SEA_SKY,
        horizon.b * SEA_SKY,
        SRGBColorSpace,
      );
    },
    setReduced(on) {
      reduced = on;
    },
    foam: () => lastFoam,
    shown: () => beach.mesh.visible,
  };
}
