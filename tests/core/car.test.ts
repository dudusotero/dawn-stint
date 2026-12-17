import { describe, expect, it } from 'vitest';
import {
  BARRIER_CONTACT,
  ROAD_EDGE,
  STEER_MAX,
  TICKS_PER_SECOND,
  TOP_SPEED,
  YAW_RATE_MAX,
  createCar,
  stepCar,
  type CarState,
} from '../../src/core/car';
import type { InputCommand } from '../../src/core/race';
import {
  createRoadPath,
  curvatureAt,
  curvesUntil,
  headingAt,
  type RoadPath,
} from '../../src/core/road-path';

const NONE: InputCommand = { steer: 0, brake: false };
const RIGHT: InputCommand = { steer: STEER_MAX, brake: false };
const LEFT: InputCommand = { steer: -STEER_MAX, brake: false };
const SECOND = TICKS_PER_SECOND;

/** A road that stays straight for 1000 km. */
function straightRoad(): RoadPath {
  return {
    seed: 0,
    rng: { state: 0 },
    segments: [
      {
        kind: 'straight',
        start: 0,
        length: 1e6,
        headingStart: 0,
        headingEnd: 0,
        side: 0,
        peakCurvature: 0,
      },
    ],
    recentSides: [],
  };
}

function atTopSpeed(offset = 0): CarState {
  return { ...createCar(), speed: TOP_SPEED, offset };
}

/** Runs `ticks` ticks of one command, returning the state after each tick. */
function drive(
  car: CarState,
  command: InputCommand,
  ticks: number,
  path: RoadPath,
  previousSteer = 0,
): CarState[] {
  const states: CarState[] = [];
  let current = car;
  let previous = previousSteer;
  for (let i = 0; i < ticks; i += 1) {
    current = stepCar(current, command, previous, path);
    previous = command.steer;
    states.push(current);
  }
  return states;
}

function last(states: CarState[]): CarState {
  return states[states.length - 1] as CarState;
}

/** Steering only, never braking: aims back at the centre and turns with the road. */
function steeringDriver(car: CarState, path: RoadPath): InputCommand {
  if (car.speed === 0) return NONE;
  const angle = car.heading - headingAt(path, car.distance);
  const target = Math.min(0.07, Math.max(-0.07, -0.05 * car.offset));
  const rate = car.speed * curvatureAt(path, car.distance) + 3 * (target - angle);
  const steer = Math.round((-rate / (YAW_RATE_MAX * (car.speed / TOP_SPEED))) * STEER_MAX);
  return { steer: Math.min(STEER_MAX, Math.max(-STEER_MAX, steer)), brake: false };
}

