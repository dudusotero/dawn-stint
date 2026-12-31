import { describe, expect, it } from 'vitest';
import {
  SLIDE_RATE,
  STEER_MAX,
  TOP_SPEED,
  YAW_RATE_MAX,
  createCar,
  steerShare,
  stepCar,
  type CarState,
} from '../../src/core/car';
import { applyCrash, createCrashState } from '../../src/core/crash';
import { createRace, stepRace, type InputCommand } from '../../src/core/race';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { dayStretches, snowCover, stretchTicks, weatherPlan } from '../../src/core/weather';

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

/** Runs `commands.length` ticks, the i-th under the snow cover `covers[i]`. */
function run(car: CarState, commands: InputCommand[], covers: number[], previous = 0) {
  const states: CarState[] = [];
  let current = car;
  let prev = previous;
  commands.forEach((command, i) => {
    current = stepCar(current, command, prev, path, covers[i] ?? 0);
    prev = command.steer;
    states.push(current);
  });
  return states;
}

const TO_ZERO_TICK = (states: CarState[]) => states.findIndex((car) => car.heading === 0) + 1;

const repeat = <T>(value: T, n: number): T[] => Array.from({ length: n }, () => value);

describe('snow handling (spec 009 FR-002, SC-001)', () => {
  it('builds half the angle in the snow: 7.5° dry, 3.75° snow after 10 ticks of full steering (spec 048: 45°/s)', () => {
    const dry = run(atTopSpeed(), repeat(RIGHT, 10), repeat(0, 10)).at(-1) as CarState;
    const snow = run(atTopSpeed(), repeat(RIGHT, 10), repeat(1, 10)).at(-1) as CarState;
    expect(-dry.heading / DEG).toBeCloseTo(7.5, 6);
    expect(-snow.heading / DEG).toBeCloseTo(3.75, 6);
  });

  it('turns at 22.5°/s at full steering in the snow (spec 048), above the 9.2°/s the sharpest curve needs', () => {
    const rate = (YAW_RATE_MAX * 0.5) / DEG;
    expect(rate).toBeCloseTo(22.5, 9);
    expect(rate).toBeGreaterThan(((TOP_SPEED / 250) * 180) / Math.PI);
  });

  it('slides after a release at 8° in the snow: 0 after 30 ticks, 1.2 to 1.6 m further sideways', () => {
    const start = atTopSpeed(-8 * DEG);
    const snow = run(start, repeat(NONE, 40), repeat(1, 40), STEER_MAX);
    const zeroAt = snow.findIndex((car) => car.heading === 0) + 1;
    expect(Math.abs(zeroAt - 30)).toBeLessThanOrEqual(1);
    expect(snow.at(-1)?.slideTo).toBeNull();
    const snowSide = Math.abs(snow.at(-1)!.offset - start.offset);
    expect(snowSide).toBeGreaterThanOrEqual(1.2);
    expect(snowSide).toBeLessThanOrEqual(1.6);

    // A dry road turns back at 45°/s (spec 048 FR-003): 0 within 11 ticks, under 0.5 m further.
    const dry = run(start, repeat(NONE, 40), repeat(0, 40), STEER_MAX);
    expect(dry[0]!.heading / DEG).toBeCloseTo(-7.25, 9);
    expect(TO_ZERO_TICK(dry)).toBe(11);
    expect(Math.abs(dry.at(-1)!.offset - start.offset)).toBeLessThan(0.5);
  });

  it('turns from the angle of the moment when steering again during a slide', () => {
    const sliding = run(atTopSpeed(-8 * DEG), repeat(NONE, 10), repeat(1, 10), STEER_MAX);
    const angle = sliding.at(-1)!.heading;
    const next = stepCar(sliding.at(-1)!, RIGHT, 0, path, 1);
    expect(next.slideTo).toBeNull();
    expect(next.heading).toBeCloseTo(angle - (YAW_RATE_MAX * 0.5) / 60, 12);
    expect(SLIDE_RATE / DEG).toBeCloseTo(16, 9);
  });

  it('gives the dry car with no steering and no slide, and the dry speed with any command', () => {
    const car = atTopSpeed(-3 * DEG);
    expect(stepCar(car, NONE, 0, path, 1)).toEqual(stepCar(car, NONE, 0, path, 0));
    for (const command of [NONE, RIGHT, { steer: -7, brake: true }]) {
      for (const previous of [0, 15]) {
        const slow = { ...car, speed: 12 };
        expect(stepCar(slow, command, previous, path, 1).speed).toBe(
          stepCar(slow, command, previous, path, 0).speed,
        );
      }
    }
  });

  it('ends a slide with a crash, which sets the car parallel to the road', () => {
    const sliding = run(atTopSpeed(-8 * DEG), repeat(NONE, 5), repeat(1, 5), STEER_MAX).at(-1)!;
    expect(sliding.slideTo).not.toBeNull();
    const { car } = applyCrash(createCrashState(), sliding, 100, 4, path);
    expect(car.heading).toBe(0);
    expect(car.slideTo).toBeNull();
  });

  it('steps a race at the rate of the cover of its tick', () => {
    const seed = 21;
    const road = createRoadPath(seed);
    let race = createRace(seed);
    const { startTick } = stretchTicks(dayStretches(seed, 1).snow, 1);
    while (race.tick < startTick - 1) race = stepRace(race, NONE, road);
    expect(snowCover(race.weather, race.tick + 1)).toBe(0.5);
    const inSnow = stepRace(race, RIGHT, road);
    const before = stepRace({ ...race, weather: null }, RIGHT, road);
    const turnSnow = inSnow.car.heading - race.car.heading;
    const turnDry = before.car.heading - race.car.heading;
    expect(turnSnow).toBeCloseTo(turnDry * 0.75, 12);
  });

  it('keeps seed 3 with no key held crashing first at tick 1304 (spec 005; spec 049 moved it from 1739, spec 048 from 921)', () => {
    const road = createRoadPath(3);
    let race = createRace(3);
    while (race.crash.last === null && race.tick < 2000) race = stepRace(race, NONE, road);
    expect(race.crash.last?.tick).toBe(1304);
  });
});

