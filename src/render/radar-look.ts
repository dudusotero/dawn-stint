/**
 * The radar as seen (spec 037): every number of the beam on the road, the large warning's state and
 * the photo of the fine's timing, and the pure functions that turn spec 036's state into them.
 * Presentation only: it reads the race's state and the drawn tick, never the clock, and no rule reads
 * it. `PHOTO_TICKS` lives here and nowhere else (FR-007).
 */
import { TICKS_PER_SECOND } from '../core/car';
import {
  SPEED_LIMIT_SHOWN,
  nextTrap,
  speedShown,
  type TrapPass,
  type TrapStretch,
} from '../core/police';

export type RadarState = 'over' | 'within';

/** The radar as seen on one tick (written in place into the pose by the loop). */
export interface RadarLook {
  /** From the tick the car's centre reaches the sign to the line tick, the player's own race only. */
  shown: boolean;
  /** The trap's road day, 0 when not shown. */
  roadDay: number;
  state: RadarState | null;
  /** "!" while over, "✓" while within. */
  mark: 'warning' | 'check' | null;
  /** Metres from the car's centre to the trap's place, rounded up to a multiple of 10, 0 on the line. */
  metres: number | null;
}

/** A fresh hidden look, for the loop to write into. */
export function createRadarLook(): RadarLook {
  return { shown: false, roadDay: 0, state: null, mark: null, metres: null };
}

const hide = (out: RadarLook): RadarLook => {
  out.shown = false;
  out.roadDay = 0;
  out.state = null;
  out.mark = null;
  out.metres = null;
  return out;
};

const show = (out: RadarLook, roadDay: number, over: boolean, metres: number): RadarLook => {
  out.shown = true;
  out.roadDay = roadDay;
  out.state = over ? 'over' : 'within';
  out.mark = over ? 'warning' : 'check';
  out.metres = metres;
  return out;
};

/**
 * The radar for a race of `seed` with the car's centre at `distance` going at `speed` (m/s) on race
 * tick `tick`, written into `out`: spec 036's state (over while the stretch is spoiled or the
 * speedometer shows above the limit) from the sign to the trap's place; on the line tick, where the
 * stretch is closed, the pass recorded on that tick (its top above the limit is over), at 0 m. Hidden
 * once the race has ended.
 */
export function radarLook(
  out: RadarLook,
  seed: number,
  distance: number,
  speed: number,
  ended: boolean,
  stretch: TrapStretch | null,
  lastPass: TrapPass | null,
  tick: number,
): RadarLook {
  if (ended) return hide(out);
  if (lastPass !== null && lastPass.tick === tick) {
    return show(out, lastPass.roadDay, lastPass.top > SPEED_LIMIT_SHOWN, 0);
  }
  // The trap strictly ahead: its pass is the tick the centre goes beyond its place.
  const trap = nextTrap(seed, distance);
  if (distance < trap.signPlace) return hide(out);
  const spoiled = stretch !== null && stretch.roadDay === trap.roadDay && stretch.top > trap.limit;
  const over = spoiled || speedShown(speed) > trap.limit;
  return show(out, trap.roadDay, over, Math.max(0, Math.ceil((trap.place - distance) / 10) * 10));
}

// The beam (FR-001, FR-002, plan D4, D5). In the trap's frame: x across (+ left of the centre line),
// z along (+ ahead), the trap's place at z = 0.

/** The fan's apex on the ground under the officer's radar gun (officer 4.0 m before, 7.0 m right). */
export const BEAM_APEX = Object.freeze({ x: -6.84, z: -4.5 });
/** The fan's width along the road at the far barrier, m (FR-001: 1.5 to 3 m). */
export const BEAM_FAR_WIDTH = 3;
/** Lifted off the road against z-fighting, m (the lane lines are at 0.04, the stretch mark 0.07). */
export const BEAM_LIFT = 0.06;
/** The core's shade of the state's colour, so it reads on white snow. */
export const BEAM_CORE_SHADE = 0.55;
/** The opacity at its brightest; the pulse dips it to `BEAM_PULSE_LOW` of it once a second. */
export const RADAR_BEAM_STRENGTH = 0.85;
export const BEAM_PULSE_LOW = 0.8;
export const BEAM_PULSE_SECONDS = 1;
/** The beam's colours: the palette's red and green (`player1`, `player4`). */
export const BEAM_RED = 0xff6b5e;
export const BEAM_GREEN = 0x7ee08a;

export interface BeamLook {
  readonly strength: number;
  readonly steady: boolean;
}

const STEADY: BeamLook = Object.freeze({ strength: RADAR_BEAM_STRENGTH, steady: true });
const TURN = 2 * Math.PI;
const frac = (x: number): number => x - Math.floor(x);

/** The beam's strength at the drawn tick: pulsing gently, steady at full strength with Reduce effects. */
export function radarBeamLook(tick: number, reduced: boolean): BeamLook {
  if (reduced) return STEADY;
  const wave = 0.5 + 0.5 * Math.cos(TURN * frac(tick / (BEAM_PULSE_SECONDS * TICKS_PER_SECOND)));
  return {
    strength: RADAR_BEAM_STRENGTH * (BEAM_PULSE_LOW + (1 - BEAM_PULSE_LOW) * wave),
    steady: false,
  };
}

// The photo of the fine (FR-005).

/** The photo shows for this many race ticks from the fine's tick (2 s). */
export const PHOTO_TICKS = 120;
/** It wipes in over this many ticks (0.25 s) and out over the last `PHOTO_OUT_TICKS`. */
export const PHOTO_IN_TICKS = 15;
export const PHOTO_OUT_TICKS = 12;

/**
 * Whether a draw at the (interpolated) tick `tick` copies the photo of a fine at `fineTick`: `early`
 * before the fine's tick (wait, the fine is not taken yet), `take` on the first draw at or after it,
 * `late` once the photo's time is over (never taken).
 */
export function photoMoment(tick: number, fineTick: number): 'early' | 'take' | 'late' {
  if (tick < fineTick) return 'early';
  return tick - fineTick >= PHOTO_TICKS ? 'late' : 'take';
}

export interface PhotoLook {
  readonly shown: boolean;
  /** Race ticks it still shows, 0 when hidden. */
  readonly ticksLeft: number;
  /** The share of the photo uncovered, 0 to 1. */
  readonly reveal: number;
  /** The wipe is under way (never with Reduce effects). */
  readonly moving: boolean;
}

const NO_PHOTO: PhotoLook = Object.freeze({ shown: false, ticksLeft: 0, reveal: 0, moving: false });

/** The photo of `fine` at the drawn `tick` (fractional while interpolating). */
export function photoLook(
  fine: { readonly tick: number } | null,
  tick: number,
  reduced: boolean,
): PhotoLook {
  if (fine === null || tick < fine.tick) return NO_PHOTO;
  const since = tick - fine.tick;
  if (since >= PHOTO_TICKS) return NO_PHOTO;
  const ticksLeft = Math.ceil(PHOTO_TICKS - since);
  if (reduced) return { shown: true, ticksLeft, reveal: 1, moving: false };
  const reveal = Math.min(1, since / PHOTO_IN_TICKS, (PHOTO_TICKS - since) / PHOTO_OUT_TICKS);
  return { shown: true, ticksLeft, reveal, moving: reveal < 1 };
}
