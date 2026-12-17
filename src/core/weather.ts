/**
 * The weather (spec 009, research R1): every race day has one snow stretch in full daylight and one
 * fog stretch at night, their starts and lengths drawn in whole seconds from the seed and the day's
 * number alone, with the weather's own hash, so the road and the traffic of every seed stay as they
 * are. Which weather is in force at a tick follows from the tick alone (never the debug day offset).
 * Plain data and pure functions only (constitution III).
 */
import { TICKS_PER_SECOND } from './car';

export { SLIDE_RATE, SNOW_STEER_SHARE } from './car';
import { DAY_TICKS } from './day-clock';
import { createRng, nextInt } from './rng';

export type WeatherKind = 'snow' | 'fog';
export type Weather = 'none' | WeatherKind;

/** The race's weather: every day's stretches follow from the seed. */
export interface WeatherPlan {
  readonly seed: number;
}

/** A stretch in whole seconds of the day: in force from `start` (included) to `end` (excluded). */
export interface Stretch {
  readonly kind: WeatherKind;
  readonly start: number;
  readonly end: number;
}

export interface DayStretches {
  readonly snow: Stretch;
  readonly fog: Stretch;
}

/** Full daylight and the night of spec 004's day clock, in seconds of the day. */
export const SNOW_WINDOW = Object.freeze({ from: 18, to: 90 });
export const FOG_WINDOW = Object.freeze({ from: 117, to: 180 });
/** A stretch's length in whole seconds (design section 8). */
export const STRETCH_MIN = 15;
export const STRETCH_MAX = 25;

const SALT_WEATHER = 0x3c6ef372;

export function weatherPlan(seed: number): WeatherPlan {
  return { seed: seed >>> 0 };
}

/** Integer mix of the seed and the day into one unsigned 32-bit seed. */
function dayHash(seed: number, day: number): number {
  let h = Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(day | 0, 0x85ebca6b) ^ SALT_WEATHER;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Day `day`'s (1 for the first) snow and fog stretches. */
export function dayStretches(seed: number, day: number): DayStretches {
  const rng = createRng(dayHash(seed, day));
  const span = STRETCH_MAX - STRETCH_MIN + 1;
  const snowLength = STRETCH_MIN + nextInt(rng, span);
  const snowStart =
    SNOW_WINDOW.from + nextInt(rng, SNOW_WINDOW.to - SNOW_WINDOW.from - snowLength + 1);
  const fogLength = STRETCH_MIN + nextInt(rng, span);
  const fogStart = FOG_WINDOW.from + nextInt(rng, FOG_WINDOW.to - FOG_WINDOW.from - fogLength + 1);
  return {
    snow: { kind: 'snow', start: snowStart, end: snowStart + snowLength },
    fog: { kind: 'fog', start: fogStart, end: fogStart + fogLength },
  };
}

/** The day (1 for the first) and the ticks into it of a race tick. */
export function dayOf(tick: number): { day: number; dayTick: number } {
  const dayTick = tick % DAY_TICKS;
  return { day: (tick - dayTick) / DAY_TICKS + 1, dayTick };
}

/** A stretch of day `day` as race ticks: in force from `startTick` to `endTick` (excluded). */
export function stretchTicks(
  stretch: Stretch,
  day: number,
): { startTick: number; endTick: number } {
  const first = (day - 1) * DAY_TICKS;
  return {
    startTick: first + stretch.start * TICKS_PER_SECOND,
    endTick: first + stretch.end * TICKS_PER_SECOND,
  };
}

/** The weather in force at a race tick; `'none'` for a race with no weather. */
export function weatherAt(plan: WeatherPlan | null, tick: number): Weather {
  if (plan === null) return 'none';
  const { day, dayTick } = dayOf(tick);
  const stretches = dayStretches(plan.seed, day);
  for (const stretch of [stretches.snow, stretches.fog]) {
    const from = stretch.start * TICKS_PER_SECOND;
    const to = stretch.end * TICKS_PER_SECOND;
    if (dayTick >= from && dayTick < to) return stretch.kind;
  }
  return 'none';
}

/** The next stretch to start after `tick`: this day's, else the next day's snow. */
export function nextStretch(
  plan: WeatherPlan,
  tick: number,
): { kind: WeatherKind; startTick: number } {
  const { day } = dayOf(tick);
  const today = dayStretches(plan.seed, day);
  for (const stretch of [today.snow, today.fog]) {
    const { startTick } = stretchTicks(stretch, day);
    if (startTick > tick) return { kind: stretch.kind, startTick };
  }
  const snow = dayStretches(plan.seed, day + 1).snow;
  return { kind: 'snow', startTick: stretchTicks(snow, day + 1).startTick };
}
