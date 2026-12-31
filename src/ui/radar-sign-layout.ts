/**
 * The large radar warning's place in the sky (spec 037 FR-004, plan D6): wholly above the horizon line
 * with `HORIZON_GAP` px clear of it, inside the safe area, at most 30 % of the width, never within
 * `DISC_GAP` px of the sun's or the moon's disc. Centred near the top of the sky; when a disc comes
 * near, the nearest clear place along the same line. Once shown it holds its place (`held`) until the
 * line, while that place stays clear, so it never jumps from side to side; it moves only when a disc
 * would come near it. A disc the fog hides (`DISC_FOG_HIDDEN`) does not count. Pure: CSS px in, a box
 * out.
 */
import type { Rect } from './menu-layout';

/** Clear of the horizon line, px. */
export const HORIZON_GAP = 6;
/** Clear of the sun's and the moon's discs, px. */
export const DISC_GAP = 4;
/** Clear of the safe area's top and sides, px. */
const EDGE = 6;
/** At most this share of the screen's width. */
export const MAX_WIDTH_SHARE = 0.3;
/** A disc mixed into the fog by this share or more is hidden: the warning ignores it. */
export const DISC_FOG_HIDDEN = 0.5;
/** Whether a disc above the horizon counts for the warning under this much fog (0 to 1). */
export const discCounts = (visible: boolean, fog: number): boolean =>
  visible && fog < DISC_FOG_HIDDEN;
/** The sideways search's step, px. */
const STEP = 2;

export type RadarSignForm = 'full' | 'compact';

/** The two forms' boxes and sizes, px (the DOM draws them at exactly these sizes). */
export const RADAR_SIGN_FORMS: Readonly<
  Record<
    RadarSignForm,
    {
      readonly width: number;
      readonly height: number;
      readonly disc: number;
      readonly numberPx: number;
      readonly textPx: number;
    }
  >
> = Object.freeze({
  // The round sign over a plate reading "RADAR · 300 m".
  full: Object.freeze({ width: 110, height: 86, disc: 56, numberPx: 22, textPx: 14 }),
  // The round sign with "RADAR" over "300 m" beside it (FR-004: a sky too short for the full form).
  compact: Object.freeze({ width: 112, height: 50, disc: 48, numberPx: 19, textPx: 13 }),
});

/** A disc on screen, px. */
export interface Disc {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

export interface RadarSignInput {
  readonly width: number;
  readonly safe: {
    readonly top: number;
    readonly left: number;
    readonly right: number;
  };
  readonly horizonY: number;
  /** The visible sun and moon discs. */
  readonly discs: readonly Disc[];
  /** The place shown on the frame before, kept while it is still valid and clear. */
  readonly held?: Rect | null;
  /** A notice on the sky's first line (#211): the warning goes under it, compact where it must. */
  readonly under?: Rect | null;
}

export interface RadarSignPlace {
  readonly form: RadarSignForm;
  readonly rect: Rect;
}

/** Whether `rect` comes within `DISC_GAP` of `disc`. */
export function nearDisc(rect: Rect, disc: Disc): boolean {
  const nx = Math.max(rect.x, Math.min(disc.x, rect.x + rect.width));
  const ny = Math.max(rect.y, Math.min(disc.y, rect.y + rect.height));
  const dx = disc.x - nx;
  const dy = disc.y - ny;
  const reach = disc.r + DISC_GAP;
  return dx * dx + dy * dy < reach * reach;
}

/** The warning's form and box for this screen and sky. */
export function radarSignLayout(input: RadarSignInput): RadarSignPlace {
  const { width, safe, horizonY, discs } = input;
  const top = input.under
    ? input.under.y + input.under.height + EDGE
    : Math.max(0, safe.top) + EDGE;
  const bottom = horizonY - HORIZON_GAP;
  const full = RADAR_SIGN_FORMS.full;
  const form: RadarSignForm =
    bottom - top >= full.height && full.width <= width * MAX_WIDTH_SHARE ? 'full' : 'compact';
  const size = RADAR_SIGN_FORMS[form];
  const y = Math.round(top + Math.max(0, (bottom - top - size.height) / 2));
  const left = safe.left + EDGE;
  const right = safe.right - EDGE - size.width;
  const centre = Math.round((width - size.width) / 2);
  const at = (x: number): Rect => ({ x, y, width: size.width, height: size.height });
  const clear = (x: number): boolean => {
    const rect = at(x);
    for (const disc of discs) if (nearDisc(rect, disc)) return false;
    return true;
  };
  const { held } = input;
  if (
    held &&
    held.y === y &&
    held.width === size.width &&
    held.height === size.height &&
    held.x >= left &&
    held.x <= right &&
    clear(held.x)
  ) {
    return { form, rect: held };
  }
  const start = Math.max(left, Math.min(right, centre));
  if (clear(start)) return { form, rect: at(start) };
  for (let d = STEP; d <= width; d += STEP) {
    for (const x of [start - d, start + d]) {
      if (x >= left && x <= right && clear(x)) return { form, rect: at(x) };
    }
  }
  return { form, rect: at(start) };
}
