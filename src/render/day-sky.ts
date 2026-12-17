/**
 * Everything drawn of the day as one pure function of the seconds into the day (spec 004, research
 * R2 to R9): the sun's and the moon's paths, the stars, the sky's and the mountains' colours, the key
 * light (the sun by day, the moon by night) and the sky light, the light level and the shadows. No
 * Three.js import, so Vitest can test it over whole days. Presentation only: the rules read the time
 * of day from `src/core/day-clock.ts`, never this.
 */

import { swatch } from '../assets/palette';
import { TICKS_PER_SECOND } from '../core/car';
import { DAY_SECONDS, PHASE_STARTS, type DayPhase } from '../core/day-clock';

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** A body in the sky: degrees above the horizon (negative below), side angle, progress while up. */
export interface SkyBody {
  readonly elevationDeg: number;
  /** Degrees from the camera's heading toward its right: −60 at the rise, +60 at the set. */
  readonly sideDeg: number;
  /**
   * Progress across its time above the horizon, in [0, 1] while up; in (1, 2) while below, from its
   * set to its next rise.
   */
  readonly up: number;
}

export interface SkyState {
  readonly sun: SkyBody;
  readonly moon: SkyBody;
  /** The stars' visibility, 0..1. */
  readonly stars: number;
  readonly colors: { readonly top: Rgb; readonly horizon: Rgb; readonly mountains: Rgb };
  readonly light: {
    /** The one directional light: the sun 0–117 s, the moon 117–180 s. */
    readonly key: {
      readonly source: 'sun' | 'moon';
      readonly color: Rgb;
      /** 0..1, a share of `KEY_MAX` (the sun's highest). */
      readonly strength: number;
      readonly elevationDeg: number;
      readonly sideDeg: number;
    };
    /** The hemisphere light; strength 0..1 is a share of `SKY_MAX`. */
    readonly sky: { readonly color: Rgb; readonly strength: number };
    /** FR-005's light level, 1 at the sun's highest (research R8). */
    readonly level: number;
  };
  readonly shadows: {
    /** 0..1 (research R7). */
    readonly visibility: number;
    /** cot(sun elevation) while visible, else 0: a multiple of an upright object's height. */
    readonly length: number;
  };
}

/** The sun's highest elevation, at the middle of its time up (research R3; SC-004's floor is 33.7°). */
export const E_SUN = 40;
/** The moon's highest elevation. */
export const E_MOON = 35;
/** How far below the horizon a body sinks while the other is up. */
const E_BELOW = 20;
/** The side angle of a body at its rise (−) and its set (+). */
export const SIDE_MAX = 60;
/** The sunset: the end of dusk, the start of the night (117 s). */
export const SUNSET_S = phaseStartSeconds('night');
/** The night's length, the moon's time up (63 s). */
const NIGHT_S = DAY_SECONDS - SUNSET_S;
/** The sun's time at its highest (58.5 s). */
export const SUN_HIGHEST_S = SUNSET_S / 2;
/** The shadows are fully visible from here (the sun reaches 5° at 13.5 s) until `SUNSET_S − SHADOW_FULL_S`. */
export const SHADOW_FULL_S = 13;
/** The sun's strength rises over this long after the sunrise and falls over this long before the sunset. */
const SUN_RAMP_S = 24.5;
/** The moon's strength, a share of the sun's highest, and its ramps after the sunset and before the sunrise. */
const MOON_STRENGTH = 0.3;
const MOON_RAMP_S = 15;
/** The key light's colour is blended linearly over this long, centred on each change of owner. */
const KEY_BLEND_S = 10;
/** The stars fade in over 117–132 s and out over 165–178 s. */
const STARS_IN_S = 15;
const STARS_OUT_START_S = 165;
const STARS_OUT_END_S = 178;
/** The stage's intensities at strength 1 (spec 001's values). */
export const KEY_MAX = 2.6;
export const SKY_MAX = 1.6;

/** The key light's colour from the sun by elevation, and the moon's. */
const SUN_LIGHT: readonly { readonly elevationDeg: number; readonly color: Rgb }[] = [
  { elevationDeg: 0, color: hex(0xff9c55) },
  { elevationDeg: 15, color: hex(0xffd8a8) },
  { elevationDeg: 40, color: hex(0xfff4ea) },
];
const MOON_LIGHT = hex(0x8ea6ff);

/** One colour key, at seconds of the day. */
export interface SkyKey {
  readonly seconds: number;
  readonly top: Rgb;
  readonly horizon: Rgb;
  readonly mountains: Rgb;
  readonly skyLight: Rgb;
  readonly skyStrength: number;
}

/**
 * The cyclic colour keys (research R5), eased with smoothstep between neighbours; after the last
 * key the table wraps to the first at `DAY_SECONDS`. Starting values to tune by eye: every channel
 * must keep `gap ≥ 15 × |Δ|` seconds to its neighbour (FR-006, checked by a unit test).
 */
