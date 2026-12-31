/**
 * The arrest scene's traffic (spec 054): the drawn vehicles of the scene's 301 ticks, read once
 * from the core's closed form at the bust, and how they react to the two cars the scene moves (the
 * player's car and the police car): a vehicle ahead is pushed on (FR-002), a vehicle coming from
 * behind brakes and goes round on the side away from the chosen shoulder (FR-004), a vehicle beside
 * a car keeps to its own side and opens the gap, and a vehicle behind a moved one in its lane slows
 * behind it. Also the overlap measure of the spec's Clarifications. Pure, no Three.js;
 * presentation only: nothing here is read by a rule or sent, and the rules' traffic is untouched.
 */
import { TICKS_PER_SECOND } from '../core/car';
import { trapVehicle, trapsBetween } from '../core/police';
import type { RaceState } from '../core/race';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import { trafficBetween, vehicleOffset } from '../core/traffic';
import { TRAFFIC_DRAW_WINDOW } from './traffic-window';

/** Scene ticks 0 to 300: the longest scene (spec 030 FR-002). */
export const SCENE_SPAN = 301;
/** The stretch read around the car's place at the bust, metres behind and ahead. */
export const READ_BEHIND = 160;
export const READ_AHEAD = 360;
/** A vehicle drawn into a car by more than this counts as drawn over it (spec 054 SC-001). */
export const OVER_DEPTH = 0.25;
/** The player's car's footprint as the rules hold it (1.95 × 3.83 m). */
export const CAR_BOX = (() => {
  const car = startCarPlace(ROAD_LAYOUT);
  return Object.freeze({ length: car.length, width: car.width });
})();
/** FR-006's limits on a moved vehicle per tick. */
export const MOVED_ALONG_STEP = 1.0;
export const MOVED_ACROSS_STEP = 0.2;
export const MOVED_SPEED_STEP = 0.5;
/** Metres a pushed vehicle is kept ahead of the car pushing it. */
export const PUSH_CLEAR = 0.05;
/** A vehicle touching a car from ahead by less than this along is pushed on; deeper, it goes round. */
const PUSH_DEPTH = 0.6;
/** The clearance a vehicle going round keeps across from a car, metres. */
const ROUND_MARGIN = 0.3;
/** Seconds of closing speed a vehicle looks ahead for a car in its way. */
const LOOK = 1.2;
/** The share of the remaining offset a vehicle going round covers per tick, before the step's cap. */
const ACROSS_SHARE = 0.3;
/** Its centre stays inside the barriers' reach. */
const OFFSET_REACH = 7;
/** The deceleration a vehicle may brake with for what is ahead, m/s² (0.5 m/s a tick). */
const BRAKE = MOVED_SPEED_STEP * TICKS_PER_SECOND;

export type SceneVehicleKind = 'car' | 'van' | 'truck' | 'trap';
export type MoveKind = 'pushed' | 'round' | 'follow';
const KINDS: readonly MoveKind[] = ['pushed', 'round', 'follow'];
const NONE = 0;
const PUSHED = 1;
const ROUND = 2;
const FOLLOW = 3;

/** The drawn traffic of the scene's ticks 0 to 300, read once at the bust (data-model.md). */
export interface SceneTraffic {
  readonly bustTick: number;
  readonly count: number;
  readonly ids: readonly number[];
  readonly kinds: readonly SceneVehicleKind[];
  readonly lengths: Float64Array;
  readonly widths: Float64Array;
  /** 1 for a trap's parked police car (its own speed 0). */
  readonly parked: Uint8Array;
  /** The rules' place, offset and speed of vehicle i at bust tick + k: index `i × 301 + k`; NaN place when absent. */
  readonly place: Float64Array;
  readonly offset: Float64Array;
  readonly speed: Float64Array;
}

