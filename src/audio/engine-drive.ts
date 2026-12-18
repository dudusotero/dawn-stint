/**
 * The engine's gear, revs and load (spec 020 FR-001 to FR-003), stepped once per race tick from the
 * car's speed before and after it, beside the race: no rule reads them. Pure, with no clock and no
 * Web Audio. What tells one engine from another is the one block of data `EngineCharacter`.
 */
import { ENGINES, type EngineKey } from '../assets/manifest';
import { TICKS_PER_SECOND } from '../core/car';

export interface EngineCharacter {
  /** Revs per minute at rest. */
  readonly idle: number;
  /** Revs per minute for each m/s of speed, per gear. */
  readonly gears: readonly number[];
  /** The speeds (m/s) above which gear 1, 2, 3 change up, and below which gear 2, 3, 4 change down. */
  readonly changeUp: readonly number[];
  readonly changeDown: readonly number[];
  readonly seed: number;
  /** When each cylinder fires, as a share of the four-stroke cycle (two turns), and how strongly. */
  readonly fire: readonly number[];
  readonly gain: readonly number[];
  /** The exhaust pipes: length in milliseconds and how much comes back. */
  readonly pipes: readonly (readonly [ms: number, feedback: number])[];
  /** The resonances: frequency in Hz, Q and gain. */
  readonly form: readonly (readonly [hz: number, q: number, gain: number])[];
  readonly hiss: number;
  /** How hard the sound saturates. */
  readonly drive: number;
  /** The cut-off (Hz) that opens with the load and the revs. */
  readonly bright: number;
}

/** Sample A of issue #83, the owner's choice: an ordinary four-cylinder road car. */
export const ENGINE_A: EngineCharacter = {
  idle: 850,
  gears: [440, 245, 160, 98],
  changeUp: [12, 22, 33],
  changeDown: [8, 18, 29],
  seed: 3,
  fire: [0.25, 0.5, 0.75, 1],
  gain: [1, 0.93, 1.04, 0.96],
  pipes: [
    [5.3, 0.45],
    [8.9, 0.3],
  ],
  form: [
    [140, 1.2, 1],
    [420, 2, 0.7],
    [1100, 2, 0.25],
  ],
  hiss: 0.35,
  drive: 1.3,
  bright: 2800,
};

/** Sample B of issue #83: a big, deep V8, whose two sides fire unevenly. */
export const ENGINE_B: EngineCharacter = {
  idle: 700,
  gears: [390, 215, 140, 84],
  changeUp: ENGINE_A.changeUp,
  changeDown: ENGINE_A.changeDown,
  seed: 5,
  fire: [0.125, 0.235, 0.375, 0.51, 0.625, 0.735, 0.875, 1],
  gain: [1, 0.7, 1.05, 0.82, 0.95, 0.72, 1.1, 0.8],
  pipes: [
    [7.1, 0.5],
    [11.7, 0.35],
  ],
  form: [
    [85, 1.1, 1.3],
    [240, 1.8, 0.8],
    [700, 2, 0.3],
  ],
  hiss: 0.3,
  drive: 1.5,
  bright: 2300,
};

/** Sample C of issue #83: a sporty six-cylinder, higher and smoother. */
export const ENGINE_C: EngineCharacter = {
  idle: 950,
  gears: [520, 290, 190, 124],
  changeUp: ENGINE_A.changeUp,
  changeDown: ENGINE_A.changeDown,
  seed: 9,
  fire: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1],
  gain: [1, 0.97, 1.03, 0.96, 1.02, 0.98],
  pipes: [
    [3.4, 0.5],
    [5.9, 0.35],
  ],
  form: [
    [210, 1.4, 0.9],
    [650, 2.2, 0.8],
    [1700, 2.5, 0.35],
  ],
  hiss: 0.28,
  drive: 1.5,
  bright: 2800,
};

/** The characters the asset manifest's `engine.*` keys name (spec 022 FR-006). */
const CHARACTERS = { A: ENGINE_A, B: ENGINE_B, C: ENGINE_C } as const;

export const characterOf = (key: EngineKey): EngineCharacter => CHARACTERS[ENGINES[key].character];

/** The loads of FR-002. */
export const LOAD = { rising: 1, steady: 0.5, falling: 0.1, rest: 0.22, change: 0.12 } as const;
/** How long a change up lets go of the load. */
const CHANGE_TICKS = Math.floor(0.14 * TICKS_PER_SECOND);
/** In first gear the revs aim at least at the idle's times this while speeding up. */
const LAUNCH_REVS = 2.1;
/** The share of the way to the aim covered in a tick, for time constants of 0.07 and 0.045 s. */
const REVS_STEP = 1 - Math.exp(-1 / (0.07 * TICKS_PER_SECOND));
const LOAD_STEP = 1 - Math.exp(-1 / (0.045 * TICKS_PER_SECOND));

export interface EngineState {
  /** 1 to the number of gears. */
  readonly gear: number;
  readonly revs: number;
  readonly load: number;
  /** Ticks left of a change up, with the load let go. */
  readonly changing: number;
}

/** The revs the engine aims at, at a steady `speed` in `gear`. */
export function revsAt(engine: EngineCharacter, gear: number, speed: number): number {
  return Math.max(engine.idle, speed * engine.gears[gear - 1]!);
}

/** An engine with no earlier ticks to go by: the highest gear that fits `speed`, settled in it. */
export function settledEngine(engine: EngineCharacter, speed: number): EngineState {
  let gear = engine.gears.length;
  while (gear > 1 && speed < engine.changeDown[gear - 2]!) gear--;
  const load = speed > 0 ? LOAD.steady : LOAD.rest;
  return { gear, revs: revsAt(engine, gear, speed), load, changing: 0 };
}

/** One tick of the engine, the car's speed going from `before` to `after`. */
export function stepEngine(
  engine: EngineCharacter,
  state: EngineState,
  before: number,
  after: number,
): EngineState {
  let { gear, changing } = state;
  if (changing > 0) changing--;
  if (gear < engine.gears.length && after > engine.changeUp[gear - 1]!) {
    gear++;
    changing = CHANGE_TICKS;
  } else if (gear > 1 && after < engine.changeDown[gear - 2]!) {
    gear--;
  }
  const rising = after > before;
  let aim = revsAt(engine, gear, after);
  if (rising && gear === 1) aim = Math.max(aim, engine.idle * LAUNCH_REVS);
  let load: number = after > 0 ? LOAD.steady : LOAD.rest;
  if (rising) load = changing > 0 ? LOAD.change : LOAD.rising;
  else if (after < before) load = LOAD.falling;
  return {
    gear,
    revs: state.revs + (aim - state.revs) * REVS_STEP,
    load: state.load + (load - state.load) * LOAD_STEP,
    changing,
  };
}
