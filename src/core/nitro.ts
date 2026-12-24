/**
 * The nitro (spec 033): the canisters standing on the road, a closed form of the seed and the road
 * day (FR-003), and the player's nitro state, plain data in `RaceState` (FR-001, FR-002). A nitro
 * started on tick `start` raises the car's limit on the road to `NITRO_SPEED` for the ticks
 * `start ≤ t < end`; `end` is `start + NITRO_TICKS`, or the tick a crash, the brake or the race's
 * end stopped it. Pure functions and plain data only.
 */
import { NITRO_ACCELERATION, NITRO_SPEED, type CarState } from './car';
import { DAY_DISTANCE } from './difficulty';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from './road';

export { NITRO_ACCELERATION, NITRO_SPEED };

/** A nitro's run from its press: 3 s. */
export const NITRO_TICKS = 180;
/** The most nitros kept. */
export const NITRO_MAX = 2;
/** The nitros every race starts with. */
export const NITRO_START = 1;
/**
 * Canisters per road day (spec 011's 7 200 m), one in each of as many equal stretches of the day:
 * the one number to tune (the owner's decision of 2026-12-23 on issue #144: 8, one in each eighth).
 * Everything about their layout below is derived from it.
 */
export const CANISTERS_PER_DAY = 8;
/** A canister's footprint for the rules: a square this many metres along and across. */
export const CANISTER_SIZE = 0.8;
/** The stretch of the road day each canister stands in: 900 m with 8 a day. */
const STRETCH = DAY_DISTANCE / CANISTERS_PER_DAY;
/**
 * Each canister stands this far into its stretch, plus up to `CANISTER_SPAN − 1`: a sixth of the
 * stretch kept clear at both ends, so two canisters are at least a third of a stretch apart (300 m
 * with 8 a day).
 */
const CANISTER_FROM = Math.floor(STRETCH / 6);
const CANISTER_SPAN = STRETCH - 2 * CANISTER_FROM + 1;
/** The least distance between two canisters, from the layout above. */
export const CANISTER_MIN_GAP = STRETCH - (CANISTER_SPAN - 1);

const SALT_CANISTER = 0x5bd1e995;

export interface NitroState {
  /** Nitros kept, 0 to `NITRO_MAX`. */
  readonly count: number;
  /** The tick of the current or last press that started a nitro; null before the first. */
  readonly start: number | null;
  /** The first tick after it: `start + NITRO_TICKS`, or the tick that ended it early. */
  readonly end: number | null;
  /** The id of the last canister collected, or null. */
  readonly lastTaken: number | null;
}

export function createNitro(): NitroState {
  return { count: NITRO_START, start: null, end: null, lastTaken: null };
}

/** True while a nitro raises the limit on tick `tick`. */
export function nitroUnderWay(nitro: NitroState | null, tick: number): boolean {
  return (
    nitro !== null &&
    nitro.start !== null &&
    nitro.end !== null &&
    nitro.start <= tick &&
    tick < nitro.end
  );
}

/** Ticks left of the nitro under way at `tick`, 0 when none is. */
export function nitroTicksLeft(nitro: NitroState | null, tick: number): number {
  return nitroUnderWay(nitro, tick) ? (nitro?.end as number) - tick : 0;
}

/** The nitro stopped on `tick` (a crash, the brake, the race's end); unchanged when none is under way. */
export function endNitro(nitro: NitroState, tick: number): NitroState {
  return nitroUnderWay(nitro, tick) ? { ...nitro, end: tick } : nitro;
}

/** A canister: its road day, its stretch `k`, its place, its lane and its offset across. */
export interface Canister {
  readonly id: number;
  readonly roadDay: number;
  readonly k: number;
  readonly place: number;
  readonly lane: number;
  readonly offset: number;
}

