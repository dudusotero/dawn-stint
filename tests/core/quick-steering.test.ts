/**
 * Spec 048: quick-tap steering and a softer shoulder. Every row runs on a straight road built here
 * (research R2), dry unless the row says snow, from the car's rules and the keyboard's ramp only.
 */
import { describe, expect, it } from 'vitest';
import {
  BARRIER_CONTACT,
  BARRIER_SPEED_SHARE,
  LOW_SPEED_STEER,
  NITRO_SPEED,
  OFFROAD_DECELERATION,
  OFFROAD_SECONDS,
  RELEASE_RATE,
  ROAD_EDGE,
  SHOULDER_SPEED_SHARE,
  SLIDE_RATE,
  STEER_ANGLE_MAX,
  STEER_MAX,
  TOP_SPEED,
  YAW_RATE_MAX,
  createCar,
  releaseRate,
  speedSteerShare,
  stepCar,
  turnRate,
  type CarState,
} from '../../src/core/car';
import { speedShown } from '../../src/core/police';
import { createRace, stepRace } from '../../src/core/race';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { sin } from '../../src/core/trig';
import { STEER_FIRST, STEER_STEP, nextSteer } from '../../src/input/keyboard';
import { mergeCommands } from '../../src/input/touch';
import { DEAD_ZONE, RING_RADIUS, steerFor } from '../../src/ui/touch-layout';

const DEG = 3.141592653589793 / 180;
const TICK = 1 / 60;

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

const ROAD = straightRoad();

function carAt(speed: number, offset = 0): CarState {
  return { ...createCar(), speed, offset };
}

/** The steering of each tick: the key's ramp (`keys`) or a full joystick (`stick`) for `ticks`. */
function steering(kind: 'keys' | 'stick', ticks: number, side = 1): number[] {
  const out: number[] = [];
  let steer = 0;
  for (let i = 0; i < ticks; i += 1) {
    steer = kind === 'keys' ? nextSteer(steer, side < 0, side > 0) : side * STEER_MAX;
    out.push(steer);
  }
  return out;
}

/**
 * The sideways move of a tap: the change of offset from the press until the heading is the road's
 * again (spec 048's reading), with the ticks it took.
 */
function tapMove(
  steers: readonly number[],
  speed = TOP_SPEED,
  cover = 0,
): { move: number; ticks: number } {
  let car = carAt(speed);
  let previous = 0;
  for (let t = 0; t < 1200; t += 1) {
    const steer = steers[t] ?? 0;
    car = stepCar(car, { steer, brake: false }, previous, ROAD, cover);
    previous = steer;
    if (t >= steers.length && car.heading === 0) return { move: -car.offset, ticks: t + 1 };
  }
  throw new Error('the car never straightened');
}

/** `main`'s rule for the same commands on a straight dry road: 30°/s × speed/40, release at once. */
function mainMove(steers: readonly number[], speed = TOP_SPEED): number {
  let heading = 0;
  let offset = 0;
  for (const steer of steers) {
    heading -= (steer / STEER_MAX) * 30 * DEG * (speed / TOP_SPEED) * TICK;
    offset += speed * TICK * sin(heading);
  }
  return -offset;
}

describe('spec 048 constants (FR-005)', () => {
  it('holds each number once, with the derived ones computed from them', () => {
    expect([STEER_FIRST, STEER_STEP, STEER_MAX]).toEqual([6, 3, 15]);
    expect(YAW_RATE_MAX / DEG).toBeCloseTo(45, 9);
    expect(RELEASE_RATE / DEG).toBeCloseTo(45, 9);
    expect(SLIDE_RATE / DEG).toBeCloseTo(16, 9);
    expect(STEER_ANGLE_MAX / DEG).toBeCloseTo(8, 9);
    expect([LOW_SPEED_STEER, SHOULDER_SPEED_SHARE, BARRIER_SPEED_SHARE, OFFROAD_SECONDS]).toEqual([
      0.6, 0.5, 0.2, 3,
    ]);
    expect(OFFROAD_DECELERATION).toBeCloseTo(((1 - SHOULDER_SPEED_SHARE) * TOP_SPEED) / 3, 12);
    expect(OFFROAD_DECELERATION).toBeCloseTo(6.667, 3);
    // Within spec 002's 2% of the top speed per tick.
    expect((OFFROAD_DECELERATION * TICK) / TOP_SPEED).toBeLessThan(0.0029);
  });
});

