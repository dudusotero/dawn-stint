/**
 * The police (spec 026): which traffic vehicle is a police car, the pursuit a crash with one starts,
 * the speed traps of every road day from day 2 and their fines. Plain data and integer hashes only:
 * the traffic is never changed, the traps come from the seed and the road day alone (constitution
 * III), and the pursuit and the fines are rules of the player's own race.
 */
import { TICKS_PER_SECOND, type CarState } from './car';
import { DAY_DISTANCE } from './difficulty';
import { NITRO_MAX, type NitroState } from './nitro';
import { ROAD_LAYOUT, startCarPlace } from './road';
import { VEHICLE_SIZE, type Vehicle } from './traffic';

/** The car models of the traffic (the manifest's `vehicle.car` list, tested). */
export const CAR_MODEL_COUNT = 6;
/** The place of `police` in that list (tested). */
export const POLICE_CAR_INDEX = 4;
/** A pursuit's length: 15 s of race time. */
export const PURSUIT_TICKS = 15 * TICKS_PER_SECOND;

/** Road day 1 has no trap. */
export const TRAP_FIRST_DAY = 2;
/** A trap stands `from` to `from + span − 1` metres into its road day. */
export const TRAP_WINDOW = Object.freeze({ from: 600, span: 3601 });
/** Road metres from the sign to the trap car. */
export const SIGN_BEFORE = 300;
/** The speed shown on the speedometer (km/h) that a passing may reach unfined. */
export const SPEED_LIMIT_SHOWN = 120;
/** The overtakes left a fine adds, capped at the day's target. */
export const FINE = 10;
/**
 * The controlled stretch (spec 036 FR-001): the road from this many metres before a trap's place to
 * its place, every tick of which reads the speedometer. The one number to tune.
 */
export const STRETCH_LENGTH = 100;
/** The nitros a wholly clean stretch adds at the line, while a place is free (spec 036 FR-002). */
export const TRAP_REWARD = 1;
/** The trap cars' ids: `TRAP_ID + road day`, far above every traffic id. */
export const TRAP_ID = 1 << 26;
/** The trap car's centre across the road: on the right shoulder. */
export const TRAP_OFFSET = -6.5;
/** The speedometer's factor: km/h shown per metre per second (200 km/h at 40 m/s). */
export const SPEEDOMETER_FACTOR = 5;

const SALT_TRAP = 0x2f6b3a95;

/** The speedometer's whole number for a speed in metres per second. */
export function speedShown(speed: number): number {
  return Math.round(speed * SPEEDOMETER_FACTOR);
}

/** Which of the traffic's car models a vehicle shows: an integer hash of its id (negative ids too). */
export function carModelIndex(id: number, count = CAR_MODEL_COUNT): number {
  let h = Math.imul(id | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) % count;
}

/** True for a trap car's id. */
export function isTrapId(id: number): boolean {
  return id > TRAP_ID && id < TRAP_ID * 2;
}

/** True when the rules call `vehicle` a police car: a car drawn with the `police` model, or a trap car. */
export function isPolice(vehicle: Pick<Vehicle, 'id' | 'kind'>): boolean {
  if (isTrapId(vehicle.id)) return true;
  return vehicle.kind === 'car' && carModelIndex(vehicle.id) === POLICE_CAR_INDEX;
}

/** A pursuit: the hit police car, its first tick and its last (`start + 900`). */
export interface Pursuit {
  readonly vehicleId: number;
  readonly start: number;
  readonly end: number;
}

/**
 * A fine: its tick, the road day of its trap, the overtakes left it added (0 to 10) and the
 * stretch's highest reading of the speedometer (spec 031 FR-004, spec 036 FR-001).
 */
export interface Fine {
  readonly tick: number;
  readonly roadDay: number;
  readonly added: number;
  readonly shown: number;
}

/**
 * A trap passed, fined or not (spec 031 FR-005, spec 036 FR-004): its line tick, its road day, the
 * speedometer's reading on that tick, the stretch's highest reading and the nitros the line added.
 */
export interface TrapPass {
  readonly tick: number;
  readonly roadDay: number;
  readonly shown: number;
  readonly top: number;
  readonly reward: number;
}

/** The controlled stretch under way (spec 036): its trap's road day and the highest reading so far. */
export interface TrapStretch {
  readonly roadDay: number;
  readonly top: number;
}

/** The away state's parse accepts at most this many ids out of the race (spec 028 research R2). */
export const MAX_OUT_OF_RACE = 256;

/**
 * The police part of a race: the latest pursuit (kept after its end), the fines, and the ids of
 * every vehicle whose crash started a pursuit, in order (spec 028 FR-001): out of this player's
 * contacts and count for the rest of the race, while the traffic itself is unchanged.
 */
