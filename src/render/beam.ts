/**
 * The player's headlight beam (spec 008, FR-002, FR-004, research R2): its numbers, the light it
 * gives on the road computed with the formulas Three.js applies to a `SpotLight` (so the snapshot's
 * levels are those drawn), and which footprints lie in it. Pure, no Three.js. Presentation only.
 *
 * Light levels are spec 004's unit (`day-sky.ts`): 1 is a level white surface under the sun at its
 * highest. Places are in metres on the flat ground: `ahead` along the car's heading from the
 * middle of its nose, `side` across it.
 */

const DEG = Math.PI / 180;

export const BEAM = Object.freeze({
  /** The sector a vehicle is in the beam in, and the light's reach: metres from the nose. */
  reach: 30,
  /** Degrees to each side of the car's heading. */
  halfAngleDeg: 30,
  /** The light's source, metres above the middle of the nose (research R2: not drawn, casts no shadow). */
  mountHeight: 4,
  /** The point on the road the light is aimed at, metres ahead of the nose. */
  aimAhead: 20,
  /** Three's `SpotLight.distance`: the light's smooth window ends there, metres from the source. */
  cutoff: 32,
  /** Three's `SpotLight.penumbra`. */
  penumbra: 0.3,
  /** Three's `SpotLight.decay`: 0, so the road's light falls with the cosine only (research R2). */
  decay: 0,
  /** The light on a surface facing the source on the axis, at the night share 1, in light-level units. */
  peak: 1.95,
  /** Warm white, `#fff1d8`. */
  color: Object.freeze({ r: 1, g: 0xf1 / 255, b: 0xd8 / 255 }),
});

const CONE_COS = Math.cos(BEAM.halfAngleDeg * DEG);
const PENUMBRA_COS = Math.cos(BEAM.halfAngleDeg * DEG * (1 - BEAM.penumbra));
const AXIS_LENGTH = Math.hypot(BEAM.aimAhead, BEAM.mountHeight);
const TAN_HALF = Math.tan(BEAM.halfAngleDeg * DEG);

/** GLSL's smoothstep. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const u = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return u * u * (3 - 2 * u);
}

/**
 * The beam's light on a level white surface on the road at (`ahead`, `side`) from the nose, at the
 * night share `share`: Three's spot attenuation × its distance window × the cosine of incidence.
 */
export function beamLevelAt(ahead: number, side: number, share: number): number {
  const h = BEAM.mountHeight;
  const d = Math.hypot(ahead, h, side);
  if (d === 0) return 0;
  // The axis runs from the source to the aim point: (aimAhead, −h, 0).
  const angleCos = (ahead * BEAM.aimAhead + h * h) / (d * AXIS_LENGTH);
  const spot = smoothstep(CONE_COS, PENUMBRA_COS, angleCos);
  const window = Math.max(0, 1 - (d / BEAM.cutoff) ** 4) ** 2;
  const falloff = 1 / Math.max(d ** BEAM.decay, 0.01);
  return share * BEAM.peak * spot * window * falloff * (h / d);
}

/** FR-002's levels in the beam's middle, 10 m and 20 m ahead: the beam's plus the scene's. */
export function roadLevels(
  share: number,
  sceneLevel: number,
): { readonly road10: number; readonly road20: number } {
  return {
    road10: sceneLevel + beamLevelAt(10, 0, share),
    road20: sceneLevel + beamLevelAt(20, 0, share),
  };
}

export interface GroundPoint {
  readonly x: number;
  readonly z: number;
}

/** Spacing of the points tested along a footprint's edges, metres. */
const EDGE_STEP = 0.5;

/**
 * True when any part of the footprint `corners` (in order around it) lies in the beam's sector:
 * within `BEAM.reach` of `nose` and `BEAM.halfAngleDeg` of `forward` (a unit vector). Tests every
 * corner, a point every `EDGE_STEP` along each edge, and each edge against the sector's two sides.
 */
export function footprintInBeam(
  nose: GroundPoint,
  forward: GroundPoint,
  corners: readonly GroundPoint[],
): boolean {
  const inSector = (x: number, z: number): boolean => {
    const dx = x - nose.x;
    const dz = z - nose.z;
    const ahead = dx * forward.x + dz * forward.z;
    if (ahead < 0) return false;
    const side = dx * forward.z - dz * forward.x;
    return (
      ahead * ahead + side * side <= BEAM.reach * BEAM.reach && Math.abs(side) <= ahead * TAN_HALF
    );
  };
  const sides = [1, -1].map((sign) => {
    const c = Math.cos(BEAM.halfAngleDeg * DEG);
    const s = Math.sin(BEAM.halfAngleDeg * DEG) * sign;
    // Rotate `forward` by ±half-angle on the ground.
    return {
      x: nose.x + BEAM.reach * (c * forward.x + s * forward.z),
      z: nose.z + BEAM.reach * (c * forward.z - s * forward.x),
    };
  });
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i] as GroundPoint;
    const b = corners[(i + 1) % corners.length] as GroundPoint;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(length / EDGE_STEP));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      if (inSector(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return true;
    }
    for (const end of sides) if (segmentsCross(nose, end, a, b)) return true;
  }
  return false;
}

/** Whether the segments p1–p2 and q1–q2 cross or touch. */
function segmentsCross(
  p1: GroundPoint,
  p2: GroundPoint,
  q1: GroundPoint,
  q2: GroundPoint,
): boolean {
  const cross = (o: GroundPoint, a: GroundPoint, b: GroundPoint) =>
    (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const d1 = cross(q1, q2, p1);
  const d2 = cross(q1, q2, p2);
  const d3 = cross(p1, p2, q1);
  const d4 = cross(p1, p2, q2);
  return d1 * d2 <= 0 && d3 * d4 <= 0 && !(d1 === 0 && d2 === 0);
}
