import { describe, expect, it } from 'vitest';
import { STEER_MAX, TICKS_PER_SECOND } from '../../src/core/car';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { createTitleDrive, stepTitleDrive, type TitleDrive } from '../../src/core/title-drive';

/** None, right, brake with left, left, none in turn, 120 ticks each: 840 ticks. */
function commands(): InputCommand[] {
  const phases: InputCommand[] = [
    { steer: 0, brake: false },
    { steer: STEER_MAX, brake: false },
    { steer: -STEER_MAX, brake: true },
    { steer: -STEER_MAX, brake: false },
    { steer: 7, brake: false },
    { steer: 0, brake: true },
    { steer: 0, brake: false },
  ];
  return Array.from({ length: 840 }, (_, i) => phases[Math.floor(i / 120)] as InputCommand);
}

function runRace(seed: number): RaceState[] {
  const path = createRoadPath(seed);
  let race = createRace(seed);
  return commands().map((command) => (race = stepRace(race, command, path)));
}

function runTitle(seed: number, ticks: number, each?: (drive: TitleDrive) => void): TitleDrive {
  let drive = createTitleDrive(seed);
  for (let i = 0; i < ticks; i += 1) {
    drive = stepTitleDrive(drive);
    each?.(drive);
  }
  return drive;
}

describe('title drive', () => {
  it('leaves the race after it unchanged, tick for tick (SC-006)', () => {
    const seed = 7;
    const alone = runRace(seed);
    runTitle(seed, 10000);
    const after = runRace(seed);
    expect(after).toHaveLength(840);
    after.forEach((state, i) => expect(state).toEqual(alone[i]));
  });

  it('stays on the road and keeps going over 3 minutes for seeds 1 to 5', () => {
    for (let seed = 1; seed <= 5; seed += 1) {
      let distance = 0;
      runTitle(seed, 3 * 60 * TICKS_PER_SECOND, ({ race }) => {
        expect(race.car.surface).toBe('road');
        expect(race.car.distance).toBeGreaterThan(distance);
        distance = race.car.distance;
      });
      expect(distance).toBeGreaterThan(5000);
    }
  });

  it('holds at most 10 road segments after an hour', () => {
    const drive = runTitle(1, 216000);
    expect(drive.race.tick).toBe(216000);
    expect(drive.path.segments.length).toBeLessThanOrEqual(10);
  });
});
