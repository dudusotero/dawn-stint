import { describe, expect, it } from 'vitest';
import { autopilotCommand } from '../../src/core/autopilot';
import { DAY_TICKS } from '../../src/core/day-clock';
import { isBetterResult, startDay } from '../../src/core/days';
import { PURSUIT_TICKS, isPolice, pursuitUnderWay } from '../../src/core/police';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { trafficBetween, trafficPlan, vehicleOffset, type Vehicle } from '../../src/core/traffic';
import { weatherAt } from '../../src/core/weather';
import { NONE, findVehicle, placedRace, planOf } from './race-helpers';

interface Drive {
  readonly race: RaceState;
  readonly path: RoadPath;
  /** Every crash: its tick and the vehicle. */
  readonly crashes: { tick: number; vehicleId: number }[];
}

/** A race of `seed` driven with `command` until `until` (or its end). */
function drive(
  seed: number,
  until: number,
  command: (race: RaceState, path: RoadPath) => InputCommand = () => NONE,
  start?: { race: RaceState; path: RoadPath },
): Drive {
  const path = start?.path ?? createRoadPath(seed);
  let race = start?.race ?? createRace(seed);
  const crashes: { tick: number; vehicleId: number }[] = [];
  while (race.tick < until && race.result === null) {
    const before = race.crash.last;
    race = stepRace(race, command(race, path), path);
    const last = race.crash.last;
    if (last !== null && last !== before)
      crashes.push({ tick: last.tick, vehicleId: last.vehicleId });
  }
  return { race, path, crashes };
}

/** The traffic vehicle `id` at `tick`, from the plan alone. */
function vehicleAt(race: RaceState, id: number, tick: number): Vehicle {
  const found = trafficBetween(planOf(race), tick, race.car.distance - 60, race.car.distance + 60);
  const vehicle = found.find((v) => v.id === id);
  if (vehicle === undefined) throw new Error(`no vehicle ${id}`);
  return vehicle;
}

