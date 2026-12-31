/**
 * The arrest scene (spec 028 FR-005, research R7; spec 030): loop ticks after a busting crash in
 * which the player's car rolls to a stop on its shoulder and the pursuer stops behind it, its bar
 * flashing, before the result. A scene with the pursuer already behind is spec 028's, 180 ticks; a
 * scene with it beside or ahead lets the car roll on past it (spec 030 FR-002), stopping by scene
 * tick 240, and lasts 60 ticks more than that stop. The plan is made once, at scene tick 0. Spec 054:
 * the drawn traffic reacts to both cars (`arrest-traffic.ts`), and the plan also picks the shoulder
 * and how long the car holds its lane, searched with the traffic so that no vehicle is drawn through
 * either car. Pure, no Three.js; presentation only: the race state stays the busting tick's, and
 * nothing here is read by a rule or sent.
 */
import { ACCELERATION, TICKS_PER_SECOND } from '../core/car';
import {
  CLEAR,
  FOOTPRINT,
  MAX_ACROSS_STEP,
  MAX_SPEED_STEP,
  SHOULDER,
  movePursuer,
  overlapsCar,
  type CarPlace,
  type PursuerState,
} from './pursuer';
import {
  CAR_BOX,
  OVER_DEPTH,
  createTrafficState,
  deepestOverlap,
  resetTraffic,
  setCars,
  stepTraffic,
  trafficBlocks,
  type SceneTraffic,
  type TrafficState,
} from './arrest-traffic';

export { sceneDriveShare, sceneSirenShare } from '../audio/race-mix';

/** Spec 028's scene: its length and the tick the car stops. */
export const SCENE_TICKS = 180;
export const SCENE_STOP = 120;
/** The latest stop of a scene that rolls on (spec 030 FR-002), and the ticks after the stop. */
export const LATEST_STOP = 240;
export const AFTER_STOP = 60;
/** The caption's fade in: from `stop − 60` over 30 ticks (spec 030 FR-004). */
export const CAPTION_BEFORE = 60;
export const CAPTION_FADE = 30;
/** The pursuer's stop behind the car's centre (6 to 8 m), and the shoulder's centre line. */
export const ARREST_GAP = 7;
export const SHOULDER_OFFSET = 6.5;
/** The result screen's fade in over the scene's last picture, ms of real time. */
export const RESULT_FADE_MS = 300;
/** The car's speed changes per tick at most (spec 030 FR-002): its own acceleration, the fastest slowing. */
export const CAR_RISE_STEP = ACCELERATION / TICKS_PER_SECOND;
export const CAR_FALL_STEP = 40 / SCENE_STOP;

/** How fast the pursuer closes on its stop: m/s per metre of error. */
const GAP_GAIN = 2;
/** The rise a rolling car plans first, m/s per tick (6 m/s²), before its own acceleration. */
const GENTLE_RISE = 0.1;
/** What the pursuer's offset may be off the car's at the end (spec 030 FR-001). */
const END_OFFSET = 0.3;
/** Spec 054's search: the car's waits in its lane, and spec 030's stops, on a grid of 12 ticks. */
export const WAIT_STEP = 12;
export const LATEST_WAIT = 120;
export const STOP_STEP = 12;

/** The scene's plan, fixed at scene tick 0 (spec 030, "Planned at the bust"). */
export interface ArrestPlan {
  /** True for spec 028's scene, tick for tick (spec 030 FR-003). */
  readonly today: boolean;
  /** The scene tick the car stops: 120 to 240. */
  readonly stop: number;
  /** The scene's last tick: `stop + 60`. */
  readonly length: number;
  /** The rolling car's speed bump: m/s added per tick up to the middle of the roll, then taken back. */
  readonly rise: number;
  /** Spec 028's pursuer: the car's speed falling evenly to its stop with the pursuer behind. */
  readonly linear: boolean;
  /** The shoulder (spec 054 FR-005): 1 left, −1 right; the own one is the side of the car's centre. */
  readonly side: 1 | -1;
  /** Scene ticks the car holds its offset before crossing to the shoulder: 0, 12 … 120. */
  readonly wait: number;
}

