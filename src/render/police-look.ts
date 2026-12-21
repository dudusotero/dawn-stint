/**
 * The police as drawn (spec 026 FR-003, research R5, R6): which car's light bar flashes and in what
 * colour, where the pursuer stands behind the player's car, and the light bar's lamps on a police
 * model. Pure, no Three.js; presentation only, read from the race's pursuit and the drawn tick.
 */
import type { Pursuit } from '../core/police';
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
