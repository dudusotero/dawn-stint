/**
 * The close pass's streak (spec 039 FR-004, plan D11): two thin white strips of wind along the car's
 * side facing the passed vehicle, one on the road and one at the height of the doors, pointed at
 * both ends and trailing back along the road. Made once at load and drawn by the stage through an
 * unlit bent material that fades in the fog; the corners are written per draw and parked under the
 * ground when unused, so nothing is created per frame (the mesh is never culled, so no bounds are
 * kept). Presentation only: no rule reads it.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import type { CentreLineSamples } from '../core/road-path';
import type { CloseStreakLook } from './close-look';
import { pointAt, type RoadPoint } from './props';

/** One strip, in metres and race ticks. */
export interface StreakStrip {
  /** Its middle, out from the car's side towards the passed vehicle. */
  readonly out: number;
  /** Its height above the ground. */
  readonly y: number;
  /** Its head, ahead of the car's middle (negative: behind it). */
  readonly head: number;
  /** Its length once grown, back from the head along the road. */
  readonly length: number;
  /** Its width at its widest. */
  readonly width: number;
  /** Ticks after the pass at which it starts. */
  readonly late: number;
}

/** The strip on the road (over the road's lines, 0.04 m, and the stretch mark, 0.07 m), then the doors'. */
export const STREAK_STRIPS: readonly StreakStrip[] = [
  { out: 0.14, y: 0.08, head: -1.3, length: 7, width: 0.24, late: 0 },
  { out: 0.1, y: 0.6, head: 0.7, length: 6, width: 0.16, late: 1 },
];
/** A strip grows back from its head to its whole length over this many ticks. */
export const STREAK_GROW_TICKS = 7;
/** The cross-sections from head to tail: their share of the length and of the width. */
const SECTIONS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.15, 0.7],
  [0.35, 1],
  [0.68, 0.55],
  [1, 0],
];

/** The road strip's two ends as last placed, for the debug rectangle. */
export interface StreakEnds {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };

/** Two corners per cross-section, their places written by `placeStreaks`. */
export function streakGeometry(): BufferGeometry {
  const geometry = new BufferGeometry();
  const corners = STREAK_STRIPS.length * SECTIONS.length * 2;
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners * 3), 3));
  const index: number[] = [];
  for (let s = 0; s < STREAK_STRIPS.length; s += 1) {
    for (let i = 0; i < SECTIONS.length - 1; i += 1) {
      const at = (s * SECTIONS.length + i) * 2;
      index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
  }
  geometry.setIndex(index);
  return geometry;
}

/** Puts every corner at `y` under the ground. */
export function parkStreaks(geometry: BufferGeometry, y: number): void {
  const position = geometry.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < position.count; i += 1) position.setXYZ(i, 0, y, 0);
  position.needsUpdate = true;
}

/**
 * Writes the strips beside the car of `look` on the drawn road; a strip that has not started yet has
 * no length. False, with nothing written to `ends`, when the road is not drawn that far back.
 */
export function placeStreaks(
  geometry: BufferGeometry,
  samples: CentreLineSamples,
  look: CloseStreakLook,
  ends: StreakEnds,
): boolean {
  const position = geometry.getAttribute('position') as BufferAttribute;
  for (let s = 0; s < STREAK_STRIPS.length; s += 1) {
    const strip = STREAK_STRIPS[s]!;
    const grown = Math.min(1, Math.max(0, look.since - strip.late + 1) / STREAK_GROW_TICKS);
    const middle = look.edge + look.toward * strip.out;
    for (let i = 0; i < SECTIONS.length; i += 1) {
      const [along, across] = SECTIONS[i]!;
      const place = look.place + strip.head - strip.length * grown * along;
      if (!pointAt(samples, place, point)) return false;
      const x = point.x + middle * point.cos;
      const z = point.z - middle * point.sin;
      const half = (strip.width / 2) * across;
      const at = (s * SECTIONS.length + i) * 2;
      position.setXYZ(at, x + half * point.cos, strip.y, z - half * point.sin);
      position.setXYZ(at + 1, x - half * point.cos, strip.y, z + half * point.sin);
      if (s > 0) continue;
      if (i === 0) {
        ends.ax = x;
        ends.az = z;
      } else if (i === SECTIONS.length - 1) {
        ends.bx = x;
        ends.bz = z;
      }
    }
  }
  position.needsUpdate = true;
  return true;
}
