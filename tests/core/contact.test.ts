import { describe, expect, it } from 'vitest';
import { BARRIER_CONTACT, STEER_MAX } from '../../src/core/car';
import { SIDE_BUMP, footprintsOverlap, resolveContact } from '../../src/core/contact';
import { relationOf } from '../../src/core/overtakes';
import { createPoliceState } from '../../src/core/police';
import { autopilotCommand } from '../../src/core/autopilot';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { trafficBetween, trafficPlan, vehicleOffset, type Vehicle } from '../../src/core/traffic';
import { NONE, findVehicle, near, overlapsAny, placedRace, planOf } from './race-helpers';

const CAR_LENGTH = 3.83;
const CAR_WIDTH = 1.95;
const SEED = 5;
const TICK = 2400;

function vehicleNow(race: RaceState, id: number): Vehicle {
  const found = near(race, 60).find((v) => v.id === id);
  if (found === undefined) throw new Error('vehicle gone');
  return found;
}

describe('footprints', () => {
  const v: Vehicle = {
    id: 4,
    kind: 'car',
    lane: 1,
    place: 10,
    offset: 0,
    speed: 23,
    length: 4.2,
    width: 2.1,
    change: null,
  };
  it('overlap strictly, touching is not overlapping', () => {
    const reach = (4.2 + CAR_LENGTH) / 2;
    expect(footprintsOverlap({ distance: 10 - reach + 0.01, offset: 0 }, v)).toBe(true);
    expect(footprintsOverlap({ distance: 10 - reach, offset: 0 }, v)).toBe(false);
    expect(footprintsOverlap({ distance: 10, offset: (2.1 + CAR_WIDTH) / 2 }, v)).toBe(false);
    expect(footprintsOverlap({ distance: 10, offset: 2 }, v)).toBe(true);
  });

  it('leaves the vehicles unchanged', () => {
    const path = createRoadPath(1);
    const before = [{ ...v, place: 9.6 }];
    const now = [v];
    const frozen = JSON.stringify([before, now]);
    const prev = {
      distance: 3,
      offset: 0,
      speed: 40,
      heading: 0,
      surface: 'road' as const,
      slideTo: null,
    };
    const car = { ...prev, distance: 7 };
    const result = resolveContact(prev, car, before, now, path);
    expect(result.kind).toBe('behind');
    expect(result.touched).toEqual(v);
    expect(result.car.distance).toBeCloseTo(10 - (4.2 + CAR_LENGTH) / 2, 9);
    expect(JSON.stringify([before, now])).toBe(frozen);
  });
});

describe('a slow car reached from behind (US2 scenario 3)', () => {
  it('is carried just ahead at the vehicle speed with no overlap and the count unchanged', () => {
    const plan = trafficPlan(SEED);
    const vehicle = findVehicle(plan, TICK, 1, 1500);
    const reach = (vehicle.length + CAR_LENGTH) / 2;
    const placed = placedRace(SEED, TICK, {
      distance: vehicle.place + reach + 0.3,
      offset: vehicleOffset(vehicle),
      speed: 4,
    });
    const { path } = placed;
    let { race } = placed;
    const count = race.overtakes.count;
    // Carried at the crash tick; the car then pulls away without control, and braking once
    // control is back lets the vehicle reach it and carry it again (and crash it again once protection is over).
    const carriedAt: number[] = [];
    for (let i = 0; i < 150; i++) {
      race = stepRace(race, { steer: 0, brake: true }, path);
      const now = vehicleNow(race, vehicle.id);
      expect(footprintsOverlap(race.car, now)).toBe(false);
      expect(relationOf(now, race.car)).not.toBe('ahead');
      if (Math.abs(race.car.distance - (now.place + reach)) < 1e-6) {
        carriedAt.push(race.tick);
        expect(race.car.speed).toBeGreaterThanOrEqual(now.speed - 1e-9);
      }
    }
    expect(carriedAt[0]).toBe(TICK + 1);
    expect(carriedAt.some((t) => t > TICK + 31)).toBe(true);
    expect(race.crash.last?.vehicleId).toBe(vehicle.id);
    expect(race.crash.last?.speedAfter).toBe(vehicle.speed);
    expect(race.overtakes.count).toBe(count);
    expect(trafficBetween(planOf(race), race.tick, 0, 4000)).toEqual(
      trafficBetween(plan, race.tick, 0, 4000),
    );
  });
});

