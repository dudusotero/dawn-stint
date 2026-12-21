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
 *
 * The harder days (spec 011): each slot takes the day on which a point at top speed from the start
 * meets it (`meetingDay` of its nominal place), and fills by that day's density: the same fill hash
 * against a higher threshold, plus a fourth family of slots in the middle lane half a slot after
 * its own, empty on day 1. Day 1's slots keep the thresholds of spec 005, so the vehicles met on
 * day 1 are those of the game before, and every vehicle is on the road from the first tick.
 */
import { CAP_DAY, difficulty, meetingDay } from './difficulty';
import {
  VISIT_TICKS,
  changeAt,
  maxDrift,
  visitAcross,
  visitShift,
  visitSpeed,
  type LaneChange,
} from './lane-change';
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
/** Share of slots holding a vehicle on day 1. */
export const OCCUPANCY = 0.92;
/**
 * Share of the slots of every family holding a vehicle at the cap: 4 × 0.966 = 1.40 × 3 × 0.92
 * vehicles per slot spacing (spec 011 FR-001, research R2).
 */
export const CAP_OCCUPANCY = 0.966;
/** The extra middle family's offset from the middle lane's slots: half a slot. */
export const EXTRA_OFFSET = SLOT_SPACING / 2;
/** Added to an extra middle vehicle's id (`slot × 3 + 1`) so it differs from every lane's ids. */
export const EXTRA_ID = 1 << 24;
/** The extra middle family's index in the hashes (lanes are 0 to 2). */
const EXTRA_FAMILY = 3;
/** The three lanes, then the extra middle family. */
const FAMILIES = [0, 1, 2, EXTRA_FAMILY] as const;
/** Largest shift of a vehicle from its slot's nominal place, metres. */
export const SLOT_JITTER = 1;
/** Slots whose nominal start place lies strictly between −behind and ahead are empty. */
export const START_CLEAR = Object.freeze({ behind: 60, ahead: 56 });

const CAR_LENGTH = startCarPlace(ROAD_LAYOUT).length;
const MIDDLE_LANE = 1 as const;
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
  /** Its own lane, also while it visits the next one (spec 025). */
  readonly lane: 0 | 1 | 2;
  /** Road distance of the vehicle's centre. */
  readonly place: number;
  /** Metres from the road's centre line to its centre, positive to the left (spec 025). */
  readonly offset: number;
  /** Its speed now: its lane's, or on a visit its lane's with the visit's (spec 025). */
  readonly speed: number;
  readonly length: number;
  readonly width: number;
  /** Its lane change now, or null (spec 025). */
  readonly change: LaneChange | null;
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

function kindOf(seed: number, family: number, slot: number, lane: number): VehicleKind {
  const roll = slotFloat(seed, family, slot, SALT_KIND);
  if (lane === 2) return roll < 0.4 ? 'truck' : roll < 0.65 ? 'van' : 'car';
  return roll < 0.75 ? 'car' : 'van';
}

/** How far a day is from day 1 toward the cap: 0 on day 1, 1 from the cap on. */
function growth(day: number): number {
  const top = difficulty(CAP_DAY).density;
  return (difficulty(day).density - 1) / (top - 1);
}

/** A lane's (or the extra family's) fill threshold for a slot met on `day`. */
function fillShare(extra: boolean, day: number): number {
  if (day === 1) return extra ? 0 : OCCUPANCY;
  const k = growth(day);
  return extra ? CAP_OCCUPANCY * k : OCCUPANCY + (CAP_OCCUPANCY - OCCUPANCY) * k;
}

/** A filled slot: everything of its vehicle but the place, which follows the tick. */
interface SlotBase {
  readonly id: number;
  readonly kind: VehicleKind;
  readonly lane: 0 | 1 | 2;
  /** The family in the hashes: the lane, or `EXTRA_FAMILY`. */
  readonly family: number;
  readonly slot: number;
  /** Its own place at tick 0. */
  readonly start: number;
  readonly speed: number;
  readonly length: number;
  readonly width: number;
  /** The middle lane's vehicle ahead of the car at the start (spec 005 FR-002), never changing. */
  readonly always: boolean;
}

