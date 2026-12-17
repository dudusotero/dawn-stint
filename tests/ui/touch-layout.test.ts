import { describe, expect, it } from 'vitest';
import {
  BRAKE_SIZE,
  RING_RADIUS,
  brakeRect,
  joystickCentre,
  knobOffset,
  onJoystickHalf,
  plainArea,
  steerFor,
  type TouchArea,
} from '../../src/ui/touch-layout';

const portrait = plainArea(390, 844, 0.175 * 844, 'left');

describe('steerFor', () => {
  it('follows SC-002: 0, 0, 4, 11, 15, 15 for 0, 8, 20, 44, 56, 80 px, mirrored to the left', () => {
    const distances = [0, 8, 20, 44, 56, 80];
    expect(distances.map((d) => steerFor(d))).toEqual([0, 0, 4, 11, 15, 15]);
    expect(distances.map((d) => steerFor(-d))).toEqual([0, 0, -4, -11, -15, -15]);
  });

  it('gives whole numbers within ±15, growing with the distance', () => {
    let previous = 0;
    for (let d = 0; d <= 100; d += 0.5) {
      const steer = steerFor(d);
      expect(Number.isInteger(steer)).toBe(true);
      expect(steer).toBeGreaterThanOrEqual(previous);
      expect(steer).toBeLessThanOrEqual(15);
      expect(Object.is(steerFor(-d), -steer) || steer === 0).toBe(true);
      previous = steer;
    }
  });

  it('rounds halves away from zero', () => {
    // 15 × (d − 8) / 48 = 2.5 at d = 16.
    expect(steerFor(16)).toBe(3);
    expect(steerFor(-16)).toBe(-3);
  });

  it('never gives negative zero', () => {
    expect(Object.is(steerFor(-4), 0)).toBe(true);
  });
});

describe('knobOffset', () => {
  it('follows the finger up to the ring', () => {
    expect(knobOffset(30)).toBe(30);
    expect(knobOffset(80)).toBe(RING_RADIUS);
    expect(knobOffset(-80)).toBe(-RING_RADIUS);
  });
});

describe('joystickCentre', () => {
  it('stays at the finger where the ring fits', () => {
    expect(joystickCentre(290, 500, portrait)).toEqual({ x: 290, y: 500 });
  });

  it('keeps the whole ring inside the screen near an edge', () => {
    const centre = joystickCentre(380, 830, portrait);
    expect(centre.x).toBe(390 - RING_RADIUS);
    expect(centre.y).toBe(844 - RING_RADIUS);
  });

  it('keeps the whole ring below the horizon line', () => {
    expect(joystickCentre(290, 60, portrait).y).toBe(portrait.horizonY + RING_RADIUS);
  });

  it('keeps the ring inside the safe-area insets', () => {
    const area: TouchArea = {
      ...portrait,
      safe: { left: 0, top: 47, right: 390, bottom: 810 },
    };
    expect(joystickCentre(290, 840, area).y).toBe(810 - RING_RADIUS);
  });
});

describe('the halves and the brake button', () => {
  it('puts the joystick on the right half and the brake bottom left by default', () => {
    expect(onJoystickHalf(195, portrait)).toBe(true);
    expect(onJoystickHalf(194, portrait)).toBe(false);
    expect(brakeRect(portrait)).toEqual({ x: 16, y: 844 - 16 - 88, width: 88, height: 88 });
  });

  it('mirrors both across the vertical middle with the sides swapped', () => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const) {
      const left = plainArea(width, height, 0.175 * height, 'left');
      const right = { ...left, side: 'right' as const };
      const a = brakeRect(left);
      const b = brakeRect(right);
      expect(b.x).toBe(width - a.x - BRAKE_SIZE);
      expect(b.y).toBe(a.y);
      expect(onJoystickHalf(width * 0.25, right)).toBe(true);
      expect(onJoystickHalf(width * 0.75, right)).toBe(false);
    }
  });
});
