/**
 * A lane change (spec 025): a car's or van's visit to the next lane, as a closed form of the ticks
 * since the visit began. The vehicle eases back or forward in its own lane, signals 1.5 s on the
 * side of the next lane, moves across in 1 s while still signalling, takes the new lane's pace over
 * 2 s from the start of the move, rides there, signals 1.5 s toward its own lane, moves back in 1 s,
 * takes its own lane's pace back and eases back to its own place. The two easings cancel the drift
 * of the ride exactly, so a vehicle always ends its visit at its own place and the traffic stays a
 * function of the seed and the tick. Plain arithmetic only (constitution III).
 *
 * The decision of which vehicles change and when is in `traffic.ts`; this module only knows one
 * visit's shape.
 */

export type LanePhase =
  'easing' | 'signal' | 'move' | 'ride' | 'signalBack' | 'moveBack' | 'easingBack';

export type SignalSide = 'left' | 'right';

/** A vehicle's lane change at one tick, as the rules have it. Plain data. */
export interface LaneChange {
  /** The vehicle's own lane. */
  readonly from: 0 | 1 | 2;
  /** The lane it visits, next to its own. */
  readonly to: 0 | 1 | 2;
  /** The visit's first tick (its first easing). */
  readonly start: number;
  readonly phase: LanePhase;
  /** The side its signal blinks on now, or null outside the two signals. */
  readonly signal: SignalSide | null;
  /** Whether the signal's lamps are lit now (false with no signal). */
  readonly lit: boolean;
  /** The tick the current signal started, or null with no signal. */
  readonly signalStart: number | null;
}

/** Ticks of each part of a visit (60 a second). */
export const EASE_TICKS = 420;
/** The easing's speed ramps, up and down, inside `EASE_TICKS`. */
const EASE_RAMP = 60;
/** The signal before each move: exactly 1.5 s (FR-002). */
export const SIGNAL_TICKS = 90;
/** Each move across: 1 s (FR-002). */
export const MOVE_TICKS = 60;
/** In the new lane, from reaching its centre to the signal back; with that signal, 5 s. */
export const RIDE_TICKS = 210;
/** The pace ramp from the start of each move: 2 s. */
export const PACE_RAMP_TICKS = 120;
/** One blink: 1.5 a second, lit for its first half. */
export const BLINK_TICKS = 40;
const LIT_TICKS = 20;

/** Ticks since the visit's start at which each phase begins. */
export const PHASE_AT = Object.freeze({
  easing: 0,
  signal: EASE_TICKS,
  move: EASE_TICKS + SIGNAL_TICKS,
  ride: EASE_TICKS + SIGNAL_TICKS + MOVE_TICKS,
  signalBack: EASE_TICKS + SIGNAL_TICKS + MOVE_TICKS + RIDE_TICKS,
  moveBack: EASE_TICKS + 2 * SIGNAL_TICKS + MOVE_TICKS + RIDE_TICKS,
  easingBack: EASE_TICKS + 2 * SIGNAL_TICKS + 2 * MOVE_TICKS + RIDE_TICKS,
});
/** A whole visit, in ticks: 22.5 s. */
export const VISIT_TICKS = PHASE_AT.easingBack + EASE_TICKS;

/**
 * The seconds the vehicle rides at the new lane's pace, counting each ramp as half: from the start
 * of the move out to the start of the move back.
 */
const DRIFT_SECONDS = (PHASE_AT.moveBack - PHASE_AT.move) / 60;
/** Seconds the easing's speed counts in full: its length less one ramp. */
const EASE_SECONDS = (EASE_TICKS - EASE_RAMP) / 60;

/** The largest drift from its own place, metres, for a lane speed step of `step` m/s. */
export function maxDrift(step: number): number {
  return (DRIFT_SECONDS * Math.abs(step)) / 2;
}

/** The easing's extra speed for a visit to a lane `delta` m/s faster (negative: slower). */
export function easeSpeed(delta: number): number {
  return -(DRIFT_SECONDS * delta) / 2 / EASE_SECONDS;
}

/** A ramp from 0 to 1 over `length` ticks from `at`. */
function ramp(t: number, at: number, length: number): number {
  if (t <= at) return 0;
  if (t >= at + length) return 1;
  return (t - at) / length;
}

/** The integral of `ramp` from 0 to `t`, in ticks. */
function rampIntegral(t: number, at: number, length: number): number {
  if (t <= at) return 0;
  if (t >= at + length) return t - at - length / 2;
  const u = t - at;
  return (u * u) / (2 * length);
}

/** A smooth step from 0 to 1 over `length` ticks from `at`. */
function smooth(t: number, at: number, length: number): number {
  const u = ramp(t, at, length);
  return u * u * (3 - 2 * u);
}