function slotBase(
  plan: TrafficPlan,
  lane: 0 | 1 | 2,
  slot: number,
  extra: boolean,
): SlotBase | null {
  const family = extra ? EXTRA_FAMILY : lane;
  const nominal = slot * SLOT_SPACING + plan.lanePhases[lane] + (extra ? EXTRA_OFFSET : 0);
  const speed = plan.laneSpeeds[lane];
  // Slot 1 of the middle lane, 72 m ahead in the car's own lane, is always filled, so every seed
  // has a vehicle between 50 and 120 m ahead at the start and in view within 10 s (research R4).
  // A car with no key held drifts off the middle lane on the first curve and need not reach it.
  const always = !extra && lane === MIDDLE_LANE && slot === 1;
  if (!always) {
    if (nominal > -START_CLEAR.behind && nominal < START_CLEAR.ahead) return null;
    const share = fillShare(extra, meetingDay(nominal, speed));
    if (slotFloat(plan.seed, family, slot, SALT_FILL) >= share) return null;
  }
  const jitter = (2 * slotFloat(plan.seed, family, slot, SALT_JITTER) - 1) * SLOT_JITTER;
  const kind = kindOf(plan.seed, family, slot, lane);
  const size = VEHICLE_SIZE[kind];
  return {
    id: slot * 3 + lane + (extra ? EXTRA_ID : 0),
    kind,
    lane,
    family,
    slot,
    start: nominal + jitter,
    speed,
    length: size.length,
    width: size.width,
    always,
  };
}

// ---------------------------------------------------------------------------------------------
// Lane changes (spec 025)
// ---------------------------------------------------------------------------------------------

/** Race time is cut into windows of 36 s, five to a day; each visit lies inside one window. */
export const CHANGE_WINDOW_TICKS = 1800;
/** Ticks of a race day (`DAY_TICKS` of `day-clock.ts`, tested; not imported, see `difficulty.ts`). */
const DAY_TICKS = 10800;
const WINDOWS_PER_DAY = DAY_TICKS / CHANGE_WINDOW_TICKS;
/**
 * Share of the cars and vans that try a visit in each window at the cap (day 5 on); a quarter of it
 * on day 2, half on day 3, three quarters on day 4 (FR-001).
 */
export const CHANGE_SHARE = 0.85;
/** Metres kept free ahead of and behind a changing vehicle, bumper to bumper (FR-003). */
export const CHANGE_GAP = 8;
/** Footprints nearer than this across the road count as beside each other (FR-003). */
export const CHANGE_NEAR = 0.3;
/** Metres along the road within which another vehicle is checked, centre to centre. */
const CHANGE_REACH = 30;
/** Metres around a visit's start searched for the vehicles it may meet. */
const NEIGHBOUR_SEARCH = 400;
/** The largest lane speed step (`trafficPlan`): 3 to 4 m/s. */
const MAX_STEP = 4;
/** No vehicle on a visit is ever further than this from its own place. */
export const MAX_CHANGE_DRIFT = maxDrift(MAX_STEP);

const SALT_TRY = 0x3c6ef372;
const SALT_WHEN = 0x5be0cd19;
const SALT_SIDE = 0x1f83d9ab;

/** A visit that a slot's vehicle may make in a window. */
interface Candidate {
  readonly base: SlotBase;
  readonly to: 0 | 1 | 2;
  /** The visit's first tick. */
  readonly start: number;
  /** The visited lane's speed less its own. */
  readonly delta: number;
}

/** The decisions of one plan, memoized: they are pure functions of the plan, so a cache changes nothing. */
interface PlanCache {
  /** Candidates that pass the first check, by key; false for none or failing. */
  readonly first: Map<number, Candidate | false>;
  /** The visits made, by key; false for none. */
  readonly made: Map<number, Candidate | false>;
  /** A first check's neighbours, by key, for its second check. */
  readonly neighbours: Map<number, readonly SlotBase[]>;
  /** Filled slots by family and slot (window 0's key); null for an empty one. */
  readonly slots: Map<number, SlotBase | null>;
}

const CACHE_LIMIT = 40000;
const PLAN_LIMIT = 8;
const caches = new Map<string, PlanCache>();

/** The last plan object asked about, so the race's many queries skip building its key. */
let lastPlan: TrafficPlan | null = null;
let lastCache: PlanCache | null = null;

