/**
 * The crash: a contact with a vehicle drops the car's speed to 30% of the top speed (never raising
 * it), turns it to the road's direction and takes the steering and the brake away for 30 ticks; for
 * 60 ticks from the crash further contacts cost nothing. The race goes on.
 */
import { TOP_SPEED, type CarState } from './car';
import { headingAt, type RoadPath } from './road-path';

export const CRASH_SPEED_SHARE = 0.3;
export const CONTROL_LOSS_TICKS = 30;
export const PROTECTION_TICKS = 60;

export interface CrashRecord {
  readonly tick: number;
  readonly speedBefore: number;
  /** The car's speed at the end of the crash tick. */
  readonly speedAfter: number;
  readonly vehicleId: number;
  /** Last tick without control: `tick + 30`. */
  readonly controlUntil: number;
  /** First tick a contact costs again: `tick + 60`. */
  readonly protectedUntil: number;
}

export interface CrashState {
  readonly controlUntil: number;
  readonly protectedUntil: number;
  readonly last: CrashRecord | null;
}

export function createCrashState(): CrashState {
  return { controlUntil: -1, protectedUntil: 0, last: null };
}

/** False for the ticks `last.tick + 1` to `controlUntil`, whose commands are ignored. */
export function hasControl(crash: CrashState, tick: number): boolean {
  return crash.last === null || tick <= crash.last.tick || tick > crash.controlUntil;
}

/** True while a contact would cost nothing. */
export function isProtected(crash: CrashState, tick: number): boolean {
  return tick < crash.protectedUntil;
}

/** The crash at `tick`: the new crash state and the car slowed and turned to the road. */
export function applyCrash(
  crash: CrashState,
  car: CarState,
  tick: number,
  vehicleId: number,
  path: RoadPath,
): { crash: CrashState; car: CarState } {
  const speed = Math.min(car.speed, CRASH_SPEED_SHARE * TOP_SPEED);
  const controlUntil = tick + CONTROL_LOSS_TICKS;
  const protectedUntil = tick + PROTECTION_TICKS;
  return {
    crash: {
      controlUntil,
      protectedUntil,
      last: {
        tick,
        speedBefore: car.speed,
        speedAfter: speed,
        vehicleId,
        controlUntil,
        protectedUntil,
      },
    },
    car: { ...car, speed, heading: headingAt(path, car.distance), slideTo: null },
  };
}
