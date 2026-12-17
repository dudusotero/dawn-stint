import { describe, expect, it } from 'vitest';
import { STEER_MAX } from '../../src/core/race';
import { nextSteer } from '../../src/input/keyboard';

/** Steering after each of `ticks` calls holding the given sides, starting from `start`. */
function hold(start: number, ticks: number, left: boolean, right: boolean): number[] {
  const values: number[] = [];
  let steer = start;
  for (let i = 0; i < ticks; i++) {
    steer = nextSteer(steer, left, right);
    values.push(steer);
  }
  return values;
}

describe('nextSteer', () => {
  it('reaches full right in 15 calls (within 30 ticks) and stays there', () => {
    const values = hold(0, 40, false, true);
    expect(STEER_MAX).toBe(15);
    expect(values.slice(0, 15)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(values.slice(14).every((v) => v === 15)).toBe(true);
  });

  it('reaches full left in 15 calls and stays there', () => {
    const values = hold(0, 40, true, false);
    expect(values.slice(0, 15)).toEqual(Array.from({ length: 15 }, (_, i) => -(i + 1)));
    expect(values.slice(14).every((v) => v === -15)).toBe(true);
  });

  it('gives 0 at once on release', () => {
    expect(nextSteer(15, false, false)).toBe(0);
    expect(nextSteer(-7, false, false)).toBe(0);
  });

  it('restarts at ±1 when the side switches', () => {
    expect(nextSteer(15, true, false)).toBe(-1);
    expect(nextSteer(-15, false, true)).toBe(1);
    expect(nextSteer(-3, false, true)).toBe(1);
  });

  it('gives 0 when both sides are held', () => {
    expect(nextSteer(0, true, true)).toBe(0);
    expect(nextSteer(10, true, true)).toBe(0);
    expect(nextSteer(-10, true, true)).toBe(0);
  });
});
