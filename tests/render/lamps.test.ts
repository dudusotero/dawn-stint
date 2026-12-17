import { describe, expect, it } from 'vitest';
import {
  LAMP_COLOURS,
  brakeLightsOn,
  brightness,
  glowColour,
  headColour,
  lampPlaces,
  tailColour,
} from '../../src/render/lamps';

const out = () => ({ r: 0, g: 0, b: 0 });

describe('brake lights (FR-005, SC-001)', () => {
  it('are on only with the brake and control', () => {
    expect(brakeLightsOn(true, true)).toBe(true);
    expect(brakeLightsOn(false, true)).toBe(false);
    expect(brakeLightsOn(true, false)).toBe(false);
    expect(brakeLightsOn(false, false)).toBe(false);
  });

  it('are brighter than the tail lights at full night', () => {
    expect(brightness(tailColour(1, true, out()))).toBeGreaterThan(
      brightness(tailColour(1, false, out())),
    );
    expect(brightness(glowColour('tail', 1, true, out()))).toBeGreaterThan(
      brightness(glowColour('tail', 1, false, out())),
    );
  });
});

describe('lamp colours (FR-001)', () => {
  it('go from off by day to on at night', () => {
    expect(tailColour(0, false, out())).toEqual(LAMP_COLOURS.tailOff);
    expect(tailColour(1, false, out())).toEqual(LAMP_COLOURS.tailOn);
    expect(headColour(0, out())).toEqual(LAMP_COLOURS.headOff);
    expect(headColour(1, out())).toEqual(LAMP_COLOURS.headOn);
    expect(glowColour('head', 0, false, out())).toEqual({ r: 0, g: 0, b: 0 });
    expect(glowColour('tail', 0, true, out())).toEqual(LAMP_COLOURS.brake);
  });
});

describe('lamp places', () => {
  it('stand at the footprint corners, outside the end face', () => {
    const [left, right] = lampPlaces(4.5, 1.9, 1.4, 'rear');
    expect(left.x).toBeCloseTo(-right.x, 12);
    expect(left.x + left.width / 2).toBeLessThanOrEqual(1.9 / 2);
    expect(left.x).toBeGreaterThan(0.4);
    expect(left.z).toBeLessThan(-4.5 / 2);
    expect(lampPlaces(4.5, 1.9, 1.4, 'front')[0].z).toBeGreaterThan(4.5 / 2);
    expect(left.y).toBeGreaterThanOrEqual(0.5);
    expect(lampPlaces(9, 2.5, 3.5, 'rear')[0].y).toBeLessThanOrEqual(1);
  });
});
