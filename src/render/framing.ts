/**
 * Pure camera and horizon math for the race view (no Three.js import, so Vitest can test it).
 *
 * Units are metres and degrees. The road runs along +Z and the car stands at the origin. The
 * camera keeps one orientation at every viewport size (tilt 58°, rotation 12°; constitution VIII,
 * design FR-051); only its distance and vertical field of view adapt to the aspect ratio. The
 * ground bends away along the camera's heading (`bendDrop`), so the horizon is a straight, level
 * line that this module places at `HORIZON_SHARE` of the viewport height. Presentation only: no
 * value here feeds back into the core.
 */

/** Camera pitch below the horizontal, in degrees. */
export const TILT_DEG = 58;
/** Camera heading turned from the road's direction about the vertical axis, in degrees. */
export const ROTATION_DEG = 12;
/** Radius of the curved ground, in metres. */
export const BEND_RADIUS = 50;
/** The camera aims at the road's centre line this many metres ahead of the car. */
export const AIM_AHEAD = 6;
/** Camera-to-aim distance at aspect 1 and wider, in metres. */
export const BASE_DISTANCE = 52;
/** Where the horizon line sits, as a share of the viewport height from the top. */
export const HORIZON_SHARE = 0.175;
/** Near and far planes of the camera, in metres. */
export const NEAR = 1;
export const FAR = 400;

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Frame {
  readonly tiltDeg: number;
  readonly rotationDeg: number;
  /** Camera to aim point, in metres. */
  readonly distance: number;
  /** Vertical field of view, in degrees. */
  readonly fovDeg: number;
  readonly bendRadius: number;
  readonly aimAhead: number;
  /** Camera position in world space. */
  readonly position: Vec3;
  /** The aim point the camera looks at (`lookAt`). */
  readonly target: Vec3;
  /** Unit vector of the camera's heading on the ground (x, z), along which the ground bends. */
  readonly heading: { readonly x: number; readonly z: number };
  /** Ground distance along the heading from the car to the horizon tangent point, in metres. */
  readonly horizonDistance: number;
  readonly horizonShare: number;
}

/** A point on the viewport: x from 0 (left) to 1 (right), y from 0 (top) to 1 (bottom). */
export interface Share {
  readonly x: number;
  readonly y: number;
  /** Distance in front of the camera along its view direction (negative: behind it). */
  readonly depth: number;
}

const DEG = Math.PI / 180;

/** How far the ground has dropped `f` metres ahead of the car along the heading. Mirrored by the shader in `bend.ts`. */
export function bendDrop(f: number, radius: number): number {
  return (f * f) / (2 * radius);
}

/**
 * The ground distance ahead of the car at which the line of sight from a camera `height` metres
 * above the car's ground and `behind` metres behind it (along the heading) grazes the bent ground.
 */
export function horizonTangent(behind: number, height: number, radius: number): number {
  return -behind + Math.sqrt(behind * behind + 2 * radius * height);
}

/** Camera-to-aim distance for a viewport aspect (width / height): farther in portrait so the road's width fits. */
export function distanceFor(aspect: number): number {
  return BASE_DISTANCE * Math.pow(Math.max(1, 1 / aspect), 0.4);
}

/** The camera for a viewport of this aspect ratio (width / height). */
export function frameFor(aspect: number): Frame {
  const distance = distanceFor(aspect);
  const tilt = TILT_DEG * DEG;
  const rotation = ROTATION_DEG * DEG;
  // Turned from +Z toward −X: seen from the camera the road then leans toward the top left, as in
  // the concept images. `createBendUniforms` in `bend.ts` uses the same heading.
  const heading = { x: -Math.sin(rotation), z: Math.cos(rotation) };
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);

  const target = { x: 0, y: 0, z: AIM_AHEAD };
  const position = {
    x: target.x - distance * cosTilt * heading.x,
    y: target.y + distance * sinTilt,
    z: target.z - distance * cosTilt * heading.z,
  };

  // The camera's height over the car's ground and how far behind the car it is along the heading.
  const height = position.y;
  const behind = -(position.x * heading.x + position.z * heading.z);
  const horizonDistance = horizonTangent(behind, height, BEND_RADIUS);

  // The line of sight to the tangent point dips below the horizontal by atan(f* / R); it sits
  // (tilt − dip) above the optical axis. Solve the vertical field of view so it lands at the share.
  const dip = Math.atan(horizonDistance / BEND_RADIUS);
  const ndcY = 1 - 2 * HORIZON_SHARE;
  const halfFov = Math.atan(Math.tan(tilt - dip) / ndcY);

  return {
    tiltDeg: TILT_DEG,
    rotationDeg: ROTATION_DEG,
    distance,
    fovDeg: (2 * halfFov) / DEG,
    bendRadius: BEND_RADIUS,
    aimAhead: AIM_AHEAD,
    position,
    target,
    heading,
    horizonDistance,
    horizonShare: HORIZON_SHARE,
  };
}

/** A world point after the ground bend (the car at the origin), as the shader draws it. */
export function bendPoint(point: Vec3, frame: Frame): Vec3 {
  const f = point.x * frame.heading.x + point.z * frame.heading.z;
  return { x: point.x, y: point.y - bendDrop(f, frame.bendRadius), z: point.z };
}

/**
 * Projects a world point, bent first, to viewport shares with the camera of `frame` and the
 * viewport `aspect` (width / height). Mirrors Three's `Vector3.project` with a camera placed at
 * `frame.position` looking at `frame.target` with the world's up.
 */
export function projectShare(point: Vec3, frame: Frame, aspect: number): Share {
  const p = bendPoint(point, frame);
  const forward = normalize(sub(frame.target, frame.position));
  const right = normalize(cross(forward, { x: 0, y: 1, z: 0 }));
  const up = cross(right, forward);
  const d = sub(p, frame.position);
  const depth = dot(d, forward);
  const tanHalf = Math.tan((frame.fovDeg * DEG) / 2);
  const ndcX = dot(d, right) / (depth * tanHalf * aspect);
  const ndcY = dot(d, up) / (depth * tanHalf);
  return { x: (ndcX + 1) / 2, y: (1 - ndcY) / 2, depth };
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

function normalize(a: Vec3): Vec3 {
  const length = Math.sqrt(dot(a, a));
  return { x: a.x / length, y: a.y / length, z: a.z / length };
}
