/**
 * The traffic: cars, vans and trucks going the player's way, each always at the centre of its lane.
 * Every vehicle of a lane moves at the lane's speed, so a vehicle's place is a closed-form function
 * of the seed and the tick: no state is advanced and nothing grows with the race. Each lane is a
 * row of slots `SLOT_SPACING` apart, each slot filled, jittered and given a kind by an integer hash
 * of (seed, lane, slot), so any slot is read on its own. The traffic never reads the player's car.
 *
 * The lane speeds step evenly (`v2`, `v2 + Δ`, `v2 + 2Δ`) and the outer lanes' phases add up to
 * half a slot, so no group of vehicles ever holds all three lanes (research R2): there is always a
 * way through.
 */
import { createRng, nextFloat } from './rng';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from './road';

export type VehicleKind = 'car' | 'van' | 'truck';

/** The rules' footprint per kind, metres. */
export const VEHICLE_SIZE: Readonly<Record<VehicleKind, { width: number; length: number }>> =
  Object.freeze({
    car: Object.freeze({ width: 2.1, length: 4.2 }),
    van: Object.freeze({ width: 2.25, length: 4.6 }),
    truck: Object.freeze({ width: 2.4, length: 6.0 }),
  });

/** Metres between a lane's slots. */
export const SLOT_SPACING = 72;
/** Share of slots holding a vehicle. */
export const OCCUPANCY = 0.92;
/** Largest shift of a vehicle from its slot's nominal place, metres. */
export const SLOT_JITTER = 1;
/** Slots whose nominal start place lies strictly between −behind and ahead are empty. */
export const START_CLEAR = Object.freeze({ behind: 60, ahead: 56 });

const CAR_LENGTH = startCarPlace(ROAD_LAYOUT).length;
const MIDDLE_LANE = 1;
const TICKS_PER_SECOND = 60;

const SALT_PLAN = 0x5bd1e995;
const SALT_FILL = 0x1b873593;
const SALT_JITTER = 0x68e31da4;
const SALT_KIND = 0x2f8b5c1d;

export interface TrafficPlan {
  readonly seed: number;
  /** [left, middle, right], metres per second. */
  readonly laneSpeeds: readonly [number, number, number];
  /** Nominal place of each lane's slot 0 at tick 0. */
  readonly lanePhases: readonly [number, number, number];
}

export interface Vehicle {
  /** `slot × 3 + lane`: stable for the race, unique, negative for slots behind the start. */
  readonly id: number;
  readonly kind: VehicleKind;
  readonly lane: 0 | 1 | 2;
  /** Road distance of the vehicle's centre. */
  readonly place: number;
  readonly speed: number;
  readonly length: number;
  readonly width: number;
}

