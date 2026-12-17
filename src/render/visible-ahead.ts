/**
 * How much of the road ahead of the car the player can see (FR-006). Pure (no Three.js import, so
 * Vitest can test it); presentation only, nothing here feeds back into the core.
 *
 * The samples are the core's centre line (`sampleCentreLine`) relative to the anchor, the centre
 * line at the car's distance, which the floating origin puts at the scene's origin (research R6,
 * R7). The walk starts at the anchor and stops at the first sample that leaves the viewport or lies
 * beyond the horizon tangent distance along the camera's heading.
 */
import { projectShare, type Frame } from './framing';

/** Centre-line samples as `sampleCentreLine` returns them (only the fields read here). */
export interface CentreLine {
  readonly s: readonly number[];
  readonly x: readonly number[];
  readonly z: readonly number[];
}

/**
 * The road distance, in metres, from the anchor to the last centre-line sample ahead of it that is
 * inside the viewport and not beyond the horizon; 0 when none is. The samples must be in order of
 * road distance; those behind the anchor (z < 0, the road never turns back) are skipped, and the
 * anchor's road distance is interpolated between the samples around the origin, so the samples need
 * not start at the anchor.
 */
export function visibleAhead(samples: CentreLine, frame: Frame, aspect: number): number {
  const { s, x, z } = samples;
  const count = Math.min(s.length, x.length, z.length);
  let first = 0;
  while (first < count && (z[first] as number) < 0) first += 1;
  if (first >= count) return 0;

  let anchor = s[first] as number;
  if (first > 0) {
    const zBefore = z[first - 1] as number;
    const zAfter = z[first] as number;
    const sBefore = s[first - 1] as number;
    anchor = sBefore + ((anchor - sBefore) * -zBefore) / (zAfter - zBefore);
  }

  let visible = 0;
  for (let i = first; i < count; i += 1) {
    const px = x[i] as number;
    const pz = z[i] as number;
    if (px * frame.heading.x + pz * frame.heading.z > frame.horizonDistance) break;
    const share = projectShare({ x: px, y: 0, z: pz }, frame, aspect);
    if (share.depth <= 0 || share.x < 0 || share.x > 1 || share.y < 0 || share.y > 1) break;
    visible = (s[i] as number) - anchor;
  }
  return visible;
}
