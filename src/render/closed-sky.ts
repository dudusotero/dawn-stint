/**
 * The sky closes before the snow and opens after it (spec 053 FR-003 to FR-005): from spec 009's
 * day stretches and spec 018's ramp, the closed share at a race tick (0 open, 1 closed) and the
 * front's phase; the closed tone of the hour; and the sky of `skyAt` under that share (the sky
 * toned by the square of the share, both lights and the level dimmed, the shadows softened). Pure,
 * no Three.js: Vitest tests it. Presentation only: no rule reads it, and it reads the race's own
 * tick, never the debug day offset.
 */
import { TICKS_PER_SECOND } from '../core/car';
import {
  SNOW_RAMP_SECONDS,
  dayOf,
  dayStretches,
  type DayStretches,
  type WeatherPlan,
} from '../core/weather';
import type { Rgb, SkyState } from './day-sky';

/** The normal close: from its start to the moment the ground at the car starts to whiten. */
export const CLOSE_S = 12;
/** The opening: from the moment the ground at the car is clear again to the open sky. */
export const OPEN_S = 12;
/** The sky never starts to close in a day's first seconds. */
export const CLOSE_FLOOR_S = 8;

/** The day's four moments, seconds of the day. */
export interface SkyMoments {
  /** The close starts: max(8, W − 12). */
  readonly closeStart: number;
  /** W: wholly closed; spec 018's cover at the car leaves 0. */
  readonly closed: number;
  /** C: the cover at the car is back to 0; the opening starts. */
  readonly openStart: number;
  /** C + 12: open again. */
  readonly open: number;
}

export type FrontPhase = 'none' | 'closing' | 'closed' | 'opening';

/** The four moments of a day's stretches. */
export function skyMoments(stretches: DayStretches): SkyMoments {
  const closed = stretches.snow.start - SNOW_RAMP_SECONDS / 2;
  const openStart = stretches.snow.end + SNOW_RAMP_SECONDS / 2;
  return {
    closeStart: Math.max(CLOSE_FLOOR_S, closed - CLOSE_S),
    closed,
    openStart,
    open: openStart + OPEN_S,
  };
}

/** The closed share `seconds` into the day: even ramps in and out, 1 between. */
export function shareAt(m: SkyMoments, seconds: number): number {
  if (seconds <= m.closeStart || seconds >= m.open) return 0;
  if (seconds < m.closed) return (seconds - m.closeStart) / (m.closed - m.closeStart);
  if (seconds <= m.openStart) return 1;
  return (m.open - seconds) / (m.open - m.openStart);
}

/** Where the front stands `seconds` into the day. */
export function frontPhase(m: SkyMoments, seconds: number): FrontPhase {
  if (seconds <= m.closeStart || seconds >= m.open) return 'none';
  if (seconds < m.closed) return 'closing';
  if (seconds <= m.openStart) return 'closed';
  return 'opening';
}

/** The day's moments and the seconds into the day of a race tick (fractional allowed). */
export function momentsAt(
  plan: WeatherPlan,
  tick: number,
): { moments: SkyMoments; seconds: number; day: number } {
  const { day, dayTick } = dayOf(tick);
  return {
    moments: skyMoments(dayStretches(plan.seed, day)),
    seconds: dayTick / TICKS_PER_SECOND,
    day,
  };
}

/** The closed share at a race tick; 0 with no weather (the menu, the title drive, the car screen). */
export function closedShare(plan: WeatherPlan | null, tick: number): number {
  if (plan === null) return 0;
  const { moments, seconds } = momentsAt(plan, tick);
  return shareAt(moments, seconds);
}

/** The front's phase at a race tick; `none` with no weather. */
export function closedPhase(plan: WeatherPlan | null, tick: number): FrontPhase {
  if (plan === null) return 'none';
  const { moments, seconds } = momentsAt(plan, tick);
  return frontPhase(moments, seconds);
}

/** Seconds since the day's close started, for the drift; 0 outside the front. */
export function closeSeconds(plan: WeatherPlan | null, tick: number): number {
  if (plan === null) return 0;
  const { moments, seconds } = momentsAt(plan, tick);
  return frontPhase(moments, seconds) === 'none' ? 0 : seconds - moments.closeStart;
}

/** One row of the closed tones: the sky's top and horizon, and the lights' colour. */
export interface ClosedTone {
  readonly seconds: number;
  readonly top: Rgb;
  readonly horizon: Rgb;
  readonly light: Rgb;
}

/**
 * The closed tone of the hour (spec 053 Assumptions): a warm grey near the sunrise, a white grey
 * through the day's middle, a violet grey near the sunset; constant before the first row and after
 * the last, eased with smoothstep between rows.
 */
export const CLOSED_TONES: readonly ClosedTone[] = [
  tone(15, 0x968c88, 0xd2bfae, 0xe6dcd6),
  tone(38, 0xb6bcc4, 0xdce0e4, 0xe4e8ee),
  tone(74, 0xb6bcc4, 0xdce0e4, 0xe4e8ee),
  tone(86, 0x86809a, 0xc4b2c2, 0xd8d0e0),
  tone(107, 0x6c6484, 0xb39aac, 0xc8b8cc),
];