export interface ArrestState extends ArrestPlan {
  readonly bustTick: number;
  /** Loop ticks after the bust, 0 to `length`. */
  k: number;
  skipped: boolean;
  /** Its last tick reached, or skipped. */
  over: boolean;
  /** The car at the bust. */
  readonly from: CarPlace;
  /** The car as drawn now and at the tick before. */
  car: { place: number; offset: number; speed: number };
  previousCar: { place: number; offset: number; speed: number };
  /** The pursuer, stepped in stage `arrest`; null when none was drawn at the bust. */
  pursuer: PursuerState | null;
  /** The camera's aim point along the road: forward only. */
  aim: number;
  /** The drawn traffic and what the scene did to it (spec 054); null on a drive with no traffic. */
  traffic: TrafficState | null;
}

type Fit = (place: number, offset: number) => number;
const same: Fit = (_place, offset) => offset;

const smoothstep = (x: number) => x * x * (3 - 2 * x);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/**
 * The car the scene starts from: its place and offset at the busting tick, rolling on at its speed
 * before the crash (`speedBefore`), so the drawn car never stops dead in front of a pursuer that
 * cannot brake as hard as a crash does; a car hit from behind on that tick rolls on at the speed the
 * crash gave it when that is higher (spec 054 FR-002), away from the vehicle that hit it.
 */
export function bustCar(race: {
  readonly tick: number;
  readonly car: { readonly distance: number; readonly offset: number; readonly speed: number };
  readonly crash: {
    readonly last: {
      readonly tick: number;
      readonly speedBefore: number;
      readonly speedAfter: number;
    } | null;
  };
}): CarPlace {
  const last = race.crash.last;
  const speed =
    last !== null && last.tick === race.tick
      ? Math.max(last.speedBefore, last.speedAfter)
      : race.car.speed;
  return { distance: race.car.distance, offset: race.car.offset, speed };
}

/** The side of the car's centre at the bust: 1 left, −1 right (right at exactly 0). */
export const ownSide = (car: CarPlace): 1 | -1 => (car.offset > 0 ? 1 : -1);

const TODAY: ArrestPlan = {
  today: true,
  linear: true,
  stop: SCENE_STOP,
  length: SCENE_TICKS,
  rise: 0,
  side: -1,
  wait: 0,
};

/** The ticks a smoothstep cross of `delta` metres needs at 0.2 m a tick at most. */
const crossTicks = (delta: number) => Math.ceil((1.5 * Math.abs(delta)) / MAX_ACROSS_STEP - 1e-9);

/** The earliest stop of a plan with this shoulder and wait: its cross never over 0.2 m a tick. */
const firstStop = (car: CarPlace, side: 1 | -1, wait: number) =>
  Math.max(SCENE_STOP, wait + crossTicks(SHOULDER_OFFSET * side - car.offset));

/**
 * Spec 028's scene for a car busted at `speed`: stopping by 120 up to 40 m/s, later above it (a car
 * on the nitro, spec 033), so its speed never falls by more than `CAR_FALL_STEP` a tick; with spec
 * 054's shoulder and wait, later still if the cross needs it.
 */
function todayAt(car: CarPlace, side: 1 | -1, wait: number): ArrestPlan {
  const base = Math.max(SCENE_STOP, Math.ceil(car.speed / CAR_FALL_STEP - 1e-9));
  const stop = Math.max(base, firstStop(car, side, wait));
  const today = side === ownSide(car) && wait === 0 && stop === base;
  return { ...TODAY, today, side, wait, stop, length: stop + AFTER_STOP };
}

function sceneOf(
  bustTick: number,
  car: CarPlace,
  pursuer: PursuerState | null,
  plan: ArrestPlan,
  traffic: TrafficState | null = null,
): ArrestState {
  const at = { place: car.distance, offset: car.offset, speed: car.speed };
  return {
    ...plan,
    bustTick,
    k: 0,
    skipped: false,
    over: false,
    from: { distance: car.distance, offset: car.offset, speed: car.speed },
    car: { ...at },
    previousCar: { ...at },
    pursuer,
    aim: car.distance,
    traffic,
  };
}

const copyPursuer = (p: PursuerState): PursuerState => ({ ...p, previous: { ...p.previous } });

