/**
 * The race: the seed, the ticks advanced, the car, the last input command, the traffic's plan, the
 * crash state and the count of overtakes, as plain data. Each tick consumes one input command; the
 * road and the traffic come from the seed alone.
 */
import { STEER_MAX, createCar, stepCar, type CarState } from './car';
import { resolveContact } from './contact';
import {
  applyCrash,
  createCrashState,
  hasControl,
  isProtected,
  type CrashRecord,
  type CrashState,
} from './crash';
import { COUNT_WINDOW, createOvertakes, updateOvertakes, type OvertakeState } from './overtakes';
import type { RoadPath } from './road-path';
import { trafficBetween, trafficPlan, type TrafficPlan } from './traffic';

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
  crash: CrashState;
  overtakes: OvertakeState;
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
}

export function createRace(seed: number, options: RaceOptions = {}): RaceState {
  const car = createCar();
  const traffic = options.traffic === false ? null : trafficPlan(seed);
  const near =
    traffic === null
      ? []
      : trafficBetween(traffic, 0, car.distance - COUNT_WINDOW, car.distance + COUNT_WINDOW);
  return {
    seed,
    tick: 0,
    car,
    lastCommand: { steer: 0, brake: false },
    traffic,
    crash: createCrashState(),
    overtakes: createOvertakes(near, car),
  };
}

/**
 * One tick. Pure as a function of the seed: `path` must come from `createRoadPath(state.seed)`;
 * the only change a step may make to it is the lazy extension of its segments.
 */
export function stepRace(state: RaceState, command: InputCommand, path: RoadPath): RaceState {
  const next = normalizeCommand(command);
  const tick = state.tick + 1;
  // While a crash takes control away the car gets the neutral command; the steering handed on as
  // the previous tick's is 0 for a tick that had no control.
  const effective = hasControl(state.crash, tick) ? next : NEUTRAL;
  const previousSteer = hasControl(state.crash, state.tick) ? state.lastCommand.steer : 0;
  const stepped = stepCar(state.car, effective, previousSteer, path);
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

  return { seed: state.seed, tick, car, lastCommand: next, traffic: plan, crash, overtakes };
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