describe('a key answers at once (US1, FR-001)', () => {
  it('reads 6, 9, 12, 15 on the first four ticks and 15 after them, the same negative to the left (AS1)', () => {
    expect(steering('keys', 7, 1)).toEqual([6, 9, 12, 15, 15, 15, 15]);
    expect(steering('keys', 7, -1)).toEqual([-6, -9, -12, -15, -15, -15, -15]);
  });

  it('starts again at 6 on a switch of side or a new press, and gives 0 for both or neither (AS4)', () => {
    expect(nextSteer(15, true, false)).toBe(-6);
    expect(nextSteer(-12, false, true)).toBe(6);
    expect(nextSteer(0, false, true)).toBe(6);
    expect(nextSteer(9, true, true)).toBe(0);
    expect(nextSteer(9, false, false)).toBe(0);
  });

  it('moves the car 21 cm with a 6-tick tap and 1.0 m with a 12-tick tap at top speed (AS2, SC-001)', () => {
    const six = tapMove(steering('keys', 6));
    const twelve = tapMove(steering('keys', 12));
    expect(six.move).toBeGreaterThanOrEqual(0.2);
    expect(six.move).toBeLessThanOrEqual(0.22);
    expect(twelve.move).toBeGreaterThanOrEqual(0.95);
    expect(twelve.move).toBeLessThanOrEqual(1.05);
    // `main` gave 2 cm and 14 cm with its 1-step ramp and the same rule.
    const oldRamp = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
    expect(mainMove(oldRamp(6))).toBeCloseTo(0.02, 2);
    expect(mainMove(oldRamp(12))).toBeCloseTo(0.14, 2);
  });

  it('crosses one lane (3.5 m) with the key held in 0.73 s, ± 1 tick (AS3, SC-001)', () => {
    let car = carAt(TOP_SPEED);
    let steer = 0;
    let previous = 0;
    let ticks = 0;
    while (-car.offset < 3.5) {
      steer = nextSteer(steer, false, true);
      car = stepCar(car, { steer, brake: false }, previous, ROAD);
      previous = steer;
      ticks += 1;
    }
    expect(Math.abs(ticks - 0.73 * 60)).toBeLessThanOrEqual(1);
  });
});

describe('the car turns faster (FR-002)', () => {
  it('turns at 45°/s at top speed, never under 60% of it while moving, nothing at rest', () => {
    expect(turnRate(TOP_SPEED) / DEG).toBeCloseTo(45, 9);
    expect(turnRate(12) / DEG).toBeCloseTo(27, 9);
    expect(turnRate(0.1) / DEG).toBeCloseTo(27, 9);
    expect(speedSteerShare(0)).toBe(0);
    expect(speedSteerShare(0.6 * TOP_SPEED)).toBeCloseTo(0.6, 12);
    expect(turnRate(NITRO_SPEED) / DEG).toBeCloseTo(63, 9);
    const atRest = stepCar(createCar(), { steer: STEER_MAX, brake: true }, 0, ROAD);
    expect(atRest.heading).toBe(0);
    expect(atRest.offset).toBe(createCar().offset);
  });

  it('turns each tick by the rate at 60, 200 and 280 km/h shown, dry and in snow, and stops at 8°', () => {
    for (const speed of [12, TOP_SPEED, NITRO_SPEED]) {
      for (const cover of [0, 0.5, 1]) {
        const share = 1 - 0.5 * cover;
        const car = stepCar(carAt(speed), { steer: -STEER_MAX, brake: false }, 0, ROAD, cover);
        expect(car.heading).toBeCloseTo(turnRate(speed) * share * TICK, 12);
        let held = carAt(speed);
        for (let i = 0; i < 45; i += 1) {
          held = stepCar(held, { steer: -STEER_MAX, brake: false }, -STEER_MAX, ROAD, cover);
        }
        expect(held.heading).toBeCloseTo(STEER_ANGLE_MAX, 12);
      }
    }
    // Full snow at top speed: 22.5°/s.
    const snow = stepCar(carAt(TOP_SPEED), { steer: -STEER_MAX, brake: false }, 0, ROAD, 1);
    expect(snow.heading / TICK / DEG).toBeCloseTo(22.5, 9);
  });
});