/**
 * The scene's traffic from the ended race: every vehicle within the car's place −160 to +360 m at
 * any scene tick, without the ids out of the race and the pursuer, plus the parked trap cars; null
 * for a race with no traffic.
 */
export function sceneTraffic(race: RaceState, pursuerId: number | null): SceneTraffic | null {
  if (race.traffic === null) return null;
  const from = race.car.distance - READ_BEHIND;
  const to = race.car.distance + READ_AHEAD;
  const out = race.police.outOfRace;
  const index = new Map<number, number>();
  const ids: number[] = [];
  const kinds: SceneVehicleKind[] = [];
  const lengths: number[] = [];
  const widths: number[] = [];
  const parked: number[] = [];
  const seen: { i: number; k: number; place: number; offset: number; speed: number }[] = [];
  const add = (
    id: number,
    kind: SceneVehicleKind,
    length: number,
    width: number,
    still: boolean,
  ) => {
    let i = index.get(id);
    if (i === undefined) {
      i = ids.length;
      index.set(id, i);
      ids.push(id);
      kinds.push(kind);
      lengths.push(length);
      widths.push(width);
      parked.push(still ? 1 : 0);
    }
    return i;
  };
  for (let k = 0; k < SCENE_SPAN; k++) {
    for (const v of trafficBetween(race.traffic, race.tick + k, from, to)) {
      if (v.id === pursuerId || out.includes(v.id)) continue;
      const i = add(v.id, v.kind, v.length, v.width, false);
      seen.push({ i, k, place: v.place, offset: vehicleOffset(v), speed: v.speed });
    }
  }
  const traps: number[] = [];
  for (const trap of trapsBetween(race.seed, from, to)) {
    const v = trapVehicle(trap);
    if (v.id === pursuerId || out.includes(v.id)) continue;
    const i = add(v.id, 'trap', v.length, v.width, true);
    traps.push(i);
    for (let k = 0; k < SCENE_SPAN; k++)
      seen.push({ i, k, place: v.place, offset: vehicleOffset(v), speed: 0 });
  }
  const count = ids.length;
  const place = new Float64Array(count * SCENE_SPAN).fill(Number.NaN);
  const offset = new Float64Array(count * SCENE_SPAN);
  const speed = new Float64Array(count * SCENE_SPAN);
  for (const s of seen) {
    const at = s.i * SCENE_SPAN + s.k;
    place[at] = s.place;
    offset[at] = s.offset;
    speed[at] = s.speed;
  }
  return {
    bustTick: race.tick,
    count,
    ids,
    kinds,
    lengths: Float64Array.from(lengths),
    widths: Float64Array.from(widths),
    parked: Uint8Array.from(parked),
    place,
    offset,
    speed,
  };
}

/** A car the traffic reacts to: its place, offset, footprint and speed at the tick stepped. */
export interface SceneBox {
  place: number;
  offset: number;
  length: number;
  width: number;
  speed: number;
}

/**
 * The traffic as the scene draws it: every vehicle's distance from its rule place along (`d`) and
 * across (`a`), kept from the tick it was first moved to the scene's end, and the drawn boxes of the
 * last tick stepped. Sized at the bust; stepping allocates nothing.
 */
export interface TrafficState {
  readonly traffic: SceneTraffic;
  /** The scene tick last stepped. */
  k: number;
  /** 0 not moved, else 1 pushed, 2 round, 3 follow: what the scene first made it do. */
  readonly kind: Uint8Array;
  readonly round: Uint8Array;
  readonly pushed: Uint8Array;
  readonly braking: Uint8Array;
  readonly d: Float64Array;
  readonly a: Float64Array;
  readonly previousD: Float64Array;
  readonly previousA: Float64Array;
  /** Its drawn speed while moved. */
  readonly v: Float64Array;
  /** The moved vehicles' indices in the order they were first moved, and how many. */
  readonly order: Int32Array;
  movedCount: number;
  /** The drawn boxes at tick `k` (NaN place when absent). */
  boxPlace: Float64Array;
  boxOffset: Float64Array;
  boxSpeed: Float64Array;
  /** The first FR-006 limit a moved vehicle broke, or null. */
  broken: string | null;
  /** The cars of the tick being stepped (two records reused). */
  readonly cars: SceneBox[];
  carCount: number;
  // Scratch for one tick.
  nextPlace: Float64Array;
  nextOffset: Float64Array;
  nextSpeed: Float64Array;
  readonly done: Uint8Array;
  readonly candidates: Int32Array;
  readonly keys: Float64Array;
}

