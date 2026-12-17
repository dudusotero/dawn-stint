import { describe, expect, it } from 'vitest';
import type { Stretch } from '../../src/core/weather';
import { dayStretches, weatherPlan } from '../../src/core/weather';
import {
  NO_FOG,
  NO_SNOW,
  fogFactor,
  fogLook,
  snowCover,
  snowLook,
  weatherLookAt,
} from '../../src/render/weather-look';

const SNOW: Stretch = { kind: 'snow', start: 40, end: 60 };
const FOG: Stretch = { kind: 'fog', start: 130, end: 150 };

describe('the snow as drawn (spec 009 FR-003, research R3)', () => {
  it('brings the white front from 60 m to the car over the 3 s before the start', () => {
    expect(snowLook(SNOW, 36.9)).toBe(NO_SNOW);
    expect(snowLook(SNOW, 37).front).toEqual({ kind: 'white', ahead: 60 });
    let last = Infinity;
    for (let s = 37; s < 40; s += 0.5) {
      const look = snowLook(SNOW, s);
      expect(look.front?.kind).toBe('white');
      expect(look.front!.ahead).toBeLessThan(last);
      last = look.front!.ahead;
      if (s >= 38) expect(look.front!.ahead).toBeLessThanOrEqual(40);
      expect(look.whiteAtCar).toBe(false);
      expect(look.flakes).toBeGreaterThan(0);
      // Beyond the front the ground is white, before it clear.
      expect(snowCover(look, look.front!.ahead + 2)).toBe(1);
      expect(snowCover(look, look.front!.ahead - 2)).toBe(0);
    }
    const start = snowLook(SNOW, 40);
    expect(start.front).toEqual({ kind: 'white', ahead: 0 });
    expect(snowLook(SNOW, 40.1).front).toBeNull();
    expect(start.whiteAtCar).toBe(true);
  });

  it('turns the picture behind the car white within 1 s, and keeps it white in the stretch', () => {
    expect(snowCover(snowLook(SNOW, 40.5), -20)).toBe(1);
    const full = snowLook(SNOW, 45);
    expect(full.base).toBe(1);
    expect(full.sign).toBe(0);
    expect(full.mountains).toBe(1);
    expect(full.flakes).toBe(1);
    expect(snowCover(full, -59)).toBe(1);
  });

  it('brings the clear front the same way in the last 3 s, clear behind within 1 s of the end', () => {
    const exit = snowLook(SNOW, 58);
    expect(exit.front).toEqual({ kind: 'clear', ahead: 40 });
    expect(snowCover(exit, 45)).toBe(0);
    expect(snowCover(exit, 10)).toBe(1);
    expect(exit.whiteAtCar).toBe(true);
    const end = snowLook(SNOW, 60);
    expect(end.whiteAtCar).toBe(false);
    expect(end.flakes).toBe(0);
    expect(snowCover(snowLook(SNOW, 60.99), -50)).toBe(0);
    expect(snowLook(SNOW, 61)).toBe(NO_SNOW);
  });
});

describe('the fog as drawn (spec 009 FR-004, research R5)', () => {
  it('rises over 3 s, stays 1 and falls to 0 at the end, its distances with it', () => {
    expect(fogLook(FOG, 129.99)).toBe(NO_FOG);
    expect(fogLook(FOG, 130).amount).toBe(0);
    expect(fogLook(FOG, 131.5).amount).toBeCloseTo(0.5, 12);
    const full = fogLook(FOG, 140);
    expect(full).toEqual({ amount: 1, clear: 15, hidden: 25 });
    expect(fogLook(FOG, 148.5).amount).toBeCloseTo(0.5, 12);
    expect(fogLook(FOG, 150)).toBe(NO_FOG);
    const half = fogLook(FOG, 131.5);
    expect(half.clear).toBeCloseTo(37.5, 12);
    expect(half.hidden).toBeCloseTo(42.5, 12);
  });

  it('hides nothing within 15 m and everything from 25 m at amount 1, evenly between', () => {
    const full = fogLook(FOG, 140);
    expect(fogFactor(0, full)).toBe(0);
    expect(fogFactor(15, full)).toBe(0);
    expect(fogFactor(20, full)).toBeCloseTo(0.5, 12);
    expect(fogFactor(25, full)).toBe(1);
    expect(fogFactor(200, full)).toBe(1);
    expect(fogFactor(200, NO_FOG)).toBe(0);
  });

  it('draws the rules stretches at the race tick and no weather without a plan', () => {
    const plan = weatherPlan(3);
    const { fog } = dayStretches(3, 1);
    const tick = (fog.start + 10) * 60;
    expect(weatherLookAt(plan, tick).fog.amount).toBe(1);
    expect(weatherLookAt(null, tick)).toEqual({ snow: NO_SNOW, fog: NO_FOG });
  });
});