function cacheOf(plan: TrafficPlan): PlanCache {
  let cache = plan === lastPlan ? lastCache : null;
  if (cache === null) {
    const key = `${plan.seed}|${plan.laneSpeeds.join(',')}|${plan.lanePhases.join(',')}`;
    cache = caches.get(key) ?? null;
    if (cache === null) {
      if (caches.size >= PLAN_LIMIT) caches.clear();
      cache = { first: new Map(), made: new Map(), neighbours: new Map(), slots: new Map() };
      caches.set(key, cache);
    }
    lastPlan = plan;
    lastCache = cache;
  }
  if (cache.first.size > CACHE_LIMIT) cache.first.clear();
  if (cache.made.size > CACHE_LIMIT) cache.made.clear();
  if (cache.neighbours.size > CACHE_LIMIT) cache.neighbours.clear();
  if (cache.slots.size > CACHE_LIMIT) cache.slots.clear();
  return cache;
}

/** One number per family, slot and window. */
function keyOf(family: number, slot: number, window: number): number {
  return (window * 4 + family) * 4194304 + (slot + 2097152);
}

/** The race day of a window: 1 for the first five. */
function windowDay(window: number): number {
  return Math.floor(window / WINDOWS_PER_DAY) + 1;
}

/** The share of cars and vans that try a visit in a window of `day`. */
export function changeShare(day: number): number {
  return day <= 1 ? 0 : CHANGE_SHARE * growth(day);
}

/** The visit a slot's vehicle tries in a window, before any check, or null. */
function candidateOf(plan: TrafficPlan, base: SlotBase, window: number): Candidate | null {
  if (base.kind === 'truck' || base.always || window < WINDOWS_PER_DAY) return null;
  const salt = SALT_TRY ^ Math.imul(window + 1, 0x27d4eb2f);
  if (slotFloat(plan.seed, base.family, base.slot, salt) >= changeShare(windowDay(window))) {
    return null;
  }
  const when = slotFloat(
    plan.seed,
    base.family,
    base.slot,
    SALT_WHEN ^ Math.imul(window + 1, 0x165667b1),
  );
  const start =
    window * CHANGE_WINDOW_TICKS + 1 + Math.floor(when * (CHANGE_WINDOW_TICKS - VISIT_TICKS - 1));
  let to: 0 | 1 | 2 = 1;
  if (base.lane === 1) {
    const side = slotFloat(
      plan.seed,
      base.family,
      base.slot,
      SALT_SIDE ^ Math.imul(window + 1, 0x61c88647),
    );
    to = side < 0.5 ? 0 : 2;
  }
  return { base, to, start, delta: plan.laneSpeeds[to] - base.speed };
}

/** A footprint at a tick: centre along and across the road, length and width. */
interface Rect {
  s: number;
  x: number;
  length: number;
  width: number;
  /** The lanes it enters, one bit each. */
  lanes: number;
}

function baseRect(base: SlotBase, tick: number, out: Rect): Rect {
  out.s = base.start + (base.speed * tick) / TICKS_PER_SECOND;
  out.x = laneCentre(ROAD_LAYOUT, base.lane);
  out.length = base.length;
  out.width = base.width;
  out.lanes = 1 << base.lane;
  return out;
}

function visitRect(visit: Candidate, tick: number, out: Rect): Rect {
  baseRect(visit.base, tick, out);
  const t = tick - visit.start;
  out.s += visitShift(t, visit.delta);
  const from = laneCentre(ROAD_LAYOUT, visit.base.lane);
  out.x = from + (laneCentre(ROAD_LAYOUT, visit.to) - from) * visitAcross(t);
  out.lanes = lanesOf(out);
  return out;
}

const HALF_LANE = ROAD_LAYOUT.laneWidth / 2;

/** The lanes a footprint enters, one bit each. */
function lanesOf(rect: Rect): number {
  let mask = 0;
  for (let lane = 0; lane < 3; lane++) {
    const centre = laneCentre(ROAD_LAYOUT, lane);
    if (
      rect.x + rect.width / 2 > centre - HALF_LANE &&
      rect.x - rect.width / 2 < centre + HALF_LANE
    ) {
      mask |= 1 << lane;
    }
  }
  return mask;
}

/** True when `a` and `b` are beside each other across the road and nearer than the gap along it. */
function tooClose(a: Rect, b: Rect): boolean {
  const across = Math.abs(a.x - b.x) - (a.width + b.width) / 2;
  if (across >= CHANGE_NEAR) return false;
  return Math.abs(a.s - b.s) - (a.length + b.length) / 2 < CHANGE_GAP;
}

