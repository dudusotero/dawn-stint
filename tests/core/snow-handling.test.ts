import { describe, expect, it } from 'vitest';
import {
  SLIDE_RATE,
  STEER_MAX,
  TOP_SPEED,
  YAW_RATE_MAX,
  createCar,
  stepCar,
  type CarState,
} from '../../src/core/car';
import { applyCrash, createCrashState } from '../../src/core/crash';
import { createRace, stepRace, type InputCommand } from '../../src/core/race';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { stretchTicks, dayStretches, weatherAt } from '../../src/core/weather';

const DEG = Math.PI / 180;
const NONE: InputCommand = { steer: 0, brake: false };
const RIGHT: InputCommand = { steer: STEER_MAX, brake: false };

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

const path = straightRoad();

function atTopSpeed(heading = 0): CarState {
  return { ...createCar(), offset: 0, speed: TOP_SPEED, heading };
}

/** Runs `snowFlags.length` ticks of `command`, the i-th in the snow when `snowFlags[i]`. */
function run(car: CarState, commands: InputCommand[], snowFlags: boolean[], previous = 0) {
  const states: CarState[] = [];
  let current = car;
  let prev = previous;
  commands.forEach((command, i) => {
    current = stepCar(current, command, prev, path, snowFlags[i] ?? false);
    prev = command.steer;
    states.push(current);
  });
  return states;
}

const repeat = <T>(value: T, n: number): T[] => Array.from({ length: n }, () => value);

describe('snow handling (spec 009 FR-002, SC-001)', () => {
  it('builds half the angle in the snow: 7.5° dry, 3.75° snow after 15 ticks of full steering', () => {
    const dry = run(atTopSpeed(), repeat(RIGHT, 15), repeat(false, 15)).at(-1) as CarState;
    const snow = run(atTopSpeed(), repeat(RIGHT, 15), repeat(true, 15)).at(-1) as CarState;
    expect(-dry.heading / DEG).toBeCloseTo(7.5, 6);
    expect(-snow.heading / DEG).toBeCloseTo(3.75, 6);
  });

  it('turns at 15°/s at full steering in the snow, above the 9.2°/s the sharpest curve needs', () => {
    const rate = (YAW_RATE_MAX * 0.5) / DEG;
    expect(rate).toBeCloseTo(15, 9);
    expect(rate).toBeGreaterThan(((TOP_SPEED / 250) * 180) / Math.PI);
  });

  it('slides after a release at 8° in the snow: 0 after 30 ticks, 1.2 to 1.6 m further sideways', () => {
    const start = atTopSpeed(-8 * DEG);
    const snow = run(start, repeat(NONE, 40), repeat(true, 40), STEER_MAX);
    const zeroAt = snow.findIndex((car) => car.heading === 0) + 1;
    expect(Math.abs(zeroAt - 30)).toBeLessThanOrEqual(1);
    expect(snow.at(-1)?.slideTo).toBeNull();
    const snowSide = Math.abs(snow.at(-1)!.offset - start.offset);
    expect(snowSide).toBeGreaterThanOrEqual(1.2);
    expect(snowSide).toBeLessThanOrEqual(1.6);

    const dry = run(start, repeat(NONE, 40), repeat(false, 40), STEER_MAX);
    expect(dry[0]?.heading).toBe(0);
    expect(Math.abs(dry.at(-1)!.offset - start.offset)).toBeLessThan(0.05);
  });

  it('finishes a slide begun 10 ticks before the stretch ends, then keeps the road', () => {
    const flags = [...repeat(true, 10), ...repeat(false, 50)];
    const states = run(atTopSpeed(-8 * DEG), repeat(NONE, 60), flags, STEER_MAX);
    const zeroAt = states.findIndex((car) => car.heading === 0) + 1;
    expect(Math.abs(zeroAt - 30)).toBeLessThanOrEqual(1);
    for (const car of states.slice(zeroAt)) expect(car.heading).toBe(0);
  });

  it('turns from the angle of the moment when steering again during a slide', () => {
    const sliding = run(atTopSpeed(-8 * DEG), repeat(NONE, 10), repeat(true, 10), STEER_MAX);
    const angle = sliding.at(-1)!.heading;
    const next = stepCar(sliding.at(-1)!, RIGHT, 0, path, true);
    expect(next.slideTo).toBeNull();
    expect(next.heading).toBeCloseTo(angle - (YAW_RATE_MAX * 0.5) / 60, 12);
    expect(SLIDE_RATE / DEG).toBeCloseTo(16, 9);
  });

  it('gives the dry car with no steering and no slide, and the dry speed with any command', () => {
    const car = atTopSpeed(-3 * DEG);
    expect(stepCar(car, NONE, 0, path, true)).toEqual(stepCar(car, NONE, 0, path, false));
    for (const command of [NONE, RIGHT, { steer: -7, brake: true }]) {
      for (const previous of [0, 15]) {
        const slow = { ...car, speed: 12 };
        expect(stepCar(slow, command, previous, path, true).speed).toBe(
          stepCar(slow, command, previous, path, false).speed,
        );
      }
    }
  });

  it('ends a slide with a crash, which sets the car parallel to the road', () => {
    const sliding = run(atTopSpeed(-8 * DEG), repeat(NONE, 5), repeat(true, 5), STEER_MAX).at(-1)!;
    expect(sliding.slideTo).not.toBeNull();
    const { car } = applyCrash(createCrashState(), sliding, 100, 4, path);
    expect(car.heading).toBe(0);
    expect(car.slideTo).toBeNull();
  });

  it('steps a race at half rate during its snow stretch', () => {
    const seed = 21;
    const road = createRoadPath(seed);
    let race = createRace(seed);
    const { startTick } = stretchTicks(dayStretches(seed, 1).snow, 1);
    while (race.tick < startTick - 1) race = stepRace(race, NONE, road);
    expect(weatherAt(race.weather, race.tick + 1)).toBe('snow');
    const inSnow = stepRace(race, RIGHT, road);
    const before = stepRace({ ...race, weather: null }, RIGHT, road);
    const turnSnow = inSnow.car.heading - race.car.heading;
    const turnDry = before.car.heading - race.car.heading;
    expect(turnSnow).toBeCloseTo(turnDry / 2, 12);
  });

  it('keeps seed 3 with no key held crashing first at tick 921 (spec 005)', () => {
    const road = createRoadPath(3);
    let race = createRace(3);
    while (race.crash.last === null && race.tick < 2000) race = stepRace(race, NONE, road);
    expect(race.crash.last?.tick).toBe(921);
  });
});
