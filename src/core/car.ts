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
/** The shoulder's floor, a share of the top speed (spec 048 FR-004: 100 km/h shown). */
export const SHOULDER_SPEED_SHARE = 0.5;
export const BARRIER_SPEED_SHARE = 0.2;
/** Seconds from the top speed down to the shoulder's floor (spec 002 FR-004). */
export const OFFROAD_SECONDS = 3;
/**
 * The one off-road slowing rate, for the shoulder and the barrier: top speed down to the shoulder's
 * floor in `OFFROAD_SECONDS` (6.67 m/s² since spec 048).
 */
export const OFFROAD_DECELERATION = ((1 - SHOULDER_SPEED_SHARE) * TOP_SPEED) / OFFROAD_SECONDS;
/**
 * The rate a nitro's end eases the car on the road from `NITRO_SPEED` back to the top speed: 8.67
 * m/s², the off-road rate before spec 048, so spec 033 SC-002 (back at 200 within 115 ticks) holds.
 */
export const NITRO_EASE_DECELERATION = 26 / 3;
/** Radians per second of heading change at full steering and top speed (spec 048 FR-002: 45°/s). */
export const YAW_RATE_MAX = 45 * DEG;
/** The least share of the top speed's turn rate a moving car keeps at low speed (spec 048 FR-002). */
export const LOW_SPEED_STEER = 0.6;
/** Radians per second the car turns back to the road's direction after a release on a dry road (spec 048 FR-003). */
export const RELEASE_RATE = 45 * DEG;
/** The largest angle to the road that steering alone can build, radians. */
export const STEER_ANGLE_MAX = 8 * DEG;
/** The share of the steering rate in full snow (spec 009 FR-002). */
export const SNOW_STEER_SHARE = 0.5;
/** Radians per second the car turns to the road's direction after a release in full snow (16°/s). */
export const SLIDE_RATE = 16 * DEG;
/** The car's limit on the road while a nitro is under way: 280 km/h shown (spec 033 FR-001). */
export const NITRO_SPEED = 56;
/** The gain while a nitro is under way: the brake's rate, nearly twice the normal acceleration. */
export const NITRO_ACCELERATION = BRAKE_DECELERATION;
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
  /**
   * The world heading a release turns the car to (`releaseRate`: `RELEASE_RATE` on a dry road, at
   * most `SLIDE_RATE / cover` in the snow; specs 009, 018 and 048), or null when no such turn is
   * under way.
   */
  slideTo: number | null;
}

export function createCar(): CarState {
  return { distance: 0, offset: START.x, speed: 0, heading: 0, surface: 'road', slideTo: null };
}

function speedCap(surface: Surface, boost: boolean, roadCap: number): number {
  if (surface === 'barrier') return TOP_SPEED * BARRIER_SPEED_SHARE;
  if (surface === 'shoulder') return TOP_SPEED * SHOULDER_SPEED_SHARE;
  return boost ? NITRO_SPEED : roadCap;
}

/** The share of the dry steering rate under a snow cover of 0 to 1 (spec 018 FR-002). */
export function steerShare(cover: number): number {
  return 1 - (1 - SNOW_STEER_SHARE) * cover;
}

/**
 * The speed's share of the top speed's turn rate (spec 048 FR-002): the speed over the top speed,
 * never under `LOW_SPEED_STEER` while the car moves, 0 at rest; above the top speed (a nitro) it
 * keeps growing. The snow's `steerShare` multiplies it, so the order of the two does not matter.
 */
export function speedSteerShare(speed: number): number {
  if (speed <= 0) return 0;
  const share = speed / TOP_SPEED;
  return share > LOW_SPEED_STEER ? share : LOW_SPEED_STEER;
}

/** Radians per second of heading change at full steering on a dry road at `speed`. */
export function turnRate(speed: number): number {
  return YAW_RATE_MAX * speedSteerShare(speed);
}