/** True when the group of `rects[0]` (spec 005 FR-002's chaining) enters all three lanes. */
function groupBlocks(rects: readonly Rect[], count: number, joined: boolean[]): boolean {
  const first = rects[0] as Rect;
  let lo = first.s - first.length / 2;
  let hi = first.s + first.length / 2 + CAR_LENGTH;
  let mask = first.lanes;
  for (let i = 1; i < count; i++) joined[i] = false;
  for (let grown = true; grown;) {
    grown = false;
    for (let i = 1; i < count; i++) {
      if (joined[i]) continue;
      const r = rects[i] as Rect;
      const rear = r.s - r.length / 2;
      const end = r.s + r.length / 2 + CAR_LENGTH;
      if (rear < hi && end > lo) {
        joined[i] = true;
        grown = true;
        lo = Math.min(lo, rear);
        hi = Math.max(hi, end);
        mask |= r.lanes;
        if (mask === 7) return true;
      }
    }
  }
  return mask === 7;
}

/** The vehicles a visit may come near: their own places within reach at some tick of it. */
function neighboursOf(plan: TrafficPlan, cache: PlanCache, visit: Candidate): SlotBase[] {
  const own = visit.base;
  const end = visit.start + VISIT_TICKS;
  const at = own.start + (own.speed * visit.start) / TICKS_PER_SECOND;
  const found: SlotBase[] = [];
  for (const family of FAMILIES) {
    const extra = family === EXTRA_FAMILY;
    const lane = extra ? MIDDLE_LANE : (family as 0 | 1 | 2);
    const shift =
      plan.lanePhases[lane] +
      (extra ? EXTRA_OFFSET : 0) +
      (plan.laneSpeeds[lane] * visit.start) / TICKS_PER_SECOND;
    const first = Math.ceil((at - NEIGHBOUR_SEARCH - shift - SLOT_JITTER) / SLOT_SPACING);
    const last = Math.floor((at + NEIGHBOUR_SEARCH - shift + SLOT_JITTER) / SLOT_SPACING);
    for (let slot = first; slot <= last; slot++) {
      const key = keyOf(family, slot, 0);
      let other = cache.slots.get(key);
      if (other === undefined) {
        other = slotBase(plan, lane, slot, extra);
        cache.slots.set(key, other);
      }
      if (other === null || other.id === own.id) continue;
      // Their own places move evenly apart; each may drift from its own by `MAX_CHANGE_DRIFT`.
      const gap0 = other.start - own.start + ((other.speed - own.speed) * visit.start) / 60;
      const gap1 = other.start - own.start + ((other.speed - own.speed) * end) / 60;
      const nearest = gap0 * gap1 <= 0 ? 0 : Math.min(Math.abs(gap0), Math.abs(gap1));
      if (nearest <= CHANGE_REACH + 2 * MAX_CHANGE_DRIFT) found.push(other);
    }
  }
  return found;
}

/**
 * FR-003 at every tick of a visit: the visiting vehicle against every neighbour at its own place
 * and, for each of `moving` (visits that passed the first check), at its visit's place as well.
 */
