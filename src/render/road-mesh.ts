import { swatch } from '../assets/palette';
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
} from 'three';
import { ROAD_LAYOUT, type RoadLayout } from '../core/road';
import type { CentreLineSamples } from '../core/road-path';
import { applyBend, type BendUniforms, type PlaceGroundUniforms } from './bend';
import { ROAD_END_Z, ROAD_ROWS, ROAD_START_Z, ROW_STEP } from './road-window';
import { GROUND_BANDS, SHOULDER_BANDS, type Bands } from './speed-bands';

/**
 * The road surface around the floating origin (research R6): a static ground plane, and the
 * asphalt of the lanes, the shoulders, the solid edge lines and the dashed lane lines, which follow
 * the core's centre line. The strips are built once with fixed vertex counts: one vertex row every
 * `ROW_STEP` metres of road distance, on a grid fixed to the road, from `ROAD_START_Z` behind to
 * `ROAD_END_Z` ahead of the car (`road-window.ts`). Each frame `update(samples)` rewrites their x and z from
 * `sampleCentreLine` (the normals stay up) and places a fixed pool of lane dashes at road distances
 * that are multiples of `DASH_PERIOD`. Nothing is allocated per frame. Every material is bent
 * (`bend.ts`). Presentation only (constitution III).
 */

/**
 * The ground is wider and starts farther back than the road, so its edges never show at the sides
 * or the bottom of the screen in landscape or portrait. It stays still around the origin.
 */
export const GROUND_HALF_WIDTH = 100;
export const GROUND_START_Z = -60;
/** Across the ground, one vertex column every 4 m (the heading's x part makes the drop vary with x). */
const GROUND_COLUMN_STEP = 4;

const LINE_WIDTH = 0.15;
const DASH_LENGTH = 3;
const DASH_GAP = 6;
/** A dash starts at every road distance that is a multiple of this. */
export const DASH_PERIOD = DASH_LENGTH + DASH_GAP;
/** Vertex rows along one dash (every 1.5 m), so a dash bends with the ground. */
const DASH_ROWS = 3;

/**
 * Heights above the ground, in metres, so the layers never fight for the same depth; the road's
 * layers also use `polygonOffset`, since the ground's and the road's vertices no longer line up.
 */
const SURFACE_Y = 0.02;
const LINE_Y = 0.04;

export const COLOURS = {
  ground: swatch('grass'),
  asphalt: swatch('asphalt'),
  shoulder: swatch('gravel'),
  line: swatch('marking'),
} as const;

/**
 * The snow's colour per layer and how far it is mixed in (spec 009 research R4): the ground and the
 * shoulders turn white, the asphalt a light grey under its brighter lines, and the lines keep their
 * colour, so the lanes and the road's edges stay readable on the white.
 */
export const SNOW: Record<string, { tint: number; mix: number }> = {
  ground: { tint: swatch('snow'), mix: 0.9 },
  asphalt: { tint: swatch('slush'), mix: 0.5 },
  shoulders: { tint: swatch('drift'), mix: 0.85 },
};

/** The layers with light and dark bands that show the speed; the asphalt has its dashes. */
const BANDS: Record<string, Bands> = { ground: GROUND_BANDS, shoulders: SHOULDER_BANDS };

export interface RoadMesh {
  readonly group: Group;
  /**
   * Moves the road onto the centre line: `samples` must hold `ROAD_ROWS` points `ROW_STEP` apart,
   * relative to the car's anchor (the origin). Rewrites vertex positions only.
   */
  update(samples: CentreLineSamples): void;
  /** Frees the geometries and materials; the group is removed from its parent. */
  dispose(): void;
}

/** A static flat strip from `x0` to `x1` and `z0` to `z1` at height `y`, facing up. */
function strip(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
  columns: number,
  rowStep: number,
): PlaneGeometry {
  const rows = Math.max(1, Math.ceil((z1 - z0) / rowStep));
  const geometry = new PlaneGeometry(x1 - x0, z1 - z0, columns, rows);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  return geometry;
}

/** Lateral offsets from `d0` to `d1` with about one column per metre (at least one). */
function columnsAcross(d0: number, d1: number): number[] {
  const columns = Math.max(1, Math.ceil(d1 - d0));
  const offsets: number[] = [];
  for (let c = 0; c <= columns; c++) offsets.push(d0 + ((d1 - d0) * c) / columns);
  return offsets;
}