describe('swerving into a vehicle alongside (owner decision, side push)', () => {
  it('pushes the car back to the side it came from, its distance unchanged', () => {
    const plan = trafficPlan(SEED);
    const vehicle = findVehicle(plan, TICK, 0, 1500);
    const placed = placedRace(SEED, TICK, {
      distance: vehicle.place,
      offset: 0,
      speed: vehicle.speed,
    });
    const { path } = placed;
    let { race } = placed;
    let pushed = false;
    for (let i = 0; i < 90 && !pushed; i++) {
      const free = stepRace({ ...race, traffic: null }, { steer: -STEER_MAX, brake: false }, path);
      const next = stepRace(race, { steer: -STEER_MAX, brake: false }, path);
      expect(overlapsAny(next)).toBe(false);
      if (next.car.offset !== free.car.offset) {
        pushed = true;
        expect(next.car.distance).toBe(free.car.distance);
        const reach = (vehicle.width + CAR_WIDTH) / 2;
        expect(next.car.offset).toBeCloseTo(vehicleOffset(vehicle) - reach - SIDE_BUMP, 9);
        expect(next.crash.last?.vehicleId).toBe(vehicle.id);
      }
      race = next;
    }
    expect(pushed).toBe(true);
  });

  it('keeps the car inside the barrier next to a truck in the right lane', () => {
    const plan = trafficPlan(SEED);
    const truck = findVehicle(plan, TICK, 2, 1500, 'truck');
    const placed = placedRace(SEED, TICK, {
      distance: truck.place,
      offset: -6.9,
      speed: truck.speed,
    });
    const { path } = placed;
    let { race } = placed;
    let pushed = false;
    for (let i = 0; i < 120 && !pushed; i++) {
      const free = stepRace({ ...race, traffic: null }, { steer: -STEER_MAX, brake: false }, path);
      const next = stepRace(race, { steer: -STEER_MAX, brake: false }, path);
      expect(overlapsAny(next)).toBe(false);
      expect(Math.abs(next.car.offset)).toBeLessThanOrEqual(BARRIER_CONTACT);
      if (next.car.offset !== free.car.offset) {
        pushed = true;
        expect(next.car.distance).toBe(free.car.distance);
        expect(next.car.offset).toBeLessThan(vehicleOffset(truck));
      }
      race = next;
    }
    expect(pushed).toBe(true);
  });
});

describe('squeezed between vehicles in two lanes (review of PR #40)', () => {
  // With no key held, these cars straddle two lanes, held behind a slower vehicle in one while a
  // faster one in the other reaches them from behind: the car must stay ahead of the faster one.
  // On the way there each of them runs into police cars and would be busted (spec 026), so the
  // police part of the race is set aside on every tick: the car moves exactly as before.
  const unpoliced = (race: RaceState): RaceState => ({ ...race, police: createPoliceState() });
  // Spec 049 moved these from seeds 11 and 12 at ticks 7294 and 6305: with the rolling start seeds
  // 1, 5, 7 and 13 of 1 to 13 are squeezed this way (the tick each is first carried ahead by the
  // faster vehicle, held behind the slower one in the 60 ticks before and squeezed within the next
  // 120), and seeds 11 and 12 no longer are. Spec 048 had moved them from seeds 11, 6 and 28 at
  // ticks 2757, 9964 and 4162.
  it.each([
    [1, 4720],
    [5, 9524],
    [7, 3584],
    [13, 5988],
  ])(
    'seed %i with no key is never put behind the vehicle that reached it (tick %i)',
    (seed, at) => {
      const path = createRoadPath(seed);
      let race = createRace(seed);
      while (race.tick < at) {
        const previous = race;
        race = stepRace(unpoliced(race), NONE, path);
        expect(overlapsAny(race)).toBe(false);
        expect(race.car.distance).toBeGreaterThanOrEqual(previous.car.distance);
      }
      const passedBy = race.overtakes.passedBy;
      expect(race.tick).toBe(at);
      for (let i = 0; i < 120; i++) {
        race = stepRace(unpoliced(race), NONE, path);
        expect(overlapsAny(race)).toBe(false);
      }
      expect(race.overtakes.passedBy).toBe(passedBy);
    },
  );

  it('keeps a car wedged beside one vehicle and behind another in its lane (seed 161, tick 7851)', () => {
    const path = createRoadPath(161);
    let race = createRace(161);
    while (race.tick < 7851 + 60) {
      const previous = race;
      race = stepRace(race, NONE, path);
      expect(overlapsAny(race)).toBe(false);
      expect(Math.abs(race.car.offset - previous.car.offset)).toBeLessThan(1);
      expect(Math.abs(race.car.distance - previous.car.distance)).toBeLessThan(1);
    }
  });

  it('never jumps past a vehicle or leaves an overlap while straddling the lane lines', () => {
    for (const seed of [6, 9, 11, 17, 28]) {
      for (const line of [-1.75, 1.75]) {
        const path = createRoadPath(seed);
        let race = createRace(seed);
        for (let t = 0; t < 10800; t++) {
          const steer = autopilotCommand(
            { ...race.car, offset: race.car.offset - line },
            path,
          ).steer;
          const next = stepRace(unpoliced(race), { steer, brake: t % 500 > 420 }, path);
          expect(overlapsAny(next)).toBe(false);
          // A vehicle wholly behind the car is never found wholly ahead of it at the next tick
          // unless it got there by its own speed (the car going backwards never moves it ahead).
          if (next.car.distance < race.car.distance) {
            for (const v of near(race, 20)) {
              const now = near(next, 30).find((w) => w.id === v.id);
              if (now === undefined) continue;
              expect(
                relationOf(v, race.car) === 'behind' && relationOf(now, next.car) === 'ahead',
              ).toBe(false);
            }
          }
          race = next;
        }
      }
    }
  }, 60000);
});
