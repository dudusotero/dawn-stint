/**
 * Contact between the player's car and the traffic: the car is moved out of any vehicle it would
 * overlap, by where it came from at the previous tick, and the vehicles are never changed.
 *
 * - side (their stretches along the road overlapped): pushed back across the road to the side the
 *   car was on, `SIDE_BUMP` clear of the vehicle, never past the barrier, turned to the road;
 * - from behind: kept just behind the vehicle;
 * - from ahead (a faster vehicle reached it): carried just ahead at least at the vehicle's speed.
 *
 * Footprints are rectangles in the road frame (along × across); the car's heading is ignored.
 */
import { BARRIER_CONTACT, ROAD_EDGE, type CarState, type Surface } from './car';
import { ROAD_LAYOUT, startCarPlace } from './road';
import { headingAt, type RoadPath } from './road-path';
import { vehicleOffset, type Vehicle } from './traffic';

/** Metres between the car's side and the vehicle's after a side push. */
export const SIDE_BUMP = 0.3;

const CAR = startCarPlace(ROAD_LAYOUT);
/** Overlaps smaller than this are contact, not overlap, so resolved places stay resolved. */
const EPSILON = 1e-6;

export type ContactKind = 'side' | 'behind' | 'ahead' | 'squeezed';

function alongReach(vehicle: Vehicle): number {
  return (vehicle.length + CAR.length) / 2;
}

function acrossReach(vehicle: Vehicle): number {
  return (vehicle.width + CAR.width) / 2;
}

function overlapsAlong(distance: number, vehicle: Vehicle): boolean {
  return Math.abs(distance - vehicle.place) < alongReach(vehicle) - EPSILON;
}

/** True when the car's and the vehicle's footprints overlap (touching is not overlapping). */
export function footprintsOverlap(
  car: Pick<CarState, 'distance' | 'offset'>,
  vehicle: Vehicle,
): boolean {
  return (
    overlapsAlong(car.distance, vehicle) &&
    Math.abs(car.offset - vehicleOffset(vehicle)) < acrossReach(vehicle) - EPSILON
  );
}

function surfaceAt(offset: number): Surface {
  const outside = Math.abs(offset);
  return outside >= BARRIER_CONTACT ? 'barrier' : outside > ROAD_EDGE ? 'shoulder' : 'road';
}

export interface ContactResult {
  readonly car: CarState;
  /** The first vehicle resolved (nearest first, then lowest id), or null. */
  readonly touched: Vehicle | null;
  readonly kind: ContactKind | null;
}

/**
 * The car moved out of the vehicles it overlaps. `previousCar` and `vehiclesBefore` are the places
 * at the previous tick, used to tell where the car came from; `vehiclesNow` are this tick's.
 */
export function resolveContact(
  previousCar: CarState,
  car: CarState,
  vehiclesBefore: readonly Vehicle[],
  vehiclesNow: readonly Vehicle[],
  path: RoadPath,
): ContactResult {
  const overlapping = vehiclesNow
    .filter((vehicle) => footprintsOverlap(car, vehicle))
    .sort(
      (a, b) => Math.abs(a.place - car.distance) - Math.abs(b.place - car.distance) || a.id - b.id,
    );
  const touched = overlapping[0];
  if (touched === undefined) return { car, touched: null, kind: null };

  const before = vehiclesBefore.find((vehicle) => vehicle.id === touched.id);
  const placeBefore = before?.place ?? touched.place - touched.speed / 60;
  let kind: ContactKind;
  let next: CarState;
  if (Math.abs(previousCar.distance - placeBefore) < alongReach(touched) - EPSILON) {
    kind = 'side';
    const centre = vehicleOffset(touched);
    const side = previousCar.offset >= centre ? 1 : -1;
    const pushed = centre + side * (acrossReach(touched) + SIDE_BUMP);
    const offset = Math.min(BARRIER_CONTACT, Math.max(-BARRIER_CONTACT, pushed));
    next = {
      ...car,
      offset,
      heading: headingAt(path, car.distance),
      surface: surfaceAt(offset),
    };
  } else if (previousCar.distance < placeBefore) {
    kind = 'behind';
    next = { ...car, distance: touched.place - alongReach(touched) };
  } else {
    kind = 'ahead';
    next = {
      ...car,
      distance: touched.place + alongReach(touched),
      speed: Math.max(car.speed, touched.speed),
    };
  }

  // Squeezed between vehicles side by side: kept just behind the rearmost one it overlaps.
  const still = vehiclesNow.filter((vehicle) => footprintsOverlap(next, vehicle));
  if (still.length > 0) {
    kind = 'squeezed';
    const rearmost = still.reduce((a, b) =>
      b.place - b.length / 2 < a.place - a.length / 2 ? b : a,
    );
    next = { ...next, distance: rearmost.place - alongReach(rearmost) };
  }
  return { car: next, touched, kind };
}
