/**
 * The speed trap's officer as drawn (spec 031 FR-003, FR-007, research R5): standing at the rules'
 * place, then leaping clear over the barrier ahead of a touch, so the drawn officer never overlaps
 * the drawn car and is never shown hit. Pure and stepped by the loop beside the race on every loop
 * tick of the player's own race and of its arrest scene; read by no rule.
 */
import { TICKS_PER_SECOND } from '../core/car';
import { OFFICER_SIZE, officerOf, trapsBetween, type Officer } from '../core/police';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import { BARRIER_THICKNESS } from '../core/scenery';

/** The leap starts when the car, carried on, would touch the widened footprint within these ticks. */
export const LEAP_LOOKAHEAD = 12;
/** The leap's length, loop ticks. */
export const LEAP_TICKS = 20;
/** Metres added on every side of the officer's footprint for the leap's test. */
export const LEAP_MARGIN = 0.3;
/** The leap ends this far beyond the barrier's outer face (the officer's centre ends 0.4 m further). */
export const LEAP_BEYOND = 0.6;
/** The leap's highest rise above the ground, metres. */
export const LEAP_RISE = 0.7;
/** The drawn officer's height, metres. */
export const OFFICER_HEIGHT = 1.8;
/** The officers looked for around the car, metres behind and ahead (the drawn stretch). */
export const OFFICER_WINDOW = Object.freeze({ behind: 40, ahead: 120 });

const CAR = startCarPlace(ROAD_LAYOUT);
/** The officer's centre once clear: beyond the right barrier's outer face. */
export const CLEAR_OFFSET = -(
  ROAD_LAYOUT.barrierOffset +
  BARRIER_THICKNESS +
  LEAP_BEYOND +
  OFFICER_SIZE / 2
);

export type OfficerPoseName = 'standing' | 'leaping' | 'clear';

export interface OfficerState {
  /** The officer drawn, or null while no trap is in the drawn stretch. */
  officer: Officer | null;
  pose: OfficerPoseName;
  /** The loop tick the leap began, or null. */
  leapTick: number | null;
  /** The drawn offset now and on the tick before (for the drawing between them). */
  offset: number;
  previousOffset: number;
  /** Metres above the ground now and on the tick before. */
  rise: number;
  previousRise: number;
  /** The officer's turn away from the road, 0 to 1. */
  turn: number;
  /** True if on any tick the drawn officer and the drawn car overlapped (must stay false). */
  everOverlapped: boolean;
}

/** The car as the loop steps it: its place, across place, speed (m/s) and its last across move. */
export interface OfficerCar {
  readonly distance: number;
  readonly offset: number;
  readonly speed: number;
  /** Metres across moved on the last tick. */
  readonly across: number;
}

export function createOfficer(): OfficerState {
  return {
    officer: null,
    pose: 'standing',
    leapTick: null,
    offset: 0,
    previousOffset: 0,
    rise: 0,
    previousRise: 0,
    turn: 0,
    everOverlapped: false,
  };
}

/** True when the car at (`distance`, `offset`) overlaps a footprint `size` square grown by `margin`. */
function overlaps(
  distance: number,
  offset: number,
  place: number,
  across: number,
  size: number,
  margin: number,
): boolean {
  return (
    Math.abs(distance - place) < (CAR.length + size) / 2 + margin - 1e-6 &&
    Math.abs(offset - across) < (CAR.width + size) / 2 + margin - 1e-6
  );
}

/** True when the car, carried on at its speed and across move, would meet the widened footprint. */
export function leapDue(officer: Officer, car: OfficerCar): boolean {
  for (let k = 0; k <= LEAP_LOOKAHEAD; k++) {
    const distance = car.distance + (car.speed * k) / TICKS_PER_SECOND;
    const offset = car.offset + car.across * k;
    if (overlaps(distance, offset, officer.place, officer.offset, officer.size, LEAP_MARGIN)) {
      return true;
    }
  }
  return false;
}

/** The leap's share of the way across after `k` of its ticks: fast at first, an ease-out. */
export function leapShare(k: number): number {
  const t = Math.min(1, Math.max(0, k / LEAP_TICKS));
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

/**
 * One loop tick: the officer of the trap in the drawn stretch around the car, standing, leaping or
 * clear. A new trap in the stretch starts standing, or clear at once if the car already overlaps its
 * widened footprint (a page shown again).
 */
export function stepOfficer(
  state: OfficerState,
  seed: number,
  car: OfficerCar,
  tick: number,
): void {
  const trap =
    trapsBetween(
      seed,
      car.distance - OFFICER_WINDOW.behind,
      car.distance + OFFICER_WINDOW.ahead,
    )[0] ?? null;
  const officer = trap === null ? null : officerOf(trap);
  state.previousOffset = state.offset;
  state.previousRise = state.rise;
  if (officer === null) {
    state.officer = null;
    return;
  }
  if (state.officer === null || state.officer.roadDay !== officer.roadDay) {
    state.officer = officer;
    state.leapTick = null;
    const inside = overlaps(
      car.distance,
      car.offset,
      officer.place,
      officer.offset,
      officer.size,
      LEAP_MARGIN,
    );
    state.pose = inside ? 'clear' : 'standing';
    state.offset = inside ? CLEAR_OFFSET : officer.offset;
    state.previousOffset = state.offset;
    state.rise = 0;
    state.previousRise = 0;
    state.turn = inside ? 1 : 0;
  }
  if (state.pose === 'standing' && leapDue(officer, car)) {
    state.pose = 'leaping';
    state.leapTick = tick;
  }
  if (state.pose === 'leaping' && state.leapTick !== null) {
    const k = tick - state.leapTick;
    const share = leapShare(k);
    state.offset = officer.offset + (CLEAR_OFFSET - officer.offset) * share;
    state.rise = LEAP_RISE * Math.sin(Math.PI * Math.min(1, k / LEAP_TICKS));
    state.turn = Math.min(1, k / 4);
    if (k >= LEAP_TICKS) {
      state.pose = 'clear';
      state.offset = CLEAR_OFFSET;
      state.rise = 0;
    }
  }
  if (overlaps(car.distance, car.offset, officer.place, state.offset, officer.size, 0)) {
    state.everOverlapped = true;
  }
}
