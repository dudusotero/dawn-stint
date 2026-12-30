/**
 * The places as drawn (spec 042 FR-002 to FR-005), pure numbers with no Three.js so Vitest checks
 * them: the ground's colour per place, the change the ground blends over, the horizon's outlines
 * and how far ahead of the car they follow the place (the shore's numbers are `shore-look.ts`'s).
 * Presentation only: no rule reads them.
 */
import { swatch } from '../assets/palette';
import { shareOf, type Place, type PlaceAt } from '../core/places';
import { createRng, nextFloat } from '../core/rng';

/** The outlines follow the place this far ahead of the car, metres (the prototype's). */
export const OUTLINE_LEAD = 60;
/** The coast's outline counts as wholly risen above this share (the lighthouse's lamp shows). */
export const LIGHTHOUSE_RISEN = 0.98;
/** The change the ground blends toward is looked for this far ahead of the car, metres. */
export const GROUND_AHEAD = 200;

/** The ground's colour per place (palette swatches). */
export const GROUND_COLOURS: Readonly<Record<Place, number>> = Object.freeze({
  country: swatch('grass'),
  coast: swatch('coast.grass'),
  desert: swatch('desert.ground'),
  city: swatch('city.ground'),
});

/** The windows' glow at night: this share of spec 008's night share (the owner's 0.85). */
export const WINDOW_GLOW = 0.85;

/** The windows' glow for the night share `night`, 0 by day. */
export function windowGlow(night: number): number {
  return WINDOW_GLOW * Math.min(Math.max(night, 0), 1);
}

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

/** The desert's horizon: mesas and buttes of several heights on low ground. */
export const DESERT_OUTLINE: Outline = Object.freeze([
  [0, 0.16],
  [0.03, 0.2],
  [0.045, 0.62],
  [0.05, 0.66],
  [0.145, 0.66],
  [0.15, 0.6],
  [0.165, 0.34],
  [0.2, 0.2],
  [0.27, 0.13],
  [0.295, 0.18],
  [0.302, 0.78],
  [0.306, 0.84],
  [0.322, 0.84],
  [0.326, 0.76],
  [0.334, 0.2],
  [0.36, 0.14],
  [0.43, 0.12],
  [0.455, 0.2],
  [0.47, 0.5],
  [0.475, 0.54],
  [0.535, 0.54],
  [0.54, 0.5],
  [0.56, 0.24],
  [0.6, 0.12],
  [0.655, 0.14],
  [0.67, 0.42],
  [0.68, 0.94],
  [0.684, 1],
  [0.79, 1],
  [0.795, 0.94],
  [0.806, 0.56],
  [0.86, 0.5],
  [0.868, 0.24],
  [0.91, 0.13],
  [0.95, 0.17],
  [1, 0.14],
] as const);

/**
 * The city's skyline (spec 042 FR-004): towers rise to `CITY_TOWER_TOP` of the mountains' strip and
 * every sixth tower's antenna to `CITY_ANTENNA_TOP` (the prototype's 1.15 and 1.38).
 */
export const CITY_TOWER_TOP = 1.15;
export const CITY_ANTENNA_TOP = 1.38;
/** The skyline's towers before the scale: left edge, width, height (the tallest is 1). */
const TOWERS: readonly (readonly [number, number, number])[] = [
  [0, 0.03, 0.34],
  [0.032, 0.026, 0.5],
  [0.06, 0.036, 0.4],
  [0.098, 0.022, 0.62],
  [0.122, 0.034, 0.46],
  [0.158, 0.026, 0.74],
  [0.186, 0.036, 0.52],
  [0.224, 0.024, 0.88],
  [0.25, 0.034, 0.6],
  [0.286, 0.028, 0.7],
  [0.316, 0.036, 0.44],
  [0.354, 0.026, 0.56],
  [0.382, 0.036, 0.36],
  [0.42, 0.028, 0.48],
  [0.45, 0.034, 0.34],
  [0.486, 0.026, 0.42],
  [0.514, 0.036, 0.3],
  [0.552, 0.028, 0.5],
  [0.582, 0.034, 0.4],
  [0.618, 0.026, 0.66],
  [0.646, 0.036, 0.5],
  [0.684, 0.026, 0.8],
  [0.712, 0.034, 0.58],
  [0.748, 0.026, 1],
  [0.776, 0.036, 0.64],
  [0.814, 0.026, 0.76],
  [0.842, 0.034, 0.48],
  [0.878, 0.026, 0.6],
  [0.906, 0.034, 0.42],
  [0.942, 0.026, 0.52],
  [0.97, 0.03, 0.36],
];
const ANTENNA = (CITY_ANTENNA_TOP - CITY_TOWER_TOP) / CITY_TOWER_TOP;

/** The skyline as an outline, its heights already scaled to the mountains' strip. */
export const CITY_OUTLINE: Outline = Object.freeze(
  TOWERS.flatMap(([x, w, h], i): (readonly [number, number])[] => {
    const e = 0.0002;
    const top = h * CITY_TOWER_TOP;
    const spire: [number, number][] =
      i % 6 === 5
        ? [
            [x + w * 0.48, top],
            [x + w * 0.49, (h + ANTENNA) * CITY_TOWER_TOP],
            [x + w * 0.51, (h + ANTENNA) * CITY_TOWER_TOP],
            [x + w * 0.52, top],
          ]
        : [];
    const foot = 0.2 * CITY_TOWER_TOP;
    return [[x, foot], [x + e, top], ...spire, [x + w - e, top], [x + w, foot]];
  }),
);