/** The traffic at scene tick 0: every vehicle at its rule place. */
export function createTrafficState(traffic: SceneTraffic): TrafficState {
  const n = traffic.count;
  const f = () => new Float64Array(n);
  const state: TrafficState = {
    traffic,
    k: 0,
    kind: new Uint8Array(n),
    round: new Uint8Array(n),
    pushed: new Uint8Array(n),
    braking: new Uint8Array(n),
    d: f(),
    a: f(),
    previousD: f(),
    previousA: f(),
    v: f(),
    order: new Int32Array(n),
    movedCount: 0,
    boxPlace: f(),
    boxOffset: f(),
    boxSpeed: f(),
    broken: null,
    cars: [
      { place: 0, offset: 0, length: 0, width: 0, speed: 0 },
      { place: 0, offset: 0, length: 0, width: 0, speed: 0 },
    ],
    carCount: 0,
    nextPlace: f(),
    nextOffset: f(),
    nextSpeed: f(),
    done: new Uint8Array(n),
    candidates: new Int32Array(n),
    keys: f(),
  };
  resetTraffic(state);
  return state;
}

/** Back to scene tick 0, for the next candidate of the search. */
export function resetTraffic(state: TrafficState): void {
  const t = state.traffic;
  state.k = 0;
  state.kind.fill(0);
  state.round.fill(0);
  state.pushed.fill(0);
  state.braking.fill(0);
  state.d.fill(0);
  state.a.fill(0);
  state.previousD.fill(0);
  state.previousA.fill(0);
  state.v.fill(0);
  state.movedCount = 0;
  state.broken = null;
  for (let i = 0; i < t.count; i++) {
    const at = i * SCENE_SPAN;
    state.boxPlace[i] = t.place[at] as number;
    state.boxOffset[i] = t.offset[at] as number;
    state.boxSpeed[i] = t.speed[at] as number;
  }
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** The depth of overlap of two footprints: the smaller reach into each other along and across. */
export function overlapDepth(
  placeA: number,
  offsetA: number,
  lengthA: number,
  widthA: number,
  placeB: number,
  offsetB: number,
  lengthB: number,
  widthB: number,
): number {
  const along = (lengthA + lengthB) / 2 - Math.abs(placeA - placeB);
  if (along <= 0) return 0;
  const across = (widthA + widthB) / 2 - Math.abs(offsetA - offsetB);
  return across > 0 ? Math.min(along, across) : 0;
}

/** True when a footprint at this place overlaps a vehicle as drawn on the last tick stepped. */
export function trafficBlocks(
  state: TrafficState,
  place: number,
  offset: number,
  length: number,
  width: number,
): boolean {
  const t = state.traffic;
  for (let i = 0; i < t.count; i++) {
    const p = state.boxPlace[i] as number;
    if (Number.isNaN(p) || Math.abs(p - place) > 8) continue;
    const depth = overlapDepth(
      place,
      offset,
      length,
      width,
      p,
      state.boxOffset[i] as number,
      t.lengths[i] as number,
      t.widths[i] as number,
    );
    if (depth > 0) return true;
  }
  return false;
}

/**
 * The deepest a drawn vehicle within the drawn window around the player's car (−26 to +116 m)
 * reaches into either car on the last tick stepped (the spec's Clarifications).
 */
export function deepestOverlap(state: TrafficState): number {
  const t = state.traffic;
  const car = state.cars[0] as SceneBox;
  const from = car.place - TRAFFIC_DRAW_WINDOW.behind;
  const to = car.place + TRAFFIC_DRAW_WINDOW.ahead;
  let deepest = 0;
  for (let i = 0; i < t.count; i++) {
    const p = state.boxPlace[i] as number;
    if (Number.isNaN(p) || p < from || p > to) continue;
    for (let c = 0; c < state.carCount; c++) {
      const box = state.cars[c] as SceneBox;
      const depth = overlapDepth(
        box.place,
        box.offset,
        box.length,
        box.width,
        p,
        state.boxOffset[i] as number,
        t.lengths[i] as number,
        t.widths[i] as number,
      );
      if (depth > deepest) deepest = depth;
    }
  }
  return deepest;
}

/** Writes the cars the traffic reacts to on this tick: the player's car, then the police car if any. */
export function setCars(
  state: TrafficState,
  car: { place: number; offset: number; speed: number },
  police: { place: number; offset: number; speed: number } | null,
  policeSize: { length: number; width: number },
): void {
  const c = state.cars[0] as SceneBox;
  c.place = car.place;
  c.offset = car.offset;
  c.speed = car.speed;
  c.length = CAR_BOX.length;
  c.width = CAR_BOX.width;
  state.carCount = 1;
  if (police !== null) {
    const p = state.cars[1] as SceneBox;
    p.place = police.place;
    p.offset = police.offset;
    p.speed = police.speed;
    p.length = policeSize.length;
    p.width = policeSize.width;
    state.carCount = 2;
  }
}

function activate(state: TrafficState, i: number, kind: number, speed: number): void {
  state.kind[i] = kind;
  state.v[i] = speed;
  state.order[state.movedCount] = i;
  state.movedCount += 1;
}

/**
 * One scene tick of the traffic, after both cars stepped to tick `k` (`setCars`): front to back,
 * each vehicle near the cars or already moved reacts to the cars and to the vehicles ahead of it
 * already placed on this tick; every other vehicle is at its rule place. `side` is the plan's
 * shoulder (1 left, −1 right): a vehicle coming from behind goes round on the other side.
 */
export function stepTraffic(state: TrafficState, k: number, side: 1 | -1): void {
  const t = state.traffic;
  const n = t.count;
  const cars = state.cars;
  const carCount = state.carCount;
  const away = -side;
  state.k = k;
  let lo = Infinity;
  let hi = -Infinity;
  for (let c = 0; c < carCount; c++) {
    const box = cars[c] as SceneBox;
    lo = Math.min(lo, box.place - 60);
    hi = Math.max(hi, box.place + 40);
  }
  // The rule places at k, the moved vehicles' previous values kept, and the candidates sorted front first.
  let count = 0;
  for (let i = 0; i < n; i++) {
    state.previousD[i] = state.d[i] as number;
    state.previousA[i] = state.a[i] as number;
    state.braking[i] = 0;
    const at = i * SCENE_SPAN + k;
    const r = t.place[at] as number;
    if (Number.isNaN(r)) {
      state.nextPlace[i] = Number.NaN;
      state.done[i] = 0;
      continue;
    }
    const prev = state.boxPlace[i] as number;
    const prevPlace = Number.isNaN(prev) ? r - (t.speed[at] as number) / TICKS_PER_SECOND : prev;
    if (state.kind[i] === NONE && (prevPlace < lo || prevPlace > hi)) {
      state.nextPlace[i] = r;
      state.nextOffset[i] = t.offset[at] as number;
      state.nextSpeed[i] = t.speed[at] as number;
      state.done[i] = 1;
      continue;
    }
    state.done[i] = 0;
    // Insertion by drawn place, front first.
    const key = r + (state.d[i] as number);
    let j = count;
    while (j > 0 && (state.keys[j - 1] as number) < key) {
      state.keys[j] = state.keys[j - 1] as number;
      state.candidates[j] = state.candidates[j - 1] as number;
      j -= 1;
    }
    state.keys[j] = key;
    state.candidates[j] = i;
    count += 1;
  }
  for (let q = 0; q < count; q++) stepVehicle(state, state.candidates[q] as number, k, away);
  // The tick's boxes become the drawn ones.
  const place = state.boxPlace;
  const offset = state.boxOffset;
  const speed = state.boxSpeed;
  state.boxPlace = state.nextPlace;
  state.boxOffset = state.nextOffset;
  state.boxSpeed = state.nextSpeed;
  state.nextPlace = place;
  state.nextOffset = offset;
  state.nextSpeed = speed;
}

function stepVehicle(state: TrafficState, i: number, k: number, away: number): void {
  const t = state.traffic;
  const n = t.count;
  const cars = state.cars;
  const carCount = state.carCount;
  const at = i * SCENE_SPAN + k;
  const r = t.place[at] as number;
  const ruleOffset = t.offset[at] as number;
  const own = t.speed[at] as number;
  const absentBefore = Number.isNaN(state.boxPlace[i] as number);
  const prevPlace = absentBefore ? r - own / TICKS_PER_SECOND : (state.boxPlace[i] as number);
  const prevOffset = absentBefore
    ? ruleOffset + (state.a[i] as number)
    : (state.boxOffset[i] as number);
  const prevRuleOffset = absentBefore ? ruleOffset : (t.offset[at - 1] as number);
  const length = t.lengths[i] as number;
  const width = t.widths[i] as number;
  const v0 = state.kind[i] === NONE ? own : (state.v[i] as number);
  // A car in its way: ahead of it within its reach, beside it, or one it is already inside.
  let threat = false;
  let behindCar = false;
  let target = 0;
  for (let c = 0; c < carCount; c++) {
    const box = cars[c] as SceneBox;
    const hl = (box.length + length) / 2;
    const hw = (box.width + width) / 2;
    const gap = box.place - prevPlace;
    const across = Math.abs(prevOffset - box.offset);
    const reach = hl + Math.max(0, v0 - box.speed) * LOOK + 2;
    if (across < hw + ROUND_MARGIN && gap > -hl && gap < reach) {
      // Beside the car and clear of it across: it keeps to its own side, never through the car.
      const beside = across >= hw - 0.02 && gap < hl;
      const dir = beside ? Math.sign(prevOffset - box.offset) : away;
      threat = true;
      if (gap < 0) behindCar = true;
      const want = box.offset + dir * (hw + ROUND_MARGIN) - ruleOffset;
      target = dir > 0 ? Math.max(target, want) : Math.min(target, want);
    }
  }
  if (state.kind[i] === NONE) {
    if (threat) activate(state, i, behindCar ? PUSHED : ROUND, own);
    else if (followsMoved(state, i, prevPlace, prevOffset, v0)) activate(state, i, FOLLOW, own);
    else {
      state.nextPlace[i] = r;
      state.nextOffset[i] = ruleOffset;
      state.nextSpeed[i] = own;
      state.done[i] = 1;
      return;
    }
  }
  if (threat) state.round[i] = 1;
  const a = state.a[i] as number;
  if (!threat) {
    if (state.round[i] === 1) {
      // Back to its own offset once wholly ahead of both cars.
      let ahead = true;
      for (let c = 0; c < carCount; c++) {
        const box = cars[c] as SceneBox;
        if (prevPlace - length / 2 <= box.place + box.length / 2 + 2) ahead = false;
      }
      target = ahead ? 0 : a;
    } else target = 0;
  }
  // Across: toward the target, the drawn step within 0.2 m a tick with the rule's own move.
  const err = target - a;
  const ruleStep = ruleOffset - prevRuleOffset;
  let va =
    Math.abs(err) < 1e-3 ? 0 : clamp(err * ACROSS_SHARE, -MOVED_ACROSS_STEP, MOVED_ACROSS_STEP);
  va = clamp(va, -MOVED_ACROSS_STEP - ruleStep, MOVED_ACROSS_STEP - ruleStep);
  // A pushed trap car stays at its offset (FR-002), and nothing standing still slides across.
  if ((state.v[i] as number) <= 0 || t.parked[i] === 1) va = 0;
  let offset = clamp(ruleOffset + a + va, -OFFSET_REACH, OFFSET_REACH);
  // The way across must be free of every other vehicle, as drawn on this tick or the last.
  const moves = offset !== ruleOffset + a;
  if (moves && acrossBlocked(state, i, prevPlace, offset, ruleOffset + a, length, width))
    offset = ruleOffset + a;
  state.a[i] = offset - ruleOffset;
  // Along: back toward its own speed, braking for what is ahead in its way.
  const v = state.v[i] as number;
  const parked = t.parked[i] === 1;
  let want =
    state.pushed[i] === 1 && v > own
      ? parked
        ? v - MOVED_SPEED_STEP
        : own
      : Math.min(own, v + MOVED_SPEED_STEP);
  if (state.d[i] === 0 && state.a[i] === 0 && state.round[i] === 0) want = own;
  let allowed = Infinity;
  for (let c = 0; c < carCount + n; c++) {
    let p: number;
    let o: number;
    let s: number;
    let l: number;
    let w: number;
    if (c < carCount) {
      const box = cars[c] as SceneBox;
      p = box.place;
      o = box.offset;
      s = box.speed;
      l = box.length;
      w = box.width;
    } else {
      const j = c - carCount;
      if (state.done[j] !== 1) continue;
      p = state.nextPlace[j] as number;
      if (Number.isNaN(p)) continue;
      o = state.nextOffset[j] as number;
      s = state.nextSpeed[j] as number;
      l = t.lengths[j] as number;
      w = t.widths[j] as number;
    }
    if (p <= prevPlace) continue;
    const hl = (l + length) / 2;
    const hw = (w + width) / 2;
    if (Math.abs(offset - o) >= hw + 0.05) continue;
    const gap = p - prevPlace - hl;
    // Already inside it: only moving across gets it out.
    if (gap < -0.25) continue;
    allowed = Math.min(allowed, s + Math.sqrt(2 * BRAKE * Math.max(0, gap - 0.3)));
  }
  let speed = clamp(
    Math.min(want, allowed),
    Math.max(0, v - MOVED_SPEED_STEP),
    v + MOVED_SPEED_STEP,
  );
  let place = prevPlace + speed / TICKS_PER_SECOND;
  // Pushed on by a car behind it in its way, touching and not deep inside (FR-002).
  let pushedNow = false;
  for (let c = 0; c < carCount; c++) {
    const box = cars[c] as SceneBox;
    const hl = (box.length + length) / 2;
    const hw = (box.width + width) / 2;
    if (Math.abs(offset - box.offset) >= hw - 1e-6 || box.place > place) continue;
    const along = hl - (place - box.place);
    if (along > 0 && along < PUSH_DEPTH) {
      // Never more than FR-006's metre a tick: a push that would jump further closes over the next ticks.
      place = Math.min(box.place + hl + PUSH_CLEAR, prevPlace + MOVED_ALONG_STEP);
      speed = Math.max(speed, box.speed);
      state.pushed[i] = 1;
      pushedNow = true;
    }
  }
  if (state.broken === null) {
    const step = place - prevPlace;
    if (step > MOVED_ALONG_STEP + 1e-9) state.broken = `k ${k}: ${t.ids[i]} along ${step}`;
    else if (step < -1e-9) state.broken = `k ${k}: ${t.ids[i]} reverses`;
    else if (Math.abs(offset - prevOffset) > MOVED_ACROSS_STEP + 1e-9)
      state.broken = `k ${k}: ${t.ids[i]} across ${offset - prevOffset}`;
    else if (!pushedNow && Math.abs(speed - v) > MOVED_SPEED_STEP + 1e-9)
      state.broken = `k ${k}: ${t.ids[i]} speed ${speed - v}`;
  }
  state.braking[i] = speed < v - 1e-9 ? 1 : 0;
  state.v[i] = speed;
  state.d[i] = place - r;
  state.nextPlace[i] = place;
  state.nextOffset[i] = offset;
  state.nextSpeed[i] = speed;
  state.done[i] = 1;
}

/** True when a moved vehicle already placed on this tick is ahead of vehicle i in its lane, near. */
function followsMoved(
  state: TrafficState,
  i: number,
  prevPlace: number,
  prevOffset: number,
  v0: number,
): boolean {
  const t = state.traffic;
  for (let q = 0; q < state.movedCount; q++) {
    const j = state.order[q] as number;
    if (j === i || state.done[j] !== 1) continue;
    const p = state.nextPlace[j] as number;
    if (Number.isNaN(p)) continue;
    const hl = ((t.lengths[j] as number) + (t.lengths[i] as number)) / 2;
    const hw = ((t.widths[j] as number) + (t.widths[i] as number)) / 2;
    const gap = p - prevPlace;
    if (
      Math.abs(prevOffset - (state.nextOffset[j] as number)) < hw + 0.05 &&
      gap > 0 &&
      gap < hl + Math.max(0, v0 - (state.nextSpeed[j] as number)) * LOOK + 4
    )
      return true;
  }
  return false;
}

/**
 * True when vehicle i's step across to `offset` (from `was`) would reach deeper into another
 * vehicle, as placed on this tick or as drawn on the last.
 */
function acrossBlocked(
  state: TrafficState,
  i: number,
  place: number,
  offset: number,
  was: number,
  length: number,
  width: number,
): boolean {
  const t = state.traffic;
  for (let j = 0; j < t.count; j++) {
    if (j === i) continue;
    const l = t.lengths[j] as number;
    const w = t.widths[j] as number;
    for (let pass = 0; pass < 2; pass++) {
      let p: number;
      let o: number;
      if (pass === 0) {
        if (state.done[j] !== 1) continue;
        p = state.nextPlace[j] as number;
        o = state.nextOffset[j] as number;
      } else {
        p = state.boxPlace[j] as number;
        o = state.boxOffset[j] as number;
      }
      if (Number.isNaN(p) || Math.abs(p - place) > 8) continue;
      const depth = overlapDepth(place, offset, length, width, p, o, l, w);
      if (depth > 0.02 && depth > overlapDepth(place, was, length, width, p, o, l, w)) return true;
    }
  }
  return false;
}

/** A vehicle the scene moved, as the snapshot and the drawing read it. */
export interface MovedVehicle {
  readonly id: number;
  readonly index: number;
  /** Metres ahead (+) or behind (−) its rule place, and off its rule offset, now and a tick before. */
  readonly d: number;
  readonly a: number;
  readonly previousD: number;
  readonly previousA: number;
  readonly speed: number;
  readonly kind: MoveKind;
  readonly braking: boolean;
}

/** The vehicles the scene moved so far, in the order they were first moved. */
export function movedVehicles(state: TrafficState): MovedVehicle[] {
  const list: MovedVehicle[] = [];
  for (let q = 0; q < state.movedCount; q++) {
    const i = state.order[q] as number;
    list.push({
      id: state.traffic.ids[i] as number,
      index: i,
      d: state.d[i] as number,
      a: state.a[i] as number,
      previousD: state.previousD[i] as number,
      previousA: state.previousA[i] as number,
      speed: state.v[i] as number,
      kind: KINDS[(state.kind[i] as number) - 1] as MoveKind,
      braking: state.braking[i] === 1,
    });
  }
  return list;
}