function visitSafe(
  visit: Candidate,
  neighbours: readonly SlotBase[],
  moving: ReadonlyMap<number, Candidate>,
): boolean {
  const own = visit.base;
  const first = visit.start;
  const end = visit.start + VISIT_TICKS;
  // Each neighbour's ticks that may come within reach, from their own places and the most either
  // may drift; outside them it is skipped.
  const reach = CHANGE_REACH + 2 * MAX_CHANGE_DRIFT;
  const others: { base: SlotBase; theirs: Candidate | undefined; lo: number; hi: number }[] = [];
  for (const other of neighbours) {
    const gap0 = other.start - own.start + ((other.speed - own.speed) * first) / TICKS_PER_SECOND;
    const rate = (other.speed - own.speed) / TICKS_PER_SECOND;
    let lo = first;
    let hi = end - 1;
    if (rate === 0) {
      if (Math.abs(gap0) > reach) continue;
    } else {
      const a = (-reach - gap0) / rate;
      const b = (reach - gap0) / rate;
      lo = Math.max(lo, first + Math.floor(Math.min(a, b)));
      hi = Math.min(hi, first + Math.ceil(Math.max(a, b)));
      if (lo > hi) continue;
    }
    others.push({ base: other, theirs: moving.get(other.id), lo, hi });
  }
  const rects: Rect[] = [];
  for (let i = 0; i <= 2 * others.length; i++)
    rects.push({ s: 0, x: 0, length: 0, width: 0, lanes: 0 });
  const joined = rects.map(() => false);
  const near: Rect[] = rects.slice();
  for (let tick = first; tick < end; tick++) {
    const mine = visitRect(visit, tick, rects[0] as Rect);
    near[0] = mine;
    let count = 1;
    let next = 1;
    let lanes = mine.lanes;
    for (const other of others) {
      if (tick < other.lo || tick > other.hi) continue;
      const at = baseRect(other.base, tick, rects[next++] as Rect);
      if (Math.abs(at.s - mine.s) <= CHANGE_REACH) {
        if (tooClose(mine, at)) return false;
        near[count++] = at;
        lanes |= at.lanes;
      }
      const theirs = other.theirs;
      if (theirs !== undefined && tick >= theirs.start && tick < theirs.start + VISIT_TICKS) {
        const there = visitRect(theirs, tick, rects[next++] as Rect);
        if (Math.abs(there.s - mine.s) <= CHANGE_REACH) {
          if (tooClose(mine, there)) return false;
          near[count++] = there;
          lanes |= there.lanes;
        }
      }
    }
    // Only a group that enters all three lanes blocks the road.
    if (lanes === 7 && groupBlocks(near, count, joined)) return false;
  }
  return true;
}

/** A candidate's first check: against every other vehicle at its own place. */
function firstCheck(
  plan: TrafficPlan,
  cache: PlanCache,
  base: SlotBase,
  window: number,
): Candidate | null {
  const key = keyOf(base.family, base.slot, window);
  const known = cache.first.get(key);
  if (known !== undefined) return known === false ? null : known;
  const visit = candidateOf(plan, base, window);
  let passed: Candidate | null = null;
  if (visit !== null) {
    const neighbours = neighboursOf(plan, cache, visit);
    if (visitSafe(visit, neighbours, new Map())) {
      passed = visit;
      cache.neighbours.set(key, neighbours);
    }
  }
  cache.first.set(key, passed ?? false);
  return passed;
}

/**
 * The visit a slot's vehicle makes in a window, or null: a candidate that passes the first check
 * and then the second, against every other candidate of the window that passed the first check at
 * its visit's place too (plan R1). Bounded work: no decision waits on another's second check.
 */
function visitOf(
  plan: TrafficPlan,
  cache: PlanCache,
  base: SlotBase,
  window: number,
): Candidate | null {
  if (base.kind === 'truck' || base.always || window < WINDOWS_PER_DAY) return null;
  const key = keyOf(base.family, base.slot, window);
  const known = cache.made.get(key);
  if (known !== undefined) return known === false ? null : known;
  let made: Candidate | null = null;
  const visit = firstCheck(plan, cache, base, window);
  if (visit !== null) {
    const neighbours = cache.neighbours.get(key) ?? neighboursOf(plan, cache, visit);
    const moving = new Map<number, Candidate>();
    for (const other of neighbours) {
      const theirs = firstCheck(plan, cache, other, window);
      if (theirs !== null) moving.set(other.id, theirs);
    }
    made = moving.size === 0 || visitSafe(visit, neighbours, moving) ? visit : null;
  }
  cache.made.set(key, made ?? false);
  return made;
}

/** The vehicle of a filled slot at a tick, on its visit to the next lane if it is on one. */
function vehicleOf(plan: TrafficPlan, base: SlotBase, tick: number): Vehicle {
  const window = Math.floor(tick / CHANGE_WINDOW_TICKS);
  const visit = visitOf(plan, cacheOf(plan), base, window);
  const own = base.start + (base.speed * tick) / TICKS_PER_SECOND;
  const centre = laneCentre(ROAD_LAYOUT, base.lane);
  const vehicle = {
    id: base.id,
    kind: base.kind,
    lane: base.lane,
    place: own,
    offset: centre,
    speed: base.speed,
    length: base.length,
    width: base.width,
    change: null as LaneChange | null,
  };
  if (visit !== null) {
    const t = tick - visit.start;
    if (t >= 0 && t < VISIT_TICKS) {
      vehicle.place = own + visitShift(t, visit.delta);
      vehicle.offset = centre + (laneCentre(ROAD_LAYOUT, visit.to) - centre) * visitAcross(t);
      vehicle.speed = base.speed + visitSpeed(t, visit.delta);
      vehicle.change = changeAt(base.lane, visit.to, visit.start, tick);
    }
  }
  return vehicle;
}

