/**
 * Measuring the landscape on the picture (spec 010 FR-005, FR-008): the screen outline of a box,
 * with what the ground's curve hides cut away, and whether two outlines overlap. Pure geometry on
 * CSS pixels, no Three.js, so Vitest checks it. Debug only: nothing drawn or ruled depends on it.
 */

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** A projected corner: its screen place in pixels and its ground distance along the camera's heading. */
export interface ProjectedCorner extends ScreenPoint {
  readonly ahead: number;
}

/**
 * The corners as seen: one farther along the camera's heading than the horizon distance that
 * projects below the horizon line is hidden by the curve of the ground, so it moves up to the line
 * (spec 010 plan R3).
 */
export function clipHidden(
  corners: readonly ProjectedCorner[],
  horizonY: number,
  horizonDistance: number,
): ScreenPoint[] {
  return corners.map((c) => ({
    x: c.x,
    y: c.ahead > horizonDistance && c.y > horizonY ? horizonY : c.y,
  }));
}

function cross(o: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** The convex hull of `points` (monotone chain), counter-clockwise in screen axes. */
export function convexHull(points: readonly ScreenPoint[]): ScreenPoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length <= 2) return sorted;
  const lower: ScreenPoint[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: ScreenPoint[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function separated(a: readonly ScreenPoint[], b: readonly ScreenPoint[]): boolean {
  for (let i = 0; i < a.length; i++) {
    const p = a[i]!;
    const q = a[(i + 1) % a.length]!;
    const nx = q.y - p.y;
    const ny = p.x - q.x;
    if (nx === 0 && ny === 0) continue;
    let minA = Infinity;
    let maxA = -Infinity;
    for (const v of a) {
      const d = v.x * nx + v.y * ny;
      minA = Math.min(minA, d);
      maxA = Math.max(maxA, d);
    }
    let minB = Infinity;
    let maxB = -Infinity;
    for (const v of b) {
      const d = v.x * nx + v.y * ny;
      minB = Math.min(minB, d);
      maxB = Math.max(maxB, d);
    }
    if (maxA <= minB || maxB <= minA) return true;
  }
  return false;
}

/** Whether two convex polygons share some area (touching edges do not count). */
export function convexOverlap(a: readonly ScreenPoint[], b: readonly ScreenPoint[]): boolean {
  if (a.length < 3 || b.length < 3) return false;
  return !separated(a, b) && !separated(b, a);
}
