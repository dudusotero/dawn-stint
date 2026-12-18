/**
 * The markers of players beyond the drawn stretch (spec 013 FR-005; research R11): their text and
 * their places on screen, ahead markers in rows from just under the horizon line, behind markers
 * in rows up from the bottom, never over one another or over the rects to avoid (the scoreboard,
 * the touch controls). One whose player is saying something has a second line for it (spec 015). Pure.
 */

export const MARKER_WIDTH = 180;
export const MARKER_HEIGHT = 28;
/** With a message's line. */
export const MARKER_TALL = 46;
export const MARKER_GAP = 6;
/** Room under the horizon line before the first ahead row. */
export const HORIZON_GAP = 8;

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** "Ana +120 m" / "Ana −40 m": the gap rounded to the nearest 10 m, with a true minus sign. */
export function markerText(name: string, gap: number): string {
  const rounded = Math.round(Math.abs(gap) / 10) * 10;
  return `${name} ${gap >= 0 ? '+' : '\u2212'}${rounded} m`;
}

export interface MarkerArea {
  readonly width: number;
  readonly height: number;
  readonly horizonY: number;
  readonly margin: number;
  readonly avoid: readonly Box[];
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export interface MarkerItem {
  readonly side: 'ahead' | 'behind';
  /** Its player is saying something. */
  readonly tall: boolean;
}

/**
 * Boxes for the markers of `items` (in order): each takes the first free place, scanning rows away
 * from its edge (down from the horizon for ahead, up from the bottom for behind) and, in each row,
 * from the middle outward. A tall one with no free place is tried without its message, `MARKER_HEIGHT`
 * high; a marker with no free place gets null.
 */
export function layoutMarkers(items: readonly MarkerItem[], area: MarkerArea): (Box | null)[] {
  const placed: Box[] = [];
  const width = Math.min(MARKER_WIDTH, area.width - 2 * area.margin);
  const step = MARKER_HEIGHT + MARKER_GAP;
  const columns = Math.max(
    1,
    Math.floor((area.width - 2 * area.margin + MARKER_GAP) / (width + MARKER_GAP)),
  );
  const rowWidth = columns * width + (columns - 1) * MARKER_GAP;
  const left = (area.width - rowWidth) / 2;
  // Middle-out order of the columns.
  const order: number[] = [];
  for (let i = 0; i < columns; i++) {
    const c = Math.floor((columns - 1) / 2) + (i % 2 === 0 ? i / 2 : -(i + 1) / 2);
    if (c >= 0 && c < columns) order.push(c);
  }
  for (let c = 0; c < columns; c++) if (!order.includes(c)) order.push(c);

  const find = (side: 'ahead' | 'behind', height: number): Box | null => {
    for (let row = 0; ; row++) {
      const y =
        side === 'ahead'
          ? area.horizonY + HORIZON_GAP + row * step
          : area.height - area.margin - height - row * step;
      if (y < area.horizonY + HORIZON_GAP || y + height > area.height - area.margin + 0.5)
        return null;
      for (const column of order) {
        const box = {
          x: Math.round(left + column * (width + MARKER_GAP)),
          y: Math.round(y),
          width,
          height,
        };
        if (placed.some((p) => overlaps(p, box)) || area.avoid.some((a) => overlaps(a, box)))
          continue;
        placed.push(box);
        return box;
      }
    }
  };
  return items.map(
    ({ side, tall }) => (tall ? find(side, MARKER_TALL) : null) ?? find(side, MARKER_HEIGHT),
  );
}
