import { describe, expect, it } from 'vitest';
import {
  LAMP_COLOURS,
  brakeLightsOn,
  brightness,
  glowColour,
  headColour,
  lampPlaces,
  signalColour,
  signalPlaces,
  tailColour,
} from '../../src/render/lamps';
import { swatch } from '../../src/assets/palette';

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

describe('turn signals (spec 025 FR-006)', () => {
  it('stand at the front and rear corners of the signalling side, outside its face', () => {
    const [front, rear] = signalPlaces(4.2, 2.1, 1.4, 'left');
    expect(front.x).toBeGreaterThan(2.1 / 2 - 0.3);
    expect(front.x).toBeLessThan(2.1 / 2);
    expect(rear.x).toBe(front.x);
    expect(front.z).toBeGreaterThan(0);
    expect(rear.z).toBe(-front.z);
    expect(front.z).toBeLessThan(4.2 / 2);
    expect(front.y).toBe(lampPlaces(4.2, 2.1, 1.4, 'rear')[0].y);
    const [right] = signalPlaces(4.2, 2.1, 1.4, 'right');
    expect(right.x).toBe(-front.x);
  });

  it('are the palette’s amber when lit, told apart from the tail and brake lights', () => {
    const lit = signalColour(true, out());
    const hex = (c: { r: number; g: number; b: number }) =>
      (Math.round(c.r * 255) << 16) | (Math.round(c.g * 255) << 8) | Math.round(c.b * 255);
    expect(hex(lit)).toBe(swatch('amber'));
    expect(lit).toEqual(LAMP_COLOURS.signalOn);
    expect(brightness(signalColour(false, out()))).toBeLessThan(brightness(lit) / 3);
    for (const red of [LAMP_COLOURS.tailOn, LAMP_COLOURS.brake]) {
      // Amber has far more green than the reds.
      expect(lit.g - red.g).toBeGreaterThan(0.3);
    }
  });
});