/** Both lights' strengths and the light level × `1 − LIGHT_DIM × share` (0.75 closed). */
export const LIGHT_DIM = 0.25;
/** The key light's colour moves toward the closed light by this × the share. */
export const KEY_TINT = 0.5;
/** The shadows' visibility falls to `1 − SHADOW_DIM` of the open sky's (0.3 closed). */
export const SHADOW_DIM = 0.7;
/**
 * Under the closed sky the ridge's snow whitens toward the near cloud layer's tone of the hour
 * (`RIDGE_LAYER_TONE`, the closed top 0 to the horizon 1) darkened to this, so the snowed ridge
 * reads as white under the grey and still stands out from the clouds above it.
 */
export const CLOSED_RIDGE_SHARE = 0.92;
/** The tone the ridge's snow follows: the near layer's (`cloud-front.ts`), kept equal by a test. */
export const RIDGE_LAYER_TONE = 0.38;
/** The snow's mountains under an open sky (sRGB) and how far they whiten at most (spec 018). */
export const SNOW_RIDGE: Rgb = Object.freeze({ r: 0.86, g: 0.89, b: 0.93 });
export const SNOW_RIDGE_MIX = 0.7;

/** The closed tone `seconds` into the day. */
export function closedTones(seconds: number): ClosedTone {
  const first = CLOSED_TONES[0] as ClosedTone;
  const last = CLOSED_TONES[CLOSED_TONES.length - 1] as ClosedTone;
  if (seconds <= first.seconds) return first;
  if (seconds >= last.seconds) return last;
  let i = 1;
  while ((CLOSED_TONES[i] as ClosedTone).seconds < seconds) i++;
  const a = CLOSED_TONES[i - 1] as ClosedTone;
  const b = CLOSED_TONES[i] as ClosedTone;
  const u = (seconds - a.seconds) / (b.seconds - a.seconds);
  const w = u * u * (3 - 2 * u);
  return {
    seconds,
    top: mixRgb(a.top, b.top, w),
    horizon: mixRgb(a.horizon, b.horizon, w),
    light: mixRgb(a.light, b.light, w),
  };
}

/** The shadows' share of the open sky's at a closed share: eases in, so a short close stays gentle. */
export function shadowShare(share: number): number {
  return 1 - SHADOW_DIM * (1 - Math.pow(1 - share, 1.5));
}

/** The colour the ridge's snow whitens toward at a closed share (sRGB). */
export function ridgeSnowTarget(seconds: number, share: number): Rgb {
  if (share <= 0) return SNOW_RIDGE;
  const tones = closedTones(seconds);
  const layer = mixRgb(tones.top, tones.horizon, RIDGE_LAYER_TONE);
  const grey = {
    r: layer.r * CLOSED_RIDGE_SHARE,
    g: layer.g * CLOSED_RIDGE_SHARE,
    b: layer.b * CLOSED_RIDGE_SHARE,
  };
  return mixRgb(SNOW_RIDGE, grey, share);
}

/** The ridge's colour: the mountains whitened by the snow's cover toward the hour's target. */
export function ridgeColour(mountains: Rgb, cover: number, seconds: number, share: number): Rgb {
  return mixRgb(mountains, ridgeSnowTarget(seconds, share), cover * SNOW_RIDGE_MIX);
}

/** `skyAt`'s sky under a closed share; the same object at 0. */
export function closeSky(sky: SkyState, seconds: number, share: number): SkyState {
  if (share <= 0) return sky;
  const closed = closedTones(seconds);
  const toned = share * share;
  const dim = 1 - LIGHT_DIM * share;
  return {
    ...sky,
    colors: {
      top: mixRgb(sky.colors.top, closed.top, toned),
      horizon: mixRgb(sky.colors.horizon, closed.horizon, toned),
      mountains: sky.colors.mountains,
    },
    light: {
      key: {
        ...sky.light.key,
        strength: sky.light.key.strength * dim,
        color: mixRgb(sky.light.key.color, closed.light, KEY_TINT * share),
      },
      sky: {
        color: mixRgb(sky.light.sky.color, closed.light, share),
        strength: sky.light.sky.strength * dim,
      },
      level: sky.light.level * dim,
    },
    shadows: { ...sky.shadows, visibility: sky.shadows.visibility * shadowShare(share) },
  };
}

export function mixRgb(a: Rgb, b: Rgb, w: number): Rgb {
  return { r: a.r + (b.r - a.r) * w, g: a.g + (b.g - a.g) * w, b: a.b + (b.b - a.b) * w };
}

function hex(value: number): Rgb {
  return { r: ((value >> 16) & 255) / 255, g: ((value >> 8) & 255) / 255, b: (value & 255) / 255 };
}

function tone(seconds: number, top: number, horizon: number, light: number): ClosedTone {
  return { seconds, top: hex(top), horizon: hex(horizon), light: hex(light) };
}
