import { describe, expect, it } from 'vitest';
import { autopilotCommand } from '../../src/core/autopilot';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { trafficBetween } from '../../src/core/traffic';
import { dayStretches, snowCover, stretchTicks, weatherAt } from '../../src/core/weather';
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

  it('US4-1 of spec 018: one seed and one list of commands give one race through the whole weather', () => {
    const seed = 21;
    const path = createRoadPath(seed);
    const otherPath = createRoadPath(seed);
    const middle = stretchTicks(dayStretches(seed, 1).snow, 1).startTick;
    const command = (tick: number): InputCommand => ({
      steer: tick % 40 < 10 ? (tick % 80 < 40 ? 15 : -15) : 0,
      brake: tick % 700 < 40,
    });
    let a = createRace(seed);
    let b = createRace(seed);
    for (let tick = 1; tick <= 10_800; tick++) {
      a = stepRace(a, command(tick), path);
      b = stepRace(b, command(tick), otherPath);
      // Halfway through the snow's ramp the other page gets the race as data (an away car).
      if (tick === middle) {
        expect(snowCover(b.weather, tick)).toBe(0.5);
        b = JSON.parse(JSON.stringify(b)) as RaceState;
      }
      if (JSON.stringify(a.car) !== JSON.stringify(b.car)) expect.fail(`tick ${tick}`);
    }
    expect(b).toEqual(a);
  });

  it('a car with no input ends its race by the next sunrise after its state is sent', () => {
    // Seed 1: seed 5's car is busted by the police (spec 026) before its sunrise, and so is seed
    // 3's since spec 048.
    const seed = 1;
    const path = createRoadPath(seed);
    let race = createRace(seed);
    for (let i = 0; i < 400; i++) race = stepRace(race, NONE, path);
    while (race.result === null && race.tick < 2 * 10_800 + 1) race = stepRace(race, NONE, path);
    expect(race.result).not.toBeNull();
    expect(race.result?.endTick).toBe(10_800);
  });
});
