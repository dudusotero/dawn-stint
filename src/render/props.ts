import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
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
import type { CentreLineSamples } from '../core/road-path';
import { SCENERY_WINDOW, sceneryBetween, type SceneryItem } from '../core/scenery';
import { applyBend, type BendUniforms } from './bend';
import { perWindow, ROAD_ROWS } from './road-window';

/**
 * The code-built props of the manifest keys `road.barrier`, `scenery.tree` and `scenery.rock`, in
 * metres, drawn along the moving road around the floating origin (research R6). Everything is built
 * once with a fixed size and rewritten per frame from the core's centre-line samples: the barrier
 * rails are ribbons with one vertex row per sample, the posts and the trees and rocks are
 * `InstancedMesh` pools whose matrices and `count` are set per frame.
 *
 * Sizes are chosen so nothing overhangs a barrier toward the road: scenery stands at least 2 m
 * beyond a barrier's inner face (`sceneryBetween`) at a scale of up to 1.3, so the widest prop
 * (the tree canopy, radius 1.2 m, 1.56 m at scale 1.3) still clears the barrier's outer face
 * (0.3 m beyond its inner face) by about 0.14 m; every offset is taken along the road's normal at
 * the item's own road distance. Props near the horizon distance may show their tops above the
 * horizon line, as in the concept images; only the road and the ground must go down behind it.
 * Presentation only (constitution III).
 */

/** The barrier: a rail on posts whose inner face is at `barrierOffset`. */
export const BARRIER_THICKNESS = 0.3;
export const BARRIER_RAIL_BOTTOM = 0.45;
export const BARRIER_HEIGHT = 0.75;
const POST_SIZE = 0.15;
/** Posts stand at road distances that are multiples of this, in metres. */
export const POST_STEP = 4;

/** Posts per side in the drawn window: one every `POST_STEP` metres over its 150 m (38). */
const POSTS_PER_SIDE = perWindow(POST_STEP);
/** Trees and rocks drawn at most per kind: the up to 40 items of `SCENERY_WINDOW` (20 per side). */
export const SCENERY_POOL = 40;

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
  /**
   * Rewrites the rails, the posts and the scenery around the floating origin. `samples` are the
   * centre line's samples of the drawn window (a grid fixed to the road, relative to the anchor);
   * `items` are the scenery to draw (`sceneryWindow`). Items outside the samples are not drawn.
   */
  update(samples: CentreLineSamples, items: readonly SceneryItem[]): void;
  /** The scenery items drawn by the last `update`, by increasing road distance. */
  drawnScenery(): readonly SceneryItem[];
  /** Frees the geometries and materials; the group is removed from its parent. */
  dispose(): void;
}