describe('it straightens smoothly (US2, FR-003)', () => {
  /** The car at 8° to the road (left), released on this tick. */
  function released(cover: number): number[] {
    let car: CarState = { ...carAt(TOP_SPEED), heading: STEER_ANGLE_MAX };
    let previous = -STEER_MAX;
    const angles: number[] = [];
    for (let i = 0; i < 60; i += 1) {
      car = stepCar(car, { steer: 0, brake: false }, previous, ROAD, cover);
      previous = 0;
      angles.push(car.heading / DEG);
    }
    return angles;
  }

  it('falls 0.75° a tick from 8° to 0 within 11 ticks and stays there, keeping its offset (AS1, SC-002)', () => {
    const angles = released(0);
    let before = 8;
    for (const angle of angles) {
      expect(before - angle).toBeLessThanOrEqual(0.75 + 1e-9);
      expect(angle).toBeGreaterThanOrEqual(0);
      before = angle;
    }
    expect(angles[9]).toBeGreaterThan(0);
    expect(angles[10]).toBe(0);
    for (const angle of angles.slice(10)) expect(angle).toBe(0);
    // Not pulled back to the centre: once straight the offset stays.
    let car: CarState = { ...carAt(TOP_SPEED, 1), heading: STEER_ANGLE_MAX };
    car = stepCar(car, { steer: 0, brake: false }, -STEER_MAX, ROAD);
    for (let i = 0; i < 10; i += 1) car = stepCar(car, { steer: 0, brake: false }, 0, ROAD);
    const kept = car.offset;
    for (let i = 0; i < 120; i += 1) car = stepCar(car, { steer: 0, brake: false }, 0, ROAD);
    expect(car.offset).toBe(kept);
    expect(car.slideTo).toBeNull();
  });

  it('turns at 16°/s in full snow, 32°/s at 0.5 and 45°/s at 0.25, never faster than dry (AS2, SC-002)', () => {
    expect(releaseRate(0) / DEG).toBeCloseTo(45, 9);
    expect(releaseRate(0.25) / DEG).toBeCloseTo(45, 9);
    expect(releaseRate(0.5) / DEG).toBeCloseTo(32, 9);
    expect(releaseRate(1) / DEG).toBeCloseTo(16, 9);
    for (const cover of [0.25, 0.5, 1]) {
      const angles = released(cover);
      const step = 8 - (angles[0] as number);
      expect(step).toBeCloseTo((releaseRate(cover) / DEG) * TICK, 9);
    }
    for (let cover = 0.01; cover <= 1; cover += 0.01) {
      expect(releaseRate(cover)).toBeLessThanOrEqual(RELEASE_RATE);
    }
  });

  it('starts from the angle of the tick when a key is pressed during the turn (AS3)', () => {
    let car: CarState = { ...carAt(TOP_SPEED), heading: STEER_ANGLE_MAX };
    car = stepCar(car, { steer: 0, brake: false }, -STEER_MAX, ROAD);
    car = stepCar(car, { steer: 0, brake: false }, 0, ROAD);
    const angle = car.heading;
    expect(angle).toBeCloseTo(STEER_ANGLE_MAX - 2 * RELEASE_RATE * TICK, 12);
    const pressed = stepCar(car, { steer: 6, brake: false }, 0, ROAD);
    expect(pressed.heading).toBeCloseTo(angle - (6 / STEER_MAX) * turnRate(TOP_SPEED) * TICK, 12);
    expect(pressed.slideTo).toBeNull();
  });

  it('turns at most 0.8° between frames drawn at 60 a second after a full turn (AS4, SC-002)', () => {
    const angles = released(0);
    let before = 8;
    for (const angle of angles) {
      expect(Math.abs(before - angle)).toBeLessThanOrEqual(0.8);
      before = angle;
    }
  });

  it('ends the turn at the barrier, which turns the car parallel', () => {
    let car: CarState = {
      ...carAt(TOP_SPEED, BARRIER_CONTACT - 0.01),
      heading: 4 * DEG,
      slideTo: 0,
    };
    car = stepCar(car, { steer: 0, brake: false }, 0, ROAD);
    expect(car.surface).toBe('barrier');
    expect(car.heading).toBe(0);
    expect(car.slideTo).toBeNull();
  });
});

