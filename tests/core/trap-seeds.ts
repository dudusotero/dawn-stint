/**
 * The seed search of spec 031 (research R10, task T005): drives a race from road day 2's sunrise
 * with one of four scripts and records what happens at its first trap, so the tests' seeds and the
 * quickstart's addresses come from the real core and are pinned by replay tests, never copied.
 *
 * Addresses chosen from seeds 1 to 150 (each pinned by a test that replays it):
 * - officer bust, no key: seed 5, busted at tick 12 999 (13 040 before spec 048) (`tests/core/officer.test.ts`);
 * - fine above the limit, no key: seed 9, fined at 14 926 at 124 km/h on the line, top 153, +2 (15 130 at 200 before spec 048) (`tests/core/traps.test.ts`);
 * - within the limit, `brake` script: seed 3, passed at 17 158 at 101 km/h (`tests/core/traps.test.ts`);
 * - trap-car pursuit with no officer touch, `hold` script (centre at −5.0 m): see `HOLD_SEED`.
 * Run `pnpm vitest run tests/core/trap-search.test.ts` with `TRAP_SEARCH=1` to print the table again.
 */
import { STEER_MAX, turnRate, type CarState } from '../../src/core/car';
import { speedShown, nextTrap, type Trap } from '../../src/core/police';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath, curvatureAt, headingAt, type RoadPath } from '../../src/core/road-path';
import { snowCover, weatherAt } from '../../src/core/weather';

export type TrapScript = 'none' | 'brake' | 'steer' | 'hold';

/** The road-following steering of `autopilot.ts`, aiming at `target` across the road. */
export function keepOffset(car: CarState, path: RoadPath, target: number): number {
  if (car.speed === 0) return 0;
  const angle = car.heading - headingAt(path, car.distance);
  const aim = Math.min(0.07, Math.max(-0.07, -0.05 * (car.offset - target)));
  const rate = car.speed * curvatureAt(path, car.distance) + 3 * (aim - angle);
  const steer = Math.round((-rate / turnRate(car.speed)) * STEER_MAX);
  const clamped = Math.min(STEER_MAX, Math.max(-STEER_MAX, steer));
  return clamped === 0 ? 0 : clamped;
}

/** A script's command for the race now: nothing before the sign of the race's first trap. */
export function scriptCommand(
  script: TrapScript,
  race: RaceState,
  trap: Trap,
  path: RoadPath,
  braking: boolean,
): { command: InputCommand; braking: boolean } {
  const none = { command: { steer: 0, brake: false }, braking: false };
  if (script === 'none' || race.car.distance < trap.signPlace) return none;
  if (script === 'brake') {
    const shown = speedShown(race.car.speed);
    const brake = braking ? shown > 100 : shown > 110;
    return { command: { steer: 0, brake }, braking: brake };
  }
  const target = script === 'steer' ? -6.3 : -5.0;
  return { command: { steer: keepOffset(race.car, path, target), brake: false }, braking: false };
}

export interface TrapRun {
  readonly seed: number;
  readonly script: TrapScript;
  readonly trap: Trap;
  /** The race when it ended or when the trap's pass came (whichever first). */
  readonly race: RaceState;
  readonly officerHit: number | null;
  readonly end: number | null;
  readonly pass: {
    tick: number;
    shown: number;
    fined: boolean;
    added: number;
    met: boolean;
  } | null;
  readonly pursuitStart: number | null;
  readonly pursuitVehicle: number | null;
  readonly cover: number;
  readonly weather: string;
}

/**
 * Drives `seed` from road day `startDay` (2 by default) with `script` until its first trap is passed
 * or the race ends, and `after` ticks more.
 */
export function runTrap(seed: number, script: TrapScript, after = 0, startDay = 2): TrapRun {
  const path = createRoadPath(seed);
  let race = createRace(seed, { startDay, path });
  const trap = nextTrap(seed, race.car.distance);
  let braking = false;
  let pass: TrapRun['pass'] = null;
  let left = after;
  for (let i = 0; i < 20_000 && race.result === null; i++) {
    const step = scriptCommand(script, race, trap, path, braking);
    braking = step.braking;
    const before = race;
    race = stepRace(race, step.command, path);
    if (pass === null && race.police.lastPass !== before.police.lastPass) {
      const fine = race.police.lastFine;
      const fined = fine !== null && fine.tick === race.tick;
      pass = {
        tick: race.tick,
        shown: race.police.lastPass?.shown ?? 0,
        fined,
        added: fined ? fine.added : 0,
        met: before.day?.met ?? false,
      };
    }
    if (pass !== null && left-- <= 0) break;
  }
  return {
    seed,
    script,
    trap,
    race,
    officerHit: race.police.officerHit,
    end: race.result?.endTick ?? null,
    pass,
    pursuitStart: race.police.pursuit?.start ?? null,
    pursuitVehicle: race.police.pursuit?.vehicleId ?? null,
    cover: snowCover(race.weather, race.tick),
    weather: weatherAt(race.weather, race.tick),
  };
}
