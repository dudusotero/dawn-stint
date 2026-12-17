import { describe, expect, it } from 'vitest';
import { cos, sin } from '../../src/core/trig';

const TWO_PI = 2 * Math.PI;

function grid(): number[] {
  const xs: number[] = [];
  for (let i = -Math.floor(TWO_PI / 0.001); i <= Math.floor(TWO_PI / 0.001); i += 1) {
    xs.push(i * 0.001);
  }
  return xs;
}

const QUARTERS = Array.from({ length: 17 }, (_, i) => ((i - 8) * Math.PI) / 4);

describe('deterministic trigonometry', () => {
  it('is within 1e-12 of Math.sin and Math.cos from −2π to 2π every 0.001 rad', () => {
    for (const x of grid()) {
      expect(Math.abs(sin(x) - Math.sin(x))).toBeLessThan(1e-12);
      expect(Math.abs(cos(x) - Math.cos(x))).toBeLessThan(1e-12);
    }
  });

  it('is within 1e-12 of Math.sin and Math.cos at every multiple of π/4', () => {
    for (const x of QUARTERS) {
      expect(Math.abs(sin(x) - Math.sin(x))).toBeLessThan(1e-12);
      expect(Math.abs(cos(x) - Math.cos(x))).toBeLessThan(1e-12);
    }
  });

  it('gives sin(0) exactly and cos(0) within 1e-13 of 1', () => {
    expect(sin(0)).toBe(0);
    expect(Math.abs(cos(0) - 1)).toBeLessThan(1e-13);
  });

  it('keeps sin odd and cos even exactly', () => {
    for (const x of [...grid(), ...QUARTERS]) {
      expect(sin(-x)).toBe(-sin(x));
      expect(cos(-x)).toBe(cos(x));
    }
  });
});
