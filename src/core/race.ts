/**
 * The race: the seed, the ticks advanced, the car, the last input command, the traffic's plan, the
 * crash state, the count of overtakes, the day with its target and, once it has ended, the result,
 * as plain data. Each tick consumes one input command; the road and the traffic come from the seed
 * alone, and the day turns at every sunrise of the day clock (spec 007).
 */
import { STEER_MAX, TOP_SPEED, createCar, stepCar, type CarState } from './car';
import { resolveContact } from './contact';
import {
  applyCrash,
  createCrashState,
  hasControl,
  isProtected,
  type CrashRecord,
  type CrashState,
} from './crash';
import { DAY_TICKS } from './day-clock';
import { TARGET_STEP, countDay, dayTarget, startDay, type DayState, type RaceResult } from './days';
import { DAY_DISTANCE } from './difficulty';
import { COUNT_WINDOW, createOvertakes, updateOvertakes, type OvertakeState } from './overtakes';
import { headingAt, type RoadPath } from './road-path';
import { trafficBetween, trafficPlan, type TrafficPlan } from './traffic';
import { weatherAt, weatherPlan, type WeatherPlan } from './weather';

export { STEER_MAX };

/** One tick of player input. */
export interface InputCommand {
  /** Integer from −15 to 15; positive steers right, negative left. */
  steer: number;
  brake: boolean;
}

export interface RaceState {
  seed: number;
  tick: number;
  car: CarState;
  /** The command as given, also while a crash ignores it. */
  lastCommand: InputCommand;
  /** Null for a drive with no traffic (the title screen's). */
  traffic: TrafficPlan | null;
  /** The snow and fog stretches' plan (spec 009); null for a drive with no weather (the title's). */
  weather: WeatherPlan | null;
  crash: CrashState;
  overtakes: OvertakeState;
  /** The day and its target; null for a race with no target that never ends (the title drive's). */
  day: DayState | null;
  /** Null while the race runs; set on the sunrise that ends it, after which nothing changes. */
  result: RaceResult | null;
}

/** Metres around the car searched for contact: the longest half-lengths plus a tick's travel. */
export const CONTACT_WINDOW = 12;

const NEUTRAL: InputCommand = Object.freeze({ steer: 0, brake: false });

/** The command with its steering rounded to an integer within ±`STEER_MAX`. */
export function normalizeCommand(command: InputCommand): InputCommand {
  const raw = Number.isFinite(command.steer) ? command.steer : 0;
  const rounded = raw < 0 ? -Math.round(-raw) : Math.round(raw);
  const steer = Math.min(STEER_MAX, Math.max(-STEER_MAX, rounded));
  return { steer: steer === 0 ? 0 : steer, brake: command.brake === true };
}

export interface RaceOptions {
  /** False for a drive on an empty road. */
  traffic?: boolean;
  /** Day 1's target (`DAY_ONE_TARGET` by default); false for a race with no target that never ends. */
  target?: number | false;
  /** False for a drive with no snow or fog (the title drive's). */
  weather?: boolean;
  /**
   * Debug only (`?day`, spec 011 FR-007): the race starts at the sunrise of this day (1 to 20), at
   * the pace's place and tick, at top speed in the middle lane along the road, with the days before
   * counted as completed; `target` is then this day's target. Needs `path` for the road's heading.
   */
  startDay?: number;
  /** The race's road (`createRoadPath(seed)`), read only with `startDay` above 1. */
  path?: RoadPath;
}

/**
 * The race's first day: day 1 with `target` (60 by default), or with a later start day that day
 * with `target` as its own (its rules' target by default); day 1's target is set back so
 * `dayTarget` gives it and the days after it add 15 up to 150.
 */
function firstDay(first: number, target: number | undefined): DayState {
  const own = target ?? dayTarget(first);
  return startDay(first, own - TARGET_STEP * (first - 1));
}