export const SKY_KEYS: readonly SkyKey[] = [
  skyKey(0, 0x2a3474, 0xffb067, swatch('mountainDawn'), 0xc8bce0, 0.9),
  skyKey(22, 0x4a78c4, 0xf2c8a0, swatch('mountainMorning'), 0xc4d4f4, 1),
  skyKey(45, 0x3f80d8, 0xa8d0f0, swatch('mountainDay'), 0xcfe0ff, 1),
  skyKey(90, 0x3b76cc, 0xb4cce6, swatch('mountainAfternoon'), 0xc8d8f6, 1),
  skyKey(106, 0x5560a8, 0xff9a58, swatch('mountainEvening'), 0xe0b8b0, 0.95),
  skyKey(SUNSET_S, 0x2e2a66, 0xa8507a, swatch('mountainDusk'), 0x9a88c0, 0.88),
  skyKey(135, 0x0e1638, 0x1e2a5c, swatch('mountainNight'), 0x8494cc, 0.85),
  skyKey(160, 0x0e1638, 0x1e2a5c, swatch('mountainNight'), 0x8494cc, 0.85),
];

const DEG = Math.PI / 180;

/**
 * The light on a level white surface at the sun's highest, the light level's unit: intensity × the
 * luminance of the light's sRGB colour × the cosine of incidence, in the stage's intensities.
 */
export const LEVEL_UNIT = rawLevel(SUN_HIGHEST_S);

/** The sky, the light and the shadows `seconds` into the day. Pure and cyclic: `skyAt(s)` equals `skyAt(s + 180)`. */
export function skyAt(seconds: number): SkyState {
  const t = dayTime(seconds);
  const sun = sunAt(t);
  const moon = moonAt(t);
  const keys = keyColours(t);
  const key = keyLight(t, sun, moon);
  const visibility = shadowVisibility(t);
  return {
    sun,
    moon,
    stars: starsAt(t),
    colors: { top: keys.top, horizon: keys.horizon, mountains: keys.mountains },
    light: {
      key,
      sky: { color: keys.skyLight, strength: keys.skyStrength },
      level: levelOf(key, keys) / LEVEL_UNIT,
    },
    shadows: {
      visibility,
      length: visibility > 0 ? 1 / Math.tan(sun.elevationDeg * DEG) : 0,
    },
  };
}

/** Seconds into the day in [0, DAY_SECONDS). */
function dayTime(seconds: number): number {
  const t = seconds % DAY_SECONDS;
  return t < 0 ? t + DAY_SECONDS : t;
}

function sunAt(t: number): SkyBody {
  if (t < SUNSET_S) return bodyUp(t / SUNSET_S, E_SUN);
  return bodyBelow((t - SUNSET_S) / NIGHT_S);
}

function moonAt(t: number): SkyBody {
  if (t >= SUNSET_S) return bodyUp((t - SUNSET_S) / NIGHT_S, E_MOON);
  return bodyBelow(t / SUNSET_S);
}

/** A body up, `u` of the way across: `highest × sin²(πu)`, from −60° to +60° (research R3, R4). */
function bodyUp(u: number, highest: number): SkyBody {
  return { elevationDeg: highest * sin2(u), sideDeg: -SIDE_MAX * Math.cos(Math.PI * u), up: u };
}

/**
 * A body below the horizon, `u` of the way from its set to its next rise: down to −20° and back,
 * its progress `1 + u` going on past 1, so the layout keeps it at the set side for the first half
 * of its time below and at the rise side for the second (`backdropLayout`).
 */
function bodyBelow(u: number): SkyBody {
  const up = 1 + u;
  return { elevationDeg: -E_BELOW * sin2(u), sideDeg: -SIDE_MAX * Math.cos(Math.PI * up), up };
}

function sin2(u: number): number {
  const s = Math.sin(Math.PI * u);
  return s * s;
}

function starsAt(t: number): number {
  if (t <= SUNSET_S) return 0;
  if (t < SUNSET_S + STARS_IN_S) return (t - SUNSET_S) / STARS_IN_S;
  if (t <= STARS_OUT_START_S) return 1;
  if (t < STARS_OUT_END_S) return (STARS_OUT_END_S - t) / (STARS_OUT_END_S - STARS_OUT_START_S);
  return 0;
}

function shadowVisibility(t: number): number {
  if (t >= SUNSET_S) return 0;
  if (t < SHADOW_FULL_S) return t / SHADOW_FULL_S;
  if (t > SUNSET_S - SHADOW_FULL_S) return (SUNSET_S - t) / SHADOW_FULL_S;
  return 1;
}