describe('the pursuit (spec 026 US1, SC-001)', () => {
  it('starts on seed 55 at tick 445 with a police car (scenario 1)', () => {
    const before = drive(55, 444);
    expect(before.race.police.pursuit).toBeNull();
    const { race } = drive(55, 445, undefined, before);
    expect(race.crash.last?.tick).toBe(445);
    const hit = vehicleAt(race, race.crash.last!.vehicleId, 445);
    expect(isPolice(hit)).toBe(true);
    expect(race.police.pursuit).toEqual({
      vehicleId: hit.id,
      start: 445,
      end: 445 + PURSUIT_TICKS,
    });
    expect(pursuitUnderWay(race.police.pursuit, 445)).toBe(true);
  });

  it('ends clean on seed 10 at tick 2135 with the race running (scenario 2; seed 55 at 1345 before spec 048)', () => {
    const { race, crashes } = drive(10, 2135);
    expect(crashes.map((c) => c.tick)).toEqual([1235]);
    expect(race.police.pursuit).toEqual({
      vehicleId: crashes[0]!.vehicleId,
      start: 1235,
      end: 2135,
    });
    expect(pursuitUnderWay(race.police.pursuit, race.tick)).toBe(false);
    expect(race.result).toBeNull();
    // The race goes on, and the next crash (with a police car again) starts a new pursuit.
    const later = drive(10, 3187, undefined, { race, path: createRoadPath(10) });
    expect(later.crashes.map((c) => c.tick)).toEqual([3187]);
    expect(later.race.result).toBeNull();
    expect(later.race.police.pursuit?.start).toBe(3187);
  });

  it('gets away clean on seed 23 with the hit car out of its race (spec 028 FR-001; seed 26 at 928 before spec 048)', () => {
    const { race, crashes } = drive(23, 3114);
    expect(crashes.map((c) => c.tick)).toEqual([2214]);
    expect(race.police.pursuit).toEqual({
      vehicleId: crashes[0]!.vehicleId,
      start: 2214,
      end: 3114,
    });
    expect(race.police.outOfRace).toEqual([crashes[0]!.vehicleId]);
    expect(race.result).toBeNull();
  });

  it('busts seed 55 at tick 1287 (scenario 3; seed 121 at 1438 before spec 048)', () => {
    const { race, crashes } = drive(55, 2000);
    expect(crashes.map((c) => c.tick)).toEqual([445, 1287]);
    expect(race.police.pursuit).toEqual({
      vehicleId: crashes[0]!.vehicleId,
      start: 445,
      end: 1345,
    });
    expect(race.tick).toBe(1287);
    expect(race.result).toEqual({
      days: 0,
      distance: race.car.distance,
      overtakes: race.overtakes.count,
      endTick: 1287,
      reason: 'busted',
    });
    // Saved as the best on empty storage, by spec 007's rule.
    expect(isBetterResult(race.result!, null)).toBe(true);
    // An ended race no longer changes.
    expect(stepRace(race, NONE, createRoadPath(55))).toBe(race);
  });

  it('starts on seed 165 at tick 8858 in the fog and ends clean at 9758 (seed 35 at 7640 before spec 048)', () => {
    const { race, crashes } = drive(165, 9758);
    const hit = crashes.find((c) => c.tick === 8858);
    expect(hit).toBeDefined();
    expect(crashes.filter((c) => c.tick > 8858)).toEqual([]);
    expect(race.police.pursuit).toEqual({ vehicleId: hit!.vehicleId, start: 8858, end: 9758 });
    expect(weatherAt(race.weather, 8858)).toBe('fog');
    expect(race.result).toBeNull();
  });

  it('is never busted by scraping the barrier or running on the shoulder (scenario 4)', () => {
    const start = drive(55, 460);
    expect(pursuitUnderWay(start.race.police.pursuit, start.race.tick)).toBe(true);
    const surfaces = new Set<string>();
    // Aim at a place across the road: the right barrier first, then the right shoulder.
    const aim = (race: RaceState, path: RoadPath): InputCommand => {
      surfaces.add(race.car.surface);
      const target = race.tick < 1100 ? -12 : -6.5;
      return autopilotCommand({ ...race.car, offset: race.car.offset - target }, path);
    };
    const { race, crashes } = drive(55, 1345, aim, start);
    surfaces.add(race.car.surface);
    expect(surfaces).toContain('barrier');
    expect(surfaces).toContain('shoulder');
    expect(crashes).toEqual([]);
    expect(race.result).toBeNull();
    expect(race.police.pursuit?.start).toBe(445);
    expect(pursuitUnderWay(race.police.pursuit, race.tick)).toBe(false);
  });

  it('busts a crash on a sunrise tick before the day turns, so that day is not counted', () => {
    const seed = 3;
    const tick = DAY_TICKS - 1;
    const vehicle = findVehicle(trafficPlan(seed), tick, 2, 2000);
    const reach = (vehicle.length + startCarPlace(ROAD_LAYOUT).length) / 2;
    const placed = placedRace(seed, tick, {
      distance: vehicle.place - reach - 0.1,
      offset: vehicleOffset(vehicle),
      speed: 40,
    });
    const met = { ...startDay(1, 60), left: 0, met: true };
    const pursuit = { vehicleId: 1, start: tick - 100, end: tick - 100 + PURSUIT_TICKS };
    const race = { ...placed.race, day: met, police: { ...placed.race.police, pursuit } };
    const busted = stepRace(race, NONE, placed.path);
    expect(busted.tick).toBe(DAY_TICKS);
    expect(busted.crash.last?.vehicleId).toBe(vehicle.id);
    expect(busted.result).toMatchObject({ days: 0, endTick: DAY_TICKS, reason: 'busted' });
    expect(busted.day?.number).toBe(1);
    // With no pursuit the same crash turns the day.
    const free = stepRace({ ...race, police: placed.race.police }, NONE, placed.path);
    expect(free.result).toBeNull();
    expect(free.day?.number).toBe(2);
  });

  it('leaves the traffic of seeds 1 to 20 the same tick for tick with and without pursuits', () => {
    let pursuits = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const fresh = trafficPlan(seed);
      const path = createRoadPath(seed);
      let race = createRace(seed);
      const plan = race.traffic;
      while (race.tick < 3000 && race.result === null) {
        race = stepRace(race, NONE, path);
        expect(race.traffic).toBe(plan);
        if (race.tick % 50 === 0) {
          const d = race.car.distance;
          expect(trafficBetween(planOf(race), race.tick, d - 200, d + 200)).toEqual(
            trafficBetween(fresh, race.tick, d - 200, d + 200),
          );
        }
      }
      if (race.police.pursuit !== null) pursuits++;
    }
    expect(pursuits).toBeGreaterThan(0);
  });
});