function slotVehicle(
  plan: TrafficPlan,
  lane: 0 | 1 | 2,
  slot: number,
  tick: number,
  extra: boolean,
): Vehicle | null {
  const base = slotBase(plan, lane, slot, extra);
  return base === null ? null : vehicleOf(plan, base, tick);
}

/** The vehicle of a lane's slot at a tick, or null for an empty slot. */
export function vehicleAt(
  plan: TrafficPlan,
  lane: 0 | 1 | 2,
  slot: number,
  tick: number,
): Vehicle | null {
  return slotVehicle(plan, lane, slot, tick, false);
}

/** The vehicle of the extra middle family's slot at a tick (half a slot after the lane's), or null. */
export function extraVehicleAt(plan: TrafficPlan, slot: number, tick: number): Vehicle | null {
  return slotVehicle(plan, MIDDLE_LANE, slot, tick, true);
}

/** The vehicles whose centres lie in `[from, to]` at the tick, sorted by place, then id. */
export function trafficBetween(
  plan: TrafficPlan,
  tick: number,
  from: number,
  to: number,
): Vehicle[] {
  const vehicles: Vehicle[] = [];
  const reach = SLOT_JITTER + MAX_CHANGE_DRIFT;
  for (const family of FAMILIES) {
    const extra = family === EXTRA_FAMILY;
    const lane = extra ? MIDDLE_LANE : (family as 0 | 1 | 2);
    const shift =
      plan.lanePhases[lane] +
      (extra ? EXTRA_OFFSET : 0) +
      (plan.laneSpeeds[lane] * tick) / TICKS_PER_SECOND;
    const first = Math.ceil((from - shift - reach) / SLOT_SPACING);
    const last = Math.floor((to - shift + reach) / SLOT_SPACING);
    for (let slot = first; slot <= last; slot++) {
      const vehicle = slotVehicle(plan, lane, slot, tick, extra);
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

/** A vehicle's place across the road: its lane's centre, or on its way to or from the next lane. */
export function vehicleOffset(vehicle: Vehicle): number {
  return vehicle.offset;
}

/** A visit made, as planned: the slot's vehicle, its lanes and its first tick (spec 025). */
export interface PlannedChange {
  readonly id: number;
  /** The slot's family: its lane, or 3 for the extra middle family. */
  readonly family: number;
  readonly slot: number;
  readonly from: 0 | 1 | 2;
  readonly to: 0 | 1 | 2;
  readonly start: number;
}

/**
 * The visits made in a window by the vehicles whose own places lie in `[from, to]` at the window's
 * first tick, sorted by start, then id: for tests and the debug view.
 */
export function changesInWindow(
  plan: TrafficPlan,
  window: number,
  from: number,
  to: number,
): PlannedChange[] {
  const cache = cacheOf(plan);
  const tick = window * CHANGE_WINDOW_TICKS;
  const found: PlannedChange[] = [];
  for (const family of FAMILIES) {
    const extra = family === EXTRA_FAMILY;
    const lane = extra ? MIDDLE_LANE : (family as 0 | 1 | 2);
    const shift =
      plan.lanePhases[lane] +
      (extra ? EXTRA_OFFSET : 0) +
      (plan.laneSpeeds[lane] * tick) / TICKS_PER_SECOND;
    const first = Math.ceil((from - shift - SLOT_JITTER) / SLOT_SPACING);
    const last = Math.floor((to - shift + SLOT_JITTER) / SLOT_SPACING);
    for (let slot = first; slot <= last; slot++) {
      const base = slotBase(plan, lane, slot, extra);
      if (base === null) continue;
      const own = base.start + (base.speed * tick) / TICKS_PER_SECOND;
      if (own < from || own > to) continue;
      const visit = visitOf(plan, cache, base, window);
      if (visit === null) continue;
      found.push({ id: base.id, family, slot, from: base.lane, to: visit.to, start: visit.start });
    }
  }
  return found.sort((a, b) => a.start - b.start || a.id - b.id);
}

/** Forgets every memoized lane-change decision; for tests that prove the memo changes nothing. */
export function forgetLaneChanges(): void {
  caches.clear();
  lastPlan = null;
  lastCache = null;
}
