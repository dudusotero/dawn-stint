import { BufferGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD_LAYOUT, type RoadLayout } from '../core/road';
import { applyBend, type BendUniforms } from './bend';

/**
 * The road surface: the ground, the asphalt of the lanes, the shoulders, the dashed lane lines and
 * the solid edge lines, built once from `ROAD_LAYOUT`. Every material is bent (`bend.ts`), so every
 * strip has a vertex row every `ROW_STEP` metres along the road for a smooth curve. Presentation
 * only (constitution III).
 */

/** The road segment drawn, along +Z, in metres (the car stands at z = 0). */
export const ROAD_START_Z = -20;
export const ROAD_END_Z = 120;
/**
 * The ground is wider and starts farther back than the road, so its edges never show at the sides
 * or the bottom of the screen in landscape or portrait.
 */
export const GROUND_HALF_WIDTH = 100;
export const GROUND_START_Z = -60;
/** One vertex row every 2 m along the road, so the bend is smooth. */
const ROW_STEP = 2;
/** Across the ground, one vertex column every 4 m (the heading's x part makes the drop vary with x). */
const GROUND_COLUMN_STEP = 4;

const LINE_WIDTH = 0.15;
const DASH_LENGTH = 3;
const DASH_GAP = 6;

/** Heights above the ground, in metres, so the layers never fight for the same depth. */
const SURFACE_Y = 0.02;
const LINE_Y = 0.04;

const COLOURS = {
  ground: 0x58743d,
  asphalt: 0x3d4047,
  shoulder: 0x7a7468,
  line: 0xefece3,
} as const;

export interface RoadMesh {
  readonly group: Group;
  /** Frees the geometries and materials; the group is removed from its parent. */
  dispose(): void;
}

/** A flat strip from `x0` to `x1` and `z0` to `z1` at height `y`, facing up; by default one vertex column per metre across. */
function strip(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
  columns = Math.max(1, Math.ceil(x1 - x0)),
): PlaneGeometry {
  const rows = Math.max(1, Math.ceil((z1 - z0) / ROW_STEP));
  const geometry = new PlaneGeometry(x1 - x0, z1 - z0, columns, rows);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  return geometry;
}

/** Merges strips into one geometry and frees the parts. */
function merged(parts: BufferGeometry[]): BufferGeometry {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

export function createRoadMesh(uniforms: BendUniforms, layout: RoadLayout = ROAD_LAYOUT): RoadMesh {
  const halfLanes = (layout.laneCount * layout.laneWidth) / 2;
  const outer = halfLanes + layout.shoulderWidth;

  // The ground leaves a hole under the road, so the two never overlap: a bent strip sags between
  // its vertices (the drop is quadratic), and a wide ground cell would show through the asphalt.
  const groundColumns = Math.ceil((GROUND_HALF_WIDTH - outer) / GROUND_COLUMN_STEP);
  const ground = merged([
    strip(outer, GROUND_HALF_WIDTH, GROUND_START_Z, ROAD_END_Z, 0, groundColumns),
    strip(-GROUND_HALF_WIDTH, -outer, GROUND_START_Z, ROAD_END_Z, 0, groundColumns),
    strip(-outer, outer, GROUND_START_Z, ROAD_START_Z, 0, Math.ceil(2 * outer)),
  ]);
  const asphalt = strip(-halfLanes, halfLanes, ROAD_START_Z, ROAD_END_Z, SURFACE_Y);
  const shoulders = merged([
    strip(halfLanes, outer, ROAD_START_Z, ROAD_END_Z, SURFACE_Y),
    strip(-outer, -halfLanes, ROAD_START_Z, ROAD_END_Z, SURFACE_Y),
  ]);

  const lines: BufferGeometry[] = [];
  const halfLine = LINE_WIDTH / 2;
  for (const edge of [halfLanes, -halfLanes]) {
    lines.push(strip(edge - halfLine, edge + halfLine, ROAD_START_Z, ROAD_END_Z, LINE_Y));
  }
  for (let boundary = 1; boundary < layout.laneCount; boundary++) {
    const x = (layout.laneCount / 2 - boundary) * layout.laneWidth;
    for (let z = ROAD_START_Z; z < ROAD_END_Z; z += DASH_LENGTH + DASH_GAP) {
      const end = Math.min(z + DASH_LENGTH, ROAD_END_Z);
      lines.push(strip(x - halfLine, x + halfLine, z, end, LINE_Y));
    }
  }
  const markings = merged(lines);

  const group = new Group();
  group.name = 'road';
  const parts: [string, BufferGeometry, number][] = [
    ['ground', ground, COLOURS.ground],
    ['asphalt', asphalt, COLOURS.asphalt],
    ['shoulders', shoulders, COLOURS.shoulder],
    ['markings', markings, COLOURS.line],
  ];
  const materials: MeshLambertMaterial[] = [];
  for (const [name, geometry, colour] of parts) {
    const material = new MeshLambertMaterial({ color: colour });
    applyBend(material, uniforms);
    materials.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return {
    group,
    dispose() {
      group.removeFromParent();
      for (const [, geometry] of parts) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
