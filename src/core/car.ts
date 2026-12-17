/**
 * The car's motion in the road's frame: distance along the road, lateral offset from the centre
 * line (positive to the left), speed and a world heading (from straight ahead, positive to the
 * left). One call of `stepCar` is one tick of 1/60 s.
 */
import type { InputCommand } from './race';
import { ROAD_LAYOUT, startCarPlace } from './road';
import { headingAt, type RoadPath } from './road-path';
import { cos, sin } from './trig';

const DEG = 3.141592653589793 / 180;

export const TICKS_PER_SECOND = 60;
const DT = 1 / TICKS_PER_SECOND;

/** Metres per second. */
export const TOP_SPEED = 40;
/** Rest to top speed in 4.5 s. */
export const ACCELERATION = TOP_SPEED / 4.5;
/** Top speed to standstill in 2.5 s. */
export const BRAKE_DECELERATION = TOP_SPEED / 2.5;
export const SHOULDER_SPEED_SHARE = 0.35;
export const BARRIER_SPEED_SHARE = 0.2;
/** Top speed down to the shoulder's floor in 3 s. */
export const OFFROAD_DECELERATION = ((1 - SHOULDER_SPEED_SHARE) * TOP_SPEED) / 3;
/** Radians per second of heading change at full steering and top speed. */
export const YAW_RATE_MAX = 30 * DEG;
/** The largest angle to the road that steering alone can build, radians. */
export const STEER_ANGLE_MAX = 8 * DEG;
/** Full steering in an input command. */
export const STEER_MAX = 15;

const START = startCarPlace(ROAD_LAYOUT);
/** Offset of the outer lane's edge line: beyond it the car's centre is on the shoulder. */
export const ROAD_EDGE = (ROAD_LAYOUT.laneCount * ROAD_LAYOUT.laneWidth) / 2;
/** The largest offset: the car's side at the barrier's inner face. */
export const BARRIER_CONTACT = ROAD_LAYOUT.barrierOffset - START.width / 2;

export type Surface = 'road' | 'shoulder' | 'barrier';

export interface CarState {
  distance: number;
  offset: number;
  speed: number;
  heading: number;
  surface: Surface;
}

export function createCar(): CarState {
  return { distance: 0, offset: START.x, speed: 0, heading: 0, surface: 'road' };
}

function speedCap(surface: Surface): number {
  if (surface === 'barrier') return TOP_SPEED * BARRIER_SPEED_SHARE;
  if (surface === 'shoulder') return TOP_SPEED * SHOULDER_SPEED_SHARE;
  return TOP_SPEED;
}

/** One tick of the car. `previousSteer` is the steering of the previous tick's command. */
export function stepCar(
  car: CarState,
  command: InputCommand,
  previousSteer: number,
  path: RoadPath,
): CarState {
  const roadHeading = headingAt(path, car.distance);

  // Steering: a yaw rate scaled by speed while steering is held; on release the car takes the
  // road's direction at that point and keeps it.
  let heading = car.heading;
  if (command.steer !== 0) {
    const yaw = -(command.steer / STEER_MAX) * YAW_RATE_MAX * (car.speed / TOP_SPEED) * DT;
    const angle = car.heading - roadHeading;
    const limit = Math.max(STEER_ANGLE_MAX, Math.abs(angle));
    const next = Math.min(limit, Math.max(-limit, angle + yaw));
    heading = roadHeading + next;
  } else if (previousSteer !== 0) {
    heading = roadHeading;
  }

  // Speed, capped by the surface of the previous tick.
  const cap = speedCap(car.surface);
  let speed = car.speed;
  if (command.brake) speed = Math.max(0, speed - BRAKE_DECELERATION * DT);
  else if (speed > cap) speed = Math.max(cap, speed - OFFROAD_DECELERATION * DT);
  else speed = Math.min(cap, speed + ACCELERATION * DT);

  // Move along and across the road.
  const angle = heading - roadHeading;
  let offset = car.offset + speed * DT * sin(angle);
  const distance = car.distance + speed * DT * cos(angle);

  // The barrier: a hard limit; pointing into it, the car is turned parallel to the road.
  if (offset >= BARRIER_CONTACT || offset <= -BARRIER_CONTACT) {
    const side = offset > 0 ? 1 : -1;
    offset = side * BARRIER_CONTACT;
    if (angle * side > 0) heading = headingAt(path, distance);
  }

  const outside = Math.abs(offset);
  const surface: Surface =
    outside >= BARRIER_CONTACT ? 'barrier' : outside > ROAD_EDGE ? 'shoulder' : 'road';
  return { distance, offset, speed, heading, surface };
}
