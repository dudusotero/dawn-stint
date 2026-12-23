/**
 * The pursuer (spec 028 FR-002 to FR-004, research R3 to R6): the police car whose crash started a
 * pursuit, drawn from its place at the hit through the start, the chase and the getaway. Pure, no
 * Three.js; presentation only: the loop steps it beside the race on every race tick, reading the
 * race's car and pursuit and never writing them, so the race state is the same with or without it.
 * Every step ends with the per-tick limits (1.0 m along, 0.2 m across, 0 to 50 m/s, 0.5 m/s of
 * speed) and a guard that keeps its footprint out of the car's; it never reverses.
 */
import { TICKS_PER_SECOND } from '../core/car';
import { CONTROL_LOSS_TICKS } from '../core/crash';
import {
  TRAP_ID,
  isTrapId,
  pursuitUnderWay,
  trapOf,
  trapVehicle,
  type Pursuit,
} from '../core/police';
import type { RaceState } from '../core/race';
import { VEHICLE_SIZE, trafficBetween, type Vehicle } from '../core/traffic';
import { LEAN_RATE, leanTarget } from './lively';

export const MAX_ALONG_STEP = 1.0;
export const MAX_ACROSS_STEP = 0.2;
/** Up to the nitro's 56 m/s (spec 033), so a pursuer keeps up with a car on nitro. */
export const MAX_SPEED = 60;
export const MAX_SPEED_STEP = 0.5;
/** The chase: the gap's middle, its sway each way and the sway's period in ticks, and its floor. */
export const CHASE_GAP = 8;
export const CHASE_SWAY = 0.5;
export const CHASE_PERIOD = 420;
export const MIN_GAP = 7;
/** The chase's range: settled while the gap is inside it. */
export const GAP_RANGE = Object.freeze({ min: 7, max: 9 });
/** Seconds of the first-order lag the pursuer follows the car's offset with. */
export const OFFSET_LAG = 0.25;
/** Ticks the hit car shakes from the impact, as the player's car does after a crash. */
export const SHAKE_TICKS = 30;
/** Ticks from the hit to settled behind the car (a trap car from rest takes longer). */
export const START_TICKS = 150;
export const TRAP_START_TICKS = 180;
/** Ticks after a clean end before the pursuer is dropped; the drawn stretch behind the car. */
export const LEAVE_TICKS = 120;
export const DRAWN_BEHIND = 26;
/** Relative speed the pursuer loses per tick after a clean end, m/s. */
export const LEAVE_RATE = 0.25;
/** The pursuer's footprint: the rules' car footprint (the trap car's too). */
export const FOOTPRINT = Object.freeze({
  width: VEHICLE_SIZE.car.width,
  length: VEHICLE_SIZE.car.length,
});
/**
 * The most the pursuer's speed may differ from the car's to settle: a pursuer crossing the range
 * still much slower than the car (a trap car from rest, a slow hit) would fall far behind first.
 */
export const SETTLE_SPEED = 4;
/** Its centre never further out than the car's own reach toward a barrier. */
export const SHOULDER = 7;

/** Metres of clearance kept beyond touching, so rounding never reads as an overlap. */
export const CLEAR = 0.05;
/** How fast the gap closes on its target: m/s of speed per metre of error. */
const GAP_GAIN = 3;
/** The share of the offset's distance to the car's the lag covers per tick. */
const LAG_SHARE = 1 - Math.exp(-1 / (OFFSET_LAG * TICKS_PER_SECOND));
const LEAN_STEP = LEAN_RATE / TICKS_PER_SECOND;

export type HitKind = 'behind' | 'side' | 'ahead' | 'trap';
export type PursuerStage = 'start' | 'chase' | 'leaving' | 'arrest';

/** The car as the pursuer reads it. */
export interface CarPlace {
  readonly distance: number;
  readonly offset: number;
  readonly speed: number;
}

