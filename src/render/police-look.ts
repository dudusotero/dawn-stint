/**
 * The police as drawn (spec 026 FR-003, research R5, R6): which car's light bar flashes and in what
 * colour, where the pursuer stands behind the player's car, and the light bar's lamps on a police
 * model. Pure, no Three.js; presentation only, read from the race's pursuit and the drawn tick.
 */
import type { Pursuit } from '../core/police';
import { projectShare, type Frame } from './framing';
import type { LampPlace } from './lamps';

/** Ticks each colour of a flashing light bar shows: red on even `⌊tick / 15⌋`, blue on odd. */
export const FLASH_TICKS = 15;
/** The pursuer's centre behind the car's while the pursuit is under way, metres. */
export const PURSUER_GAP = 8;
/** Ticks the pursuer takes to drop back out of view after a clean end. */
export const DROP_BACK_TICKS = 120;
/** How fast it drops back: `0.004 k²` metres more for the `k` ticks after the clean end. */
const DROP_BACK_RATE = 0.004;

export type LightBar = 'red' | 'blue' | 'dark';

/** The lit half of a flashing light bar at the drawn `tick`. */
export function flashColour(tick: number): 'red' | 'blue' {
  return Math.floor(tick / FLASH_TICKS) % 2 === 0 ? 'red' : 'blue';
}

/** True while the pursuit's light bars flash: `start ≤ tick < end` of the drawn tick. */
export function flashing(pursuit: Pursuit | null, tick: number): boolean {
  return pursuit !== null && tick >= pursuit.start && tick < pursuit.end;
}

/**
 * The pursuer's gap behind the car's centre at the drawn `tick`, or null while it is not drawn:
 * 8 m during the pursuit, then dropping back for 120 ticks after its clean end. A race busted
 * keeps its last picture (its tick stays inside the pursuit).
 */
export function pursuerGap(pursuit: Pursuit | null, tick: number): number | null {
  if (pursuit === null || tick < pursuit.start) return null;
  if (tick < pursuit.end) return PURSUER_GAP;
  const k = tick - pursuit.end;
  return k < DROP_BACK_TICKS ? PURSUER_GAP + DROP_BACK_RATE * k * k : null;
}

/** The centre line at the pursuer's place, around the anchor: its point and its heading's sine and cosine. */
export interface CentrePoint {
  readonly x: number;
  readonly z: number;
  readonly sin: number;
  readonly cos: number;
}

/** The share of the viewport's width the pursuer keeps clear of either side. */
export const PURSUER_EDGE_MARGIN = 0.01;

/** True when the box of a vehicle of `size` at `offset` from `at` lies within the viewport's width, short of its margins. */
function insideWidth(
  at: CentrePoint,
  offset: number,
  size: { readonly length: number; readonly width: number; readonly height: number },
  frame: Frame,
  aspect: number,
): boolean {
  // The road's direction is (sin, cos) on the ground; its left normal (cos, −sin).
  const cx = at.x + offset * at.cos;
  const cz = at.z - offset * at.sin;
  for (const across of [-size.width / 2, size.width / 2]) {
    for (const along of [-size.length / 2, size.length / 2]) {
      for (const y of [0, size.height]) {
        const point = {
          x: cx + across * at.cos + along * at.sin,
          y,
          z: cz - across * at.sin + along * at.cos,
        };
        const { x } = projectShare(point, frame, aspect);
        if (x < PURSUER_EDGE_MARGIN || x > 1 - PURSUER_EDGE_MARGIN) return false;
      }
    }
  }
  return true;
}

/**
 * The pursuer's place across the road (spec 026 FR-003, review of PR #122): the car's `offset`
 * while the pursuer's box fits the viewport's width there, else eased toward the road's centre
 * just far enough that it does (on a portrait screen with the car near a barrier). Continuous in
 * the car's place, so the pursuer never jumps; the centre when even that does not fit.
 */
export function pursuerOffset(
  offset: number,
  at: CentrePoint,
  size: { readonly length: number; readonly width: number; readonly height: number },
  frame: Frame,
  aspect: number,
): number {
  if (insideWidth(at, offset, size, frame, aspect)) return offset;
  if (!insideWidth(at, 0, size, frame, aspect)) return 0;
  // Bisect the share of the offset kept: `low` never fits, `high` always does.
  let low = 1;
  let high = 0;
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2;
    if (insideWidth(at, offset * mid, size, frame, aspect)) high = mid;
    else low = mid;
  }
  return offset * high;
}

/**
 * The police model's light bar (measured from `police.glb`: on the roof, from 0.92 to 1 of its
 * height, its two halves ±0.147 of its width from the middle, a little ahead of its centre), as two
 * lamps a little larger than the bar so they cover it: the left half first, then the right.
 */
export function lightBarPlaces(
  length: number,
  width: number,
  height: number,
): readonly [LampPlace, LampPlace] {
  const x = 0.147 * width;
  const y = 0.962 * height;
  const z = 0.031 * length;
  const size = { width: 0.12 * width, height: 0.09 * height, depth: 0.075 * length };
  return [
    { x, y, z, ...size },
    { x: -x, y, z, ...size },
  ];
}