export interface PoliceState {
  readonly pursuit: Pursuit | null;
  readonly fines: number;
  readonly lastFine: Fine | null;
  readonly outOfRace: readonly number[];
  /** The latest trap passed, fined or not (spec 031 FR-005). */
  readonly lastPass: TrapPass | null;
  /** The road day of the officer who busted the car, set on the busting tick (spec 031 FR-006). */
  readonly officerHit: number | null;
  /** The controlled stretch under way, null outside one (spec 036 FR-004). */
  readonly stretch: TrapStretch | null;
}

export function createPoliceState(): PoliceState {
  return {
    pursuit: null,
    fines: 0,
    lastFine: null,
    outOfRace: [],
    lastPass: null,
    officerHit: null,
    stretch: null,
  };
}

/** True when `id` started a pursuit of this race and is out of its contacts and count. */
export function isOutOfRace(police: PoliceState, id: number): boolean {
  return police.outOfRace.includes(id);
}

/** `vehicles` without those out of the race (the same array when none is). */
export function withoutOutOfRace<V extends { readonly id: number }>(
  police: PoliceState,
  vehicles: V[],
): V[] {
  if (police.outOfRace.length === 0) return vehicles;
  return vehicles.filter((vehicle) => !police.outOfRace.includes(vehicle.id));
}

/** True when a crash on `tick` busts the player: a pursuit started before it and not yet over. */
export function bustsAt(police: PoliceState, tick: number): boolean {
  const pursuit = police.pursuit;
  return pursuit !== null && pursuit.start < tick && tick <= pursuit.end;
}

/** True on the ticks a pursuit runs at full: `start ≤ tick < end`. */
export function pursuitUnderWay(pursuit: Pursuit | null, tick: number): boolean {
  return pursuit !== null && pursuit.start <= tick && tick < pursuit.end;
}

/** The police state after a crash on `tick` with `vehicle` that busted nobody. */
export function afterCrash(
  police: PoliceState,
  vehicle: Pick<Vehicle, 'id' | 'kind'>,
  tick: number,
): PoliceState {
  if (!isPolice(vehicle)) return police;
  if (police.pursuit !== null && tick <= police.pursuit.end) return police;
  return {
    ...police,
    pursuit: { vehicleId: vehicle.id, start: tick, end: tick + PURSUIT_TICKS },
    outOfRace: [...police.outOfRace, vehicle.id],
  };
}

/** A speed trap: its road day, the trap car's place, the sign's place, the limit shown. */
export interface Trap {
  readonly roadDay: number;
  readonly place: number;
  readonly signPlace: number;
  readonly limit: number;
}

