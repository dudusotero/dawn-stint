import { autopilotCommand } from '../../src/core/autopilot';
import { footprintsOverlap } from '../../src/core/contact';
import { createOvertakes, COUNT_WINDOW } from '../../src/core/overtakes';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath, headingAt, type RoadPath } from '../../src/core/road-path';
import { trafficBetween, type TrafficPlan, type Vehicle } from '../../src/core/traffic';

export const NONE: InputCommand = { steer: 0, brake: false };

export function planOf(race: RaceState): TrafficPlan {
  if (race.traffic === null) throw new Error('no traffic');
  return race.traffic;
}

/** The vehicles within `reach` metres of the car's centre. */
export function near(race: RaceState, reach = 12): Vehicle[] {
  const d = race.car.distance;
  return trafficBetween(planOf(race), race.tick, d - reach, d + reach);
}

/** True when the car overlaps a vehicle still in its race (spec 028: not one that started a pursuit). */
export function overlapsAny(race: RaceState): boolean {
  return near(race).some(
    (v) => !race.police.outOfRace.includes(v.id) && footprintsOverlap(race.car, v),
  );
}

/** A race driven by the autopilot (which holds the middle lane) until its first crash. */
export function driveToCrash(
  seed: number,
  limit = 3000,
): { race: RaceState; before: RaceState; path: RoadPath } {
  const path = createRoadPath(seed);
  let race = createRace(seed);
  let before = race;
  for (let i = 0; i < limit && race.crash.last === null; i++) {
    before = race;
    race = stepRace(race, autopilotCommand(race.car, path), path);
    if (overlapsAny(race)) throw new Error(`overlap at tick ${race.tick}`);
  }
  if (race.crash.last === null) throw new Error('no crash');
  return { race, before, path };
}

/**
 * A race at `tick` with the car placed by hand (on the road's heading there) and the count rebuilt
 * from the vehicles around it, for contact cases that are slow to reach by driving.
 */
export function placedRace(
  seed: number,
  tick: number,
  car: { distance: number; offset: number; speed: number },
): { race: RaceState; path: RoadPath } {
  const path = createRoadPath(seed);
  const start = createRace(seed);
  const placed = {
    ...car,
    heading: headingAt(path, car.distance),
    surface: 'road' as const,
    slideTo: null,
  };
  const around = trafficBetween(
    planOf(start),
    tick,
    car.distance - COUNT_WINDOW,
    car.distance + COUNT_WINDOW,
  );
  return {
    race: { ...start, tick, car: placed, overtakes: createOvertakes(around, placed) },
    path,
  };
}

/** The first vehicle of a lane (and kind, if given) at least `from` metres along at `tick`. */
export function findVehicle(
  plan: TrafficPlan,
  tick: number,
  lane: 0 | 1 | 2,
  from: number,
  kind?: Vehicle['kind'],
): Vehicle {
  const found = trafficBetween(plan, tick, from, from + 2000).find(
    (v) => v.lane === lane && (kind === undefined || v.kind === kind),
  );
  if (found === undefined) throw new Error('no vehicle');
  return found;
}
