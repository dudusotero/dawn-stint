/**
 * The race: the seed, the ticks advanced, the car, the last input command, the traffic's plan, the
 * crash state, the count of overtakes, the day with its target and, once it has ended, the result,
 * as plain data. Each tick consumes one input command; the road and the traffic come from the seed
 * alone, and the day turns at every sunrise of the day clock (spec 007).
 */
import { STEER_MAX, TOP_SPEED, createCar, stepCar, type CarState } from './car';
import { chainStep } from './close-chain';
import {
  chargeClose,
  closeStep,
  createClose,
  type CloseState,
  type FoundPass,
} from './close-passes';
import { resolveContact } from './contact';
import { ROLL_SPEED, inCount } from './count';
import {
  applyCrash,
  createCrashState,
  hasControl,
  isProtected,
  type CrashRecord,
  type CrashState,
} from './crash';
import { DAY_TICKS } from './day-clock';
import {
  DAY_ONE_TARGET,
  countDay,
  nextDay,
  dayTarget,
  resultNow,
  startDay,
  type DayState,
  type RaceResult,
} from './days';
import { DAY_DISTANCE } from './difficulty';
import { COUNT_WINDOW, createOvertakes, updateOvertakes, type OvertakeState } from './overtakes';
import {
  afterCrash,
  bustsAt,
  createPoliceState,
  officersBetween,
  passTraps,
  touchesOfficer,
  trapVehicle,
  trapsBetween,
  withoutOutOfRace,
  type PoliceState,
} from './police';
import {
  collectCanisters,
  createNitro,
  endNitro,
  nitroUnderWay,
  pressNitro,
  type NitroState,
} from './nitro';
import { IDLE_OUT_TICKS, createIdle, isCommand, stepIdle, type IdleState } from './idle';
import { headingAt, type RoadPath } from './road-path';
import { trafficBetween, trafficPlan, type TrafficPlan } from './traffic';
import { snowCover, weatherPlan, type WeatherPlan } from './weather';

export { STEER_MAX };

/** One tick of player input. */
export interface InputCommand {
  /** Integer from −15 to 15; positive steers right, negative left. */
  steer: number;
  brake: boolean;
  /** A fresh press of the nitro's control on this tick (spec 033 FR-002); absent means none. */
  nitro?: boolean;
  /**
   * A steering, brake or nitro control held on this tick (spec 047 FR-002), also when it gives
   * steer 0. Read for an online race's idle count only; `normalizeCommand` drops it, so it never
   * reaches `lastCommand` or any state.
   */
  held?: boolean;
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
  /** Null while the race runs; set on the tick that ends it, after which nothing changes. */
  result: RaceResult | null;
  /** The police pursuit and the speed traps' fines (spec 026). */
  police: PoliceState;
  /** The nitros kept and the current or last one (spec 033); null for a race with no target. */
  nitro: NitroState | null;
  /** The close passes' marks and open stretches (spec 039); null where the nitro is null. */
  close: CloseState | null;
  /**
   * The idle count and the mark of an online race (spec 047 FR-002); the key is absent in every
   * other race (a race alone, the race of the day, the title drive), so their states stay as before.
   */
  idle?: IdleState;
}

/** Metres around the car searched for contact: the longest half-lengths plus a tick's travel. */
export const CONTACT_WINDOW = 12;

const NEUTRAL: InputCommand = Object.freeze({ steer: 0, brake: false });

/** The command with its steering rounded to an integer within ±`STEER_MAX`. */
export function normalizeCommand(command: InputCommand): InputCommand {
  const raw = Number.isFinite(command.steer) ? command.steer : 0;
  const rounded = raw < 0 ? -Math.round(-raw) : Math.round(raw);
  const steer = Math.min(STEER_MAX, Math.max(-STEER_MAX, rounded));
  return {
    steer: steer === 0 ? 0 : steer,
    brake: command.brake === true,
    ...(command.nitro === true && { nitro: true }),
  };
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
  /** Debug only (`?close`, spec 039): the marks lit at the start, 0 to 4. */
  closeMarks?: number;
  /** True for an online race only: the idle count, the mark and the idle end (spec 047). */
  idle?: boolean;
}

/**
 * The race's first day: day 1 with `target` (40 by default), or with a later start day that day
 * with `target` as its own (its rules' target by default); day 1's target is set back by the
 * table's difference, so `dayTarget` gives it and the days after it shift with it (spec 049 FR-005).
 */