/** An unsigned 32-bit mix of the seed and the road day, with the traps' own salt. */
export function trapHash(seed: number, roadDay: number): number {
  let h = Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(roadDay | 0, 0x85ebca6b) ^ SALT_TRAP;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The trap of road day `roadDay` (2 or later), or null for road day 1 and before. */
export function trapOf(seed: number, roadDay: number): Trap | null {
  if (roadDay < TRAP_FIRST_DAY) return null;
  const place =
    (roadDay - 1) * DAY_DISTANCE + TRAP_WINDOW.from + (trapHash(seed, roadDay) % TRAP_WINDOW.span);
  return { roadDay, place, signPlace: place - SIGN_BEFORE, limit: SPEED_LIMIT_SHOWN };
}

/** The road day (1 for the first) of a place along the road. */
export function roadDayOf(distance: number): number {
  return Math.floor(Math.max(0, distance) / DAY_DISTANCE) + 1;
}

/** The traps whose place lies in `(from, to]`, in road order. */
export function trapsBetween(seed: number, from: number, to: number): Trap[] {
  const traps: Trap[] = [];
  for (let day = roadDayOf(from); day <= roadDayOf(to); day++) {
    const trap = trapOf(seed, day);
    if (trap !== null && trap.place > from && trap.place <= to) traps.push(trap);
  }
  return traps;
}

/** The first trap at or beyond `distance` (strictly ahead of it). */
export function nextTrap(seed: number, distance: number): Trap {
  const day = Math.max(TRAP_FIRST_DAY, roadDayOf(distance));
  const here = trapOf(seed, day) as Trap;
  return here.place > distance ? here : (trapOf(seed, day + 1) as Trap);
}

/** A trap's parked police car, as a vehicle for the contact only: never part of the traffic. */
export function trapVehicle(trap: Trap): Vehicle {
  const size = VEHICLE_SIZE.car;
  return {
    id: TRAP_ID + trap.roadDay,
    kind: 'car',
    lane: 2,
    place: trap.place,
    offset: TRAP_OFFSET,
    speed: 0,
    length: size.length,
    width: size.width,
    change: null,
  };
}

/** Metres along the road from the officer's centre to the trap's place (spec 031 FR-003). */
export const OFFICER_BEFORE = 4.0;
/** The officer's centre across the road: on the right shoulder, beyond the reach of the lanes. */
export const OFFICER_OFFSET = -7.0;
/** The officer's footprint for the rules: a square this many metres along and across. */
export const OFFICER_SIZE = 0.8;

/** A trap's officer: never solid, never a vehicle, only a hit test (spec 031 FR-003, FR-006). */
export interface Officer {
  readonly roadDay: number;
  readonly place: number;
  readonly offset: number;
  readonly size: number;
}

const CAR_FOOTPRINT = startCarPlace(ROAD_LAYOUT);
/** Overlaps smaller than this are contact, not overlap (as the traffic's contacts measure it). */
const OFFICER_EPSILON = 1e-6;

export function officerOf(trap: Trap): Officer {
  return {
    roadDay: trap.roadDay,
    place: trap.place - OFFICER_BEFORE,
    offset: OFFICER_OFFSET,
    size: OFFICER_SIZE,
  };
}

/** The officers whose place lies in `(from, to]`, in road order. */
export function officersBetween(seed: number, from: number, to: number): Officer[] {
  return trapsBetween(seed, from + OFFICER_BEFORE, to + OFFICER_BEFORE).map(officerOf);
}

/** True when the car's footprint overlaps the officer's (touching is not overlapping). */
export function touchesOfficer(
  car: Pick<CarState, 'distance' | 'offset'>,
  officer: Officer,
): boolean {
  return (
    Math.abs(car.distance - officer.place) <
      (CAR_FOOTPRINT.length + officer.size) / 2 - OFFICER_EPSILON &&
    Math.abs(car.offset - officer.offset) <
      (CAR_FOOTPRINT.width + officer.size) / 2 - OFFICER_EPSILON
  );
}

/**
 * The trap whose controlled stretch the car's centre is in after going from `from` to `to`: its line
 * not yet passed before the tick and its stretch's start reached (spec 036 FR-001). Traps are
 * thousands of metres apart, so there is at most one.
 */
export function stretchTrap(seed: number, from: number, to: number): Trap | null {
  for (const trap of trapsBetween(seed, from, to + STRETCH_LENGTH)) {
    if (trap.place - STRETCH_LENGTH <= to) return trap;
  }
  return null;
}

/**
 * The police state, the day and the nitro after the car's centre went from `from` to `to` on `tick`
 * at `speed` (spec 036 FR-001 to FR-003): every tick of a trap's controlled stretch, its line tick
 * included, reads the speedometer into the stretch's top; on the line tick only, an over stretch
 * (top above the limit) fines a day whose target is not met, never above the target, and a clean one
 * adds `TRAP_REWARD` nitro while a place is free, on every day. Every line passed is recorded as
 * `lastPass` with its reading, the top and the nitros added.
 */
export function passTraps<
  D extends { readonly target: number; readonly left: number; readonly met: boolean },
>(
  police: PoliceState,
  day: D | null,
  nitro: NitroState | null,
  seed: number,
  from: number,
  to: number,
  speed: number,
  tick: number,
): { police: PoliceState; day: D | null; nitro: NitroState | null } {
  if (day === null || to <= from) return { police, day, nitro };
  const trap = stretchTrap(seed, from, to);
  if (trap === null) return { police, day, nitro };
  const shown = speedShown(speed);
  const open = police.stretch;
  const top = open !== null && open.roadDay === trap.roadDay ? Math.max(open.top, shown) : shown;
  // Inside the stretch, before its line: only the top changes.
  if (to < trap.place)
    return { police: { ...police, stretch: { roadDay: trap.roadDay, top } }, day, nitro };
  let nextDay = day;
  let nextNitro = nitro;
  let nextPolice: PoliceState = { ...police, stretch: null };
  let reward = 0;
  if (top > trap.limit) {
    if (!day.met) {
      const left = Math.min(day.target, day.left + FINE);
      const added = left - day.left;
      nextDay = { ...day, left };
      nextPolice = {
        ...nextPolice,
        fines: nextPolice.fines + 1,
        lastFine: { tick, roadDay: trap.roadDay, added, shown: top },
      };
    }
  } else if (nitro !== null && nitro.count < NITRO_MAX) {
    reward = Math.min(TRAP_REWARD, NITRO_MAX - nitro.count);
    nextNitro = { ...nitro, count: nitro.count + reward };
  }
  nextPolice = { ...nextPolice, lastPass: { tick, roadDay: trap.roadDay, shown, top, reward } };
  return { police: nextPolice, day: nextDay, nitro: nextNitro };
}
