/**
 * The lively details (spec 010 FR-002, FR-003): the wheels' spin, the lean in turns, the dust off
 * the road and the player car's path for its tracks in the snow. Presentation only: the loop steps
 * this beside the race on every tick, reading the race's car and never writing it, so the race state
 * is the same with or without it (tested). The traffic's wheels and lean are closed forms of the
 * lane speed, the vehicle's place and the road's curvature. Pure, no Three.js.
 */

import { TICKS_PER_SECOND, type CarState } from '../core/car';

/** Lean per m/s² of sideways acceleration, its cap and the most it changes per second, degrees. */
export const LEAN_PER_ACCEL = 0.4;
export const LEAN_MAX = 3;
export const LEAN_RATE = 12;
/** Dust: the slowest speed that raises it (m/s), a puff's life (ticks), the pool and the spawn step. */
export const DUST_MIN_SPEED = 5;
export const PUFF_TICKS = 60;
export const PUFF_POOL = 48;
export const PUFF_EVERY = 2;
/** The tracks' length behind a vehicle and the player's path spacing, metres. */
export const TRACK_LENGTH = 20;
export const PATH_STEP = 1;
export const PATH_POINTS = 22;

const DEG = 180 / Math.PI;
const STEP = LEAN_RATE / TICKS_PER_SECOND;

export interface Puff {
  /** The tick it rose at, or −1 for an empty slot. */
  tick: number;
  s: number;
  offset: number;
}

export interface PathPoint {
  s: number;
  offset: number;
}

export interface LivelyState {
  /** The race tick these values belong to. */
  tick: number;
  speed: number;
  /** Metres the player's wheels have rolled since the drive began. */
  rolled: number;
  /** Degrees, positive toward the car's left. */
  lean: number;
  /** m/s², positive toward the left. */
  lateralAccel: number;
  /** The values of the tick before, for drawing between two ticks. */
  previous: { rolled: number; lean: number; speed: number };
  heading: number;
  puffs: Puff[];
  /** The player's path, `PATH_STEP` apart; `pathHead` is the newest, `pathCount` the points held. */
  path: PathPoint[];
  pathHead: number;
  pathCount: number;
}

export function createLively(car: CarState, tick: number): LivelyState {
  return {
    tick,
    speed: car.speed,
    rolled: 0,
    lean: 0,
    lateralAccel: 0,
    previous: { rolled: 0, lean: 0, speed: car.speed },
    heading: car.heading,
    puffs: Array.from({ length: PUFF_POOL }, () => ({ tick: -1, s: 0, offset: 0 })),
    path: Array.from({ length: PATH_POINTS }, () => ({ s: car.distance, offset: car.offset })),
    pathHead: 0,
    pathCount: 1,
  };
}

/** The lean's target for a sideways acceleration `accel` (m/s², positive left): toward the outside. */
export function leanTarget(accel: number): number {
  const lean = -LEAN_PER_ACCEL * accel;
  return Math.max(-LEAN_MAX, Math.min(LEAN_MAX, lean));
}

/** A traffic vehicle's lean at `speed` on a road of `curvature` (per metre, positive left). */
export function trafficLean(speed: number, curvature: number): number {
  return leanTarget(speed * speed * curvature);
}

/** Revolutions per second of a wheel of `radius` rolling at `speed`. */
export function wheelRevs(speed: number, radius: number): number {
  return radius > 0 ? speed / (2 * Math.PI * radius) : 0;
}

/** A small integer hash of a tick, for the puffs' sideways jitter (deterministic). */
function jitter(tick: number): number {
  let h = Math.imul(tick | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (((h ^ (h >>> 13)) >>> 0) % 1000) / 1000 - 0.5;
}

/**
 * One tick of the lively details after the race stepped to `car` at `tick`; `whiteAtCar` says the
 * ground at the car is white with snow (no dust there). Rewrites `state` in place.
 */
export function stepLively(
  state: LivelyState,
  car: CarState,
  tick: number,
  whiteAtCar: boolean,
): void {
  state.previous.rolled = state.rolled;
  state.previous.lean = state.lean;
  state.previous.speed = state.speed;
  state.tick = tick;
  state.speed = car.speed;
  state.rolled += car.speed / TICKS_PER_SECOND;
  const turnRate = (car.heading - state.heading) * TICKS_PER_SECOND;
  state.heading = car.heading;
  state.lateralAccel = car.speed * turnRate;
  const target = leanTarget(state.lateralAccel);
  state.lean += Math.max(-STEP, Math.min(STEP, target - state.lean));
  if (Math.abs(state.lean) < 1e-9) state.lean = 0;

  if (
    car.surface !== 'road' &&
    car.speed >= DUST_MIN_SPEED &&
    !whiteAtCar &&
    tick % PUFF_EVERY === 0
  ) {
    const puff = state.puffs[(tick / PUFF_EVERY) % PUFF_POOL] as Puff;
    puff.tick = tick;
    puff.s = car.distance - 2.2;
    puff.offset = car.offset + jitter(tick) * 1.6;
  }

  const head = state.path[state.pathHead] as PathPoint;
  if (Math.hypot(car.distance - head.s, car.offset - head.offset) >= PATH_STEP) {
    state.pathHead = (state.pathHead + 1) % PATH_POINTS;
    const point = state.path[state.pathHead] as PathPoint;
    point.s = car.distance;
    point.offset = car.offset;
    state.pathCount = Math.min(PATH_POINTS, state.pathCount + 1);
  }
}

/** Whether a puff is in the air at `tick`, and its age 0..1. */
export function puffAge(puff: Puff, tick: number): number {
  if (puff.tick < 0) return -1;
  const age = (tick - puff.tick) / PUFF_TICKS;
  return age >= 0 && age < 1 ? age : -1;
}

/** The puffs in the air at `tick`. */
export function puffsAt(state: LivelyState, tick: number): number {
  let count = 0;
  for (const puff of state.puffs) if (puffAge(puff, tick) >= 0) count++;
  return count;
}

/** Degrees in radians, for the renderers. */
export const RAD_PER_DEG = 1 / DEG;