describe('car', () => {
  it('accelerates from rest to top speed in 3 to 6 s with no key, then keeps it', () => {
    const states = drive(createCar(), NONE, 16 * SECOND, straightRoad());
    const reached = states.findIndex((s) => s.speed >= 0.99 * TOP_SPEED) + 1;
    expect(reached).toBeGreaterThanOrEqual(3 * SECOND);
    expect(reached).toBeLessThanOrEqual(6 * SECOND);
    for (const s of states.slice(6 * SECOND)) expect(s.speed).toBe(TOP_SPEED);
  });

  it('steers right and left on a straight, more with time held, and keeps the offset on release', () => {
    const path = straightRoad();
    for (const [command, sign] of [
      [RIGHT, -1],
      [LEFT, 1],
    ] as const) {
      const held = drive(atTopSpeed(), command, SECOND, path);
      const half = (held[SECOND / 2 - 1] as CarState).offset;
      expect(half * sign).toBeGreaterThan(0);
      expect(last(held).offset * sign).toBeGreaterThan(half * sign);
      const released = drive(last(held), NONE, SECOND, path, command.steer);
      expect(Math.abs(last(released).offset - last(held).offset)).toBeLessThan(0.05);
    }
  });

  it('does not move a stopped car sideways', () => {
    const path = straightRoad();
    for (const steer of [STEER_MAX, -STEER_MAX]) {
      for (const s of drive(createCar(), { steer, brake: true }, SECOND, path)) {
        expect(s.offset).toBe(0);
      }
    }
  });

  it('brakes while steering, then accelerates back to top speed after release', () => {
    const path = straightRoad();
    for (const [steer, sign] of [
      [-STEER_MAX, 1],
      [STEER_MAX, -1],
    ] as const) {
      let previous = atTopSpeed();
      const braking = drive(previous, { steer, brake: true }, SECOND, path);
      for (const s of braking) {
        expect(s.speed).toBeLessThan(previous.speed);
        expect(s.offset * sign).toBeGreaterThan(previous.offset * sign);
        previous = s;
      }
      const after = drive(last(braking), NONE, 4 * SECOND, path, steer);
      previous = last(braking);
      for (const s of after) {
        if (previous.speed < TOP_SPEED) expect(s.speed).toBeGreaterThan(previous.speed);
        previous = s;
      }
      expect(last(after).speed).toBe(TOP_SPEED);
    }
  });

  it('slows on the shoulder little by little to 35% within 2 to 4 s, lower only by braking', () => {
    const path = straightRoad();
    for (const sign of [1, -1]) {
      const states = drive(atTopSpeed(6 * sign), NONE, 8 * SECOND, path);
      let previous = TOP_SPEED;
      for (const s of states) {
        expect(s.surface).toBe('shoulder');
        expect(previous - s.speed).toBeLessThanOrEqual(0.02 * TOP_SPEED);
        previous = s.speed;
      }
      const floor = 0.35 * TOP_SPEED;
      const settled = states.findIndex((s) => Math.abs(s.speed - floor) <= 0.01 * TOP_SPEED) + 1;
      expect(settled).toBeGreaterThanOrEqual(2 * SECOND);
      expect(settled).toBeLessThanOrEqual(4 * SECOND);
      for (const s of states.slice(settled)) {
        expect(Math.abs(s.speed - floor)).toBeLessThanOrEqual(0.01 * TOP_SPEED);
      }
      const braked = drive(last(states), { steer: 0, brake: true }, SECOND / 2, path);
      expect(last(braked).speed).toBeLessThan(floor - 0.01 * TOP_SPEED);
    }
  });

  it('stops at the barrier, slows to 20% and lets the car steer away within 1 s', () => {
    const path = straightRoad();
    for (const [into, away, sign] of [
      [LEFT, RIGHT, 1],
      [RIGHT, LEFT, -1],
    ] as const) {
      const states = drive(atTopSpeed(), into, 15 * SECOND, path);
      for (const s of states) expect(Math.abs(s.offset)).toBeLessThanOrEqual(BARRIER_CONTACT);
      const touching = last(states);
      expect(touching.surface).toBe('barrier');
      expect(touching.offset).toBe(sign * BARRIER_CONTACT);
      expect(Math.abs(touching.speed - 0.2 * TOP_SPEED)).toBeLessThanOrEqual(0.01 * TOP_SPEED);
      let previous = TOP_SPEED;
      for (const s of states) {
        expect(previous - s.speed).toBeLessThanOrEqual(0.02 * TOP_SPEED);
        previous = s.speed;
      }
      const leaving = drive(touching, away, SECOND, path, into.steer);
      expect(leaving.some((s) => s.surface !== 'barrier')).toBe(true);
    }
  });

  it('goes onto the shoulder on the outer side of a curve with no key', () => {
    const path = createRoadPath(1);
    for (const side of ['left', 'right'] as const) {
      const curve = curvesUntil(path, 5000).find((c) => c.side === side);
      expect(curve).toBeDefined();
      const start = curve?.start ?? 0;
      let car: CarState = { ...atTopSpeed(), distance: start, heading: headingAt(path, start) };
      for (let i = 0; i < 10 * SECOND && car.surface === 'road'; i += 1) {
        car = stepCar(car, NONE, 0, path);
      }
      expect(car.surface).not.toBe('road');
      expect(Math.sign(car.offset)).toBe(side === 'left' ? -1 : 1);
    }
  });

  it('stays on the road at top speed with a driver that only steers, over 20 km of 20 seeds', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const path = createRoadPath(seed);
      let car = createCar();
      let previous = 0;
      let reachedTop = false;
      let offRoad = 0;
      let slowed = 0;
      for (let tick = 0; car.distance < 20000; tick += 1) {
        const command = steeringDriver(car, path);
        car = stepCar(car, command, previous, path);
        previous = command.steer;
        if (car.surface !== 'road') offRoad += 1;
        if (reachedTop && car.speed < TOP_SPEED) slowed += 1;
        if (car.speed === TOP_SPEED) reachedTop = true;
        if (tick + 1 === 30 * SECOND) {
          const curves = curvesUntil(path, car.distance);
          expect(curves.length).toBeGreaterThanOrEqual(3);
          expect(new Set(curves.map((c) => c.side)).size).toBe(2);
        }
      }
      expect(offRoad).toBe(0);
      expect(slowed).toBe(0);
      expect(Math.abs(car.offset)).toBeLessThan(ROAD_EDGE);
    }
  });
});