/**
 * One geometry of several grids facing up, grid `g` having `rows[g]` rows of `columns[g]`
 * vertices, with fixed normals and an index built once; positions are dynamic and written by the
 * caller, row by row and, inside a row, by increasing lateral offset.
 */
function gridsGeometry(
  grids: readonly { rows: number; columns: number }[],
  y: number,
): BufferGeometry {
  const vertices = grids.reduce((sum, grid) => sum + grid.rows * grid.columns, 0);
  const positions = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  for (let v = 0; v < vertices; v++) {
    positions[v * 3 + 1] = y;
    normals[v * 3 + 1] = 1;
  }
  const indices: number[] = [];
  let first = 0;
  for (const { rows, columns } of grids) {
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < columns - 1; c++) {
        // Rows grow with the road distance and columns with the offset (to the left, +X at a zero
        // heading), so (a, b, a + 1) and (b, b + 1, a + 1) wind counter-clockwise seen from above.
        const a = first + r * columns + c;
        const b = a + columns;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    first += rows * columns;
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(positions, 3);
  position.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** A road layer: bands of lateral offsets, each a grid over every row of the window. */
interface Layer {
  readonly geometry: BufferGeometry;
  readonly bands: readonly (readonly number[])[];
}

function layer(bands: readonly (readonly number[])[], y: number): Layer {
  const grids = bands.map((band) => ({ rows: ROAD_ROWS, columns: band.length }));
  return { geometry: gridsGeometry(grids, y), bands };
}

/** A straight road along +Z from the window's start, drawn until the first `update`. */
function straightSamples(): CentreLineSamples {
  const samples: CentreLineSamples = { s: [], x: [], z: [], sin: [], cos: [] };
  for (let i = 0; i < ROAD_ROWS; i++) {
    const s = ROAD_START_Z + i * ROW_STEP;
    samples.s.push(s);
    samples.x.push(0);
    samples.z.push(s);
    samples.sin.push(0);
    samples.cos.push(1);
  }
  return samples;
}

export function createRoadMesh(
  uniforms: BendUniforms,
  layout: RoadLayout = ROAD_LAYOUT,
  place?: PlaceGroundUniforms,
): RoadMesh {
  const halfLanes = (layout.laneCount * layout.laneWidth) / 2;
  const outer = halfLanes + layout.shoulderWidth;
  const halfLine = LINE_WIDTH / 2;

  // The ground is a static plane under the whole road (no hole): the road's layers lie above it
  // and win the depth test with their lift and `polygonOffset`. Rows every 2 m keep the bent
  // ground's chords within a centimetre of the curve, under the road's lift.
  const groundColumns = Math.ceil((2 * GROUND_HALF_WIDTH) / GROUND_COLUMN_STEP);
  const ground = strip(
    -GROUND_HALF_WIDTH,
    GROUND_HALF_WIDTH,
    GROUND_START_Z,
    ROAD_END_Z,
    0,
    groundColumns,
    ROW_STEP,
  );

  const asphalt = layer([columnsAcross(-halfLanes, halfLanes)], SURFACE_Y);
  const shoulders = layer(
    [columnsAcross(halfLanes, outer), columnsAcross(-outer, -halfLanes)],
    SURFACE_Y,
  );
  const edgeLines = layer(
    [
      [halfLanes - halfLine, halfLanes + halfLine],
      [-halfLanes - halfLine, -halfLanes + halfLine],
    ],
    LINE_Y,
  );

  // The lane dashes: a fixed pool per lane boundary, enough for every dash that can touch the
  // window (a dash starting up to DASH_LENGTH before it), each a grid of DASH_ROWS × 2 vertices.
  const boundaries: number[] = [];
  for (let boundary = 1; boundary < layout.laneCount; boundary++) {
    boundaries.push((layout.laneCount / 2 - boundary) * layout.laneWidth);
  }
  const dashesPerBoundary = Math.ceil((ROAD_END_Z - ROAD_START_Z + DASH_LENGTH) / DASH_PERIOD) + 1;
  const dashCount = dashesPerBoundary * boundaries.length;
  const dashes = gridsGeometry(
    Array.from({ length: dashCount }, () => ({ rows: DASH_ROWS, columns: 2 })),
    LINE_Y,
  );

  const group = new Group();
  group.name = 'road';
  const parts: [string, BufferGeometry, number, number][] = [
    // name, geometry, colour, polygon offset (0: none)
    ['ground', ground, COLOURS.ground, 0],
    ['asphalt', asphalt.geometry, COLOURS.asphalt, -1],
    ['shoulders', shoulders.geometry, COLOURS.shoulder, -1],
    ['edge-lines', edgeLines.geometry, COLOURS.line, -2],
    ['lane-dashes', dashes, COLOURS.line, -2],
  ];
  const materials: MeshLambertMaterial[] = [];
  for (const [name, geometry, colour, polygonOffset] of parts) {
    const material = new MeshLambertMaterial({ color: colour });
    if (polygonOffset !== 0) {
      material.polygonOffset = true;
      material.polygonOffsetFactor = polygonOffset;
      material.polygonOffsetUnits = polygonOffset;
    }
    applyBend(material, uniforms, {
      snow: SNOW[name],
      bands: BANDS[name],
      ...(name === 'ground' && place ? { place } : {}),
    });
    materials.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  function writeLayer({ geometry, bands }: Layer, samples: CentreLineSamples): void {
    const position = geometry.getAttribute('position') as BufferAttribute;
    const array = position.array as Float32Array;
    let v = 0;
    for (const band of bands) {
      for (let r = 0; r < ROAD_ROWS; r++) {
        const x = samples.x[r]!;
        const z = samples.z[r]!;
        const sin = samples.sin[r]!;
        const cos = samples.cos[r]!;
        for (const d of band) {
          // The road's left normal is (cos, −sin) for a heading whose direction is (sin, cos).
          array[v * 3] = x + d * cos;
          array[v * 3 + 2] = z - d * sin;
          v++;
        }
      }
    }
    position.needsUpdate = true;
  }

  // The centre line at an arbitrary road distance inside the window, interpolated between rows.
  const at = { x: 0, z: 0, sin: 0, cos: 1 };
  function centreAt(samples: CentreLineSamples, s: number): void {
    const f = (s - samples.s[0]!) / ROW_STEP;
    const i = Math.min(Math.max(Math.floor(f), 0), ROAD_ROWS - 2);
    const t = f - i;
    at.x = samples.x[i]! + (samples.x[i + 1]! - samples.x[i]!) * t;
    at.z = samples.z[i]! + (samples.z[i + 1]! - samples.z[i]!) * t;
    at.sin = samples.sin[i]! + (samples.sin[i + 1]! - samples.sin[i]!) * t;
    at.cos = samples.cos[i]! + (samples.cos[i + 1]! - samples.cos[i]!) * t;
  }

  function writeDashes(samples: CentreLineSamples): void {
    const position = dashes.getAttribute('position') as BufferAttribute;
    const array = position.array as Float32Array;
    const first = samples.s[0]!;
    const last = samples.s[ROAD_ROWS - 1]!;
    const perDash = DASH_ROWS * 2;
    let v = 0;
    for (const centre of boundaries) {
      let used = 0;
      for (
        let start = Math.ceil((first - DASH_LENGTH) / DASH_PERIOD) * DASH_PERIOD;
        start < last && used < dashesPerBoundary;
        start += DASH_PERIOD
      ) {
        const s0 = Math.max(start, first);
        const s1 = Math.min(start + DASH_LENGTH, last);
        if (s1 <= s0) continue;
        for (let r = 0; r < DASH_ROWS; r++) {
          centreAt(samples, s0 + ((s1 - s0) * r) / (DASH_ROWS - 1));
          for (let side = -1; side <= 1; side += 2) {
            const d = centre + side * halfLine;
            array[v * 3] = at.x + d * at.cos;
            array[v * 3 + 2] = at.z - d * at.sin;
            v++;
          }
        }
        used++;
      }
      // Unused dashes of this boundary collapse to zero area.
      for (; used < dashesPerBoundary; used++) {
        for (let k = 0; k < perDash; k++) {
          array[v * 3] = 0;
          array[v * 3 + 2] = 0;
          v++;
        }
      }
    }
    position.needsUpdate = true;
  }

  function update(samples: CentreLineSamples): void {
    if (samples.s.length !== ROAD_ROWS) {
      throw new Error(`The road mesh needs ${ROAD_ROWS} centre-line samples.`);
    }
    writeLayer(asphalt, samples);
    writeLayer(shoulders, samples);
    writeLayer(edgeLines, samples);
    writeDashes(samples);
  }

  update(straightSamples());

  return {
    group,
    update,
    dispose() {
      group.removeFromParent();
      for (const [, geometry] of parts) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