describe('the shoulder costs less (US3, FR-004)', () => {
  it('reads 167, 133, 100 km/h (± 1) after 1, 2 and 3 s from 200 and stays at 100 (AS1, SC-003)', () => {
    let car = carAt(TOP_SPEED, ROAD_EDGE + 0.01);
    const shown: number[] = [];
    for (let tick = 1; tick <= 8 * 60; tick += 1) {
      car = stepCar(car, { steer: 0, brake: false }, 0, ROAD);
      expect(car.surface).toBe('shoulder');
      expect(speedShown(car.speed)).toBeGreaterThanOrEqual(100);
      if (tick % 60 === 0) shown.push(speedShown(car.speed));
    }
    for (const [i, want] of [167, 133, 100].entries()) {
      expect(Math.abs((shown[i] as number) - want)).toBeLessThanOrEqual(1);
    }
    for (const reading of shown.slice(3)) expect(reading).toBe(100);
  });

  it('comes back from the barrier to the road in 1.1 s and to 200 km/h in 3.6 s with the key held (AS2, SC-003)', () => {
    let car: CarState = {
      ...carAt(TOP_SPEED * BARRIER_SPEED_SHARE, BARRIER_CONTACT),
      surface: 'barrier',
    };
    expect(speedShown(car.speed)).toBe(40);
    let steer = 0;
    let previous = 0;
    let back = -1;
    let full = -1;
    for (let tick = 1; tick <= 600 && full < 0; tick += 1) {
      steer = nextSteer(steer, false, true);
      car = stepCar(car, { steer, brake: false }, previous, ROAD);
      previous = steer;
      if (back < 0 && Math.abs(car.offset) <= ROAD_EDGE) back = tick;
      if (back > 0) expect(Math.abs(car.offset)).toBeLessThanOrEqual(ROAD_EDGE);
      if (speedShown(car.speed) >= 200) full = tick;
    }
    expect(Math.abs(back / 60 - 1.1)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(full / 60 - 3.6)).toBeLessThanOrEqual(0.1);
  });

  it('keeps the barrier at 20% and its side at the inner face (AS3)', () => {
    let car: CarState = { ...carAt(TOP_SPEED, BARRIER_CONTACT), heading: 4 * DEG };
    for (let i = 0; i < 10 * 60; i += 1) {
      car = stepCar(car, { steer: -STEER_MAX, brake: false }, -STEER_MAX, ROAD);
      expect(car.offset).toBeLessThanOrEqual(BARRIER_CONTACT);
      expect(car.speed).toBeGreaterThanOrEqual(TOP_SPEED * BARRIER_SPEED_SHARE);
    }
    expect(car.surface).toBe('barrier');
    expect(car.speed).toBe(TOP_SPEED * BARRIER_SPEED_SHARE);
  });
});

describe('the joystick gains too (US4)', () => {
  it('moves the car at least twice as far as on main with a 6-tick full flick (AS1, SC-004)', () => {
    const flick = steering('stick', 6);
    expect(tapMove(flick).move).toBeGreaterThanOrEqual(2 * mainMove(flick));
    // At 60 km/h shown it gains too (the low-speed floor); in snow it still moves the car.
    expect(tapMove(flick, 12).move).toBeGreaterThanOrEqual(2 * mainMove(flick, 12));
    expect(tapMove(flick, TOP_SPEED, 1).move).toBeGreaterThan(mainMove(flick) * 0.5 * 1.5);
    expect(tapMove(flick, NITRO_SPEED).move).toBeGreaterThan(tapMove(flick).move);
  });

  it('gives the race its proportional value on the tick, with no ramp (AS2, SC-004)', () => {
    for (const dx of [0, DEAD_ZONE, 20, 40, RING_RADIUS, -20, -RING_RADIUS]) {
      const keys = { steer: 15, brake: false };
      expect(mergeCommands(keys, { steer: steerFor(dx), brake: false }).steer).toBe(steerFor(dx));
    }
    expect(steerFor(RING_RADIUS)).toBe(STEER_MAX);
  });
});

describe('determinism (FR-006, SC-005)', () => {
  it('steps the same race twice from the same seed and keyboard commands', () => {
    const commands = (tick: number) => {
      const phase = tick % 240;
      return { left: phase >= 120 && phase < 132, right: phase < 18, brake: tick % 700 > 680 };
    };
    const runRace = () => {
      const road = createRoadPath(11);
      let race = createRace(11);
      let steer = 0;
      const states: string[] = [];
      for (let tick = 0; tick < 3000; tick += 1) {
        const held = commands(tick);
        steer = nextSteer(steer, held.left, held.right);
        race = stepRace(race, { steer, brake: held.brake }, road);
        states.push(JSON.stringify(race.car));
      }
      return { states, end: JSON.stringify(race) };
    };
    const a = runRace();
    const b = runRace();
    expect(b.states).toEqual(a.states);
    expect(b.end).toBe(a.end);
  });
});
