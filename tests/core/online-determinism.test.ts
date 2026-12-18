import { describe, expect, it } from 'vitest';
import { autopilotCommand } from '../../src/core/autopilot';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { trafficBetween } from '../../src/core/traffic';
import { weatherAt } from '../../src/core/weather';
import { NONE } from './race-helpers';

/** The determinism online play stands on (spec 013 SC-001, design FR-080, FR-081). */
describe('online determinism', () => {
  it('a race state as plain data and back steps exactly as the original (an away car)', () => {
    const seed = 3;
    const path = createRoadPath(seed);
    let race = createRace(seed);
    // Drive a while with the autopilot, so the state has a crash, overtakes and a day under way.
    for (let i = 0; i < 1500; i++) race = stepRace(race, autopilotCommand(race.car, path), path);
    const copy = JSON.parse(JSON.stringify(race)) as RaceState;
    expect(copy).toEqual(race);
    // Another page steps the copy on its own road object of the same seed.
    const otherPath = createRoadPath(seed);
    let a = race;
    let b = copy;
    for (let i = 0; i < 3600; i++) {
      a = stepRace(a, NONE, path);
      b = stepRace(b, NONE, otherPath);
    }
    expect(b).toEqual(a);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('two races of one seed have the same traffic and weather at the same ticks', () => {
    const a = createRace(77);
    const b = createRace(77);
    for (const tick of [0, 600, 5400, 10_799, 10_800, 25_000]) {
      expect(trafficBetween(b.traffic!, tick, 0, 2000)).toEqual(
        trafficBetween(a.traffic!, tick, 0, 2000),
      );
      expect(weatherAt(b.weather, tick)).toBe(weatherAt(a.weather, tick));
    }
  });

  it('a car with no input ends its race by the next sunrise after its state is sent', () => {
    const seed = 5;
    const path = createRoadPath(seed);
    let race = createRace(seed);
    for (let i = 0; i < 400; i++) race = stepRace(race, NONE, path);
    while (race.result === null && race.tick < 2 * 10_800 + 1) race = stepRace(race, NONE, path);
    expect(race.result).not.toBeNull();
    expect(race.result?.endTick).toBe(10_800);
  });
});