export interface PursuerState {
  id: number;
  kind: HitKind;
  stage: PursuerStage;
  hitTick: number;
  /** The pursuit's last tick (`start + 900`). */
  end: number;
  /** The race tick of these values. */
  tick: number;
  place: number;
  offset: number;
  speed: number;
  /** Degrees, positive toward its left. */
  lean: number;
  /** m/s², positive toward the left. */
  lateralAccel: number;
  /** Across velocity of the last tick, m/s, for the lateral acceleration. */
  acrossSpeed: number;
  previous: { place: number; offset: number; speed: number; lean: number };
  laggedOffset: number;
  settleTick: number | null;
  passedTick: number | null;
  /** False once it dropped out of view after a clean end. */
  shown: boolean;
}

/** The vehicle whose crash started the race's pursuit, as on the pursuit's first tick, or null. */
export function hitVehicleOf(race: RaceState): Vehicle | null {
  const pursuit = race.police.pursuit;
  if (pursuit === null || race.traffic === null) return null;
  const id = pursuit.vehicleId;
  if (isTrapId(id)) {
    const trap = trapOf(race.seed, id - TRAP_ID);
    return trap === null ? null : trapVehicle(trap);
  }
  const d = race.car.distance;
  const near = trafficBetween(race.traffic, pursuit.start, d - 40, d + 40);
  return near.find((vehicle) => vehicle.id === id) ?? null;
}

/** The kind of a hit from the hit vehicle and the car at the end of the hit tick (research R3). */
export function hitKind(vehicle: Pick<Vehicle, 'id' | 'place' | 'offset'>, car: CarPlace): HitKind {
  if (isTrapId(vehicle.id)) return 'trap';
  if (Math.abs(vehicle.offset - car.offset) > 2.0) return 'side';
  return vehicle.place >= car.distance ? 'behind' : 'ahead';
}

/** The pursuer on the hit tick, at the hit vehicle's place, offset and speed. */
export function startPursuer(
  vehicle: Pick<Vehicle, 'id' | 'place' | 'offset' | 'speed'>,
  car: CarPlace,
  pursuit: Pursuit,
): PursuerState {
  return {
    id: vehicle.id,
    kind: hitKind(vehicle, car),
    stage: 'start',
    hitTick: pursuit.start,
    end: pursuit.end,
    tick: pursuit.start,
    place: vehicle.place,
    offset: vehicle.offset,
    speed: vehicle.speed,
    lean: 0,
    lateralAccel: 0,
    acrossSpeed: 0,
    previous: { place: vehicle.place, offset: vehicle.offset, speed: vehicle.speed, lean: 0 },
    laggedOffset: car.offset,
    settleTick: null,
    passedTick: null,
    shown: true,
  };
}

/** True when the pursuer's footprint at (`place`, `offset`) overlaps the car's (touching is not). */
export function overlapsCar(place: number, offset: number, car: CarPlace): boolean {
  return (
    Math.abs(place - car.distance) < FOOTPRINT.length - 1e-6 &&
    Math.abs(offset - car.offset) < FOOTPRINT.width - 1e-6
  );
}

