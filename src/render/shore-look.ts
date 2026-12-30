/**
 * The coast's shore as numbers (spec 042 FR-003, FR-005), no Three.js so Vitest checks them: the
 * columns of the beach's and the sea's ribbons across the shore, their colours (a swatch of the
 * coast's table, or a point between two) and the foam's waves. The sea's ribbon starts with the
 * foam and slides over the beach's still wet sand, so neither ribbon ever folds over itself.
 * Presentation only: no rule reads them.
 */
import { swatch, type PlaceSwatchName } from '../assets/palette';
import { BEACH_WIDTH } from '../core/place-scenery';
import { ROAD_LAYOUT } from '../core/road';

export interface ShoreColumn {
  /** Metres from the waterline, positive toward the sea; `inner` is the beach's inner edge. */
  readonly at: number | 'inner';
  readonly colour: PlaceSwatchName;
  /** The colour is `share` of the way from `colour` to this one. */
  readonly toward?: PlaceSwatchName;
  readonly share?: number;
  /** How much of the foam's shift the column takes (0 when absent: it stands still). */
  readonly wash?: number;
}

/** The shoulder's outer edge, metres from the centre line: the sand starts there. */
export const SHOULDER_EDGE =
  (ROAD_LAYOUT.laneCount * ROAD_LAYOUT.laneWidth) / 2 + ROAD_LAYOUT.shoulderWidth;

/** The beach: dry sand with a lighter ridge, then the wet sand, which goes on under the foam. */
export const BEACH: readonly ShoreColumn[] = Object.freeze([
  { at: 'inner', colour: 'coast.sand' },
  { at: -3.2, colour: 'coast.sand', toward: 'coast.foam', share: 0.18 },
  { at: -1.2, colour: 'coast.sand' },
  { at: -1.2, colour: 'coast.wetSand' },
  { at: 1.2, colour: 'coast.wetSand', toward: 'coast.trunk', share: 0.3 },
] as const);

/** How deep the sea looks at each distance from the waterline: the share from `sea` to `deepSea`. */
const DEPTHS: readonly (readonly [number, number])[] = [
  [10, 0.25],
  [14, 0.5],
  [19, 0.63],
  [24, 0.73],
  [30, 0.81],
  [36, 0.86],
  [42, 0.91],
  [50, 0.95],
  [58, 0.98],
  // Columns out to 100 m, so the bent sea follows the bent ground (no ground shows through).
  [66, 1],
  [74, 1],
  [82, 1],
  [90, 1],
  [100, 1],
];

/** The sea: the foam at the waterline, the shallows, a second line of foam, then ever deeper. */
export const SEA: readonly ShoreColumn[] = Object.freeze([
  { at: -0.15, colour: 'coast.foam', wash: 1 },
  { at: 0.4, colour: 'coast.foam', wash: 1 },
  { at: 0.4, colour: 'coast.shallowSea', toward: 'coast.foam', share: 0.28, wash: 1 },
  { at: 2.2, colour: 'coast.shallowSea', wash: 1.5 },
  { at: 2.2, colour: 'coast.foam', toward: 'coast.shallowSea', share: 0.18, wash: 1.5 },
  { at: 2.6, colour: 'coast.foam', toward: 'coast.shallowSea', share: 0.18, wash: 1.5 },
  { at: 2.6, colour: 'coast.shallowSea', toward: 'coast.sea', share: 0.3, wash: 1.5 },
  { at: 6.5, colour: 'coast.sea' },
  ...DEPTHS.map(([at, share]) => ({
    at,
    colour: 'coast.sea' as const,
    toward: 'coast.deepSea' as const,
    share,
  })),
] as const);

/** The sea takes this much of the sky's colour at the horizon, unlit: bright by day, dark at night. */
export const SEA_SKY = 0.13;

/** A column's colour, `0xRRGGBB`. */
export function columnColour(column: ShoreColumn): number {
  const from = swatch(column.colour);
  if (column.toward === undefined) return from;
  const to = swatch(column.toward);
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const a = (from >> shift) & 255;
    const b = (to >> shift) & 255;
    out |= Math.round(a + (b - a) * (column.share ?? 0)) << shift;
  }
  return out;
}

/**
 * A column's distance from the centre line, metres to the right, for the waterline at `shore` and
 * the foam shifted by `shift` (positive toward the sea).
 */
export function columnAt(column: ShoreColumn, shore: number, shift: number): number {
  if (column.at === 'inner') return Math.max(SHOULDER_EDGE, shore - BEACH_WIDTH);
  return shore + column.at + (column.wash ?? 0) * shift;
}

/** The foam's two waves: period in ticks, length along the road (metres a radian), reach in metres. */
export const FOAM_WAVES = Object.freeze([
  { period: 180, length: 9, reach: 0.45 },
  { period: 120, length: 23, reach: 0.25 },
] as const);
/** The farthest the foam's shift goes either way, metres. */
export const FOAM_REACH = FOAM_WAVES.reduce((sum, wave) => sum + wave.reach, 0);

/**
 * The foam's shift at road distance `s`, metres toward the sea, at the drawn tick: two waves that
 * run along the shore. With Reduce effects the same waves stand still.
 */
export function foamShift(tick: number, s: number, reduced: boolean): number {
  const t = reduced ? 0 : tick;
  let shift = 0;
  for (const wave of FOAM_WAVES) {
    shift += wave.reach * Math.sin((2 * Math.PI * t) / wave.period + s / wave.length);
  }
  return shift;
}

/**
 * The city's pavement (the owner's decision on issue #171): opaque, on both sides, growing out of
 * the barrier's outer face with the city's share, `PAVEMENT_WIDTH` × min(1, `PAVEMENT_GROWTH` ×
 * share) wide, with a kerb line `KERB_WIDTH` wide along its outer edge.
 */
export const PAVEMENT_WIDTH = 3.5;
export const PAVEMENT_GROWTH = 1.6;
export const KERB_WIDTH = 0.2;

/** The pavement's width for the city's share `share` at a place. */
export function pavementWidth(share: number): number {
  return PAVEMENT_WIDTH * Math.min(1, Math.max(0, PAVEMENT_GROWTH * share));
}

/** The pavement's four columns (paving, paving, kerb, kerb) and their colours. */
export const PAVEMENT_COLOURS: readonly number[] = Object.freeze([
  swatch('city.pavement'),
  swatch('city.pavement'),
  swatch('city.kerb'),
  swatch('city.kerb'),
]);

/** The pavement's columns, metres beyond the outer face, for a pavement `width` wide. */
export function pavementColumns(width: number): readonly [number, number, number, number] {
  const kerb = Math.min(KERB_WIDTH, width);
  return [0, width - kerb, width - kerb, width];
}
