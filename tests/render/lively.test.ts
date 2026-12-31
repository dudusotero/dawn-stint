import { describe, expect, it } from 'vitest';
import { createCar, TOP_SPEED, type CarState } from '../../src/core/car';
import { createRace, stepRace, type InputCommand } from '../../src/core/race';
import { createRoadPath, curvatureAt, MAX_CURVATURE } from '../../src/core/road-path';
import { DAY_TICKS } from '../../src/core/day-clock';
import {
  createLively,
  LEAN_MAX,
  PUFF_POOL,
  puffsAt,
  stepLively,
  trafficLean,
  wheelRevs,
} from '../../src/render/lively';
import { snowCover } from '../../src/core/weather';
import { whiteAt } from '../../src/render/weather-look';

const DEG = Math.PI / 180;
const NONE: InputCommand = { steer: 0, brake: false };

function car(overrides: Partial<CarState>): CarState {
  return { ...createCar(), ...overrides };
}

describe('the lively details (spec 010 FR-002, FR-003, SC-001)', () => {
  it('spins a wheel at speed ÷ (2π × radius), still at a standstill', () => {
    expect(wheelRevs(10, 0.35) * 2 * Math.PI * 0.35).toBeCloseTo(10, 12);
    expect(wheelRevs(0, 0.35)).toBe(0);
  });

  it('leans 0.4° per m/s² toward the outside, at most 3°', () => {
    // 25 m/s on a 250 m left curve: 2.5 m/s² to the left, 1.0° to the right.
    expect(trafficLean(25, MAX_CURVATURE)).toBeCloseTo(-1, 12);
    expect(trafficLean(40, MAX_CURVATURE)).toBeCloseTo(-2.56, 12);
    expect(trafficLean(40, -1)).toBe(LEAN_MAX);
    expect(trafficLean(25, 0)).toBe(-0);
  });

  it("keeps the traffic's lean rate under 12° per second on the road's curves", () => {
    for (const seed of [1, 2, 3, 7, 42]) {
      const road = createRoadPath(seed);
      for (const speed of [20, 30, TOP_SPEED]) {
        let previous = trafficLean(speed, curvatureAt(road, 0));
        for (let s = 0; s < 3000; s += speed / 60) {
          const lean = trafficLean(speed, curvatureAt(road, s));
          expect(Math.abs(lean - previous)).toBeLessThanOrEqual(12 / 60 + 1e-9);
          previous = lean;
        }
      }
    }
  });

  it('leans the steered car out of the turn and back at 12° per second', () => {
    // Top speed on a straight, full right steering: 0.5° a tick until 8° off the road (tick 16).
    const state = createLively(car({ speed: TOP_SPEED }), 0);
    const leans: number[] = [];
    for (let tick = 1; tick <= 60; tick++) {
      const heading = -Math.min(tick, 16) * 0.5 * DEG;
      stepLively(state, car({ speed: TOP_SPEED, heading }), tick, false);
      leans.push(state.lean);
      expect(state.lean).toBeLessThanOrEqual(LEAN_MAX + 1e-9);
    }
    expect(leans[9]).toBeCloseTo(2, 9);
    expect(leans[14]).toBeCloseTo(3, 9);
    expect(leans[29]).toBeCloseTo(0.2, 9);
    expect(leans[59]).toBe(0);
    expect(state.rolled).toBeCloseTo(TOP_SPEED, 9);
  });

  it('raises dust off the road at 5 m/s or more, none on the road or on the white', () => {
    const state = createLively(car({ speed: 20 }), 0);
    for (let tick = 1; tick <= 120; tick++) {
      stepLively(state, car({ speed: 20, surface: 'shoulder', distance: tick / 3 }), tick, false);
    }
    expect(puffsAt(state, 120)).toBeGreaterThan(0);
    expect(puffsAt(state, 120)).toBeLessThanOrEqual(PUFF_POOL);
    for (let tick = 121; tick <= 180; tick++) {
      stepLively(state, car({ speed: 20, surface: 'road' }), tick, false);
    }
    expect(puffsAt(state, 180)).toBe(0);
    for (let tick = 181; tick <= 240; tick++) {
      stepLively(state, car({ speed: 4, surface: 'shoulder' }), tick, false);
      stepLively(state, car({ speed: 20, surface: 'shoulder' }), tick, true);
    }
    expect(puffsAt(state, 240)).toBe(0);
  });

  it('leaves the race the same with the details stepped beside it (seed 3, a day)', () => {
    const road = createRoadPath(3);
    const plain = createRoadPath(3);
    let a = createRace(3);
    let b = createRace(3);
    const lively = createLively(b.car, b.tick);
    for (let tick = 1; tick <= DAY_TICKS; tick++) {
      const steer =
        Math.floor(tick / 97) % 3 === 0 ? 15 : Math.floor(tick / 131) % 4 === 0 ? -15 : 0;
      const command = { steer, brake: tick % 600 < 30 };
      a = stepRace(a, command, plain);
      b = stepRace(b, command, road);
      stepLively(lively, b.car, b.tick, whiteAt(snowCover(b.weather, b.tick)));
    }
    expect(b).toEqual(a);
    let race = createRace(3);
    const state = createLively(race.car, 0);
    while (race.crash.last === null && race.tick < 2000) {
      race = stepRace(race, NONE, road);
      stepLively(state, race.car, race.tick, false);
    }
    // Spec 049 moved seed 3's first crash from 1739 (spec 048 from 921).
    expect(race.crash.last?.tick).toBe(1304);
  });
});
