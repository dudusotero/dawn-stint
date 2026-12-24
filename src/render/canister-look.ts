/**
 * The nitro canister's look (spec 034, plan D1, D5, D7): every number the owner tunes on the preview,
 * and the pure functions the mesh and the snapshot read. Presentation only: it reads the drawn tick,
 * never the clock, and no rule reads it.
 */
import { TICKS_PER_SECOND } from '../core/car';

/** The canister drawn this many times spec 033's size in every dimension (1.125 m across, 2 m tall). */
export const CANISTER_SCALE = 2.5;
/** The body's bottom above the road, m. */
export const FLOAT_HEIGHT = 0.4;
/** One turn about its vertical axis takes this many seconds. */
export const SPIN_SECONDS = 4;
/** The glow's size, m: capped at a lane (3.5 m), so it never washes over the next lane. */
export const GLOW_SIZE = 3.5;
/** The beam stands from the road up to this height, m (the tallest trees and poles). */
export const BEAM_HEIGHT = 6;
/** The beam's width, m: within the body's 1.125 m. */
export const BEAM_WIDTH = 1.0;
/** The beam's opacity at its brightest. */
export const BEAM_STRENGTH = 0.45;
/** The pulse dips the beam to this share of its strength, once per `PULSE_SECONDS`. */
export const PULSE_LOW = 0.8;
export const PULSE_SECONDS = 1;
/** With Reduce effects the beam is steady at this share of its strength and the canister still. */
export const REDUCED_BEAM_SHARE = 0.6;
/** The beam's own fog distances from the car's centre, m (everything else: 15 m and 25 m). */
export const BEAM_FOG_CLEAR = 60;
export const BEAM_FOG_HIDDEN = 90;
/** The beam's core is the canister's colour times this, so it reads over white snow and fog. */
export const BEAM_CORE_SHADE = 0.55;

/**
 * While the player keeps 2 nitros a canister gives nothing (spec 035 FR-002): drawn still and without
 * its beam, its body at this share of its brightness and its glow at this share of its opacity.
 */
export const DIM_BODY = 0.5;
export const DIM_GLOW = 0.3;

/** The body's width as drawn (spec 033's 0.45 m times the scale). */
export const CANISTER_WIDTH = 0.45 * CANISTER_SCALE;
/** The body's height as drawn (spec 033's 0.8 m times the scale). */
export const CANISTER_HEIGHT = 0.8 * CANISTER_SCALE;

const TURN = 2 * Math.PI;

export interface CanisterLook {
  /** The body's turn, radians, 0 ≤ angle < 2π. */
  readonly angle: number;
  /** The beam's opacity at its brightest now. */
  readonly beamStrength: number;
  /** Dimmed while the player keeps 2 nitros (spec 035). */
  readonly dimmed: boolean;
}

const frac = (x: number): number => x - Math.floor(x);

/** The dimmed look (spec 035 FR-002): still, no beam. */
const DIMMED: CanisterLook = Object.freeze({ angle: 0, beamStrength: 0, dimmed: true });
const REDUCED: CanisterLook = Object.freeze({
  angle: 0,
  beamStrength: BEAM_STRENGTH * REDUCED_BEAM_SHARE,
  dimmed: false,
});

/**
 * The look at the drawn tick (fractional while interpolating): still and steady with Reduce effects,
 * still and without a beam while `dimmed`.
 */
export function canisterLook(tick: number, reduced: boolean, dimmed = false): CanisterLook {
  if (dimmed) return DIMMED;
  if (reduced) return REDUCED;
  const angle = TURN * frac(tick / (SPIN_SECONDS * TICKS_PER_SECOND));
  const wave = 0.5 + 0.5 * Math.cos(TURN * frac(tick / (PULSE_SECONDS * TICKS_PER_SECOND)));
  return {
    angle,
    beamStrength: BEAM_STRENGTH * (PULSE_LOW + (1 - PULSE_LOW) * wave),
    dimmed: false,
  };
}

/** The fog's veil of the beam at `distance` m from the car's centre; the shader computes the same. */
export function beamVeil(distance: number, fogAmount: number): number {
  const share = (distance - BEAM_FOG_CLEAR) / (BEAM_FOG_HIDDEN - BEAM_FOG_CLEAR);
  return fogAmount * Math.min(1, Math.max(0, share));
}

/**
 * The beam's profile: rows up its height (alpha: a little softer at the road, full from 0.5 to 4 m,
 * where it shows above the horizon line at 60 m, nothing at the top) and columns across its width
 * (alpha: none at the outer edges; shade: a darker core between bright edges).
 */
export const BEAM_ROWS: readonly { readonly y: number; readonly alpha: number }[] = [
  { y: 0, alpha: 0.7 },
  { y: 0.5, alpha: 1 },
  { y: 4, alpha: 1 },
  { y: BEAM_HEIGHT, alpha: 0 },
];
export const BEAM_COLUMNS: readonly {
  readonly x: number;
  readonly alpha: number;
  readonly shade: number;
}[] = [
  { x: -BEAM_WIDTH / 2, alpha: 0, shade: 1 },
  { x: -0.25, alpha: 0.75, shade: 1 },
  { x: 0, alpha: 1, shade: BEAM_CORE_SHADE },
  { x: 0.25, alpha: 0.75, shade: 1 },
  { x: BEAM_WIDTH / 2, alpha: 0, shade: 1 },
];
