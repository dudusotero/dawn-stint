/**
 * Pure camera and horizon math for the race view and the title screen's (no Three.js import, so
 * Vitest can test it).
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
/** Where the race's horizon line sits, as a share of the viewport height from the top. */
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
  /** Metres to the road's left (+X) of the aim point; 0 for the race. */
  readonly aimSide: number;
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
export function distanceFor(aspect: number, baseDistance: number = BASE_DISTANCE): number {
  return baseDistance * Math.pow(Math.max(1, 1 / aspect), 0.4);
}

/**
 * A camera pose: orientation, distance at aspect 1 and wider, aim point and horizon share. Both
 * cameras keep one orientation at every viewport size; only the distance and the field of view
 * adapt to the aspect ratio.
 */
export interface CameraParams {
  readonly tiltDeg: number;
  readonly rotationDeg: number;
  readonly baseDistance: number;
  /** The aim point is this many metres ahead of the car along the road. */
  readonly aimAhead: number;
  /** The aim point is this many metres to the road's left (+X) of its centre line; positive puts the car right of centre. */
  readonly aimSide: number;
  readonly horizonShare: number;
}

/** The race camera: today's constants. `frameFor(aspect)` uses it. */
export const RACE_CAMERA: CameraParams = {
  tiltDeg: TILT_DEG,
  rotationDeg: ROTATION_DEG,
  baseDistance: BASE_DISTANCE,
  aimAhead: AIM_AHEAD,
  aimSide: 0,
  horizonShare: HORIZON_SHARE,
};

/**
 * The title screen's camera (research R6): lower, closer and with more sky, same rotation as the
 * race's so the move to the race has no turn. Its aim side depends on the aspect: pass
 * `{ ...TITLE_CAMERA, aimSide: titleAimSide(aspect) }` to `frameFor`.
 */
export const TITLE_CAMERA: CameraParams = {
  tiltDeg: 34,
  rotationDeg: ROTATION_DEG,
  baseDistance: 34,
  // Research R6 started at 10 m; 3 m keeps the car's box in the middle band at every size.
  aimAhead: 3,
  aimSide: 0,
  horizonShare: 0.32,
};

/**
 * The title camera's aim side for a viewport aspect: in landscape the menu stands on the left, so
 * the aim moves to the road's left and the car shows right of centre; in portrait the menu is at
 * the bottom and the car stays centred.
 */
export function titleAimSide(aspect: number): number {
  return aspect >= 1 ? 5 : 0;
}

/** Smoothstep easing of `t`, clamped to [0, 1]; monotone, 0 at 0 and exactly 1 at 1 (the camera move's curve). */
export function ease(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * (3 - 2 * t);
}

/** The camera for a viewport of this aspect ratio (width / height), the race's unless `params` says otherwise. */
export function frameFor(aspect: number, params: CameraParams = RACE_CAMERA): Frame {
  const distance = distanceFor(aspect, params.baseDistance);
  const tilt = params.tiltDeg * DEG;
  // The line of sight to the horizon's tangent point sits (tilt − dip) above the optical axis.
  // Solve the vertical field of view so it lands at the horizon share.
  const ndcY = 1 - 2 * params.horizonShare;
  const fovFor = (dip: number) => (2 * Math.atan(Math.tan(tilt - dip) / ndcY)) / DEG;
  const frame = buildFrame(
    params.tiltDeg,
    params.rotationDeg,
    distance,
    fovFor,
    params.aimAhead,
    params.aimSide,
  );
  // The share the field of view was solved for, rather than its round trip through the tangents.
  return { ...frame, horizonShare: params.horizonShare };
}

/**
 * The camera between two frames for Play's move (research R6): tilt, distance, field of view and
 * aim point move linearly in `t`, the position and the horizon follow from them. `t` is already
 * eased (the handover's `cameraT`, smoothstep): no second easing here. At `t` ≥ 1 it is `to`,
 * exactly; at `t` ≤ 0 it is `from`. The rotation is the target's (both cameras share it). `aspect`
 * is the viewport's, kept in the signature for the call site.
 */
export function frameBetween(from: Frame, to: Frame, t: number, aspect: number): Frame {
  void aspect;
  if (t >= 1) return to;
  if (t <= 0) return from;
  const mix = (a: number, b: number) => (1 - t) * a + t * b;
  const fovDeg = mix(from.fovDeg, to.fovDeg);
  return buildFrame(
    mix(from.tiltDeg, to.tiltDeg),
    to.rotationDeg,
    mix(from.distance, to.distance),
    () => fovDeg,
    mix(from.aimAhead, to.aimAhead),
    mix(from.aimSide, to.aimSide),
  );
}

/** Places the camera and its horizon; `fovFor(dip)` gives the vertical field of view in degrees. */
function buildFrame(
  tiltDeg: number,
  rotationDeg: number,
  distance: number,
  fovFor: (dip: number) => number,
  aimAhead: number,
  aimSide: number,
): Frame {
  const tilt = tiltDeg * DEG;
  const rotation = rotationDeg * DEG;
  // Turned from +Z toward −X: seen from the camera the road then leans toward the top left, as in
  // the concept images. `createBendUniforms` in `bend.ts` uses the same heading.
  const heading = { x: -Math.sin(rotation), z: Math.cos(rotation) };
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);

  const target = { x: aimSide, y: 0, z: aimAhead };
  const position = {
    x: target.x - distance * cosTilt * heading.x,
    y: target.y + distance * sinTilt,
    z: target.z - distance * cosTilt * heading.z,
  };

  // The camera's height over the car's ground and how far behind the car it is along the heading.
  const height = position.y;
  const behind = -(position.x * heading.x + position.z * heading.z);
  const horizonDistance = horizonTangent(behind, height, BEND_RADIUS);

  // The line of sight to the tangent point dips below the horizontal by atan(f* / R).
  const dip = Math.atan(horizonDistance / BEND_RADIUS);
  const fovDeg = fovFor(dip);
  const horizonShare = (1 - Math.tan(tilt - dip) / Math.tan((fovDeg * DEG) / 2)) / 2;

  return {
    tiltDeg,
    rotationDeg,
    distance,
    fovDeg,
    bendRadius: BEND_RADIUS,
    aimAhead,
    aimSide,
    position,
    target,
    heading,
    horizonDistance,
    horizonShare,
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
