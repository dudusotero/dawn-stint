/**
 * The close pass as seen (spec 039 FR-004, FR-006, plan D10, D11): the word's timeline and the
 * streak's ends on the road, from the race state and the drawn tick. Pure and presentation only: it
 * reads states and never writes them; the views are written in place, made once.
 */
import type { ClosePass, CloseSide, CloseState } from '../core/close-passes';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import { trafficBetween, vehicleOffset, type TrafficPlan } from '../core/traffic';

/** The word shows this many race ticks (about 0.7 s). */
export const WORD_TICKS = 42;
/** It fades out over its last this many ticks (none with Reduce effects). */
export const WORD_FADE_TICKS = 18;
/** The streak fades over this many race ticks from the close pass (none with Reduce effects). */
export const STREAK_TICKS = 18;

const CAR = startCarPlace(ROAD_LAYOUT);

export interface CloseWordLook {
  shown: boolean;
  /** The passed vehicle's side of the car, or null while hidden. */
  side: CloseSide | null;
  /** Race ticks left, 0 while hidden. */
  ticksLeft: number;
  opacity: number;
}

export function createCloseWordLook(): CloseWordLook {
  return { shown: false, side: null, ticksLeft: 0, opacity: 0 };
}

/**
 * The word on `tick` (plan D10): whole for `WORD_TICKS` from the last close pass, fading over the
 * last `WORD_FADE_TICKS` (at once with Reduce effects); hidden at once on an ended race. A newer
 * close pass restarts it on its own side.
 */
export function closeWordLook(
  out: CloseWordLook,
  close: CloseState | null,
  tick: number,
  reduced: boolean,
  ended: boolean,
): CloseWordLook {
  const last = close?.last ?? null;
  const since = last === null ? -1 : tick - last.tick;
  if (last === null || ended || since < 0 || since >= WORD_TICKS) {
    out.shown = false;
    out.side = null;
    out.ticksLeft = 0;
    out.opacity = 0;
    return out;
  }
  out.shown = true;
  out.side = last.side;
  out.ticksLeft = WORD_TICKS - since;
  out.opacity = reduced ? 1 : Math.min(1, out.ticksLeft / WORD_FADE_TICKS);
  return out;
}

export interface CloseStreakLook {
  shown: boolean;
  opacity: number;
  /** The car's rear corner on the passed side: road distance and offset (positive to the left). */
  fromPlace: number;
  fromOffset: number;
  /** The passed vehicle's nose on the side facing the car. */
  toPlace: number;
  toOffset: number;
}

export function createCloseStreakLook(): CloseStreakLook {
  return { shown: false, opacity: 0, fromPlace: 0, fromOffset: 0, toPlace: 0, toOffset: 0 };
}

/** Searched behind the car for the passed vehicle while the streak shows. */
const STREAK_REACH = 40;

/**
 * The streak on `tick` (plan D11): from the car's rear corner on the passed side to the passed
 * vehicle's nose on the side facing the car, 1 at the pass falling to 0 over `STREAK_TICKS`; hidden
 * on an ended race or with no such vehicle. Reduce effects is the stage's (it never draws it then).
 */
export function closeStreakLook(
  out: CloseStreakLook,
  close: CloseState | null,
  plan: TrafficPlan | null,
  car: { readonly distance: number; readonly offset: number },
  tick: number,
  ended: boolean,
): CloseStreakLook {
  const last: ClosePass | null = close?.last ?? null;
  const since = last === null ? -1 : tick - last.tick;
  out.shown = false;
  out.opacity = 0;
  if (last === null || plan === null || ended || since < 0 || since >= STREAK_TICKS) return out;
  const whole = Math.floor(tick);
  const vehicle = trafficBetween(plan, whole, car.distance - STREAK_REACH, car.distance).find(
    (v) => v.id === last.vehicleId,
  );
  if (vehicle === undefined) return out;
  const toward = last.side === 'left' ? 1 : -1;
  out.shown = true;
  out.opacity = 1 - since / STREAK_TICKS;
  out.fromPlace = car.distance - CAR.length / 2;
  out.fromOffset = car.offset + (toward * CAR.width) / 2;
  out.toPlace = vehicle.place + vehicle.length / 2;
  out.toOffset = vehicleOffset(vehicle) - (toward * vehicle.width) / 2;
  return out;
}