/** True when the scene's last tick shows FR-001's end (with no narrow-screen easing). */
function endsBehind(scene: ArrestState): boolean {
  const p = scene.pursuer;
  if (p === null) return true;
  const gap = scene.car.place - p.place;
  return (
    p.speed === 0 &&
    scene.car.speed === 0 &&
    gap >= 6 &&
    gap <= 8 &&
    Math.abs(p.offset - scene.car.offset) <= END_OFFSET &&
    Math.abs(Math.abs(scene.car.offset) - SHOULDER_OFFSET) < 1e-6
  );
}

/** The scene with `plan` run to its end on copies, from the bust, without the traffic. */
function tryPlan(car: CarPlace, pursuer: PursuerState, plan: ArrestPlan): boolean {
  if (plan.stop > LATEST_STOP) return false;
  const scene = sceneOf(0, car, copyPursuer(pursuer), plan);
  while (!scene.over) stepArrest(scene);
  return endsBehind(scene);
}

/** Metres the pursuer rolls braking as hard as it may from `speed`. */
function brakeRoll(speed: number): number {
  let roll = 0;
  for (let v = speed - MAX_SPEED_STEP; v > 0; v -= MAX_SPEED_STEP) roll += v / TICKS_PER_SECOND;
  return roll;
}

/** The sum of `min(j, stop − j)` for j from 1 to `stop`: the rise's share of the roll. */
const riseTicks = (stop: number) => Math.floor((stop * stop) / 4);

/**
 * Spec 030's plan for a shoulder and a wait, from the car and the pursuer at the bust (spec 030
 * FR-002, FR-003): spec 028's when the pursuer is wholly behind and that scene ends with it 6 to 8 m
 * behind; else the earliest stop on the grid from 120 to 240 at which a car rolling on far enough to
 * stop 7 m ahead of the pursuer's own hardest stop (its speed falling evenly and a bump added) ends
 * that way, the gentle bump tried first.
 */
function planFor(
  car: CarPlace,
  pursuer: PursuerState | null,
  side: 1 | -1,
  wait: number,
): ArrestPlan {
  const today = todayAt(car, side, wait);
  if (pursuer === null) return today;
  if (car.distance - pursuer.place >= FOOTPRINT.length && tryPlan(car, pursuer, today))
    return today;
  const need = pursuer.place + brakeRoll(pursuer.speed) + ARREST_GAP - car.distance;
  let fallback: ArrestPlan | null = null;
  for (const most of [GENTLE_RISE, CAR_RISE_STEP]) {
    for (let stop = firstStop(car, side, wait); stop <= LATEST_STOP; stop += STOP_STEP) {
      const even = (car.speed * (stop - 1)) / 2 / TICKS_PER_SECOND;
      const rise = Math.max(0, ((need - even) * TICKS_PER_SECOND) / riseTicks(stop));
      if (rise > most || car.speed / stop + rise > CAR_FALL_STEP) continue;
      if (rise - car.speed / stop > CAR_RISE_STEP) continue;
      const plan = {
        today: false,
        linear: false,
        side,
        wait,
        stop,
        length: stop + AFTER_STOP,
        rise,
      };
      fallback ??= plan;
      if (tryPlan(car, pursuer, plan)) return plan;
    }
  }
  return (
    fallback ?? {
      today: false,
      linear: false,
      side,
      wait,
      stop: LATEST_STOP,
      length: LATEST_STOP + AFTER_STOP,
      rise: 0,
    }
  );
}

/** A candidate run with the traffic: whether it ends behind, and its ticks over 0.25 m. */
export interface PlanRun {
  readonly plan: ArrestPlan;
  readonly ends: boolean;
  /** Scene ticks with a vehicle over 0.25 m into either car, frame 0 included, and after it. */
  readonly over: number;
  readonly overAfterFirst: number;
  /** True when the run stopped early, its ticks over reaching the bound. */
  readonly cut: boolean;
}

/** The scene with `plan` run with the traffic on copies, measured; stopped once `bound` ticks are over. */
export function runPlan(
  car: CarPlace,
  pursuer: PursuerState | null,
  plan: ArrestPlan,
  traffic: TrafficState,
  bound = Infinity,
): PlanRun {
  resetTraffic(traffic);
  const scene = sceneOf(0, car, pursuer && copyPursuer(pursuer), plan, traffic);
  const p = scene.pursuer;
  setCars(traffic, scene.car, p, FOOTPRINT);
  let over = deepestOverlap(traffic) > OVER_DEPTH ? 1 : 0;
  let overAfterFirst = 0;
  while (!scene.over) {
    if (over >= bound) return { plan, ends: false, over, overAfterFirst, cut: true };
    stepArrest(scene);
    if (deepestOverlap(traffic) > OVER_DEPTH) {
      over += 1;
      overAfterFirst += 1;
    }
  }
  return { plan, ends: endsBehind(scene), over, overAfterFirst, cut: false };
}

