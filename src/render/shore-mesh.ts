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
import { shareOf } from '../core/places';
import { BARRIER_THICKNESS } from '../core/scenery';
import { ROAD_LAYOUT } from '../core/road';
import type { CentreLineSamples } from '../core/road-path';
import { applyBend, type BendUniforms } from './bend';
import type { Rgb } from './day-sky';
import { SNOW } from './road-mesh';
import { ROAD_ROWS } from './road-window';
import {
  BEACH,
  PAVEMENT_COLOURS,
  SEA,
  SEA_SKY,
  columnAt,
  columnColour,
  foamShift,
  pavementColumns,
  pavementWidth,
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
  /** The widest pavement in the window as last drawn, metres (0 with no city). */
  pavement(): number;
}

/**
 * A ribbon over the road's rows: per row one vertex per column (colours `0xRRGGBB`), in groups of
 * columns joined only within a group (the beach and the two pavements share one mesh).
 */
function ribbon(
  columnColours: readonly number[],
  y: number,
  groups = [columnColours.length],
): BufferGeometry {
  const n = columnColours.length;
  const count = ROAD_ROWS * n;
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  const c = new Color();
  for (let r = 0; r < ROAD_ROWS; r++) {
    columnColours.forEach((colour, k) => {
      const v = r * n + k;
      positions[v * 3 + 1] = y;
      c.set(colour);
      colours.set([c.r, c.g, c.b], v * 3);
    });
  }
  const index: number[] = [];
  for (let r = 0; r + 1 < ROAD_ROWS; r++) {
    let first = 0;
    for (const size of groups) {
      for (let k = first; k + 1 < first + size; k++) {
        const a = r * n + k;
        index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
      }
      first += size;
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
    extra: readonly number[] = [],
    groups?: number[],
  ) => {
    const material = new MeshLambertMaterial({ vertexColors: true });
    material.polygonOffset = true;
    material.polygonOffsetFactor = offset;
    material.polygonOffsetUnits = offset;
    applyBend(material, uniforms, snow ? { snow: SNOW.ground } : {});
    const geometry = ribbon([...columns.map(columnColour), ...extra], y, groups);
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return { columns, geometry, material, mesh };
  };
  // The beach's mesh also carries the city's two pavements (the same material, whitened by the snow
  // as the ground is), so the pavement costs no draw call of its own.
  const beach = layer(
    'shore-beach',
    BEACH,
    BEACH_LAYER,
    true,
    // The left pavement's columns run from its outer edge in, so its faces turn up as the right's.
    [...PAVEMENT_COLOURS, ...[...PAVEMENT_COLOURS].reverse()],
    [BEACH.length, PAVEMENT_COLOURS.length, PAVEMENT_COLOURS.length],
  );
  const sea = layer('shore-sea', SEA, SEA_LAYER, false);
  const parts = [beach, sea];
  const shores = new Float32Array(ROAD_ROWS);
  const pavements = new Float32Array(ROAD_ROWS);
  const outer = ROAD_LAYOUT.barrierOffset + BARRIER_THICKNESS;
  let widest = 0;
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
    widest = 0;
    for (let r = 0; r < ROAD_ROWS; r++) {
      const s = samples.s[r] ?? 0;
      const shore = shoreOffset(seed, ROAD_LAYOUT, s, source);
      shores[r] = shore;
      nearest = Math.min(nearest, shore);
      if (atCar === null && s >= distance) atCar = shore;
      pavements[r] = pavementWidth(shareOf(source(s), 'city'));
      widest = Math.max(widest, pavements[r]!);
    }
    const shown = nearest < FAR;
    const visible = shown || !primed;
    const beachVisible = visible || widest > 0;
    primed = true;
    lastFoam = foamShift(tick, 0, reduced);
    for (const part of parts) {
      const on = part === beach ? beachVisible : visible;
      part.mesh.visible = on;
      if (!on) continue;
      const position = part.geometry.getAttribute('position') as BufferAttribute;
      const array = position.array as Float32Array;
      const n = part.columns.length;
      const stride = position.count / ROAD_ROWS;
      for (let r = 0; r < ROAD_ROWS; r++) {
        const x = samples.x[r] ?? 0;
        const z = samples.z[r] ?? 0;
        const sin = samples.sin[r] ?? 0;
        const cos = samples.cos[r] ?? 1;
        const shore = shores[r] ?? FAR;
        const shift = foamShift(tick, samples.s[r] ?? 0, reduced);
        for (let k = 0; k < n; k++) {
          // On the right: negative offsets.
          // With no shore in the window the beach folds to a line (the mesh draws the pavements).
          const d = visible ? -columnAt(part.columns[k]!, shore, shift) : -shore;
          const v = (r * stride + k) * 3;
          array[v] = x + d * cos;
          array[v + 2] = z - d * sin;
        }
        if (part === beach) {
          // The pavements: on the right (negative offsets), then on the left.
          const columns = pavementColumns(pavements[r] ?? 0);
          for (const [side, start] of [
            [-1, BEACH.length],
            [1, BEACH.length + PAVEMENT_COLOURS.length],
          ] as const) {
            columns.forEach((_, k) => {
              const at = columns[side < 0 ? k : columns.length - 1 - k]!;
              const d = side * (outer + at);
              const v = (r * stride + start + k) * 3;
              array[v] = x + d * cos;
              array[v + 2] = z - d * sin;
            });
          }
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
    shown: () => sea.mesh.visible,
    pavement: () => widest,
  };
}
