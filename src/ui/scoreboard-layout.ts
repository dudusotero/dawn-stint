/**
 * Where the scoreboard goes (spec 005 research R11; spec 007 research R4 gives it its rows: the day
 * and its progress, the label, the big number, the speed and the distance): on a landscape viewport (wider than high) in the
 * bottom-left corner, else the bottom-right one, else centred under the car's sweep (the car's
 * on-screen box from barrier to barrier), so it keeps clear of the road behind the car where the
 * corners lie off it; on a portrait one under the sweep first, then the corners. Always 12 px from
 * the edges, never above the sweep's top and 6 px clear of the sweep; when none fits at the full
 * size, the text shrinks by steps down to the minimums. In a window too short for that (a phone on
 * its side with the browser's bar, about 280 px high) it stands in a bottom corner at the minimums,
 * reaching a little above the sweep's top beside it. With the touch controls on, a place that
 * would overlap the brake button (`avoid`, plus the same margin) is skipped, so on a landscape
 * phone the board takes the other bottom corner (spec 006 FR-005, research R5); under the sweep it
 * moves sideways just clear of them first (spec 033). Pure, so the three
 * Web QA sizes are tested.
 */

export interface ScoreboardLayout {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly numberPx: number;
  readonly labelPx: number;
  /** The day, the speed and the distance: `valuePx(labelPx)`. */
  readonly valuePx: number;
  readonly place: 'under' | 'left' | 'right';
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** A rectangle in CSS px. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * The scoreboard's size for a number and a label of these font sizes, CSS px (the values drawn at
 * `valuePx(labelPx)`).
 */
export type Measure = (numberPx: number, labelPx: number) => { width: number; height: number };

export const EDGE = 12;
export const SWEEP_MARGIN = 6;
export const NUMBER_PX = 36;
export const LABEL_PX = 16;
export const MIN_NUMBER_PX = 28;
export const MIN_LABEL_PX = 14;
const STEPS = 4;
/** The day, the speed and the distance are this much larger than the label: 20 px, at least 18. */
export const VALUE_OVER_LABEL_PX = 4;

export function valuePx(labelPx: number): number {
  return labelPx + VALUE_OVER_LABEL_PX;
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function grown(box: Box): Box {
  return {
    left: box.left - SWEEP_MARGIN,
    top: box.top - SWEEP_MARGIN,
    right: box.right + SWEEP_MARGIN,
    bottom: box.bottom + SWEEP_MARGIN,
  };
}

/** Inside the safe area, clear of the sweep and of the touch buttons. */
function clear(box: Box, safe: Box, sweep: Box, avoid: Box | undefined): boolean {
  if (avoid && overlaps(box, grown(avoid))) return false;
  return (
    box.left >= safe.left + EDGE &&
    box.right <= safe.right - EDGE &&
    box.bottom <= safe.bottom - EDGE &&
    box.top >= safe.top + EDGE &&
    !overlaps(box, grown(sweep))
  );
}

export function scoreboardLayout(
  viewport: Viewport,
  sweep: Box,
  measure: Measure,
  avoid?: Box,
  safe: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height },
): ScoreboardLayout {
  // The smallest board so far in a corner that only reaches above the sweep's top, and the
  // bottom-right corner whatever it covers.
  let raised: ScoreboardLayout | undefined;
  let last: ScoreboardLayout | undefined;
  for (let step = 0; step <= STEPS; step++) {
    let corner: ScoreboardLayout | undefined;
    const numberPx = NUMBER_PX - ((NUMBER_PX - MIN_NUMBER_PX) * step) / STEPS;
    const labelPx = LABEL_PX - ((LABEL_PX - MIN_LABEL_PX) * step) / STEPS;
    const { width, height } = measure(numberPx, labelPx);
    // Inside the safe area (spec 040 FR-006).
    const bottomTop = safe.bottom - EDGE - height;
    const under = {
      place: 'under' as const,
      left: (sweep.left + sweep.right) / 2 - width / 2,
      top: sweep.bottom + SWEEP_MARGIN,
    };
    const corners = [
      { place: 'left' as const, left: safe.left + EDGE, top: bottomTop },
      { place: 'right' as const, left: safe.right - EDGE - width, top: bottomTop },
    ];
    // Under the sweep, moved sideways just clear of the touch buttons when its centre meets them
    // (spec 033: the nitro button above the brake).
    const unders = [under];
    if (avoid) {
      const away =
        (avoid.left + avoid.right) / 2 > viewport.width / 2
          ? avoid.left - SWEEP_MARGIN - width
          : avoid.right + SWEEP_MARGIN;
      unders.push({ ...under, left: away });
    }
    const candidates =
      viewport.width > viewport.height ? [...corners, ...unders] : [...unders, ...corners];
    for (const { place, left, top } of candidates) {
      const box = { left, top, right: left + width, bottom: top + height };
      const layout = {
        left,
        top,
        width,
        height,
        numberPx,
        labelPx,
        valuePx: valuePx(labelPx),
        place,
      };
      if (clear(box, safe, sweep, avoid)) {
        if (box.top >= sweep.top) return layout;
        corner ??= layout;
      }
      if (place === 'right') last = layout;
    }
    raised = corner ?? raised;
  }
  // Nothing fits below the sweep's top even at the minimums: a corner beside it, else the
  // bottom-right one, at the minimum sizes.
  return (raised ?? last) as ScoreboardLayout;
}
