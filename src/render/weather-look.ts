/**
 * Snow and fog as drawn (spec 009, research R3, R5, R6, R8): from the rules' stretches and the
 * drawn tick, the snow's white and clear fronts, the mountains' whitening, the flakes' opacity and
 * the fog's amount and distances. Pure, no Three.js: Vitest tests it. Presentation only: no rule
 * reads it (FR-005). The drawn tick is the race's own, never moved by the debug day offset.
 */
import { TICKS_PER_SECOND } from '../core/car';
import { dayOf, dayStretches, type Stretch, type WeatherPlan } from '../core/weather';

/** Seconds a front takes from its start distance to the car, and the fog to come or go. */
export const APPROACH_SECONDS = 3;
/** Metres ahead of the car a front starts at. */
export const FRONT_START = 60;
/** Seconds after a front passes the car until the picture behind it has turned too. */
export const BEHIND_SECONDS = 1;
/** Metres behind the car a front reaches in `BEHIND_SECONDS`: beyond everything drawn behind. */
export const BEHIND_DISTANCE = 60;
/** Half the width of a front's soft edge, metres. */
export const FRONT_SOFT = 1;
/** The fog's clear and hidden distances at amount 1, and both at amount 0, metres from the car. */
export const FOG_CLEAR = 15;
export const FOG_HIDDEN = 25;
export const FOG_FAR = 60;
/** The fog's colour (sRGB), the same in the scene and over the horizon: a dim blue grey haze. */
export const FOG_COLOR = Object.freeze({ r: 0.23, g: 0.25, b: 0.29 });
/** The flakes' opacity at the start of the approach and at the end of the stretch. */
export const FLAKE_MIN = 0.3;

export interface SnowLook {
  /** The front ahead of the car (0 when it reaches the car), or null when none is (one behind is not reported). */
  readonly front: null | { readonly kind: 'white' | 'clear'; readonly ahead: number };
  /** The shader's front distance along the road's heading at the car; may be negative. */
  readonly frontAt: number;
  /** The cover is `base + sign × smoothstep(frontAt − 1, frontAt + 1, along)`. */
  readonly base: number;
  readonly sign: number;
  readonly whiteAtCar: boolean;
  /** 0..1: the mountains' whitening. */
  readonly mountains: number;
  /** 0..1: the flakes' opacity; 0 when none fall. */
  readonly flakes: number;
}

export interface FogLook {
  /** 0..1. */
  readonly amount: number;
  /** Metres from the car's centre: clear within. */
  readonly clear: number;
  /** Metres from the car's centre: fully hidden (at amount 1) beyond. */
  readonly hidden: number;
}

export const NO_SNOW: SnowLook = Object.freeze({
  front: null,
  frontAt: 0,
  base: 0,
  sign: 0,
  whiteAtCar: false,
  mountains: 0,
  flakes: 0,
});

export const NO_FOG: FogLook = Object.freeze({ amount: 0, clear: FOG_FAR, hidden: FOG_FAR });

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** The snow's cover (0 clear, 1 white) at `along` metres ahead of the car. */
export function snowCover(look: SnowLook, along: number): number {
  return (
    look.base + look.sign * smoothstep(look.frontAt - FRONT_SOFT, look.frontAt + FRONT_SOFT, along)
  );
}

/** The snow `seconds` into the day for the day's snow `stretch`. */
export function snowLook(stretch: Stretch, seconds: number): SnowLook {
  const { start, end } = stretch;
  const s = seconds;
  if (s < start - APPROACH_SECONDS || s >= end + BEHIND_SECONDS) return NO_SNOW;
  const approach = Math.min(1, (s - start + APPROACH_SECONDS) / APPROACH_SECONDS);
  const leaving = Math.min(1, Math.max(0, (end - s) / APPROACH_SECONDS));
  const mountains = Math.min(approach, leaving);
  const flakes = s < end ? FLAKE_MIN + (1 - FLAKE_MIN) * Math.min(approach, end - s, 1) : 0;
  const speed = FRONT_START / APPROACH_SECONDS;
  const behind = BEHIND_DISTANCE / BEHIND_SECONDS;
  let frontAt = 0;
  let base = 1;
  let sign = 0;
  let kind: 'white' | 'clear' = 'white';
  if (s < start + BEHIND_SECONDS) {
    // The white front: ahead before the start, then behind the car for a second.
    frontAt = s < start ? speed * (start - s) : behind * (start - s);
    base = 0;
    sign = 1;
  } else if (s >= end - APPROACH_SECONDS) {
    // The clear front, the same way out.
    frontAt = s < end ? speed * (end - s) : behind * (end - s);
    base = 1;
    sign = -1;
    kind = 'clear';
  }
  return {
    front: sign !== 0 && frontAt >= 0 ? { kind, ahead: frontAt } : null,
    frontAt,
    base,
    sign,
    // A front at the car turns it at that moment: white from the start to the end.
    whiteAtCar: s >= start && s < end,
    mountains,
    flakes,
  };
}

/** The fog `seconds` into the day for the day's fog `stretch`. */
export function fogLook(stretch: Stretch, seconds: number): FogLook {
  const { start, end } = stretch;
  if (seconds < start || seconds >= end) return NO_FOG;
  const amount = Math.min(
    1,
    (seconds - start) / APPROACH_SECONDS,
    (end - seconds) / APPROACH_SECONDS,
  );
  return {
    amount,
    clear: FOG_FAR - (FOG_FAR - FOG_CLEAR) * amount,
    hidden: FOG_FAR - (FOG_FAR - FOG_HIDDEN) * amount,
  };
}

/** The fog's share over a point `distance` metres from the car's centre on the ground. */
export function fogFactor(distance: number, look: FogLook): number {
  if (look.amount <= 0) return 0;
  const span = Math.max(look.hidden - look.clear, 1e-6);
  return look.amount * Math.min(1, Math.max(0, (distance - look.clear) / span));
}

/** The snow and the fog drawn at the race's `tick` (fractional between two ticks); none without a plan. */
export function weatherLookAt(
  plan: WeatherPlan | null,
  tick: number,
): { snow: SnowLook; fog: FogLook } {
  if (plan === null) return { snow: NO_SNOW, fog: NO_FOG };
  const { day, dayTick } = dayOf(tick);
  const seconds = dayTick / TICKS_PER_SECOND;
  const stretches = dayStretches(plan.seed, day);
  return { snow: snowLook(stretches.snow, seconds), fog: fogLook(stretches.fog, seconds) };
}
