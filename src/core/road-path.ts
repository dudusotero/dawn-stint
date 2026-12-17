/**
 * The endless winding road, a function of the seed only. Along its length `s` (metres from the
 * start) the road is a sequence of straights and curves; its heading (the angle of its direction
 * from straight ahead, +Z, positive toward the car's left, +X) stays within ±7°. A curve's
 * curvature rises linearly over its first quarter, holds over the middle half and falls back to
 * zero over the last quarter, so the direction has no corner and the sharpness changes gradually.
 * Segments are generated lazily from the seeded RNG as far as asked for. Each segment draws its
 * length (and a curve its stretch limit) from the harder days' table for the day of its start
 * place (spec 011, `difficulty.ts`), so the road grows harder along its length and every segment
 * that starts on day 1's road is exactly the road of specs 002 to 010.
 */
import { difficulty, roadDayAt } from './difficulty';
import { createRng, nextFloat, type Rng } from './rng';
import { cos, sin } from './trig';

const DEG = 3.141592653589793 / 180;

export const MAX_HEADING_DEG = 7;
export const MIN_TURN_DEG = 4;
/** Per metre: day 1's sharpest radius of 250 m (later days' come from `difficulty`). */
export const MAX_CURVATURE = 1 / 250;
export const START_STRAIGHT = 80;
/** Day 1's ranges (later days' come from `difficulty`). */
export const STRAIGHT_LENGTH: readonly [number, number] = [40, 120];
export const CURVE_LENGTH: readonly [number, number] = [80, 200];

const MAX_HEADING = MAX_HEADING_DEG * DEG;
const MIN_TURN = MIN_TURN_DEG * DEG;

export type Side = 1 | -1;

export interface RoadSegment {
  kind: 'straight' | 'curve';
  start: number;
  length: number;
  headingStart: number;
  headingEnd: number;
  /** +1 curving left, −1 right, 0 straight. */
  side: Side | 0;
  /** Curvature over the curve's middle half, per metre; 0 on a straight. */
  peakCurvature: number;
}

export interface RoadPath {
  seed: number;
  rng: Rng;
  segments: RoadSegment[];
  /** The last two curves' sides, oldest first. */
  recentSides: Side[];
}

export interface CurveEntry {
  side: 'left' | 'right';
  start: number;
  length: number;
}

export interface CentreLineSamples {
  s: number[];
  x: number[];
  z: number[];
  sin: number[];
  cos: number[];
}

export function createRoadPath(seed: number): RoadPath {
  return {
    seed,
    rng: createRng(seed),
    segments: [
      {
        kind: 'straight',
        start: 0,
        length: START_STRAIGHT,
        headingStart: 0,
        headingEnd: 0,
        side: 0,
        peakCurvature: 0,
      },
    ],
    recentSides: [],
  };
}

function between(rng: Rng, [low, high]: readonly [number, number]): number {
  return low + (high - low) * nextFloat(rng);
}

function lastSegment(path: RoadPath): RoadSegment {
  const last = path.segments[path.segments.length - 1];
  if (!last) throw new Error('road path has no segment');
  return last;
}

function addCurve(path: RoadPath, start: number, heading: number): RoadSegment {
  const { rng, recentSides } = path;
  const roomLeft = MAX_HEADING - heading;
  const roomRight = MAX_HEADING + heading;
  const allowed: Side[] = [];
  const blocked = recentSides.length === 2 && recentSides[0] === recentSides[1];
  if (roomLeft >= MIN_TURN && !(blocked && recentSides[0] === 1)) allowed.push(1);
  if (roomRight >= MIN_TURN && !(blocked && recentSides[0] === -1)) allowed.push(-1);
  // Two curves to one side turn the heading by at least 8° from ≥ −7°, so the other side always
  // has room: `allowed` is never empty.
  const side: Side = allowed.length === 2 ? (nextFloat(rng) < 0.5 ? 1 : -1) : (allowed[0] ?? 1);
  const room = side === 1 ? roomLeft : roomRight;
  const turn = MIN_TURN + (room - MIN_TURN) * nextFloat(rng);
  const headingEnd = heading + side * turn;
  // Stretched if needed so the peak curvature 4Δ/(3L) stays within the day's maximum.
  const day = difficulty(roadDayAt(start));
  const maxCurvature = 1 / day.sharpestRadius;
  const length = Math.max(between(rng, day.curve), (4 * turn) / (3 * maxCurvature));
  recentSides.push(side);
  if (recentSides.length > 2) recentSides.shift();
  return {
    kind: 'curve',
    start,
    length,
    headingStart: heading,
    headingEnd,
    side,
    peakCurvature: (4 * (headingEnd - heading)) / (3 * length),
  };
}