function firstDay(first: number, target: number | undefined): DayState {
  const own = target ?? dayTarget(first);
  return startDay(first, own - (dayTarget(first) - DAY_ONE_TARGET));
}

export function createRace(seed: number, options: RaceOptions = {}): RaceState {
  const first = options.startDay ?? 1;
  const tick = (first - 1) * DAY_TICKS;
  let car = createCar();
  // The rolling start (spec 049 FR-001): a race from tick 0 with a target starts at 150 km/h.
  if (first === 1 && options.target !== false) car = { ...car, speed: ROLL_SPEED };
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
    police: createPoliceState(),
    nitro: options.target === false ? null : createNitro(),
    close: options.target === false ? null : createClose(options.closeMarks ?? 0),
    ...(options.idle === true && { idle: createIdle(first) }),
  };
}

/**
 * One tick. Pure as a function of the seed: `path` must come from `createRoadPath(state.seed)`;
 * the only change a step may make to it is the lazy extension of its segments.
 */
export function stepRace(state: RaceState, command: InputCommand, path: RoadPath): RaceState {
  // An ended race no longer advances (spec 007 FR-002).
  if (state.result !== null) return state;
  const after = stepBody(state, command, path);
  const idle = state.idle;
  if (idle === undefined) return after;
  // The idle count and the mark (spec 047 FR-002), from the command as given (a key held through a
  // crash counts) and the day after the tick's sunrise turn.
  // The count of the rolling start keeps it at 0 (spec 049 FR-006).
  const nextIdle = stepIdle(
    idle,
    isCommand(command),
    after.day?.number ?? idle.mark.day,
    after.car.distance,
    inCount(state.day, after.tick),
  );
  if (nextIdle.count >= IDLE_OUT_TICKS && after.result === null) {
    return {
      ...after,
      idle: nextIdle,
      result: resultNow(after, 'stopped'),
      nitro: after.nitro && endNitro(after.nitro, after.tick),
    };
  }
  return { ...after, idle: nextIdle };
}