export function createRace(seed: number, options: RaceOptions = {}): RaceState {
  const first = options.startDay ?? 1;
  const tick = (first - 1) * DAY_TICKS;
  let car = createCar();
  if (first > 1 && options.path) {
    const distance = (first - 1) * DAY_DISTANCE;
    car = { ...car, distance, speed: TOP_SPEED, heading: headingAt(options.path, distance) };
  }
  const traffic = options.traffic === false ? null : trafficPlan(seed);
  const near =
    traffic === null
      ? []
      : trafficBetween(traffic, tick, car.distance - COUNT_WINDOW, car.distance + COUNT_WINDOW);
  return {
    seed,
    tick,
    car,
    lastCommand: { steer: 0, brake: false },
    traffic,
    weather: options.weather === false ? null : weatherPlan(seed),
    crash: createCrashState(),
    overtakes: createOvertakes(near, car),
    day: options.target === false ? null : firstDay(first, options.target),
    result: null,
  };
}

/**
 * One tick. Pure as a function of the seed: `path` must come from `createRoadPath(state.seed)`;
 * the only change a step may make to it is the lazy extension of its segments.
 */
export function stepRace(state: RaceState, command: InputCommand, path: RoadPath): RaceState {
  // An ended race no longer advances (spec 007 FR-002).
  if (state.result !== null) return state;
  const next = normalizeCommand(command);
  const tick = state.tick + 1;
  // While a crash takes control away the car gets the neutral command; the steering handed on as
  // the previous tick's is 0 for a tick that had no control.
  const effective = hasControl(state.crash, tick) ? next : NEUTRAL;
  const previousSteer = hasControl(state.crash, state.tick) ? state.lastCommand.steer : 0;
  // The snow of the tick being stepped changes the steering (spec 009 FR-002).
  const snow = weatherAt(state.weather, tick) === 'snow';
  const stepped = stepCar(state.car, effective, previousSteer, path, snow);
  let car = stepped;
  let { crash, overtakes } = state;

  const plan = state.traffic;
  if (plan !== null) {
    const d = car.distance;
    const now = trafficBetween(plan, tick, d - CONTACT_WINDOW, d + CONTACT_WINDOW);
    const before = trafficBetween(plan, state.tick, d - CONTACT_WINDOW - 1, d + CONTACT_WINDOW + 1);
    const contact = resolveContact(state.car, car, before, now, path);
    car = contact.car;
    if (contact.touched !== null && !isProtected(crash, tick)) {
      const crashed = applyCrash(crash, car, tick, contact.touched.id, path);
      // Carried by a faster vehicle, the car moves on at the vehicle's speed.
      const speed =
        contact.kind === 'ahead'
          ? Math.max(crashed.car.speed, contact.touched.speed)
          : crashed.car.speed;
      car = { ...crashed.car, speed };
      const last = crashed.crash.last as CrashRecord;
      crash = {
        ...crashed.crash,
        last: { ...last, speedBefore: stepped.speed, speedAfter: speed },
      };
    }
    const near = trafficBetween(
      plan,
      tick,
      car.distance - COUNT_WINDOW,
      car.distance + COUNT_WINDOW,
    );
    overtakes = updateOvertakes(overtakes, near, car);
  }

  // The day's count from this tick's passes, then the turn of the day at sunrise: the overtakes
  // counted on the sunrise tick count for the day that ends (spec 007 research R2, R3).
  let day = state.day;
  let result: RaceResult | null = null;
  if (day !== null) {
    day = countDay(
      day,
      overtakes.passes - state.overtakes.passes,
      overtakes.passedBy - state.overtakes.passedBy,
    );
    if (tick % DAY_TICKS === 0) {
      if (day.met) {
        day = startDay(day.number + 1, day.firstTarget);
      } else {
        result = {
          days: day.number - 1,
          distance: car.distance,
          overtakes: overtakes.count,
          endTick: tick,
        };
      }
    }
  }

  return {
    seed: state.seed,
    tick,
    car,
    lastCommand: next,
    traffic: plan,
    weather: state.weather,
    crash,
    overtakes,
    day,
    result,
  };
}

/** The state after applying each command in turn, one tick each. */
export function advanceRace(
  state: RaceState,
  commands: readonly InputCommand[],
  path: RoadPath,
): RaceState {
  let current = state;
  for (const command of commands) current = stepRace(current, command, path);
  return current;
}
