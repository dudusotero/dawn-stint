import { describe, expect, it } from 'vitest';
import { autopilotCommand } from '../../src/core/autopilot';
import { STEER_MAX, TOP_SPEED, createCar, type CarState } from '../../src/core/car';
import { stepRace, createRace } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';

describe('autopilot', () => {
  it('steers by an integer within ±15 and never brakes, also far off the centre', () => {
    const path = createRoadPath(4);
    let race = createRace(4);
    const cars: CarState[] = [];
    for (let tick = 0; tick < 3000; tick += 1) {
      race = stepRace(race, autopilotCommand(race.car, path), path);
      cars.push(race.car);
    }
    for (const offset of [-8, -3, 3, 8]) {
      for (const heading of [-0.5, 0, 0.5]) {
        cars.push({ ...createCar(), speed: TOP_SPEED / 4, offset, heading, distance: 500 });
      }
    }
    for (const car of cars) {
      const command = autopilotCommand(car, path);
      expect(Number.isInteger(command.steer)).toBe(true);
      expect(Math.abs(command.steer)).toBeLessThanOrEqual(STEER_MAX);
      expect(command.brake).toBe(false);
    }
    expect(cars.some((car) => Math.abs(autopilotCommand(car, path).steer) === STEER_MAX)).toBe(
      true,
    );
  });

  it('does nothing while the car is at rest', () => {
    const path = createRoadPath(1);
    expect(autopilotCommand(createCar(), path)).toEqual({ steer: 0, brake: false });
    expect(autopilotCommand({ ...createCar(), offset: 5, heading: 0.3 }, path)).toEqual({
      steer: 0,
      brake: false,
    });
  });

  it('gives the same command for the same car and road', () => {
    const car: CarState = { ...createCar(), speed: 30, offset: 1.5, heading: 0.05, distance: 900 };
    expect(autopilotCommand(car, createRoadPath(9))).toEqual(
      autopilotCommand({ ...car }, createRoadPath(9)),
    );
  });
});