/** One tick of the race's rules, without the online idle count. */
function stepBody(state: RaceState, command: InputCommand, path: RoadPath): RaceState {
  const next = normalizeCommand(command);
  const tick = state.tick + 1;
  // While a crash takes control away the car gets the neutral command; the steering handed on as
  // the previous tick's is 0 for a tick that had no control.
  const effective = hasControl(state.crash, tick) ? next : NEUTRAL;
  const previousSteer = hasControl(state.crash, state.tick) ? state.lastCommand.steer : 0;
  // The snow's cover at the tick being stepped changes the steering (spec 018 FR-002).
  const cover = snowCover(state.weather, tick);
  // The nitro (spec 033 FR-001, FR-002): a press with control uses one, the brake ends one under
  // way, and the car steps with the boost of the nitro under way on this tick.
  // During the rolling start's count the road's cap is 150 km/h and a nitro press does nothing
  // (spec 049 FR-001).
  const counting = inCount(state.day, tick);
  let nitro = state.nitro;
  if (nitro !== null && effective.nitro === true && !counting) nitro = pressNitro(nitro, tick);
  if (nitro !== null && effective.brake) nitro = endNitro(nitro, tick);
  const boost = nitroUnderWay(nitro, tick);
  const stepped = stepCar(
    state.car,
    effective,
    previousSteer,
    path,
    cover,
    boost,
    counting ? ROLL_SPEED : TOP_SPEED,
  );
  let car = stepped;
  let { crash, overtakes, police, close } = state;
  let found: readonly FoundPass[] = [];
  // A crash outside protection on this tick ends the close-pass chain (spec 052 FR-001).
  let crashedNow = false;
  let day = state.day;

  const plan = state.traffic;
  // Hitting a trap's officer busts the player (spec 031 FR-006): the stepped car, before any push,
  // outside the protection of the crash state before this tick; the race ends on this tick, before
  // its contact, its count, its fine and its sunrise. The officer is never solid.
  if (plan !== null && day !== null && !isProtected(crash, tick)) {
    const d = stepped.distance;
    const hit = officersBetween(state.seed, d - CONTACT_WINDOW, d + CONTACT_WINDOW).find(
      (officer) => touchesOfficer(stepped, officer),
    );
    if (hit !== undefined) {
      const ended = { tick, day, car: stepped, overtakes };
      return {
        ...state,
        tick,
        car: stepped,
        lastCommand: next,
        police: { ...police, officerHit: hit.roadDay },
        result: resultNow(ended, 'busted'),
        nitro: nitro && endNitro(nitro, tick),
      };
    }
  }
  if (plan !== null) {
    const d = car.distance;
    // The vehicles that started a pursuit before this tick are out of the contact (spec 028 FR-001).
    const now = withoutOutOfRace(
      police,
      trafficBetween(plan, tick, d - CONTACT_WINDOW, d + CONTACT_WINDOW),
    );
    const before = withoutOutOfRace(
      police,
      trafficBetween(plan, state.tick, d - CONTACT_WINDOW - 1, d + CONTACT_WINDOW + 1),
    );
    // The speed traps' parked police cars are solid (spec 026 FR-005): for the contact only, never
    // part of the traffic, the count or the status.
    const traps = withoutOutOfRace(
      police,
      trapsBetween(state.seed, d - CONTACT_WINDOW - 1, d + CONTACT_WINDOW + 1).map(trapVehicle),
    );
    const contact = resolveContact(
      state.car,
      car,
      traps.length === 0 ? before : [...before, ...traps],
      traps.length === 0 ? now : [...now, ...traps],
      path,
    );
    car = contact.car;
    if (contact.touched !== null && !isProtected(crash, tick)) {
      crashedNow = true;
      const crashed = applyCrash(crash, car, tick, contact.touched.id, path);
      // Carried by a faster vehicle, the car moves on at the vehicle's speed.
      const speed =
        contact.kind === 'ahead'
          ? Math.max(crashed.car.speed, contact.touched.speed)
          : crashed.car.speed;
      car = { ...crashed.car, speed };
      if (nitro !== null) nitro = endNitro(nitro, tick);
      const last = crashed.crash.last as CrashRecord;
      crash = {
        ...crashed.crash,
        last: { ...last, speedBefore: stepped.speed, speedAfter: speed },
      };
      // A crash during a pursuit busts the player: the race ends on this tick, before its count
      // and its sunrise (spec 026 FR-002).
      if (bustsAt(police, tick) && day !== null) {
        const ended = { tick, day, car, overtakes };
        return {
          ...state,
          tick,
          car,
          lastCommand: next,
          crash,
          result: resultNow(ended, 'busted'),
          nitro,
        };
      }
      police = afterCrash(police, contact.touched, tick);
    }
    // From the hit tick on, the hit vehicle is out of the count (spec 028 FR-001).
    const near = withoutOutOfRace(
      police,
      trafficBetween(plan, tick, car.distance - COUNT_WINDOW, car.distance + COUNT_WINDOW),
    );
    // The close passes beside the count (spec 039 FR-001), charged after the radar's line below.
    if (close !== null) {
      const step = closeStep(close.open, overtakes.sides, near, stepped, car);
      if (step.open.length > 0 || close.open.length > 0) close = { ...close, open: step.open };
      found = step.found;
    }
    overtakes = updateOvertakes(overtakes, near, car);
  }
  // The canisters the car's footprint swept over this tick, up to the place after the push.
  if (nitro !== null) nitro = collectCanisters(nitro, state.seed, state.car, car);

  // The day's count from this tick's passes, then the speed traps' stretches and lines, then the turn of the day
  // at sunrise: the overtakes counted on the sunrise tick count for the day that ends (spec 007
  // research R2, R3; spec 026 research R2).
  let result: RaceResult | null = null;
  if (day !== null) {
    day = countDay(
      day,
      overtakes.passes - state.overtakes.passes,
      overtakes.passedBy - state.overtakes.passedBy,
    );
    if (plan !== null) {
      // The controlled stretch and its line, after the tick's canister pickup (spec 036 FR-002).
      const passed = passTraps(
        police,
        day,
        nitro,
        state.seed,
        state.car.distance,
        car.distance,
        car.speed,
        tick,
      );
      police = passed.police;
      day = passed.day as DayState;
      nitro = passed.nitro;
    }
    // The tick's close passes, after the canister and the radar, each checking the room (FR-002).
    if (found.length > 0 && close !== null && nitro !== null) {
      const charged = chargeClose(close, nitro, found, tick);
      close = charged.close;
      nitro = charged.nitro;
    }
    // The chain after the tick's close passes: the end by time, the links, then the crash (spec 052).
    if (close !== null) close = chainStep(close, found, tick, crashedNow);
    if (tick % DAY_TICKS === 0) {
      if (day.met) {
        day = nextDay(day);
      } else {
        result = resultNow({ tick, day, car, overtakes });
        if (nitro !== null) nitro = endNitro(nitro, tick);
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
    police,
    nitro,
    close,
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