/** The easing's speed share at `t`: up over the first ramp, down over the last. */
function trapezoid(t: number, at: number): number {
  return ramp(t, at, EASE_RAMP) - ramp(t, at + EASE_TICKS - EASE_RAMP, EASE_RAMP);
}

function trapezoidIntegral(t: number, at: number): number {
  return rampIntegral(t, at, EASE_RAMP) - rampIntegral(t, at + EASE_TICKS - EASE_RAMP, EASE_RAMP);
}

/** The pace's share of the new lane's speed at `t`: up from the move out, down from the move back. */
function pace(t: number): number {
  return ramp(t, PHASE_AT.move, PACE_RAMP_TICKS) - ramp(t, PHASE_AT.moveBack, PACE_RAMP_TICKS);
}

function paceIntegral(t: number): number {
  return (
    rampIntegral(t, PHASE_AT.move, PACE_RAMP_TICKS) -
    rampIntegral(t, PHASE_AT.moveBack, PACE_RAMP_TICKS)
  );
}

/** The shift of a visit to a lane 1 m/s faster: the shift is that times the lanes' difference. */
function unitShift(t: number): number {
  const ease = trapezoidIntegral(t, PHASE_AT.easing) + trapezoidIntegral(t, PHASE_AT.easingBack);
  return (paceIntegral(t) + easeSpeed(1) * ease) / 60;
}

function unitAcross(t: number): number {
  return smooth(t, PHASE_AT.move, MOVE_TICKS) - smooth(t, PHASE_AT.moveBack, MOVE_TICKS);
}

/** `unitShift` and `unitAcross` at every whole tick of a visit, worked out once. */
const SHIFTS = Float64Array.from({ length: VISIT_TICKS }, (_, t) => unitShift(t));
const ACROSS = Float64Array.from({ length: VISIT_TICKS }, (_, t) => unitAcross(t));

/**
 * Metres ahead of its own place (positive) or behind it, `t` ticks into a visit to a lane `delta`
 * m/s faster: 0 at the start and from the end on. Whole ticks read the table, which holds the same
 * numbers as the formula.
 */
export function visitShift(t: number, delta: number): number {
  if (t <= 0 || t >= VISIT_TICKS) return 0;
  const unit = Number.isInteger(t) ? (SHIFTS[t] as number) : unitShift(t);
  return delta * unit;
}

/** The speed added to its own lane's, `t` ticks into a visit to a lane `delta` m/s faster. */
export function visitSpeed(t: number, delta: number): number {
  if (t <= 0 || t >= VISIT_TICKS) return 0;
  const ease = trapezoid(t, PHASE_AT.easing) + trapezoid(t, PHASE_AT.easingBack);
  return delta * (pace(t) + easeSpeed(1) * ease);
}

/** The share of the way across to the visited lane, 0 to 1, `t` ticks into a visit. */
export function visitAcross(t: number): number {
  if (t <= 0 || t >= VISIT_TICKS) return 0;
  return Number.isInteger(t) ? (ACROSS[t] as number) : unitAcross(t);
}

/** The phase `t` ticks into a visit (0 ≤ t < `VISIT_TICKS`). */
export function phaseAt(t: number): LanePhase {
  if (t < PHASE_AT.signal) return 'easing';
  if (t < PHASE_AT.move) return 'signal';
  if (t < PHASE_AT.ride) return 'move';
  if (t < PHASE_AT.signalBack) return 'ride';
  if (t < PHASE_AT.moveBack) return 'signalBack';
  if (t < PHASE_AT.easingBack) return 'moveBack';
  return 'easingBack';
}

/** The side of lane `to` seen from lane `from`: lane 0 is the leftmost. */
export function sideOf(from: number, to: number): SignalSide {
  return to < from ? 'left' : 'right';
}

/** Whether a signal started at `signalStart` is lit at `tick`: lit on its first tick. */
export function litAt(tick: number, signalStart: number): boolean {
  const since = tick - signalStart;
  const within = since - Math.floor(since / BLINK_TICKS) * BLINK_TICKS;
  return within < LIT_TICKS;
}

/** The change as reported at `tick` for a visit from `from` to `to` that began at `start`. */
export function changeAt(from: 0 | 1 | 2, to: 0 | 1 | 2, start: number, tick: number): LaneChange {
  const t = tick - start;
  const phase = phaseAt(t);
  let signal: SignalSide | null = null;
  let signalStart: number | null = null;
  if (phase === 'signal' || phase === 'move') {
    signal = sideOf(from, to);
    signalStart = start + PHASE_AT.signal;
  } else if (phase === 'signalBack' || phase === 'moveBack') {
    signal = sideOf(to, from);
    signalStart = start + PHASE_AT.signalBack;
  }
  const lit = signalStart !== null && litAt(tick, signalStart);
  return { from, to, start, phase, signal, lit, signalStart };
}
