import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { ASSETS, type VisualKey } from '../assets/manifest';
import { swatch } from '../assets/palette';
import { ROAD_LAYOUT, type RoadLayout } from '../core/road';
import type { CentreLineSamples } from '../core/road-path';
import { BARRIER_THICKNESS } from '../core/scenery';
import { applyBend, type BendUniforms } from './bend';
import { perWindow, ROAD_ROWS } from './road-window';
import { bandsFor } from './speed-bands';

/**
 * The code-built barrier of the manifest key `road.barrier`, in metres, drawn along the moving road
 * around the floating origin (research R6): built once with a fixed size and rewritten per frame
 * from the core's centre-line samples. The rails are ribbons with one vertex row per sample, the
 * posts an `InstancedMesh` pool whose matrices and `count` are set per frame. The landscape beside
 * the road is `landscape.ts`. Presentation only (constitution III).
 */

/** The barrier: a rail on posts whose inner face is at `barrierOffset`. */
export { BARRIER_THICKNESS };
export const BARRIER_RAIL_BOTTOM = 0.45;
export const BARRIER_HEIGHT = 0.75;
const POST_SIZE = 0.15;
/** Posts stand at road distances that are multiples of this, in metres. */
export const POST_STEP = 4;

/** Posts per side in the drawn window: one every `POST_STEP` metres over its 150 m (38). */
const POSTS_PER_SIDE = perWindow(POST_STEP);

/** The barrier's colour (the palette's steel). */
export const BARRIER_COLOUR = swatch('steel');
/**
 * The snow's tint on the rails' sides, the inner half of their tops and the posts; the tops' outer
 * half keeps its steel. The white ground passes the steel's lightness halfway through the snow's
 * ramp, so the dark tone comes before that, fully from cover 1 ÷ `mix` on, and one of the two stands
 * out from the ground and the shoulder at every cover (spec 018 FR-003, plan D6). Both show on both
 * barriers: the camera sees the left one mostly from above and the right one from the side.
 */
export const BARRIER_SNOW = Object.freeze({ tint: swatch('tracks'), mix: 4 });

export interface Props {
  readonly group: Group;
  /** Rewrites the rails and the posts around the floating origin from the drawn window's `samples`. */
  update(samples: CentreLineSamples): void;
  /** Frees the geometries and materials; the group is removed from its parent. */
  dispose(): void;
}

/** The manifest must still name a code builder for a key this module builds. */
function requireCodeBuilder(key: VisualKey, builder: 'barrier'): void {
  const source = ASSETS[key];
  if (source.kind !== 'code' || source.builder !== builder) {
    throw new Error(`Asset ${key} is not the code-built ${builder}`);
  }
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
  /** Keeps its steel in the snow (`BARRIER_SNOW`). */
  readonly steel?: boolean;
}

/**
 * The faces of both rails: inner, the top's two halves and outer for each side (`side` 1 is the left, −1 the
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
    const middle = (inner + outer) / 2;
    const half = (a: number, b: number, steel: boolean): RailFace => ({
      o0: Math.min(a, b),
      y0: top,
      o1: Math.max(a, b),
      y1: top,
      normal: 'up',
      steel,
    });
    const [low, high] = side === 1 ? [bottom, top] : [top, bottom];
    faces.push(
      { o0: inner, y0: low, o1: inner, y1: high, normal: -side as 1 | -1 },
      half(inner, middle, false),
      half(middle, outer, true),
      { o0: outer, y0: high, o1: outer, y1: low, normal: side },
    );
  }
  return faces;
}

/**
 * The rail ribbons: `ROAD_ROWS` rows per face line, indices fixed, positions rewritten per frame;
 * one group for the faces the snow darkens (material 0) and one for the steel ones (material 1).
 */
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
  const write = (f: number): void => {
    const line0 = f * 2 * ROAD_ROWS;
    const line1 = line0 + ROAD_ROWS;
    for (let row = 0; row < ROAD_ROWS - 1; row++) {
      const a = line0 + row;
      const b = line0 + row + 1;
      const c = line1 + row + 1;
      const d = line1 + row;
      indices.push(a, b, c, a, c, d);
    }
  };
  faces.forEach((face, f) => !face.steel && write(f));
  const darkened = indices.length;
  faces.forEach((face, f) => face.steel && write(f));
  geometry.addGroup(0, darkened, 0);
  geometry.addGroup(darkened, indices.length - darkened, 1);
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

  const darkenedMaterial = new MeshLambertMaterial({ color: BARRIER_COLOUR });
  const steelMaterial = new MeshLambertMaterial({ color: BARRIER_COLOUR });
  // The posts keep their plain colour (spec 055 FR-001): their own material, without the bands. It
  // compiles to the program the asphalt already uses, and the posts are their own mesh anyway.
  const postMaterial = new MeshLambertMaterial({ color: BARRIER_COLOUR });
  const materials = [darkenedMaterial, steelMaterial];
  const railBands = bandsFor('barrier-rails');
  applyBend(darkenedMaterial, uniforms, { snow: BARRIER_SNOW, bands: railBands });
  applyBend(steelMaterial, uniforms, { bands: railBands });
  applyBend(postMaterial, uniforms, { snow: BARRIER_SNOW, bands: bandsFor('barrier-posts') });

  const group = new Group();
  group.name = 'props';

  const faces = railFaces(layout);
  const rails = new Mesh(railGeometry(faces), materials);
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
  const posts = pool(postGeometry(), postMaterial, POSTS_PER_SIDE * 2, 'barrier-posts');
  posts.receiveShadow = true;
  group.add(rails, posts);

  // Scratch values reused by every update, so a frame allocates nothing that lasts.
  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  const matrix = new Matrix4();
  const place = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  const up = new Vector3(0, 1, 0);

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

  return {
    group,
    update(samples) {
      updateRails(samples);
      updatePosts(samples);
    },
    dispose() {
      group.removeFromParent();
      for (const mesh of [posts]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      rails.geometry.dispose();
      for (const material of materials) material.dispose();
      postMaterial.dispose();
    },
  };
}
