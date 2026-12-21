/**
 * Contact between the player's car and the traffic: the car is moved out of any vehicle it would
 * overlap, by where it came from at the previous tick, and the vehicles are never changed.
 *
 * - side (their stretches along the road overlapped): pushed back across the road to the side the
 *   car was on, `SIDE_BUMP` clear of the vehicle, never past the barrier, turned to the road;
 * - from behind: kept just behind the vehicle;
 * - from ahead (a faster vehicle reached it): carried just ahead at least at the vehicle's speed;
 * - a parked vehicle (speed 0, spec 026's trap car) never holds the car behind it: from any side the
 *   car is pushed aside toward the road's centre, so it can drive on past it.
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
  const parked = touched.speed === 0;
  if (parked || Math.abs(previousCar.distance - placeBefore) < alongReach(touched) - EPSILON) {
    kind = 'side';
    const centre = vehicleOffset(touched);
    const side = parked ? (centre > 0 ? -1 : 1) : previousCar.offset >= centre ? 1 : -1;
    const pushed = centre + side * (acrossReach(touched) + SIDE_BUMP);
    const offset = Math.min(BARRIER_CONTACT, Math.max(-BARRIER_CONTACT, pushed));
    next = {
      ...car,
      offset,
      heading: headingAt(path, car.distance),
      slideTo: null,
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

  // Squeezed between vehicles: the nearest free place among the candidates of every vehicle in the
  // way, never behind a vehicle the car was ahead of, nor ahead of one it was behind.
  if (vehiclesNow.some((vehicle) => footprintsOverlap(next, vehicle))) {
    kind = 'squeezed';
    next = squeezedPlace(previousCar, car, next, vehiclesBefore, vehiclesNow, path);
  }
  return { car: next, touched, kind };
}

function placeBeforeOf(vehicle: Vehicle, vehiclesBefore: readonly Vehicle[]): number {
  const before = vehiclesBefore.find((other) => other.id === vehicle.id);
  return before?.place ?? vehicle.place - vehicle.speed / 60;
}

/** True when the car was ahead of `vehicle` at the previous tick and `candidate` is wholly behind it, or the reverse. */
function jumpsPast(
  previousCar: CarState,
  candidate: CarState,
  vehicle: Vehicle,
  vehiclesBefore: readonly Vehicle[],
): boolean {
  const placeBefore = placeBeforeOf(vehicle, vehiclesBefore);
  const reach = alongReach(vehicle) - EPSILON;
  if (previousCar.distance > placeBefore) return candidate.distance < vehicle.place - reach;
  if (previousCar.distance < placeBefore) return candidate.distance > vehicle.place + reach;
  return false;
}

/** The places that move the car out of `vehicle`: behind, ahead or to either side of it. */
function candidatesFor(
  vehicle: Vehicle,
  previousCar: CarState,
  car: CarState,
  vehiclesBefore: readonly Vehicle[],
  path: RoadPath,
): CarState[] {
  const placeBefore = placeBeforeOf(vehicle, vehiclesBefore);
  const candidates: CarState[] = [];
  // A parked vehicle is passed beside it, never followed (spec 026).
  const along = vehicle.speed !== 0;
  // Each along place is tried at the stepped car's place across and at the previous tick's, which
  // was clear then: a car wedged beside one vehicle and behind another stays in its lane.
  const across = [
    { offset: car.offset, surface: car.surface },
    { offset: previousCar.offset, surface: previousCar.surface },
  ];
  if (along && previousCar.distance <= placeBefore) {
    for (const place of across) {
      candidates.push({ ...car, ...place, distance: vehicle.place - alongReach(vehicle) });
    }
  }
  if (along && previousCar.distance >= placeBefore) {
    for (const place of across) {
      candidates.push({
        ...car,
        ...place,
        distance: vehicle.place + alongReach(vehicle),
        speed: Math.max(car.speed, vehicle.speed),
      });
    }
  }
  const centre = vehicleOffset(vehicle);
  for (const side of [-1, 1]) {
    const pushed = centre + side * (acrossReach(vehicle) + SIDE_BUMP);
    const offset = Math.min(BARRIER_CONTACT, Math.max(-BARRIER_CONTACT, pushed));
    candidates.push({
      ...car,
      offset,
      heading: headingAt(path, car.distance),
      slideTo: null,
      surface: surfaceAt(offset),
    });
  }
  return candidates;
}

/**
 * The squeezed case: candidates are built for every vehicle the stepped car or a candidate runs
 * into, and the free one nearest the stepped car wins. With none free (never seen in play), the car
 * is kept just behind the rearmost vehicle it overlaps.
 */
function squeezedPlace(
  previousCar: CarState,
  car: CarState,
  resolved: CarState,
  vehiclesBefore: readonly Vehicle[],
  vehiclesNow: readonly Vehicle[],
  path: RoadPath,
): CarState {
  const inWay = new Set<Vehicle>(
    vehiclesNow.filter((v) => footprintsOverlap(car, v) || footprintsOverlap(resolved, v)),
  );
  let candidates: CarState[] = [];
  for (let grown = true; grown;) {
    candidates = [...inWay].flatMap((v) =>
      candidatesFor(v, previousCar, car, vehiclesBefore, path),
    );
    grown = false;
    for (const candidate of candidates) {
      for (const v of vehiclesNow) {
        if (!inWay.has(v) && footprintsOverlap(candidate, v)) {
          inWay.add(v);
          grown = true;
        }
      }
    }
  }
  let best: CarState | null = null;
  let bestCost = Infinity;
  for (const candidate of candidates) {
    if (vehiclesNow.some((v) => footprintsOverlap(candidate, v))) continue;
    if (vehiclesNow.some((v) => jumpsPast(previousCar, candidate, v, vehiclesBefore))) continue;
    const along = candidate.distance - car.distance;
    const across = candidate.offset - car.offset;
    const cost = along * along + across * across;
    if (cost < bestCost) {
      best = candidate;
      bestCost = cost;
    }
  }
  if (best !== null) return best;
  const still = vehiclesNow.filter((v) => footprintsOverlap(resolved, v));
  const rearmost = still.reduce((a, b) =>
    b.place - b.length / 2 < a.place - a.length / 2 ? b : a,
  );
  return { ...resolved, distance: rearmost.place - alongReach(rearmost) };
}
