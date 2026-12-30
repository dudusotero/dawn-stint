/**
 * The places as drawn (spec 042 FR-002 to FR-005), pure numbers with no Three.js so Vitest checks
 * them: the ground's colour per place, the change the ground blends over, the horizon's outlines
 * and how far ahead of the car they follow the place, and the foam's motion. Presentation only:
 * no rule reads them.
 */
import { swatch } from '../assets/palette';
import { shareOf, type Place, type PlaceAt } from '../core/places';

/** The outlines follow the place this far ahead of the car, metres (the prototype's). */
export const OUTLINE_LEAD = 60;
/** The coast's outline counts as wholly risen above this share (the lighthouse lights, slice 2). */
export const LIGHTHOUSE_RISEN = 0.98;
/** The foam's back and forth: its period in ticks and its reach across, metres. */
export const FOAM_PERIOD = 180;
export const FOAM_REACH = 0.6;
/** The change the ground blends toward is looked for this far ahead of the car, metres. */
export const GROUND_AHEAD = 200;

/** The ground's colour per place (palette swatches); the desert's and the city's come in slice 2. */
export const GROUND_COLOURS: Readonly<Record<Place, number>> = Object.freeze({
  country: swatch('grass'),
  coast: swatch('coast.sand'),
  desert: swatch('grass'),
  city: swatch('grass'),
});

/** The ground's blend around the car: from one colour to another between two distances ahead. */
export interface GroundChange {
  readonly from: Place;
  readonly to: Place;
  /** Metres ahead of the car (negative behind) where the blend starts and ends. */
  readonly start: number;
  readonly end: number;
}

/**
 * The change the ground blends over at the car's road distance `distance`, from the place at the
 * car (`here`) and, when no change is under way, at the next change's end (`next`, null when it is
 * beyond `GROUND_AHEAD`).
 */
export function groundChange(here: PlaceAt, next: PlaceAt | null, distance: number): GroundChange {
  if (here.from !== here.to) {
    return {
      from: here.from,
      to: here.to,
      start: here.changeStart - distance,
      end: here.changeEnd - distance,
    };
  }
  if (next !== null && next.from !== next.to && next.changeStart - distance <= GROUND_AHEAD) {
    return {
      from: next.from,
      to: next.to,
      start: next.changeStart - distance,
      end: next.changeEnd - distance,
    };
  }
  return { from: here.from, to: here.from, start: 0, end: 1 };
}

/** The foam's shift toward the land, metres, at the drawn tick; still with Reduce effects. */
export function foamShift(tick: number, reduced: boolean): number {
  if (reduced) return 0;
  return FOAM_REACH * Math.sin((2 * Math.PI * tick) / FOAM_PERIOD);
}

/** An outline: (x, height) points left to right, heights as shares of the mountains' strip. */
export type Outline = readonly (readonly [number, number])[];

/**
 * The coast's horizon: low hills on the left with the lighthouse on its point, then the sea with
 * two islands. Heights below 0 sink under the horizon line (the sea).
 */
export const COAST_OUTLINE: Outline = Object.freeze([
  [0, 0.52],
  [0.05, 0.6],
  [0.1, 0.5],
  [0.16, 0.58],
  [0.22, 0.44],
  [0.29, 0.36],
  [0.34, 0.27],
  [0.3915, 0.22],
  [0.3916, 0.24],
  [0.393, 0.7],
  [0.3931, 0.76],
  [0.3969, 0.76],
  [0.397, 0.7],
  [0.3984, 0.24],
  [0.3985, 0.2],
  [0.44, 0.13],
  [0.48, 0.05],
  [0.5, -0.05],
  [0.63, -0.05],
  [0.66, 0.1],
  [0.69, 0.26],
  [0.715, 0.31],
  [0.75, 0.22],
  [0.79, 0.08],
  [0.81, -0.05],
  [0.89, -0.05],
  [0.91, 0.08],
  [0.93, 0.14],
  [0.96, 0.06],
  [0.98, -0.05],
  [1, -0.05],
] as const);

/** Each outline's highest point allowed, as a share of the mountains' peak (spec 042 FR-004). */
export const OUTLINE_LIMIT = Object.freeze({ coast: 1 });

/** An outline's highest point, as a share of the mountains' strip. */
export function outlineTop(outline: Outline): number {
  return outline.reduce((top, [, h]) => Math.max(top, h), 0);
}

/** The shares of the horizon's outlines, read `OUTLINE_LEAD` ahead of the car. */
export interface OutlineShares {
  readonly mountains: number;
  readonly coast: number;
}

/** The outlines' shares for the place `ahead` (the place `OUTLINE_LEAD` ahead of the car). */
export function outlineShares(ahead: PlaceAt): OutlineShares {
  // The desert and the city have no outline of their own yet: the mountains stand for them.
  const mountains = 1 - shareOf(ahead, 'coast');
  return { mountains, coast: shareOf(ahead, 'coast') };
}