function keyLight(t: number, sun: SkyBody, moon: SkyBody): SkyState['light']['key'] {
  const sunColour = sunLightColour(sun.elevationDeg);
  let color: Rgb;
  if (t >= SUNSET_S - KEY_BLEND_S / 2 && t < SUNSET_S + KEY_BLEND_S / 2) {
    color = mixRgb(sunColour, MOON_LIGHT, (t - (SUNSET_S - KEY_BLEND_S / 2)) / KEY_BLEND_S);
  } else if (t >= DAY_SECONDS - KEY_BLEND_S / 2) {
    color = mixRgb(MOON_LIGHT, sunColour, (t - (DAY_SECONDS - KEY_BLEND_S / 2)) / KEY_BLEND_S);
  } else if (t < KEY_BLEND_S / 2) {
    color = mixRgb(MOON_LIGHT, sunColour, (t + KEY_BLEND_S / 2) / KEY_BLEND_S);
  } else {
    color = t < SUNSET_S ? sunColour : MOON_LIGHT;
  }
  if (t < SUNSET_S) {
    const strength = smoothstep(0, SUN_RAMP_S, t) * smoothstep(SUNSET_S, SUNSET_S - SUN_RAMP_S, t);
    return { source: 'sun', color, strength, elevationDeg: sun.elevationDeg, sideDeg: sun.sideDeg };
  }
  const strength =
    MOON_STRENGTH *
    smoothstep(SUNSET_S, SUNSET_S + MOON_RAMP_S, t) *
    smoothstep(DAY_SECONDS, DAY_SECONDS - MOON_RAMP_S, t);
  return {
    source: 'moon',
    color,
    strength,
    elevationDeg: moon.elevationDeg,
    sideDeg: moon.sideDeg,
  };
}

/** The sun's light by elevation: eased between `SUN_LIGHT`'s keys, held at the ends. */
function sunLightColour(elevationDeg: number): Rgb {
  const first = at(SUN_LIGHT, 0);
  if (elevationDeg <= first.elevationDeg) return first.color;
  for (let i = 1; i < SUN_LIGHT.length; i++) {
    const a = at(SUN_LIGHT, i - 1);
    const b = at(SUN_LIGHT, i);
    if (elevationDeg <= b.elevationDeg) {
      return mixRgb(a.color, b.color, smoothstep(a.elevationDeg, b.elevationDeg, elevationDeg));
    }
  }
  return at(SUN_LIGHT, SUN_LIGHT.length - 1).color;
}

/** The colour keys at `t`, eased between the two neighbours. */
function keyColours(t: number): Omit<SkyKey, 'seconds'> {
  let i = SKY_KEYS.length - 1;
  while (at(SKY_KEYS, i).seconds > t) i--;
  const a = at(SKY_KEYS, i);
  const b = at(SKY_KEYS, (i + 1) % SKY_KEYS.length);
  const end = i + 1 < SKY_KEYS.length ? b.seconds : DAY_SECONDS;
  const w = smoothstep(a.seconds, end, t);
  return {
    top: mixRgb(a.top, b.top, w),
    horizon: mixRgb(a.horizon, b.horizon, w),
    mountains: mixRgb(a.mountains, b.mountains, w),
    skyLight: mixRgb(a.skyLight, b.skyLight, w),
    skyStrength: a.skyStrength + (b.skyStrength - a.skyStrength) * w,
  };
}

/**
 * The light on a level white surface facing up (research R8): the key light's colour × intensity ×
 * cos(incidence), plus the hemisphere's sky colour × intensity, as luminances of the 0..1 colours.
 */
function levelOf(key: SkyState['light']['key'], keys: Omit<SkyKey, 'seconds'>): number {
  const incidence = Math.max(0, Math.sin(key.elevationDeg * DEG));
  return (
    key.strength * KEY_MAX * incidence * luminance(key.color) +
    keys.skyStrength * SKY_MAX * luminance(keys.skyLight)
  );
}

function rawLevel(seconds: number): number {
  const t = dayTime(seconds);
  return levelOf(keyLight(t, sunAt(t), moonAt(t)), keyColours(t));
}

/** `list[i]`, which the callers keep in range. */
function at<T>(list: readonly T[], i: number): T {
  const value = list[i];
  if (value === undefined) throw new RangeError(`No entry ${i}`);
  return value;
}

/** The luminance of a 0..1 colour, the light level's weighting of a light's colour. */
export function luminance(c: Rgb): number {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/** GLSL's smoothstep; `edge0 > edge1` gives the falling ramp. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const u = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return u * u * (3 - 2 * u);
}

function mixRgb(a: Rgb, b: Rgb, w: number): Rgb {
  return { r: a.r + (b.r - a.r) * w, g: a.g + (b.g - a.g) * w, b: a.b + (b.b - a.b) * w };
}

function hex(value: number): Rgb {
  return { r: ((value >> 16) & 255) / 255, g: ((value >> 8) & 255) / 255, b: (value & 255) / 255 };
}

function skyKey(
  seconds: number,
  top: number,
  horizon: number,
  mountains: number,
  skyLight: number,
  skyStrength: number,
): SkyKey {
  return {
    seconds,
    top: hex(top),
    horizon: hex(horizon),
    mountains: hex(mountains),
    skyLight: hex(skyLight),
    skyStrength,
  };
}

function phaseStartSeconds(phase: DayPhase): number {
  const start = PHASE_STARTS.find((p) => p.phase === phase);
  if (start === undefined) throw new Error(`No phase ${phase}`);
  return start.tick / TICKS_PER_SECOND;
}
