import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { dayStretches, snowCover, stretchTicks, weatherPlan } from '../../src/core/weather';
import {
  FLAKE_COUNT,
  NO_FOG,
  NO_SNOW,
  REDUCED_FLAKE_SHARE,
  flakesDrawn,
  coverAhead,
  coversAhead,
  farCover,
  fogFactor,
  veilsAhead,
  weatherLookAt,
} from '../../src/render/weather-look';

const SEED = 7;
const plan = weatherPlan(SEED);
const snow = stretchTicks(dayStretches(SEED, 1).snow, 1);
const fog = stretchTicks(dayStretches(SEED, 1).fog, 1);
const snowAt = (tick: number) => weatherLookAt(plan, tick).snow;
const fogAt = (tick: number) => weatherLookAt(plan, tick).fog;

describe('the snow as drawn (spec 018 FR-003)', () => {
  it('US1-1: flakes and the far places first, then the road at the car, evenly over 10 s', () => {
    expect(farCover(snowAt(snow.startTick - 480))).toBe(0);
    // Between 8 and 5 s before the stretch only the flakes, the mountains and the far road change.
    const early = snowAt(snow.startTick - 330);
    expect(farCover(early)).toBeGreaterThan(0.2);
    expect(coverAhead(early, 0)).toBe(0);
    for (let s = -5; s <= 5; s++) {
      expect(coverAhead(snowAt(snow.startTick + s * 60), 0)).toBeCloseTo((s + 5) / 10, 12);
    }
  });

  it('shows at each place the cover the car will have there at top speed, the car its own', () => {
    for (let tick = snow.startTick - 600; tick <= snow.endTick + 600; tick += 37) {
      const look = snowAt(tick);
      for (const d of [0, 10, 60, 120]) {
        expect(coverAhead(look, d)).toBeCloseTo(snowCover(plan, tick + (d / 40) * 60), 12);
      }
      expect(coverAhead(look, -50)).toBe(coverAhead(look, 0));
      expect(coverAhead(look, 400)).toBe(coverAhead(look, 120));
    }
  });

  it('US1-2: draws no line across the road: at most 0.025 in 10 m and 0.1 in a second', () => {
    for (let tick = snow.startTick - 540; tick <= snow.endTick + 360; tick += 10) {
      const covers = [coverAhead(snowAt(tick), 0), ...coversAhead(snowAt(tick))];
      const later = [coverAhead(snowAt(tick + 60), 0), ...coversAhead(snowAt(tick + 60))];
      covers.forEach((cover, i) => {
        if (i > 0) expect(Math.abs(cover - covers[i - 1]!)).toBeLessThanOrEqual(0.025 + 1e-9);
        expect(Math.abs(later[i]! - cover)).toBeLessThanOrEqual(0.1 + 1e-9);
      });
    }
  });

  it('US1-3: melts over 10 s, the far places before the near ones, the flakes gone first', () => {
    let last = 1;
    for (let tick = snow.endTick - 300; tick <= snow.endTick + 300; tick += 30) {
      const look = snowAt(tick);
      expect(coverAhead(look, 0)).toBeLessThanOrEqual(last);
      expect(coverAhead(look, 60)).toBeLessThanOrEqual(coverAhead(look, 0));
      expect(farCover(look)).toBeLessThanOrEqual(coverAhead(look, 60));
      last = coverAhead(look, 0);
    }
    expect(last).toBe(0);
    expect(farCover(snowAt(snow.endTick + 120))).toBe(0);
    expect(coverAhead(snowAt(snow.endTick + 119), 0)).toBeGreaterThan(0.3);
  });
});

describe('the fog as drawn (spec 018 FR-004)', () => {
  it('US3-1: thickens evenly over the 8 s before its stretch and lifts over its last 8 s', () => {
    for (let s = 0; s <= 8; s++) {
      expect(fogAt(fog.startTick - 480 + s * 60).amount).toBeCloseTo(s / 8, 12);
      expect(fogAt(fog.endTick - 480 + s * 60).amount).toBeCloseTo(1 - s / 8, 12);
    }
    const half = veilsAhead(fogAt(fog.startTick - 240));
    expect(half[0]).toBe(0);
    expect(half.slice(2)).toEqual(Array.from({ length: 10 }, () => 0.5));
  });

  it('US3-2: full fog is the view of spec 009: clear to 15 m, hidden from 25 m, evenly between', () => {
    const full = fogAt(fog.startTick);
    expect(full.amount).toBe(1);
    for (const [distance, veil] of [
      [0, 0],
      [15, 0],
      [20, 0.5],
      [25, 1],
      [200, 1],
    ] as const) {
      expect(fogFactor(distance, full)).toBeCloseTo(veil, 12);
    }
    expect(fogFactor(200, NO_FOG)).toBe(0);
  });

  it('US3-3: full at least 7 s at night, gone at the sunrise and never with the snow', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const race = weatherPlan(seed);
      for (let day = 1; day <= 20; day++) {
        const stretch = stretchTicks(dayStretches(seed, day).fog, day);
        const first = (day - 1) * DAY_TICKS;
        const amount = (tick: number) => weatherLookAt(race, tick).fog.amount;
        expect(amount(stretch.startTick)).toBe(1);
        expect(amount(stretch.endTick - 480)).toBe(1);
        expect(stretch.endTick - 480 - stretch.startTick).toBeGreaterThanOrEqual(420);
        expect(stretch.startTick - first).toBeGreaterThanOrEqual(117 * 60);
        expect(amount(first + DAY_TICKS)).toBe(0);
        const clear = stretchTicks(dayStretches(seed, day).snow, day).endTick + 300;
        expect(snowCover(race, clear)).toBe(0);
        expect(stretch.startTick - 480).toBeGreaterThan(clear);
        expect(amount(stretch.startTick - 480)).toBe(0);
      }
    }
  });

  it('changes by at most 1/480 from any tick to the next', () => {
    let last = 0;
    for (let tick = 0; tick <= 2 * DAY_TICKS; tick++) {
      const { amount } = fogAt(tick);
      if (Math.abs(amount - last) > 1 / 480 + 1e-6) expect.fail(`tick ${tick}`);
      last = amount;
    }
  });

  it('draws no weather without a plan', () => {
    expect(weatherLookAt(null, fog.startTick)).toEqual({ snow: NO_SNOW, fog: NO_FOG });
  });
});

describe('the flakes drawn (spec 053 FR-006)', () => {
  it('draws none with Reduce effects, and the snow’s share of 400 without', () => {
    expect(FLAKE_COUNT).toBe(400);
    expect(REDUCED_FLAKE_SHARE).toBe(0);
    for (const share of [0, 0.1, 0.5, 0.75, 1]) {
      expect(flakesDrawn(share, true)).toBe(0);
      expect(flakesDrawn(share, false)).toBe(Math.round(400 * share));
    }
  });
});
