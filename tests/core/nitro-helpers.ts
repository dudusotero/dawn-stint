/**
 * Drivers for the nitro's tests (spec 033): the autopilot's road-following steering aimed at a
 * chosen offset across the road instead of the centre line.
 */
import { STEER_MAX, TOP_SPEED, YAW_RATE_MAX, type CarState } from '../../src/core/car';
import type { InputCommand } from '../../src/core/race';
import { curvatureAt, headingAt, type RoadPath } from '../../src/core/road-path';

/** The steering that brings the car to `offset` and keeps it there, as the autopilot does for 0. */
export function steerTo(car: CarState, path: RoadPath, offset: number): number {
  if (car.speed === 0) return 0;
  const angle = car.heading - headingAt(path, car.distance);
  const target = Math.min(0.07, Math.max(-0.07, -0.05 * (car.offset - offset)));
  const rate = car.speed * curvatureAt(path, car.distance) + 3 * (target - angle);
  const steer = Math.round((-rate / (YAW_RATE_MAX * (car.speed / TOP_SPEED))) * STEER_MAX);
  const clamped = Math.min(STEER_MAX, Math.max(-STEER_MAX, steer));
  return clamped === 0 ? 0 : clamped;
}

/** A command holding `offset`, with the brake and a nitro press as given. */
export function holdOffset(
  car: CarState,
  path: RoadPath,
  offset: number,
  extra: Partial<InputCommand> = {},
): InputCommand {
  return { steer: steerTo(car, path, offset), brake: false, ...extra };
}