describe('the handling follows the cover (spec 018 FR-002, SC-002)', () => {
  const TO_ZERO = (states: CarState[]) => states.findIndex((car) => car.heading === 0) + 1;

  it('US2-1: steers at 1, 0.875, 0.75 and 0.5 of the dry rate, followable at every cover (US2-4)', () => {
    const covers = [0, 0.25, 0.5, 1];
    const angles = covers.map(
      (cover) => -run(atTopSpeed(), repeat(RIGHT, 10), repeat(cover, 10)).at(-1)!.heading,
    );
    expect(angles.map((angle) => Number((angle / angles[0]!).toFixed(9)))).toEqual([
      1, 0.875, 0.75, 0.5,
    ]);
    const sharpest = TOP_SPEED / 200;
    for (let cover = 0; cover <= 1; cover += 0.05) {
      const rate = (YAW_RATE_MAX * steerShare(cover)) / DEG;
      expect(rate).toBeGreaterThanOrEqual(15);
      expect(rate).toBeGreaterThan(sharpest / DEG);
    }
  });

  it('US2-2: changes the steering by at most 0.00084 from tick to tick through the arrival', () => {
    const seed = 21;
    const { startTick } = stretchTicks(dayStretches(seed, 1).snow, 1);
    const plan = weatherPlan(seed);
    let last = 1;
    for (let tick = startTick - 301; tick <= startTick + 301; tick++) {
      const share = steerShare(snowCover(plan, tick));
      expect(share).toBeLessThanOrEqual(last);
      expect(last - share).toBeLessThanOrEqual(0.00084);
      last = share;
    }
    expect(last).toBe(0.5);
  });

  it('US2-3: turns back for 11, 11, 15 and 30 ticks after a release at 8°, never quicker than dry (spec 048 FR-003)', () => {
    const ticks = [0, 0.25, 0.5, 1].map((cover) =>
      TO_ZERO(run(atTopSpeed(-8 * DEG), repeat(NONE, 40), repeat(cover, 40), STEER_MAX)),
    );
    [11, 11, 15, 30].forEach((expected, i) => {
      expect(Math.abs(ticks[i]! - expected)).toBeLessThanOrEqual(1);
    });
  });

  it('ends a slide begun 10 ticks before the stretch ends within 17 ticks, within 11 ticks of a dry road', () => {
    const seed = 21;
    const { endTick } = stretchTicks(dayStretches(seed, 1).snow, 1);
    const plan = weatherPlan(seed);
    const release = (from: number) => {
      const covers = Array.from({ length: 60 }, (_, i) => snowCover(plan, from + i));
      return run(atTopSpeed(-8 * DEG), repeat(NONE, 60), covers, STEER_MAX);
    };
    expect(TO_ZERO(release(endTick - 10))).toBeLessThanOrEqual(17);
    // Released at any tick of the melt, the turn is over within 11 ticks of a clear road (spec 048:
    // the rest of the turn goes on at the dry 45°/s).
    for (let tick = endTick - 300; tick < endTick + 300; tick++) {
      const states = release(tick);
      const clear = states.findIndex((_, i) => snowCover(plan, tick + i) === 0);
      if (clear >= 0 && clear + 10 < states.length) expect(states[clear + 10]!.slideTo).toBeNull();
    }
  });

  it('gives the same car at every tick on a dry road and in full snow (re-pinned by spec 048)', () => {
    // The sums over 900 ticks of the same commands on seed 7's road, recorded from spec 048's rules
    // (v0.13.0's sums were 266634.83/-852.16/13.106 dry and 266687.80/-1070.74/13.313 in snow).
    const before = [
      { distance: 266410.41080993, offset: -2092.1344574250547, heading: 8.739780376139699 },
      { distance: 266613.61729210836, offset: -1867.0568295719906, heading: 10.722189904098201 },
    ];
    for (const cover of [0, 1]) {
      const road = createRoadPath(7);
      let car: CarState = { ...createCar(), speed: TOP_SPEED };
      let previous = 0;
      const sum = { distance: 0, offset: 0, heading: 0 };
      for (let i = 0; i < 900; i++) {
        const steer = i % 45 < 12 ? (Math.floor(i / 45) % 2 ? 15 : -9) : 0;
        car = stepCar(car, { steer, brake: i % 200 > 180 }, previous, road, cover);
        previous = steer;
        sum.distance += car.distance;
        sum.offset += car.offset;
        sum.heading += car.heading;
      }
      expect(sum).toEqual(before[cover]);
    }
  });
});