/** The chase's gap target at `tick` of a pursuer settled at `settleTick`. */
export function chaseGap(tick: number, settleTick: number): number {
  return CHASE_GAP + CHASE_SWAY * Math.sin((2 * Math.PI * (tick - settleTick)) / CHASE_PERIOD);
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** A speed toward keeping `gap` (the car's centre minus the pursuer's) at `target`. */
function gapSpeed(car: CarPlace, gap: number, target: number): number {
  let wanted = car.speed + GAP_GAIN * (gap - target);
  // Never closer than the floor: brake with the car (spec 028 FR-003).
  if (gap < MIN_GAP + 0.5) wanted = Math.min(wanted, car.speed - 1);
  return wanted;
}

/**
 * Moves the pursuer one tick toward `wantedSpeed` and `wantedOffset` within the per-tick limits,
 * then keeps its footprint out of the car's, then leans it. Rewrites `state` in place.
 */
export function movePursuer(
  state: PursuerState,
  car: CarPlace,
  tick: number,
  wantedSpeed: number,
  wantedOffset: number,
  curvature = 0,
  floorGap: number | null = null,
): void {
  const p = state.previous;
  p.place = state.place;
  p.offset = state.offset;
  p.speed = state.speed;
  p.lean = state.lean;
  state.tick = tick;
  const speed = clamp(
    clamp(wantedSpeed, state.speed - MAX_SPEED_STEP, state.speed + MAX_SPEED_STEP),
    0,
    MAX_SPEED,
  );
  let place = state.place + Math.min(speed / TICKS_PER_SECOND, MAX_ALONG_STEP);
  const target = clamp(wantedOffset, -SHOULDER, SHOULDER);
  let offset = state.offset + clamp(target - state.offset, -MAX_ACROSS_STEP, MAX_ACROSS_STEP);
  // The chase's floor: a car slowing harder than the speed's step (a barrier) never brings it closer.
  if (floorGap !== null) place = Math.max(p.place, Math.min(place, car.distance - floorGap));
  // The guard: never into the car. Ahead of it, keep ahead (the car moves less than the along step
  // per tick); beside or behind it, hold the offset gap it had; never reverse.
  if (overlapsCar(place, offset, car)) {
    const across = Math.abs(p.offset - car.offset) >= FOOTPRINT.width - 1e-6;
    if (across) offset = p.offset;
    else if (place >= car.distance)
      place = Math.min(p.place + MAX_ALONG_STEP, car.distance + FOOTPRINT.length + CLEAR);
    else place = Math.max(p.place, Math.min(place, car.distance - FOOTPRINT.length - CLEAR));
  }
  state.speed = speed;
  state.place = place;
  state.offset = offset;
  const acrossSpeed = (offset - p.offset) * TICKS_PER_SECOND;
  state.lateralAccel =
    (acrossSpeed - state.acrossSpeed) * TICKS_PER_SECOND + speed * speed * curvature;
  state.acrossSpeed = acrossSpeed;
  const lean = leanTarget(state.lateralAccel);
  state.lean += clamp(lean - state.lean, -LEAN_STEP, LEAN_STEP);
  if (Math.abs(state.lean) < 1e-9) state.lean = 0;
}

/** What one race tick of the pursuer reads besides its own state. */
export interface PursuerTick {
  readonly tick: number;
  readonly car: CarPlace;
  readonly pursuit: Pursuit | null;
  /** The road's curvature at the pursuer, per metre (positive left); 0 by default. */
  readonly curvature?: number;
  /** The narrow screen's easing of an offset at a place (spec 026 `pursuerOffset`); none by default. */
  readonly fit?: (place: number, offset: number) => number;
}

/** The start's offset target: aside from the car while not yet behind it (research R5). */
function startOffset(state: PursuerState, car: CarPlace, chaseOffset: number): number {
  const gap = car.distance - state.place;
  if (gap >= FOOTPRINT.length + CLEAR) return chaseOffset;
  const apart = state.offset - car.offset;
  if (Math.abs(apart) >= FOOTPRINT.width + CLEAR) return state.offset;
  // Not yet clear across: move aside, away from the car (toward the road's centre when level).
  let side = Math.abs(apart) > 0.05 ? Math.sign(apart) : car.offset > 0 ? -1 : 1;
  if (Math.abs(car.offset + side * (FOOTPRINT.width + 0.3)) > SHOULDER) side = -side;
  return car.offset + side * (FOOTPRINT.width + 0.3);
}

/** The start's speed: past the car only once clear of it across, then closing on the chase slot. */
function startSpeed(state: PursuerState, car: CarPlace, gap: number): number {
  if (gap >= FOOTPRINT.length + CLEAR) return gapSpeed(car, gap, CHASE_GAP);
  const clearAcross = Math.abs(state.offset - car.offset) >= FOOTPRINT.width + CLEAR - 1e-6;
  if (state.kind === 'trap') return clearAcross ? 0 : state.speed;
  if (!clearAcross) {
    // Ahead of the car: keep ahead until aside; behind it: fall back.
    return state.place >= car.distance
      ? Math.max(state.speed, car.speed + 3)
      : Math.min(state.speed, car.speed - 3);
  }
  // Beside the car: let it go by.
  return car.speed - 15;
}

/**
 * One race tick of the pursuer after the race stepped to `input.tick`. Rewrites `state` in place;
 * after a clean end it eases off and is dropped (`shown` false) once out of the drawn view or after
 * `LEAVE_TICKS`.
 */
export function stepPursuer(state: PursuerState, input: PursuerTick): void {
  const { car, tick } = input;
  if (!state.shown) return;
  const fit = input.fit ?? ((_place: number, offset: number) => offset);
  state.laggedOffset += (car.offset - state.laggedOffset) * LAG_SHARE;
  const gap = car.distance - state.place;
  if (state.passedTick === null && gap > 0) state.passedTick = tick;
  if (tick >= state.end && state.stage !== 'leaving') state.stage = 'leaving';
  const chaseOffset = fit(state.place, state.laggedOffset);
  if (state.stage === 'leaving') {
    const k = tick - state.end;
    movePursuer(
      state,
      car,
      tick,
      car.speed - LEAVE_RATE * k,
      chaseOffset,
      input.curvature,
      MIN_GAP,
    );
    if (k >= LEAVE_TICKS || car.distance - state.place > DRAWN_BEHIND) state.shown = false;
    return;
  }
  if (state.stage === 'start') {
    movePursuer(
      state,
      car,
      tick,
      startSpeed(state, car, gap),
      startOffset(state, car, chaseOffset),
      input.curvature,
    );
    const now = car.distance - state.place;
    const settled =
      now >= GAP_RANGE.min &&
      now <= GAP_RANGE.max &&
      Math.abs(state.speed - car.speed) <= SETTLE_SPEED &&
      Math.abs(state.offset - fit(state.place, state.laggedOffset)) <= 0.5;
    if (settled) {
      state.stage = 'chase';
      state.settleTick = tick;
    }
    return;
  }
  // The chase (stage `arrest` is stepped by the arrest scene).
  if (state.stage !== 'chase') return;
  const target = chaseGap(tick, state.settleTick ?? tick);
  movePursuer(state, car, tick, gapSpeed(car, gap, target), chaseOffset, input.curvature, MIN_GAP);
}

/** The pursuer's values between its last two ticks, `t` from 0 to 1. */
export function pursuerBetween(
  state: PursuerState,
  t: number,
): { place: number; offset: number; speed: number; lean: number } {
  const p = state.previous;
  return {
    place: p.place + (state.place - p.place) * t,
    offset: p.offset + (state.offset - p.offset) * t,
    speed: p.speed + (state.speed - p.speed) * t,
    lean: p.lean + (state.lean - p.lean) * t,
  };
}

/**
 * The arrest scene's pursuer after a bust by a trap's officer with no pursuit under way (spec 031
 * FR-007): the trap's parked police car, from its place at rest, with no shake (nothing hit it);
 * null for any other ending.
 */
export function officerPursuer(race: RaceState): PursuerState | null {
  const day = race.police.officerHit;
  if (race.result?.reason !== 'busted' || day === null) return null;
  if (pursuitUnderWay(race.police.pursuit, race.tick)) return null;
  const trap = trapOf(race.seed, day);
  if (trap === null) return null;
  const start = race.tick;
  const pursuer = startPursuer(trapVehicle(trap), race.car, {
    vehicleId: TRAP_ID + day,
    start,
    end: start,
  });
  pursuer.hitTick = start - CONTROL_LOSS_TICKS;
  return pursuer;
}