/** The scenery the props draw around the car's road distance `anchor`: `SCENERY_WINDOW`. */
export function sceneryWindow(
  seed: number,
  anchor: number,
  layout: RoadLayout = ROAD_LAYOUT,
): SceneryItem[] {
  return sceneryBetween(
    seed,
    layout,
    anchor - SCENERY_WINDOW.behind,
    anchor + SCENERY_WINDOW.ahead,
  );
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

function postGeometry(): BufferGeometry {
  const post = new BoxGeometry(POST_SIZE, BARRIER_RAIL_BOTTOM, POST_SIZE);
  post.translate(0, BARRIER_RAIL_BOTTOM / 2, 0);
  return post;
}

/**
 * One face of a rail, as two lines of vertices along the road: line 0 at lateral offset `o0`
 * (along the road's left normal) and height `y0`, line 1 at `o1`, `y1`. Triangles run from line 0
 * to line 1 so the face looks along `normal` ('up', or ±1 times the left normal).
 */
interface RailFace {
  readonly o0: number;
  readonly y0: number;
  readonly o1: number;
  readonly y1: number;
  readonly normal: 'up' | 1 | -1;
}

/**
 * The faces of both rails: inner, top and outer for each side (`side` 1 is the left, −1 the
 * right). With the road heading along +Z, a face from line 0 to line 1 faces forward × (line 1 −
 * line 0): rising lines face −normal, lines going toward +normal face up; the order below makes
 * every face look away from the rail.
 */
function railFaces(layout: RoadLayout): RailFace[] {
  const faces: RailFace[] = [];
  const bottom = BARRIER_RAIL_BOTTOM;
  const top = BARRIER_HEIGHT;
  for (const side of [1, -1] as const) {
    const inner = side * layout.barrierOffset;
    const outer = side * (layout.barrierOffset + BARRIER_THICKNESS);
    const [low, high] = side === 1 ? [bottom, top] : [top, bottom];
    faces.push(
      { o0: inner, y0: low, o1: inner, y1: high, normal: -side as 1 | -1 },
      { o0: Math.min(inner, outer), y0: top, o1: Math.max(inner, outer), y1: top, normal: 'up' },
      { o0: outer, y0: high, o1: outer, y1: low, normal: side },
    );
  }
  return faces;
}

/** The rail ribbons: `ROAD_ROWS` rows per face line, indices fixed, positions rewritten per frame. */
function railGeometry(faces: readonly RailFace[]): BufferGeometry {
  const geometry = new BufferGeometry();
  const vertices = faces.length * 2 * ROAD_ROWS;
  const position = new BufferAttribute(new Float32Array(vertices * 3), 3);
  const normal = new BufferAttribute(new Float32Array(vertices * 3), 3);
  position.setUsage(DynamicDrawUsage);
  normal.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  const indices: number[] = [];
  faces.forEach((_, f) => {
    const line0 = f * 2 * ROAD_ROWS;
    const line1 = line0 + ROAD_ROWS;
    for (let row = 0; row < ROAD_ROWS - 1; row++) {
      const a = line0 + row;
      const b = line0 + row + 1;
      const c = line1 + row + 1;
      const d = line1 + row;
      indices.push(a, b, c, a, c, d);
    }
  });
  geometry.setIndex(indices);
  return geometry;
}

/** A centre-line point between samples: position, heading's sine and cosine. */
export interface RoadPoint {
  x: number;
  z: number;
  sin: number;
  cos: number;
}

/**
 * The centre line at road distance `s`, linearly between the two samples around it; false when `s`
 * is outside the samples.
 */
export function pointAt(samples: CentreLineSamples, s: number, out: RoadPoint): boolean {
  const count = samples.s.length;
  const first = samples.s[0];
  const last = samples.s[count - 1];
  if (count < 2 || first === undefined || last === undefined || s < first || s > last) return false;
  const step = (last - first) / (count - 1);
  const at = (s - first) / step;
  const i = Math.min(Math.floor(at), count - 2);
  const t = at - i;
  const lerp = (values: readonly number[]): number =>
    (values[i] ?? 0) * (1 - t) + (values[i + 1] ?? 0) * t;
  out.x = lerp(samples.x);
  out.z = lerp(samples.z);
  const sine = lerp(samples.sin);
  const cosine = lerp(samples.cos);
  const length = Math.hypot(sine, cosine) || 1;
  out.sin = sine / length;
  out.cos = cosine / length;
  return true;
}

/**
 * Builds the barriers along both sides of the road (rails and posts) and the pools of trees and
 * rocks, once; `update` moves them along the road. One shared geometry and material per part; all
 * materials are bent.
 */
export function createProps(uniforms: BendUniforms, layout: RoadLayout = ROAD_LAYOUT): Props {
  requireCodeBuilder('road.barrier', 'barrier');
  requireCodeBuilder('scenery.tree', 'tree');
  requireCodeBuilder('scenery.rock', 'rock');

  const barrierMaterial = new MeshLambertMaterial({ color: COLOURS.barrier });
  const treeMaterial = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const rockMaterial = new MeshLambertMaterial({ color: COLOURS.rock, flatShading: true });
  const materials = [barrierMaterial, treeMaterial, rockMaterial];
  // The snow whitens the trees and the rocks; the barrier keeps its grey against the white (spec
  // 009 research R4).
  applyBend(barrierMaterial, uniforms);
  applyBend(treeMaterial, uniforms, { snow: { tint: 0xf2f5fa, mix: 0.55 } });
  applyBend(rockMaterial, uniforms, { snow: { tint: 0xf2f5fa, mix: 0.6 } });

  const group = new Group();
  group.name = 'props';

  const faces = railFaces(layout);
  const rails = new Mesh(railGeometry(faces), barrierMaterial);
  rails.name = 'barrier-rails';
  rails.frustumCulled = false;
  rails.receiveShadow = true;

  function pool(
    geometry: BufferGeometry,
    material: MeshLambertMaterial,
    size: number,
    name: string,
  ) {
    const mesh = new InstancedMesh(geometry, material, size);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.name = name;
    mesh.frustumCulled = false;
    return mesh;
  }
  const posts = pool(postGeometry(), barrierMaterial, POSTS_PER_SIDE * 2, 'barrier-posts');
  posts.receiveShadow = true;
  const trees = pool(treeGeometry(), treeMaterial, SCENERY_POOL, 'trees');
  const rocks = pool(rockGeometry(), rockMaterial, SCENERY_POOL, 'rocks');
  group.add(rails, posts, trees, rocks);

  // Scratch values reused by every update, so a frame allocates nothing that lasts.
  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  const matrix = new Matrix4();
  const place = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  const up = new Vector3(0, 1, 0);
  const drawn: SceneryItem[] = [];

  /** Sets instance `index` of `mesh` at `offset` along the left normal of `point`, turned by `yaw`. */
  function setInstance(
    mesh: InstancedMesh,
    index: number,
    offset: number,
    yaw: number,
    scale: number,
  ) {
    // The road's direction is (sin, cos) on the ground (x, z); its left normal is (cos, −sin).
    place.set(point.x + offset * point.cos, 0, point.z - offset * point.sin);
    turn.setFromAxisAngle(up, Math.atan2(point.sin, point.cos) + yaw);
    size.setScalar(scale);
    mesh.setMatrixAt(index, matrix.compose(place, turn, size));
  }

  function updateRails(samples: CentreLineSamples): void {
    const position = rails.geometry.getAttribute('position') as BufferAttribute;
    const normal = rails.geometry.getAttribute('normal') as BufferAttribute;
    const p = position.array as Float32Array;
    const n = normal.array as Float32Array;
    const rows = Math.min(samples.s.length, ROAD_ROWS);
    faces.forEach((face, f) => {
      for (let row = 0; row < ROAD_ROWS; row++) {
        const r = Math.min(row, rows - 1);
        const x = samples.x[r] ?? 0;
        const z = samples.z[r] ?? 0;
        const sine = samples.sin[r] ?? 0;
        const cosine = samples.cos[r] ?? 1;
        const nx = face.normal === 'up' ? 0 : face.normal * cosine;
        const ny = face.normal === 'up' ? 1 : 0;
        const nz = face.normal === 'up' ? 0 : -face.normal * sine;
        for (const [line, o, y] of [
          [0, face.o0, face.y0],
          [1, face.o1, face.y1],
        ] as const) {
          const v = ((f * 2 + line) * ROAD_ROWS + row) * 3;
          p[v] = x + o * cosine;
          p[v + 1] = y;
          p[v + 2] = z - o * sine;
          n[v] = nx;
          n[v + 1] = ny;
          n[v + 2] = nz;
        }
      }
    });
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }

  function updatePosts(samples: CentreLineSamples): void {
    const first = samples.s[0];
    const last = samples.s[samples.s.length - 1];
    let count = 0;
    if (first !== undefined && last !== undefined) {
      const centre = layout.barrierOffset + BARRIER_THICKNESS / 2;
      for (let s = Math.ceil(first / POST_STEP) * POST_STEP; s <= last; s += POST_STEP) {
        if (count + 2 > posts.instanceMatrix.count || !pointAt(samples, s, point)) break;
        setInstance(posts, count++, centre, 0, 1);
        setInstance(posts, count++, -centre, 0, 1);
      }
    }
    posts.count = count;
    posts.instanceMatrix.needsUpdate = true;
  }

  function updateScenery(samples: CentreLineSamples, items: readonly SceneryItem[]): void {
    drawn.length = 0;
    let treeCount = 0;
    let rockCount = 0;
    for (const item of items) {
      const mesh = item.kind === 'tree' ? trees : rocks;
      const index = item.kind === 'tree' ? treeCount : rockCount;
      if (index >= SCENERY_POOL || !pointAt(samples, item.s, point)) continue;
      setInstance(mesh, index, item.offset, (item.quarterTurns * Math.PI) / 2, item.scale);
      if (item.kind === 'tree') treeCount++;
      else rockCount++;
      drawn.push(item);
    }
    trees.count = treeCount;
    rocks.count = rockCount;
    trees.instanceMatrix.needsUpdate = true;
    rocks.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    update(samples, items) {
      updateRails(samples);
      updatePosts(samples);
      updateScenery(samples, items);
    },
    drawnScenery: () => drawn,
    dispose() {
      group.removeFromParent();
      for (const mesh of [posts, trees, rocks]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      rails.geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
