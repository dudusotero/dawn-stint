import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace, type InputCommand } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { createTitleDrive } from '../../src/core/title-drive';
import { trafficPlan } from '../../src/core/traffic';
import {
  FOG_WINDOW,
  SNOW_RAMP_SECONDS,
  SNOW_WINDOW,
  STRETCH_MAX,
  STRETCH_MIN,
  dayStretches,
  nextStretch,
  snowCover,
  stretchTicks,
  weatherAt,
  weatherPlan,
} from '../../src/core/weather';

describe('the weather stretches (spec 009 FR-001, SC-001)', () => {
  it('gives every day of 1000 seeds one snow stretch in daylight and one fog stretch at night', () => {
    const snowStarts = new Set<number>();
    const snowLengths = new Set<number>();
    const fogStarts = new Set<number>();
    const fogLengths = new Set<number>();
    for (let seed = 0; seed < 1000; seed++) {
      for (let day = 1; day <= 20; day++) {
        const { snow, fog } = dayStretches(seed, day);
        for (const [stretch, window] of [
          [snow, SNOW_WINDOW],
          [fog, FOG_WINDOW],
        ] as const) {
          expect(Number.isInteger(stretch.start) && Number.isInteger(stretch.end)).toBe(true);
          expect(stretch.start).toBeGreaterThanOrEqual(window.from);
          expect(stretch.end).toBeLessThanOrEqual(window.to);
          expect(stretch.end - stretch.start).toBeGreaterThanOrEqual(STRETCH_MIN);
          expect(stretch.end - stretch.start).toBeLessThanOrEqual(STRETCH_MAX);
        }
        expect(snow.kind).toBe('snow');
        expect(fog.kind).toBe('fog');
        snowStarts.add(snow.start);
        snowLengths.add(snow.end - snow.start);
        fogStarts.add(fog.start);
        fogLengths.add(fog.end - fog.start);
      }
    }
    for (const values of [snowStarts, snowLengths, fogStarts, fogLengths]) {
      expect(values.size).toBeGreaterThanOrEqual(5);
    }
  });

  it('gives the same stretches for the same seed, and others for another seed', () => {
    expect(dayStretches(42, 3)).toEqual(dayStretches(42, 3));
    const a = [1, 2, 3].map((day) => dayStretches(7, day));
    const b = [1, 2, 3].map((day) => dayStretches(8, day));
    expect(a).not.toEqual(b);
  });

  it('puts a tick in a stretch from its start tick to the tick before its end', () => {
    const plan = weatherPlan(5);
    for (const day of [1, 2]) {
      const { snow, fog } = dayStretches(5, day);
      for (const stretch of [snow, fog]) {
        const { startTick, endTick } = stretchTicks(stretch, day);
        expect(startTick).toBe((day - 1) * DAY_TICKS + stretch.start * TICKS_PER_SECOND);
        expect(weatherAt(plan, startTick - 1)).toBe('none');
        expect(weatherAt(plan, startTick)).toBe(stretch.kind);
        expect(weatherAt(plan, endTick - 1)).toBe(stretch.kind);
        expect(weatherAt(plan, endTick)).toBe('none');
      }
    }
    expect(weatherAt(null, stretchTicks(dayStretches(5, 1).snow, 1).startTick)).toBe('none');
  });

  it('names the next stretch to start, the next day snow after the night fog', () => {
    const plan = weatherPlan(9);
    const { snow, fog } = dayStretches(9, 1);
    expect(nextStretch(plan, 0)).toEqual({ kind: 'snow', startTick: snow.start * 60 });
    expect(nextStretch(plan, snow.start * 60)).toEqual({ kind: 'fog', startTick: fog.start * 60 });
    const tomorrow = dayStretches(9, 2).snow;
    expect(nextStretch(plan, fog.start * 60)).toEqual({
      kind: 'snow',
      startTick: DAY_TICKS + tomorrow.start * 60,
    });
  });

  it('keeps the same weather at every tick of a day whatever the inputs, and the traffic unchanged', () => {
    // Seed 1: seed 11's cars are busted by the police (spec 026) before the day ends, and since
    // spec 049 so is seed 7's car with no key (at 9 959).
    const seed = 1;
    const pathA = createRoadPath(seed);
    const pathB = createRoadPath(seed);
    let a = createRace(seed);
    let b = createRace(seed);
    const right: InputCommand = { steer: 15, brake: false };
    const none: InputCommand = { steer: 0, brake: false };
    for (let i = 0; i < DAY_TICKS; i++) {
      a = stepRace(a, none, pathA);
      b = stepRace(b, i % 90 < 10 ? right : none, pathB);
      expect(weatherAt(a.weather, a.tick)).toBe(weatherAt(b.weather, b.tick));
    }
    expect(a.weather).toEqual(b.weather);
    expect(a.traffic).toEqual(trafficPlan(seed));
  });

  it('keeps the stretches of spec 009 for every seed (spec 018 FR-001)', () => {
    const of = (seed: number, day: number) => {
      const { snow, fog } = dayStretches(seed, day);
      return [snow.start, snow.end, fog.start, fog.end];
    };
    expect(of(0, 1)).toEqual([21, 43, 147, 168]);
    expect(of(7, 1)).toEqual([20, 43, 153, 175]);
    expect(of(42, 3)).toEqual([56, 72, 131, 154]);
    expect(of(123456, 20)).toEqual([50, 68, 153, 168]);
  });

  it('gives the title drive no weather', () => {
    expect(createTitleDrive(4).race.weather).toBeNull();
    expect(createRace(4).weather).toEqual(weatherPlan(4));
  });
});

describe("the snow's cover (spec 018 FR-001, SC-001)", () => {
  const HALF = (SNOW_RAMP_SECONDS / 2) * TICKS_PER_SECOND;

  it('is 0, 0.5 and 1 around the start and the end of every stretch, full inside the daylight', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const plan = weatherPlan(seed);
      for (let day = 1; day <= 20; day++) {
        const { startTick, endTick } = stretchTicks(dayStretches(seed, day).snow, day);
        const at = [startTick - HALF, startTick, startTick + HALF];
        const out = [endTick - HALF, endTick, endTick + HALF];
        expect(at.map((tick) => snowCover(plan, tick))).toEqual([0, 0.5, 1]);
        expect(out.map((tick) => snowCover(plan, tick))).toEqual([1, 0.5, 0]);
        // Full snow: at least 300 ticks, within 18 s to 90 s of the day.
        expect(endTick - startTick - 2 * HALF).toBeGreaterThanOrEqual(300);
        const first = (day - 1) * DAY_TICKS;
        expect(startTick + HALF - first).toBeGreaterThanOrEqual(SNOW_WINDOW.from * 60);
        expect(endTick - HALF - first).toBeLessThanOrEqual(SNOW_WINDOW.to * 60);
      }
    }
  });

  it('changes by at most 1/600 from any tick to the next, across the turn of the day', () => {
    for (let seed = 0; seed < 20; seed++) {
      const plan = weatherPlan(seed);
      let last = snowCover(plan, 0);
      for (let tick = 1; tick <= 2 * DAY_TICKS; tick++) {
        const cover = snowCover(plan, tick);
        if (Math.abs(cover - last) > 1 / 600 + 1e-6) expect.fail(`seed ${seed}, tick ${tick}`);
        last = cover;
      }
    }
  });

  it('is 0 for a race with no weather', () => {
    expect(snowCover(null, stretchTicks(dayStretches(5, 1).snow, 1).startTick)).toBe(0);
  });
});