/** Integer mix of seed, lane, slot and salt into one unsigned 32-bit seed (`Math.imul`). */
function slotHash(seed: number, lane: number, slot: number, salt: number): number {
  let h =
    Math.imul(seed >>> 0, 0x9e3779b1) ^
    Math.imul(slot | 0, 0x85ebca6b) ^
    Math.imul((lane + 1) | 0, 0xc2b2ae35) ^
    salt;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** A float in [0, 1) from a slot hash. */
function slotFloat(seed: number, lane: number, slot: number, salt: number): number {
  return nextFloat(createRng(slotHash(seed, lane, slot, salt)));
}

/** The race's lane speeds and phases, drawn from the seed. */
export function trafficPlan(seed: number): TrafficPlan {
  const rng = createRng(slotHash(seed, 3, 0, SALT_PLAN));
  const v2 = 20 + 2 * nextFloat(rng);
  const step = 3 + nextFloat(rng);
  const v1 = v2 + step;
  const v0 = v1 + step;
  const phi = SLOT_SPACING * nextFloat(rng);
  const half = SLOT_SPACING / 2;
  const right = half - phi < 0 ? half - phi + SLOT_SPACING : half - phi;
  return { seed: seed >>> 0, laneSpeeds: [v0, v1, v2], lanePhases: [phi, 0, right] };
}

function kindOf(seed: number, lane: number, slot: number): VehicleKind {
  const roll = slotFloat(seed, lane, slot, SALT_KIND);
  if (lane === 2) return roll < 0.4 ? 'truck' : roll < 0.65 ? 'van' : 'car';
  return roll < 0.75 ? 'car' : 'van';
}

/** The vehicle of a lane's slot at a tick, or null for an empty slot. */
export function vehicleAt(
  plan: TrafficPlan,
  lane: 0 | 1 | 2,
  slot: number,
  tick: number,
): Vehicle | null {
  const nominal = slot * SLOT_SPACING + plan.lanePhases[lane];
  // Slot 1 of the middle lane, 72 m ahead in the car's own lane, is always filled, so every seed
  // has a vehicle between 50 and 120 m ahead at the start and in view within 10 s (research R4).
  // A car with no key held drifts off the middle lane on the first curve and need not reach it.
  const always = lane === MIDDLE_LANE && slot === 1;
  if (!always) {
    if (nominal > -START_CLEAR.behind && nominal < START_CLEAR.ahead) return null;
    if (slotFloat(plan.seed, lane, slot, SALT_FILL) >= OCCUPANCY) return null;
  }
  const jitter = (2 * slotFloat(plan.seed, lane, slot, SALT_JITTER) - 1) * SLOT_JITTER;
  const kind = kindOf(plan.seed, lane, slot);
  const speed = plan.laneSpeeds[lane];
  const size = VEHICLE_SIZE[kind];
  return {
    id: slot * 3 + lane,
    kind,
    lane,
    place: nominal + jitter + (speed * tick) / TICKS_PER_SECOND,
    speed,
    length: size.length,
    width: size.width,
  };
}

const LANES = [0, 1, 2] as const;

/** The vehicles whose centres lie in `[from, to]` at the tick, sorted by place, then id. */
export function trafficBetween(
  plan: TrafficPlan,
  tick: number,
  from: number,
  to: number,
): Vehicle[] {
  const vehicles: Vehicle[] = [];
  for (const lane of LANES) {
    const shift = plan.lanePhases[lane] + (plan.laneSpeeds[lane] * tick) / TICKS_PER_SECOND;
    const first = Math.ceil((from - shift - SLOT_JITTER) / SLOT_SPACING);
    const last = Math.floor((to - shift + SLOT_JITTER) / SLOT_SPACING);
    for (let slot = first; slot <= last; slot++) {
      const vehicle = vehicleAt(plan, lane, slot, tick);
      if (vehicle !== null && vehicle.place >= from && vehicle.place <= to) vehicles.push(vehicle);
    }
  }
  return vehicles.sort((a, b) => a.place - b.place || a.id - b.id);
}

/**
 * FR-002's groups: vehicles whose stretches along the road overlap or lie less than one car length
 * apart, in any lanes, chained. Each group is sorted by its vehicles' rears.
 */
export function groupsOf(vehicles: readonly Vehicle[]): Vehicle[][] {
  const byRear = [...vehicles].sort(
    (a, b) => a.place - a.length / 2 - (b.place - b.length / 2) || a.id - b.id,
  );
  const groups: Vehicle[][] = [];
  let current: Vehicle[] = [];
  let front = -Infinity;
  for (const vehicle of byRear) {
    const rear = vehicle.place - vehicle.length / 2;
    if (current.length > 0 && rear - front >= CAR_LENGTH) {
      groups.push(current);
      current = [];
    }
    const nose = vehicle.place + vehicle.length / 2;
    front = current.length === 0 ? nose : Math.max(front, nose);
    current.push(vehicle);
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

/** Lateral centre of a vehicle's lane. */
export function vehicleOffset(vehicle: Vehicle): number {
  return laneCentre(ROAD_LAYOUT, vehicle.lane);
}
