/**
 * The title screen's drive: a race from the seed on its own road, steered by the autopilot, whose
 * road behind the car is dropped every `PRUNE_EVERY` ticks so memory does not grow while the title
 * screen stays open. It never touches the race's road, and it has no traffic, no target and no weather, so
 * it never ends.
 */
import { autopilotCommand } from './autopilot';
import { createRace, stepRace, type RaceState } from './race';
import { createRoadPath, dropRoadBefore, type RoadPath } from './road-path';

export const PRUNE_EVERY = 600;
export const PRUNE_BEHIND = 300;

export interface TitleDrive {
  race: RaceState;
  /** Its own `createRoadPath(seed)`, shared between consecutive drives. */
  path: RoadPath;
}

export function createTitleDrive(seed: number): TitleDrive {
  return {
    race: createRace(seed, { traffic: false, target: false, weather: false }),
    path: createRoadPath(seed),
  };
}

/** One tick of the title drive; prunes the road behind the car every `PRUNE_EVERY` ticks. */
export function stepTitleDrive(drive: TitleDrive): TitleDrive {
  const { path } = drive;
  const race = stepRace(drive.race, autopilotCommand(drive.race.car, path), path);
  if (race.tick % PRUNE_EVERY === 0) dropRoadBefore(path, race.car.distance - PRUNE_BEHIND);
  return { race, path };
}
