import { describe, expect, it } from 'vitest';
import { STEER_MAX, TOP_SPEED } from '../../src/core/car';
import { footprintsOverlap } from '../../src/core/contact';
import {
  CONTROL_LOSS_TICKS,
  CRASH_SPEED_SHARE,
  PROTECTION_TICKS,
  applyCrash,
  createCrashState,
  hasControl,
  isProtected,
} from '../../src/core/crash';
import { relationOf } from '../../src/core/overtakes';
import { stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { trafficBetween, trafficPlan } from '../../src/core/traffic';
import { NONE, driveToCrash, near, overlapsAny, planOf } from './race-helpers';

describe('the crash state', () => {
  it('takes control for ticks t + 1 to t + 30 and protects until t + 60', () => {
    const path = createRoadPath(1);
    const car = {
      distance: 100,
      offset: 0,
      speed: 40,
      heading: 0.05,
      surface: 'road' as const,
      slideTo: null,
    };
    const { crash, car: after } = applyCrash(createCrashState(), car, 500, 4, path);
    expect(after.speed).toBe(CRASH_SPEED_SHARE * TOP_SPEED);
    expect(crash.last).toEqual({
      tick: 500,
      speedBefore: 40,
      speedAfter: 12,
      vehicleId: 4,
      controlUntil: 530,
      protectedUntil: 560,
    });
    expect(hasControl(crash, 500)).toBe(true);
    for (let t = 501; t <= 530; t++) expect(hasControl(crash, t)).toBe(false);
    expect(hasControl(crash, 531)).toBe(true);
    expect(isProtected(crash, 559)).toBe(true);
    expect(isProtected(crash, 560)).toBe(false);
    expect(CONTROL_LOSS_TICKS).toBe(30);
    expect(PROTECTION_TICKS).toBe(60);
  });

  it('never raises a slower car', () => {
    const path = createRoadPath(1);
    const car = {
      distance: 0,
      offset: 0,
      speed: 5,
      heading: 0,
      surface: 'road' as const,
      slideTo: null,
    };
    expect(applyCrash(createCrashState(), car, 1, 1, path).car.speed).toBe(5);
  });
});

describe('running into the vehicle ahead (US2 scenario 1, SC-003)', () => {
  for (const seed of [1, 2, 3]) {
    it(`slows, takes control for 30 ticks and keeps the car behind (seed ${seed})`, () => {
      const { race, before, path } = driveToCrash(seed);
      const last = race.crash.last;
      if (last === null) throw new Error('no crash');
      // The middle lane's always-filled slot 1.
      expect(last.vehicleId).toBe(4);
      expect(last.tick).toBe(race.tick);
      expect(last.speedBefore).toBeGreaterThan(12);
      expect(race.car.speed).toBeLessThanOrEqual(12);
      expect(last.speedAfter).toBe(race.car.speed);
      expect(race.overtakes.count).toBe(before.overtakes.count);
      const vehicle = near(race).find((v) => v.id === 4);
      if (vehicle === undefined) throw new Error('vehicle gone');
      expect(relationOf(vehicle, race.car)).not.toBe('behind');
      expect(footprintsOverlap(race.car, vehicle)).toBe(false);

      // Steering and brake have no effect for 30 ticks.
      let held: RaceState = race;
      let free: RaceState = race;
      for (let i = 1; i <= CONTROL_LOSS_TICKS; i++) {
        held = stepRace(held, { steer: STEER_MAX * (i % 2 === 0 ? 1 : -1), brake: true }, path);
        free = stepRace(free, NONE, path);
        expect(held.car).toEqual(free.car);
        expect(held.lastCommand.brake).toBe(true);
        expect(overlapsAny(held)).toBe(false);
      }
      const after = stepRace(held, { steer: STEER_MAX, brake: true }, path);
      expect(after.car.speed).toBeLessThan(stepRace(free, NONE, path).car.speed);

      // The traffic is that of a race with no player at all.
      const plan = trafficPlan(seed);
      expect(trafficBetween(planOf(held), held.tick, 0, 2000)).toEqual(
        trafficBetween(plan, held.tick, 0, 2000),
      );
      expect(held.overtakes.count).toBe(before.overtakes.count);
    });
  }

  it('costs nothing for a second contact within 60 ticks', () => {
    const { race, path } = driveToCrash(1);
    const last = race.crash.last;
    if (last === null) throw new Error('no crash');
    let state = race;
    for (let i = 0; i < 10; i++) state = stepRace(state, NONE, path);
    const vehicle = near(state, 40).find((v) => v.id === last.vehicleId);
    if (vehicle === undefined) throw new Error('vehicle gone');
    // Put the car at top speed right behind the vehicle again.
    const reach = (vehicle.length + 3.83) / 2;
    state = { ...state, car: { ...state.car, distance: vehicle.place - reach - 0.05, speed: 40 } };
    const next = stepRace(state, NONE, path);
    expect(next.crash).toEqual(state.crash);
    expect(next.car.speed).toBeGreaterThan(30);
    expect(overlapsAny(next)).toBe(false);
  });
});