/**
 * The scene's plan (spec 054 FR-005): spec 030's plan for each wait (0, 12 … 120) and shoulder
 * (the own one first), each run ahead with the traffic reacting; the first with no tick over 0.25 m
 * after frame 0 that ends as spec 030 FR-001 sets wins, else the one that ends so with the fewest
 * ticks over (the earlier on a tie). A run stops once its ticks over reach the best so far, since it
 * can no longer win. With no traffic, spec 030's plan on the own shoulder.
 */
export function planArrest(
  car: CarPlace,
  pursuer: PursuerState | null,
  traffic: TrafficState | null = null,
): ArrestPlan {
  const own = ownSide(car);
  if (traffic === null) return planFor(car, pursuer, own, 0);
  let best: PlanRun | null = null;
  for (let wait = 0; wait <= LATEST_WAIT; wait += WAIT_STEP) {
    for (const side of [own, -own as 1 | -1]) {
      const plan = planFor(car, pursuer, side, wait);
      const bound = best !== null && best.ends ? best.over : Infinity;
      const run = runPlan(car, pursuer, plan, traffic, bound);
      if (run.cut) continue;
      if (run.ends && run.overAfterFirst === 0) return plan;
      if (
        best === null ||
        (run.ends && !best.ends) ||
        (run.ends === best.ends && run.over < best.over)
      )
        best = run;
    }
  }
  return (best as PlanRun).plan;
}

/**
 * The scene on its tick 0, from the car at the bust, the pursuer as last stepped (if any) and the
 * scene's traffic read at the bust (spec 054; none on a drive with no traffic).
 */
export function startArrest(
  bustTick: number,
  car: CarPlace,
  pursuer: PursuerState | null,
  traffic: SceneTraffic | null = null,
): ArrestState {
  if (pursuer !== null) pursuer.stage = 'arrest';
  const state = traffic === null ? null : createTrafficState(traffic);
  const plan = planArrest(car, pursuer, state);
  if (state !== null) resetTraffic(state);
  const scene = sceneOf(bustTick, car, pursuer, plan, state);
  if (state !== null) setCars(state, scene.car, pursuer, FOOTPRINT);
  return scene;
}

/** The car's speed on scene tick `k`: evenly down to 0 by `stop`, plus the rolling car's bump. */
export function sceneSpeed(
  from: number,
  k: number,
  plan: Pick<ArrestPlan, 'stop' | 'rise'> = TODAY,
): number {
  if (plan.rise === 0) return from * Math.max(0, 1 - k / plan.stop);
  if (k >= plan.stop) return 0;
  return Math.max(0, from * (1 - k / plan.stop) + plan.rise * Math.min(k, plan.stop - k));
}

/** The car's offset on scene tick `k`: held to `wait`, then eased to the shoulder by `stop`. */
export function sceneOffset(
  state: Pick<ArrestState, 'from' | 'side'> & Partial<Pick<ArrestPlan, 'stop' | 'wait'>>,
  k: number,
): number {
  const target = SHOULDER_OFFSET * state.side;
  const stop = state.stop ?? SCENE_STOP;
  const wait = state.wait ?? 0;
  const u = clamp((k - wait) / (stop - wait), 0, 1);
  return state.from.offset + (target - state.from.offset) * smoothstep(u);
}

/** The caption's opacity on scene tick `k`: 0 before `stop − 60`, 1 from `stop − 30`. */
export function captionOpacity(k: number, stop = SCENE_STOP): number {
  return Math.max(0, Math.min(1, (k - (stop - CAPTION_BEFORE)) / CAPTION_FADE));
}

/** Metres the car still rolls after scene tick `k`. */
function rollAfter(state: ArrestState, k: number): number {
  if (state.linear) return (state.car.speed * (state.stop - k)) / TICKS_PER_SECOND / 2;
  let roll = 0;
  for (let j = k + 1; j < state.stop; j++) roll += sceneSpeed(state.from.speed, j, state);
  return roll / TICKS_PER_SECOND;
}