/**
 * Radians per second a release turns the car to the road's direction under a snow cover of 0 to 1
 * (spec 048 FR-003): `RELEASE_RATE` on a dry road, the lower of it and `SLIDE_RATE / cover` in the snow.
 */
export function releaseRate(cover: number): number {
  if (cover <= 0) return RELEASE_RATE;
  const slide = SLIDE_RATE / cover;
  return slide < RELEASE_RATE ? slide : RELEASE_RATE;
}

/** `heading` turned by at most `step` toward `target`, reaching it exactly. */
function turnToward(heading: number, target: number, step: number): number {
  const diff = target - heading;
  if (diff <= step && diff >= -step) return target;
  return heading + (diff > 0 ? step : -step);
}

/**
 * One tick of the car. `previousSteer` is the steering of the previous tick's command; `cover` is
 * the snow's cover at the tick, 0 to 1 (spec 018 FR-002): the steering turns at `steerShare(cover)`
 * of the dry rate, and a release turns the car to the road's direction at `releaseRate(cover)`
 * (spec 048 FR-003). `boost` is a nitro under way (spec 033 FR-001): on the road the limit is
 * `NITRO_SPEED` and the gain `NITRO_ACCELERATION`; the shoulder and the barrier keep their limits.
 * `roadCap` is the limit on the road without a boost: `TOP_SPEED`, or `ROLL_SPEED` during the
 * rolling start's count (spec 049 FR-001).
 */
export function stepCar(
  car: CarState,
  command: InputCommand,
  previousSteer: number,
  path: RoadPath,
  cover = 0,
  boost = false,
  roadCap = TOP_SPEED,
): CarState {
  const roadHeading = headingAt(path, car.distance);

  // Steering: a yaw rate scaled by speed while steering is held; on release the car takes the
  // road's direction at that point and keeps it, turning to it at `releaseRate` (see `slideTo`).
  let heading = car.heading;
  let slideTo: number | null = car.slideTo;
  if (command.steer !== 0) {
    const yaw = -(command.steer / STEER_MAX) * turnRate(car.speed) * steerShare(cover) * DT;
    const angle = car.heading - roadHeading;
    const limit = Math.max(STEER_ANGLE_MAX, Math.abs(angle));
    const next = Math.min(limit, Math.max(-limit, angle + yaw));
    heading = roadHeading + next;
    slideTo = null;
  } else if (previousSteer !== 0) {
    slideTo = roadHeading;
  }
  if (command.steer === 0 && slideTo !== null) {
    heading = turnToward(heading, slideTo, releaseRate(cover) * DT);
    if (heading === slideTo) slideTo = null;
  }

  // Speed, capped by the surface of the previous tick.
  const boosted = boost && car.surface === 'road';
  const cap = speedCap(car.surface, boosted, roadCap);
  let speed = car.speed;
  if (command.brake) speed = Math.max(0, speed - BRAKE_DECELERATION * DT);
  else if (speed > cap) {
    const slowing = car.surface === 'road' ? NITRO_EASE_DECELERATION : OFFROAD_DECELERATION;
    speed = Math.max(cap, speed - slowing * DT);
  } else speed = Math.min(cap, speed + (boosted ? NITRO_ACCELERATION : ACCELERATION) * DT);

  // Move along and across the road.
  const angle = heading - roadHeading;
  let offset = car.offset + speed * DT * sin(angle);
  const distance = car.distance + speed * DT * cos(angle);

  // The barrier: a hard limit; pointing into it, the car is turned parallel to the road.
  if (offset >= BARRIER_CONTACT || offset <= -BARRIER_CONTACT) {
    const side = offset > 0 ? 1 : -1;
    offset = side * BARRIER_CONTACT;
    if (angle * side > 0) {
      heading = headingAt(path, distance);
      slideTo = null;
    }
  }

  const outside = Math.abs(offset);
  const surface: Surface =
    outside >= BARRIER_CONTACT ? 'barrier' : outside > ROAD_EDGE ? 'shoulder' : 'road';
  return { distance, offset, speed, heading, surface, slideTo };
}