/** An unsigned 32-bit mix of the seed, the road day and the stretch, with the canisters' salt. */
function canisterHash(seed: number, roadDay: number, k: number): number {
  let h =
    Math.imul(seed >>> 0, 0x9e3779b1) ^
    Math.imul(roadDay | 0, 0x85ebca6b) ^
    Math.imul((k | 0) + 1, 0xc2b2ae35) ^
    SALT_CANISTER;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Canister `k` (0 to `CANISTERS_PER_DAY − 1`) of road day `roadDay` (1 for the first). */
export function canisterOf(seed: number, roadDay: number, k: number): Canister {
  const h = canisterHash(seed, roadDay, k);
  const lane = (h >>> 12) % ROAD_LAYOUT.laneCount;
  return {
    id: roadDay * CANISTERS_PER_DAY + k,
    roadDay,
    k,
    place: (roadDay - 1) * DAY_DISTANCE + k * STRETCH + CANISTER_FROM + (h % CANISTER_SPAN),
    lane,
    offset: laneCentre(ROAD_LAYOUT, lane),
  };
}

/** The canisters whose place lies in `[from, to]`, in road order. */
export function canistersBetween(seed: number, from: number, to: number): Canister[] {
  const list: Canister[] = [];
  const first = Math.floor(Math.max(0, from) / DAY_DISTANCE) + 1;
  const last = Math.floor(Math.max(0, to) / DAY_DISTANCE) + 1;
  for (let day = first; day <= last; day++) {
    for (let k = 0; k < CANISTERS_PER_DAY; k++) {
      const canister = canisterOf(seed, day, k);
      if (canister.place >= from && canister.place <= to) list.push(canister);
    }
  }
  return list;
}

const CAR_FOOTPRINT = startCarPlace(ROAD_LAYOUT);
const EPSILON = 1e-6;
const HALF_ALONG = (CAR_FOOTPRINT.length + CANISTER_SIZE) / 2;
const HALF_ACROSS = (CAR_FOOTPRINT.width + CANISTER_SIZE) / 2;

/**
 * True when the car's footprint, swept over the tick from `from` to `to` (the place after the
 * contact's push), overlaps the canister's square: nothing is skipped at any speed (FR-003).
 */
export function touchesCanister(
  from: Pick<CarState, 'distance' | 'offset'>,
  to: Pick<CarState, 'distance' | 'offset'>,
  canister: Canister,
): boolean {
  const low = Math.min(from.distance, to.distance) - HALF_ALONG + EPSILON;
  const high = Math.max(from.distance, to.distance) + HALF_ALONG - EPSILON;
  const left = Math.min(from.offset, to.offset) - HALF_ACROSS + EPSILON;
  const right = Math.max(from.offset, to.offset) + HALF_ACROSS - EPSILON;
  return (
    canister.place > low &&
    canister.place < high &&
    canister.offset > left &&
    canister.offset < right
  );
}

/** Searched around the car for a pickup: the footprint's reach plus a tick at any speed. */
const PICKUP_WINDOW = HALF_ALONG + 2;

/** The nitro state after the car went from `from` to `to` on a tick: a canister met is collected. */
export function collectCanisters(
  nitro: NitroState,
  seed: number,
  from: Pick<CarState, 'distance' | 'offset'>,
  to: Pick<CarState, 'distance' | 'offset'>,
): NitroState {
  let next = nitro;
  const low = Math.min(from.distance, to.distance) - PICKUP_WINDOW;
  const high = Math.max(from.distance, to.distance) + PICKUP_WINDOW;
  for (const canister of canistersBetween(seed, low, high)) {
    if (next.count >= NITRO_MAX || canister.id === next.lastTaken) continue;
    if (touchesCanister(from, to, canister))
      next = { ...next, count: next.count + 1, lastTaken: canister.id };
  }
  return next;
}

/**
 * A press on `tick` with control: one nitro is used when at least one is kept and none is under way
 * (FR-002); otherwise nothing changes.
 */
export function pressNitro(nitro: NitroState, tick: number): NitroState {
  if (nitro.count < 1 || nitroUnderWay(nitro, tick)) return nitro;
  return { ...nitro, count: nitro.count - 1, start: tick, end: tick + NITRO_TICKS };
}
