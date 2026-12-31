/**
 * Snow and fog as drawn (spec 018 FR-003, FR-004): from the rules' stretches and the drawn tick,
 * the snow's cover at the car and ahead of it, the mountains' whitening, the flakes' share and the
 * fog's amount. Pure, no Three.js: Vitest tests it. Presentation only: no rule reads it. The drawn
 * tick is the race's own, never moved by the debug day offset. How long each change takes is set in
 * `src/core/weather.ts`.
 */
import { TICKS_PER_SECOND, TOP_SPEED } from '../core/car';
import {
  dayOf,
  dayStretches,
  FOG_RAMP_SECONDS,
  LOOK_AHEAD_SECONDS,
  SNOW_RAMP_SECONDS,
  snowRamps,
  type Stretch,
  type WeatherPlan,
} from '../core/weather';

/**
 * A place ahead shows the cover the car will have on reaching it at top speed, up to this many
 * metres; farther places, the mountains and the flakes as at this distance.
 */
export const SNOW_REACH = LOOK_AHEAD_SECONDS * TOP_SPEED;
/** How much the cover's ramps move per metre ahead. */
export const SNOW_SLOPE = 1 / (SNOW_RAMP_SECONDS * TOP_SPEED);
/** From this cover on the ground counts as white: no new dust rises. */
export const WHITE_COVER = 0.5;
/** The fog's clear and hidden distances, metres from the car's centre. */
export const FOG_CLEAR = 15;
export const FOG_HIDDEN = 25;
/** The fog's colour (sRGB), the same in the scene and over the horizon: a dim blue grey haze. */
export const FOG_COLOR = Object.freeze({ r: 0.23, g: 0.25, b: 0.29 });
/** The snowflakes in the scene (spec 009), of which the snow's share is drawn. */
export const FLAKE_COUNT = 400;
/**
 * The share of the flakes Reduce effects draws: none (spec 053 FR-006, the owner's choice; was half
 * before). The one number to change if that choice changes.
 */
export const REDUCED_FLAKE_SHARE = 0;
/** The distances ahead the debug view reports, metres. */
const REPORTED_AHEAD = Object.freeze(Array.from({ length: 12 }, (_, i) => (i + 1) * 10));

export interface SnowLook {
  /**
   * The cover's two ramps at the car (`snowRamps`), not yet kept within 0 and 1: the shader and
   * `coverAhead` move them on with the distance.
   */
  readonly arriving: number;
  readonly leaving: number;
}

export interface FogLook {
  /** 0..1. */
  readonly amount: number;
}

export const NO_SNOW: SnowLook = Object.freeze({ arriving: -1, leaving: -1 });
export const NO_FOG: FogLook = Object.freeze({ amount: 0 });

const within = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** How many flakes are drawn at a snow share (0..1), with or without Reduce effects. */
export function flakesDrawn(share: number, reduced: boolean): number {
  return Math.round(FLAKE_COUNT * (reduced ? REDUCED_FLAKE_SHARE : 1) * share);
}

/** Whether the ground at a cover counts as white. */
export function whiteAt(cover: number): boolean {
  return cover >= WHITE_COVER;
}

/**
 * The cover drawn at `along` metres ahead of the car (spec 018 FR-003); behind it the car's own.
 * The shader's `SNOW_FRAGMENT` in `bend.ts` is the same formula: change both together.
 */
export function coverAhead(look: SnowLook, along: number): number {
  const lead = within(along, 0, SNOW_REACH) * SNOW_SLOPE;
  return within(Math.min(look.arriving + lead, look.leaving - lead), 0, 1);
}

/** The cover the mountains and the flakes follow. */
export function farCover(look: SnowLook): number {
  return coverAhead(look, SNOW_REACH);
}

/** The fog `seconds` into the day for the day's fog `stretch`. */
export function fogLook(stretch: Stretch, seconds: number): FogLook {
  const arriving = (seconds - stretch.start) / FOG_RAMP_SECONDS + 1;
  const leaving = (stretch.end - seconds) / FOG_RAMP_SECONDS;
  return { amount: within(Math.min(arriving, leaving), 0, 1) };
}

/** The fog's veil over a point `distance` metres from the car's centre on the ground. */
export function fogFactor(distance: number, look: FogLook): number {
  return look.amount * within((distance - FOG_CLEAR) / (FOG_HIDDEN - FOG_CLEAR), 0, 1);
}

/** The covers and the veils at 10, 20 and so on to 120 m ahead, for the debug view. */
export function coversAhead(look: SnowLook): number[] {
  return REPORTED_AHEAD.map((distance) => coverAhead(look, distance));
}
export function veilsAhead(look: FogLook): number[] {
  return REPORTED_AHEAD.map((distance) => fogFactor(distance, look));
}

/** The snow and the fog drawn at the race's `tick` (fractional between two ticks); none without a plan. */
export function weatherLookAt(
  plan: WeatherPlan | null,
  tick: number,
): { snow: SnowLook; fog: FogLook } {
  if (plan === null) return { snow: NO_SNOW, fog: NO_FOG };
  const { day, dayTick } = dayOf(tick);
  const stretches = dayStretches(plan.seed, day);
  return {
    snow: snowRamps(stretches.snow, dayTick),
    fog: fogLook(stretches.fog, dayTick / TICKS_PER_SECOND),
  };
}
