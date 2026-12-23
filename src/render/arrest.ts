/**
 * The arrest scene (spec 028 FR-005, research R7): 180 ticks of the page's loop after a busting
 * crash, in which the player's car slows evenly to a stop on the nearest shoulder and the pursuer
 * stops right behind it, its bar flashing, before the result. Pure, no Three.js; presentation only:
 * the race state stays the busting tick's, and nothing here is read by a rule or sent.
 */
import { TICKS_PER_SECOND } from '../core/car';
import {
  FOOTPRINT,
  MAX_SPEED_STEP,
  movePursuer,
  type CarPlace,
  type PursuerState,
} from './pursuer';

/** The scene's length, the tick the car stops, the siren's silence and the caption's fade in. */
export const SCENE_TICKS = 180;
export const SCENE_STOP = 120;
export const SIREN_OUT = 90;
export const CAPTION_FROM = 60;
export const CAPTION_FADE = 30;
/** The pursuer's stop behind the car's centre (6 to 8 m), and the shoulder's centre line. */
export const ARREST_GAP = 7;
export const SHOULDER_OFFSET = 6.5;
/** The result screen's fade in over the scene's last picture, ms of real time. */
export const RESULT_FADE_MS = 300;

/** How fast the pursuer closes on its stop: m/s per metre of error. */
const GAP_GAIN = 2;

export interface ArrestState {
  readonly bustTick: number;
  /** Loop ticks after the bust, 0 to 180. */
  k: number;
  skipped: boolean;
  /** Tick 180 reached, or skipped. */
  over: boolean;
  /** The car at the bust. */
  readonly from: CarPlace;
  /** The shoulder: 1 left, −1 right (right at exactly 0). */
  readonly side: 1 | -1;
  /** The car as drawn now and at the tick before. */
  car: { place: number; offset: number; speed: number };
  previousCar: { place: number; offset: number; speed: number };
  /** The pursuer, stepped in stage `arrest`; null when none was drawn at the bust. */
  pursuer: PursuerState | null;
  /** The camera's aim point along the road: forward only. */
  aim: number;
}

const smoothstep = (x: number) => x * x * (3 - 2 * x);

/**
 * The car the scene starts from: its place and offset at the busting tick, rolling on at its speed
 * before the crash (`speedBefore`), so the drawn car never stops dead in front of a pursuer that
 * cannot brake as hard as a crash does.
 */
export function bustCar(race: {
  readonly tick: number;
  readonly car: { readonly distance: number; readonly offset: number; readonly speed: number };
  readonly crash: { readonly last: { readonly tick: number; readonly speedBefore: number } | null };
}): CarPlace {
  const last = race.crash.last;
  const speed = last !== null && last.tick === race.tick ? last.speedBefore : race.car.speed;
  return { distance: race.car.distance, offset: race.car.offset, speed };
}

/** The scene on its tick 0, from the car at the bust and the pursuer as last stepped (if any). */
export function startArrest(
  bustTick: number,
  car: CarPlace,
  pursuer: PursuerState | null,
): ArrestState {
  if (pursuer !== null) pursuer.stage = 'arrest';
  const at = { place: car.distance, offset: car.offset, speed: car.speed };
  return {
    bustTick,
    k: 0,
    skipped: false,
    over: false,
    from: { distance: car.distance, offset: car.offset, speed: car.speed },
    side: car.offset > 0 ? 1 : -1,
    car: { ...at },
    previousCar: { ...at },
    pursuer,
    aim: car.distance,
  };
}

/** The car's speed on scene tick `k`: evenly down to 0 by tick 120. */
export function sceneSpeed(from: number, k: number): number {
  return from * Math.max(0, 1 - k / SCENE_STOP);
}

/** The car's offset on scene tick `k`: eased to the shoulder by tick 120. */
export function sceneOffset(state: Pick<ArrestState, 'from' | 'side'>, k: number): number {
  const target = SHOULDER_OFFSET * state.side;
  return state.from.offset + (target - state.from.offset) * smoothstep(Math.min(1, k / SCENE_STOP));
}

/** The caption's opacity on scene tick `k`: 0 before 60, 1 from 90. */
export function captionOpacity(k: number): number {
  return Math.max(0, Math.min(1, (k - CAPTION_FROM) / CAPTION_FADE));
}

/** The siren's share of its level at the bust on scene tick `k`: 0 by tick 90. */
export function sceneSirenShare(k: number): number {
  return Math.max(0, 1 - k / SIREN_OUT);
}

/** The engine's, the wind's and the tyres' share on scene tick `k`: 0 by tick 120. */
export function sceneDriveShare(k: number): number {
  return Math.max(0, 1 - k / SCENE_STOP);
}

/**
 * One loop tick of the scene. `fit` is the narrow screen's easing of the pursuer's offset at a
 * place (spec 026 `pursuerOffset`). Rewrites `state` in place; nothing after tick 180 or a skip.
 */
export function stepArrest(
  state: ArrestState,
  fit: (place: number, offset: number) => number = (_place, offset) => offset,
): void {
  if (state.over) return;
  state.k += 1;
  const k = state.k;
  const previous = state.previousCar;
  previous.place = state.car.place;
  previous.offset = state.car.offset;
  previous.speed = state.car.speed;
  const speed = sceneSpeed(state.from.speed, k);
  state.car.speed = speed;
  state.car.place += speed / TICKS_PER_SECOND;
  state.car.offset = sceneOffset(state, k);
  state.aim = Math.max(state.aim, state.car.place);
  const pursuer = state.pursuer;
  if (pursuer !== null) {
    const car = { distance: state.car.place, offset: state.car.offset, speed };
    const gap = car.distance - pursuer.place;
    let wanted: number;
    if (gap < FOOTPRINT.length) {
      // Not yet behind the car (a bust during the start): stop and let it roll by.
      wanted = 0;
    } else if (k >= SCENE_STOP) {
      wanted = 0;
    } else {
      // Close on the stop while braking in time to stand there by tick 120.
      // The room left to the stop: the gap's excess plus what the car still rolls before it stops.
      const roll = (speed * (SCENE_STOP - k)) / TICKS_PER_SECOND / 2;
      const room = Math.max(0, gap - ARREST_GAP + roll);
      const brakeable = Math.sqrt(2 * MAX_SPEED_STEP * TICKS_PER_SECOND * room);
      wanted = Math.min(speed + GAP_GAIN * (gap - ARREST_GAP), brakeable);
    }
    movePursuer(pursuer, car, state.bustTick + k, wanted, fit(pursuer.place, car.offset));
  }
  if (k >= SCENE_TICKS) state.over = true;
}

/** Ends the scene at once, as if tick 180 were reached (spec 028 FR-006). */
export function skipArrest(state: ArrestState): void {
  if (state.over) return;
  state.skipped = true;
  state.over = true;
}
