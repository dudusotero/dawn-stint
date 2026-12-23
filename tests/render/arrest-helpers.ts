/**
 * Races driven to their first bust with the pursuer stepped as `src/loop.ts` steps it (spec 030's
 * sweep), and the arrest scene stepped through with FR-001's and FR-002's checks.
 */
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath, curvatureAt } from '../../src/core/road-path';
import { bustCar, startArrest, stepArrest, type ArrestState } from '../../src/render/arrest';
import {
  MAX_ACROSS_STEP,
  MAX_ALONG_STEP,
  MAX_SPEED_STEP,
  SHOULDER,
  officerPursuer,
  overlapsCar,
  startPursuer,
  stepPursuer,
  type PursuerState,
} from '../../src/render/pursuer';
import { hitVehicle } from './pursuer-helpers';

/** A driving script: the command `since` ticks after the latest hit (null before any hit). */
export type Script = (since: number | null) => InputCommand;

const NONE: InputCommand = { steer: 0, brake: false };
const BRAKE: InputCommand = { steer: 0, brake: true };
const held =
  (from: number, to: number): Script =>
  (since) =>
    since !== null && since >= from && since < to ? BRAKE : NONE;
const steered =
  (steer: number): Script =>
  (since) =>
    since === null ? NONE : { steer: since < 40 ? steer : 0, brake: true };

/** The Context's nine scripts, applied from the tick after each hit. */
export const SCRIPTS: Readonly<Record<string, Script>> = {
  none: () => NONE,
  brake15: held(0, 15),
  brake30: held(0, 30),
  brake45: held(0, 45),
  brake90: held(0, 90),
  brake30to150: held(30, 150),
  brakeToBust: held(0, Infinity),
  brakeLeft: steered(-8),
  brakeRight: steered(8),
};

const carOf = (race: RaceState) => ({
  distance: race.car.distance,
  offset: race.car.offset,
  speed: race.car.speed,
});

/** The race at its first bust within one race day, and the pursuer as the loop stepped it. */
export function toBust(
  seed: number,
  script: Script,
  day = 1,
): { race: RaceState; pursuer: PursuerState | null } | null {
  const path = createRoadPath(seed);
  let race = createRace(seed, day > 1 ? { path, startDay: day } : { path });
  const last = race.tick + DAY_TICKS;
  let pursuer: PursuerState | null = null;
  while (race.result === null && race.tick < last) {
    const pursuit = race.police.pursuit;
    race = stepRace(race, script(pursuit === null ? null : race.tick - pursuit.start), path);
    if (race.result !== null) break;
    const now = race.police.pursuit;
    if (now !== null && now.start === race.tick) {
      pursuer = startPursuer(hitVehicle(race, now.vehicleId), carOf(race), now);
    } else if (pursuer !== null) {
      stepPursuer(pursuer, {
        tick: race.tick,
        car: carOf(race),
        pursuit: now,
        curvature: curvatureAt(path, pursuer.place),
      });
      if (!pursuer.shown) pursuer = null;
    }
  }
  // A bust by a trap's officer with no pursuit under way: the trap car is the pursuer (spec 031).
  if (race.result?.reason === 'busted') pursuer = officerPursuer(race) ?? pursuer;
  return race.result?.reason === 'busted' ? { race, pursuer } : null;
}

/** The first broken FR-002 limit while the scene runs to its end, or null; the scene at its end. */
export function playScene(
  race: RaceState,
  pursuer: PursuerState | null,
): { scene: ArrestState; broken: string | null } {
  const scene = startArrest(race.tick, bustCar(race), pursuer);
  const reach = Math.max(SHOULDER - 0.5, Math.abs(race.car.offset));
  let broken: string | null = null;
  const fail = (what: string) => (broken ??= `k ${scene.k}: ${what}`);
  while (!scene.over) {
    const car = { ...scene.car };
    const p = pursuer && { place: pursuer.place, offset: pursuer.offset, speed: pursuer.speed };
    stepArrest(scene);
    const c = scene.car;
    if (c.place < car.place || c.place - car.place > MAX_ALONG_STEP + 1e-9) fail('car along');
    if (Math.abs(c.offset - car.offset) > MAX_ACROSS_STEP + 1e-9) fail('car across');
    if (c.speed - car.speed > 0.15 + 1e-9 || car.speed - c.speed > 0.34 + 1e-9) fail('car speed');
    if (Math.abs(c.offset) > reach + 1e-9) fail('car shoulder');
    if (pursuer && p) {
      if (pursuer.place < p.place || pursuer.place - p.place > MAX_ALONG_STEP + 1e-9)
        fail('pursuer along');
      if (Math.abs(pursuer.offset - p.offset) > MAX_ACROSS_STEP + 1e-9) fail('pursuer across');
      if (Math.abs(pursuer.speed - p.speed) > MAX_SPEED_STEP + 1e-9) fail('pursuer speed');
      if (Math.abs(pursuer.offset) > SHOULDER + 1e-9) fail('pursuer shoulder');
      if (
        overlapsCar(pursuer.place, pursuer.offset, {
          distance: c.place,
          offset: c.offset,
          speed: 0,
        })
      )
        fail('overlap');
    }
  }
  return { scene, broken };
}

/** FR-001's end: both stopped, the pursuer 6 to 8 m behind at the car's offset, the car on its shoulder. */
export function endsBehind(scene: ArrestState): boolean {
  const p = scene.pursuer;
  if (p === null) return true;
  const gap = scene.car.place - p.place;
  return (
    p.speed === 0 &&
    scene.car.speed === 0 &&
    gap >= 6 &&
    gap <= 8 &&
    Math.abs(p.offset - scene.car.offset) <= 0.3 &&
    Math.abs(Math.abs(scene.car.offset) - 6.5) < 1e-6
  );
}
