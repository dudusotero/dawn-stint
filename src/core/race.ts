/**
 * The race: the seed, the ticks advanced, the car and the last input command, as plain data.
 * Each tick consumes one input command; the road comes from the seed alone.
 */
import { STEER_MAX, createCar, stepCar, type CarState } from './car';
import type { RoadPath } from './road-path';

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
  lastCommand: InputCommand;
}

/** The command with its steering rounded to an integer within ±`STEER_MAX`. */
export function normalizeCommand(command: InputCommand): InputCommand {
  const raw = Number.isFinite(command.steer) ? command.steer : 0;
  const rounded = raw < 0 ? -Math.round(-raw) : Math.round(raw);
  const steer = Math.min(STEER_MAX, Math.max(-STEER_MAX, rounded));
  return { steer: steer === 0 ? 0 : steer, brake: command.brake === true };
}

export function createRace(seed: number): RaceState {
  return { seed, tick: 0, car: createCar(), lastCommand: { steer: 0, brake: false } };
}

/**
 * One tick. Pure as a function of the seed: `path` must come from `createRoadPath(state.seed)`;
 * the only change a step may make to it is the lazy extension of its segments.
 */
export function stepRace(state: RaceState, command: InputCommand, path: RoadPath): RaceState {
  const next = normalizeCommand(command);
  return {
    seed: state.seed,
    tick: state.tick + 1,
    car: stepCar(state.car, next, state.lastCommand.steer, path),
    lastCommand: next,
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
