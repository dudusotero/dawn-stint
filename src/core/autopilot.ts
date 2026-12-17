/**
 * The road-following driver of the title screen: it only steers, never brakes, and gives the same
 * kind of command as the keyboard (integer steering within ±`STEER_MAX`). It aims back at the
 * centre of the road and turns with it. Pure: the same car and road give the same command.
 */
import { STEER_MAX, TOP_SPEED, YAW_RATE_MAX, type CarState } from './car';
import type { InputCommand } from './race';
import { curvatureAt, headingAt, type RoadPath } from './road-path';

export function autopilotCommand(car: CarState, path: RoadPath): InputCommand {
  if (car.speed === 0) return { steer: 0, brake: false };
  const angle = car.heading - headingAt(path, car.distance);
  const target = Math.min(0.07, Math.max(-0.07, -0.05 * car.offset));
  const rate = car.speed * curvatureAt(path, car.distance) + 3 * (target - angle);
  const steer = Math.round((-rate / (YAW_RATE_MAX * (car.speed / TOP_SPEED))) * STEER_MAX);
  const clamped = Math.min(STEER_MAX, Math.max(-STEER_MAX, steer));
  return { steer: clamped === 0 ? 0 : clamped, brake: false };
}
