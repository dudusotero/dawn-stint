import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ASSETS, type VisualKey } from '../assets/manifest';
import { ROAD_LAYOUT, type RoadLayout } from '../core/road';
import type { PlacedSceneryItem as SceneryItem } from '../core/scenery';
import { applyBend, type BendUniforms } from './bend';
import { ROAD_END_Z, ROAD_START_Z } from './road-mesh';

/**
 * The code-built props of the manifest keys `road.barrier`, `scenery.tree` and `scenery.rock`, in
 * metres. Sizes are chosen so nothing overhangs a barrier toward the road: scenery stands at least
 * 2 m beyond a barrier's inner face (`placeScenery`) at a scale of up to 1.3, so the widest prop
 * (the tree canopy, radius 1.2 m, 1.56 m at scale 1.3) still clears the barrier's outer face
 * (0.3 m beyond its inner face) by about 0.14 m. Props near the horizon distance may show their
 * tops above the horizon line, as in the concept images; only the road and the ground must go down
 * behind it. Presentation only (constitution III).
 */

/** The barrier: a rail on posts whose inner face is at `barrierOffset`. */
export const BARRIER_THICKNESS = 0.3;
export const BARRIER_RAIL_BOTTOM = 0.45;
export const BARRIER_HEIGHT = 0.75;
const POST_SIZE = 0.15;
const POST_STEP = 4;
/** Vertex rows along the rail, as along the road (`road-mesh.ts`), so the bend is smooth. */
const ROW_STEP = 2;

/** The tree at scale 1: a trunk under a cone canopy. */
export const TREE_TRUNK_RADIUS = 0.2;
export const TREE_TRUNK_HEIGHT = 1.2;
export const TREE_CANOPY_RADIUS = 1.2;
export const TREE_CANOPY_HEIGHT = 3.2;
/** The rock at scale 1: a low-detail icosahedron, flattened and half sunk into the ground. */
export const ROCK_RADIUS = 0.9;
const ROCK_FLATTEN = 0.6;

const COLOURS = {
  barrier: 0xb9bec4,
  trunk: 0x6b4a2f,
  canopy: 0x2f5e35,
  rock: 0x8a8580,
} as const;

export interface Props {
  readonly group: Group;
  /** Frees the geometries and materials; the group is removed from its parent. */
  dispose(): void;
}

/** The manifest must still name a code builder for a key this module builds. */
function requireCodeBuilder(key: VisualKey, builder: 'tree' | 'rock' | 'barrier'): void {
  const source = ASSETS[key];
  if (source.kind !== 'code' || source.builder !== builder) {
    throw new Error(`Asset ${key} is not the code-built ${builder}`);
  }
}

/** Gives every vertex of `geometry` one colour, so parts of different colours share a material. */
function paint(geometry: BufferGeometry, colour: number): BufferGeometry {
  const { r, g, b } = new Color(colour);
  const count = geometry.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([r, g, b], i * 3);
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  return geometry;
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

/** One side's barrier: `side` 1 is the left (+x), −1 the right. */
function barrierGeometry(layout: RoadLayout, side: 1 | -1): BufferGeometry {
  const x = side * (layout.barrierOffset + BARRIER_THICKNESS / 2);
  const length = ROAD_END_Z - ROAD_START_Z;
  const railHeight = BARRIER_HEIGHT - BARRIER_RAIL_BOTTOM;
  const rail = new BoxGeometry(BARRIER_THICKNESS, railHeight, length, 1, 1, length / ROW_STEP);
  rail.translate(x, BARRIER_RAIL_BOTTOM + railHeight / 2, (ROAD_START_Z + ROAD_END_Z) / 2);
  const parts: BufferGeometry[] = [rail];
  for (let z = ROAD_START_Z + POST_STEP / 2; z < ROAD_END_Z; z += POST_STEP) {
    const post = new BoxGeometry(POST_SIZE, BARRIER_RAIL_BOTTOM, POST_SIZE);
    post.translate(x, BARRIER_RAIL_BOTTOM / 2, z);
    parts.push(post);
  }
  return merged(parts);
}

function treeGeometry(): BufferGeometry {
  const trunk = new CylinderGeometry(
    TREE_TRUNK_RADIUS * 0.8,
    TREE_TRUNK_RADIUS,
    TREE_TRUNK_HEIGHT,
    6,
  );
  trunk.translate(0, TREE_TRUNK_HEIGHT / 2, 0);
  const canopy = new ConeGeometry(TREE_CANOPY_RADIUS, TREE_CANOPY_HEIGHT, 7);
  canopy.translate(0, TREE_TRUNK_HEIGHT + TREE_CANOPY_HEIGHT / 2, 0);
  return merged([paint(trunk, COLOURS.trunk), paint(canopy, COLOURS.canopy)]);
}

function rockGeometry(): BufferGeometry {
  const rock = new IcosahedronGeometry(ROCK_RADIUS, 0);
  rock.scale(1, ROCK_FLATTEN, 1);
  rock.translate(0, (ROCK_RADIUS * ROCK_FLATTEN) / 3, 0);
  return rock;
}

/** One instanced mesh for every item of a kind, each with its place, scale and quarter turns. */
function placeInstances(
  geometry: BufferGeometry,
  material: MeshLambertMaterial,
  items: readonly SceneryItem[],
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, items.length);
  const matrix = new Matrix4();
  const position = new Vector3();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const size = new Vector3();
  items.forEach((item, index) => {
    position.set(item.x, 0, item.z);
    turn.setFromAxisAngle(up, (item.quarterTurns * Math.PI) / 2);
    size.setScalar(item.scale);
    mesh.setMatrixAt(index, matrix.compose(position, turn, size));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Builds the barriers along both sides of the road and the trees and rocks of `items` (from
 * `placeScenery`). One geometry per barrier side, one shared geometry and material per scenery
 * kind; all materials are bent.
 */
export function createProps(
  items: readonly SceneryItem[],
  uniforms: BendUniforms,
  layout: RoadLayout = ROAD_LAYOUT,
): Props {
  requireCodeBuilder('road.barrier', 'barrier');
  requireCodeBuilder('scenery.tree', 'tree');
  requireCodeBuilder('scenery.rock', 'rock');

  const barrierMaterial = new MeshLambertMaterial({ color: COLOURS.barrier });
  const treeMaterial = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const rockMaterial = new MeshLambertMaterial({ color: COLOURS.rock, flatShading: true });
  const materials = [barrierMaterial, treeMaterial, rockMaterial];
  for (const material of materials) applyBend(material, uniforms);

  const group = new Group();
  group.name = 'props';
  const geometries: BufferGeometry[] = [];

  for (const side of [1, -1] as const) {
    const geometry = barrierGeometry(layout, side);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, barrierMaterial);
    mesh.name = side === 1 ? 'barrier-left' : 'barrier-right';
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const trees = placeInstances(
    treeGeometry(),
    treeMaterial,
    items.filter((item) => item.kind === 'tree'),
  );
  trees.name = 'trees';
  const rocks = placeInstances(
    rockGeometry(),
    rockMaterial,
    items.filter((item) => item.kind === 'rock'),
  );
  rocks.name = 'rocks';
  geometries.push(trees.geometry, rocks.geometry);
  group.add(trees, rocks);

  return {
    group,
    dispose() {
      group.removeFromParent();
      trees.dispose();
      rocks.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