/** Adds segments until the road reaches beyond `s`. */
export function ensureRoad(path: RoadPath, s: number): void {
  let last = lastSegment(path);
  while (last.start + last.length <= s) {
    const start = last.start + last.length;
    const heading = last.headingEnd;
    const next: RoadSegment =
      last.kind === 'straight'
        ? addCurve(path, start, heading)
        : {
            kind: 'straight',
            start,
            length: between(path.rng, difficulty(roadDayAt(start)).straight),
            headingStart: heading,
            headingEnd: heading,
            side: 0,
            peakCurvature: 0,
          };
    path.segments.push(next);
    last = next;
  }
}

/** The segment holding road distance `s`; before the start, the first straight. */
export function segmentAt(path: RoadPath, s: number): RoadSegment {
  ensureRoad(path, s);
  const { segments } = path;
  let low = 0;
  let high = segments.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if ((segments[mid] as RoadSegment).start <= s) low = mid;
    else high = mid - 1;
  }
  return segments[low] as RoadSegment;
}

/** The road's heading at `s`, in radians, in closed form. */
export function headingAt(path: RoadPath, s: number): number {
  const seg = segmentAt(path, s);
  if (seg.kind === 'straight') return seg.headingStart;
  const q = seg.length / 4;
  const k = seg.peakCurvature;
  const u = s - seg.start;
  if (u <= q) return seg.headingStart + (k * u * u) / (2 * q);
  if (u <= 3 * q) return seg.headingStart + (k * q) / 2 + k * (u - q);
  const w = seg.length - u;
  return seg.headingEnd - (k * w * w) / (2 * q);
}

/** The road's curvature at `s`, per metre, positive turning left. */
export function curvatureAt(path: RoadPath, s: number): number {
  const seg = segmentAt(path, s);
  if (seg.kind === 'straight') return 0;
  const q = seg.length / 4;
  const u = s - seg.start;
  if (u <= q) return (seg.peakCurvature * u) / q;
  if (u <= 3 * q) return seg.peakCurvature;
  return (seg.peakCurvature * (seg.length - u)) / q;
}

/** The curve segments that start before `s`, one entry per curve (one bend to one side). */
export function curvesUntil(path: RoadPath, s: number): CurveEntry[] {
  ensureRoad(path, s);
  const curves: CurveEntry[] = [];
  for (const seg of path.segments) {
    if (seg.start >= s) break;
    if (seg.kind === 'curve') {
      curves.push({
        side: seg.side === 1 ? 'left' : 'right',
        start: seg.start,
        length: seg.length,
      });
    }
  }
  return curves;
}

export function roadAt(path: RoadPath, s: number): 'straight' | 'left' | 'right' {
  const seg = segmentAt(path, s);
  if (seg.kind === 'straight') return 'straight';
  return seg.side === 1 ? 'left' : 'right';
}

/** Displacement (x, z) along the centre line from `a` to `b`, midpoint rule in steps ≤ `step`. */
function integrate(path: RoadPath, a: number, b: number, step: number): [number, number] {
  const n = Math.max(1, Math.ceil(Math.abs(b - a) / step));
  const h = (b - a) / n;
  let x = 0;
  let z = 0;
  for (let i = 0; i < n; i += 1) {
    const theta = headingAt(path, a + (i + 0.5) * h);
    x += h * sin(theta);
    z += h * cos(theta);
  }
  return [x, z];
}

/**
 * Centre-line points at `s = from + i × step` for `i` in [0, count), relative to the centre line at
 * `anchor`, with the heading's sine and cosine at each point. Positions are integrated from sample
 * to sample with the midpoint rule, so on a grid fixed to the road (a `from` on multiples of
 * `step`) the relative position of two samples does not depend on the anchor.
 */
export function sampleCentreLine(
  path: RoadPath,
  anchor: number,
  from: number,
  step: number,
  count: number,
): CentreLineSamples {
  const out: CentreLineSamples = { s: [], x: [], z: [], sin: [], cos: [] };
  // Position of the first sample relative to the anchor.
  const [ax, az] = integrate(path, anchor, from, step);
  let x = ax;
  let z = az;
  for (let i = 0; i < count; i += 1) {
    const s = from + i * step;
    if (i > 0) {
      const theta = headingAt(path, s - step / 2);
      x += step * sin(theta);
      z += step * cos(theta);
    }
    const theta = headingAt(path, s);
    out.s.push(s);
    out.x.push(x);
    out.z.push(z);
    out.sin.push(sin(theta));
    out.cos.push(cos(theta));
  }
  return out;
}

/**
 * Removes the leading segments that end before `s`, keeping at least the segment holding `s` and
 * the last segment. The RNG and `recentSides` are untouched, so queries at or after `s` and every
 * segment generated later are the same as on the unpruned path. Queries before the first remaining
 * segment are not supported.
 */
export function dropRoadBefore(path: RoadPath, s: number): void {
  const { segments } = path;
  let drop = 0;
  while (drop < segments.length - 1) {
    const seg = segments[drop] as RoadSegment;
    if (seg.start + seg.length >= s) break;
    drop += 1;
  }
  if (drop > 0) segments.splice(0, drop);
}