/** The skyline's highest towers and antennas, as shares of the mountains' strip. */
export function cityTops(): { readonly towers: number; readonly antennas: number } {
  const towers = Math.max(...TOWERS.map(([, , h]) => h)) * CITY_TOWER_TOP;
  const antennas = Math.max(
    ...TOWERS.filter((_, i) => i % 6 === 5).map(([, , h]) => (h + ANTENNA) * CITY_TOWER_TOP),
  );
  return { towers, antennas };
}

/** A lit window of the skyline: left, bottom, right, top, in the outline's units. */
export type WindowRect = readonly [number, number, number, number];

/** The skyline's small windows, about two in five of a grid on each tower (fixed draw). */
export const CITY_WINDOWS: readonly WindowRect[] = Object.freeze(
  (() => {
    const rng = createRng(0x5eed_c17e);
    const out: WindowRect[] = [];
    for (const [x, w, h] of TOWERS) {
      for (let r = 0; r < 9; r++) {
        const y = 0.12 + r * 0.1;
        if (y > h - 0.08) break;
        for (let c = 0; c < 4; c++) {
          if (nextFloat(rng) > 0.42) continue;
          const x0 = x + w * (0.14 + c * 0.2);
          out.push([x0, y * CITY_TOWER_TOP, x0 + w * 0.11, (y + 0.05) * CITY_TOWER_TOP]);
        }
      }
    }
    return out;
  })(),
);

/** Each outline's highest point allowed, as a share of the mountains' peak (spec 042 FR-004). */
export const OUTLINE_LIMIT = Object.freeze({ coast: 1, desert: 1, city: CITY_ANTENNA_TOP });

/** The lighthouse's lamp (the owner's decision): dim, swelling to its flash every 240 ticks. */
export const LIGHTHOUSE_PERIOD = 240;
export const LIGHTHOUSE_SWELL = 30;
export const LIGHTHOUSE_DIM = 0.35;
/** The lamp's place on the coast's outline (x, and its height as a share of the strip). */
export const LIGHTHOUSE_LAMP = Object.freeze({ x: 0.395, height: 0.8 });

/**
 * The lighthouse lamp's strength (0 hidden, `LIGHTHOUSE_DIM` dim, 1 at the flash's peak) at the
 * drawn tick, for the coast's share at the lead and the night share; with Reduce effects it stays
 * dim. Hidden by day and while the coast's outline has not wholly risen.
 */
export function lighthouseLamp(
  tick: number,
  coast: number,
  night: number,
  reduced: boolean,
): number {
  if (night <= 0 || coast <= LIGHTHOUSE_RISEN) return 0;
  if (reduced) return LIGHTHOUSE_DIM * night;
  const t =
    (((Math.floor(tick) % LIGHTHOUSE_PERIOD) + LIGHTHOUSE_PERIOD) % LIGHTHOUSE_PERIOD) +
    (tick - Math.floor(tick));
  const half = LIGHTHOUSE_SWELL / 2;
  const flash = t < LIGHTHOUSE_SWELL ? 1 - Math.abs(t - half) / half : 0;
  return night * (LIGHTHOUSE_DIM + (1 - LIGHTHOUSE_DIM) * flash);
}

/** An outline's highest point, as a share of the mountains' strip. */
export function outlineTop(outline: Outline): number {
  return outline.reduce((top, [, h]) => Math.max(top, h), 0);
}

/** The shares of the horizon's outlines, read `OUTLINE_LEAD` ahead of the car. */
export interface OutlineShares {
  readonly mountains: number;
  readonly coast: number;
  readonly desert: number;
  readonly city: number;
}

/** The outlines' shares for the place `ahead` (the place `OUTLINE_LEAD` ahead of the car). */
export function outlineShares(ahead: PlaceAt): OutlineShares {
  return {
    mountains: shareOf(ahead, 'country'),
    coast: shareOf(ahead, 'coast'),
    desert: shareOf(ahead, 'desert'),
    city: shareOf(ahead, 'city'),
  };
}

/**
 * The street lamps' pools of light on the pavement at night (the owner's decision): soft discs
 * `LAMP_POOL_WIDTH` wide, faint (`LAMP_POOL_STRENGTH` of the night share), under the lamp's head
 * (`LAMP_HEAD_REACH` toward the road from the post), their nearest edge beyond the lanes' edge
 * (`LAMP_POOL_NEAREST`, metres from the centre line) so no pool lies on the lanes.
 */
export const LAMP_POOL_WIDTH = 5.2;
export const LAMP_POOL_STRENGTH = 0.36;
export const LAMP_HEAD_REACH = 0.3;
export const LAMP_POOL_NEAREST = 5.25;

/** A pool's centre, metres from the centre line (signed as the lamp's), for a lamp at `offset`. */
export function poolOffset(offset: number): number {
  const centre = Math.max(
    Math.abs(offset) - LAMP_HEAD_REACH,
    LAMP_POOL_NEAREST + LAMP_POOL_WIDTH / 2 + 0.01,
  );
  return Math.sign(offset || 1) * centre;
}