/**
 * The rolling car's offset this tick: toward its eased place, never into the pursuer or a drawn
 * vehicle (spec 054 FR-003: it waits for its way).
 */
function rollingOffset(state: ArrestState, place: number): number {
  const now = state.car.offset;
  const offset = now + clamp(sceneOffset(state, state.k) - now, -MAX_ACROSS_STEP, MAX_ACROSS_STEP);
  const t = state.traffic;
  if (
    t !== null &&
    offset !== now &&
    trafficBlocks(t, place, offset, CAR_BOX.length, CAR_BOX.width)
  )
    return now;
  const p = state.pursuer;
  if (p === null || offset === now) return offset;
  const blocked = overlapsCar(p.place, p.offset, { distance: place, offset, speed: 0 });
  return blocked ? now : offset;
}

/** The pursuer's offset while not yet wholly behind: held, or aside from the car's path. */
function waitingOffset(state: ArrestState, p: PursuerState): number {
  const car = state.car;
  if (Math.abs(p.offset - car.offset) >= FOOTPRINT.width + CLEAR) return p.offset;
  // In the car's path: aside, away from the car's shoulder.
  const aside = clamp(car.offset - state.side * (FOOTPRINT.width + 0.3), -SHOULDER, SHOULDER);
  return (aside - p.offset) * state.side < 0 ? aside : p.offset;
}

/**
 * One loop tick of the scene. `fit` is the narrow screen's easing of the pursuer's offset at a
 * place (spec 026 `pursuerOffset`). Rewrites `state` in place; nothing after its last tick or a skip.
 */
export function stepArrest(state: ArrestState, fit: Fit = same): void {
  if (state.over) return;
  state.k += 1;
  const k = state.k;
  const previous = state.previousCar;
  previous.place = state.car.place;
  previous.offset = state.car.offset;
  previous.speed = state.car.speed;
  const speed = sceneSpeed(state.from.speed, k, state);
  state.car.speed = speed;
  const place = state.car.place + speed / TICKS_PER_SECOND;
  state.car.offset = state.linear ? sceneOffset(state, k) : rollingOffset(state, place);
  state.car.place = place;
  state.aim = Math.max(state.aim, state.car.place);
  const pursuer = state.pursuer;
  if (pursuer !== null) {
    const car = { distance: state.car.place, offset: state.car.offset, speed };
    const gap = car.distance - pursuer.place;
    let wanted: number;
    let offset = fit(pursuer.place, car.offset);
    if (gap < FOOTPRINT.length) {
      // Not yet behind the car: stop and let it roll by, aside from its path when in it.
      wanted = 0;
      if (!state.linear) {
        offset = waitingOffset(state, pursuer);
        // It waits for its way across too (spec 054 FR-003).
        const step = clamp(offset - pursuer.offset, -MAX_ACROSS_STEP, MAX_ACROSS_STEP);
        const t = state.traffic;
        const moved = pursuer.offset + step;
        if (t !== null && step !== 0)
          if (trafficBlocks(t, pursuer.place, moved, FOOTPRINT.length, FOOTPRINT.width))
            offset = pursuer.offset;
      }
    } else if (state.linear && k >= state.stop) {
      wanted = 0;
    } else {
      // Close on the stop while braking in time to stand there when the car does.
      // The room left to the stop: the gap's excess plus what the car still rolls before it stops.
      const room = Math.max(0, gap - ARREST_GAP + rollAfter(state, k));
      const brakeable = Math.sqrt(2 * MAX_SPEED_STEP * TICKS_PER_SECOND * room);
      wanted = Math.min(speed + GAP_GAIN * (gap - ARREST_GAP), brakeable);
    }
    movePursuer(pursuer, car, state.bustTick + k, wanted, offset);
  }
  // The traffic reacts to both cars as they now stand (spec 054 FR-002 to FR-004).
  const traffic = state.traffic;
  if (traffic !== null) {
    setCars(traffic, state.car, pursuer, FOOTPRINT);
    stepTraffic(traffic, k, state.side);
  }
  if (k >= state.length) state.over = true;
}

/** Ends the scene at once, as if its last tick were reached (spec 028 FR-006). */
export function skipArrest(state: ArrestState): void {
  if (state.over) return;
  state.skipped = true;
  state.over = true;
}
