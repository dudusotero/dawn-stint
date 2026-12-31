import { describe, expect, it } from 'vitest';
import { NITRO_SPEED } from '../../src/core/car';
import { MAX_HEADING_DEG } from '../../src/core/road-path';
import {
  BAND_WRAP,
  bandFactor,
  bandShift,
  GROUND_BANDS,
  RAIL_BANDS,
  SHOULDER_BANDS,
} from '../../src/render/speed-bands';

/** A post every 4 m (`POST_STEP` of `props.ts`, which loads Three.js). */
const POST_STEP = 4;
const ALL = { ground: GROUND_BANDS, shoulders: SHOULDER_BANDS, rails: RAIL_BANDS };

describe('the light and dark bands that show the speed', () => {
  it('repeats without a jump: the wrap is a whole number of every period', () => {
    for (const { period } of Object.values(ALL)) expect(BAND_WRAP % period).toBe(0);
    for (const bands of Object.values(ALL)) {
      for (const ahead of [-20, 0, 3.7, 55]) {
        expect(bandFactor(bands, ahead, BAND_WRAP - 1e-9)).toBeCloseTo(
          bandFactor(bands, ahead, BAND_WRAP),
          6,
        );
      }
    }
  });

  it('stays on the ground: a place keeps its band from the horizon to behind the car', () => {
    for (const bands of Object.values(ALL)) {
      for (const place of [1000.4, 1003.1, 1007.7]) {
        const far = bandFactor(bands, 120, place - 120);
        for (let distance = place - 120; distance < place + 20; distance += 0.6667) {
          expect(bandFactor(bands, place - distance, distance)).toBeCloseTo(far, 6);
        }
      }
    }
  });

  it('slides under 1 m on the ground over the whole view at the road\u2019s widest heading', () => {
    // The shift is the road distance, the bands run across the world\u2019s z.
    expect(120 * (1 - Math.cos((MAX_HEADING_DEG * Math.PI) / 180))).toBeLessThan(1);
  });

  it('is as light as it is dark, so the mean is the plain colour', () => {
    for (const bands of Object.values(ALL)) {
      let sum = 0;
      const steps = 4800;
      for (let i = 0; i < steps; i++) sum += bandFactor(bands, (i * bands.period) / steps, 0);
      expect(sum / steps).toBeCloseTo(1, 4);
      const half = bands.period / 2;
      expect(bandFactor(bands, 0, 0)).toBeCloseTo(1 + bands.amount, 6);
      expect(bandFactor(bands, half, 0)).toBeCloseTo(1 - bands.amount, 6);
    }
  });

  it('fades to the plain colour before a pixel covers half a period', () => {
    for (const bands of Object.values(ALL)) {
      for (let ahead = 0; ahead < bands.period; ahead += 0.1) {
        expect(bandFactor(bands, ahead, 0, 0, bands.period * 0.35)).toBe(1);
      }
    }
  });

  it('keeps a quarter on the snowed ground and shoulders, and all of it on the rails', () => {
    expect(bandFactor(GROUND_BANDS, 0, 0, 1)).toBeCloseTo(1.03, 6);
    expect(bandFactor(SHOULDER_BANDS, 3, 0, 1)).toBeCloseTo(0.97, 6);
    expect(bandFactor(RAIL_BANDS, 0, 0, 1)).toBeCloseTo(1.22, 6);
  });

  it('never seems to run backwards: under half a period per frame with nitro at 20 frames a second', () => {
    for (const { period } of Object.values(ALL)) {
      expect(NITRO_SPEED / 20 / period).toBeLessThan(0.5);
    }
  });

  it('stands every barrier post in the middle of a segment', () => {
    expect(RAIL_BANDS.period).toBe(2 * POST_STEP);
    for (let post = 0; post < 48; post += POST_STEP) {
      const at = bandFactor(RAIL_BANDS, post, 0);
      expect(bandFactor(RAIL_BANDS, post - 1.5, 0)).toBeCloseTo(at, 6);
      expect(bandFactor(RAIL_BANDS, post + 1.5, 0)).toBeCloseTo(at, 6);
    }
  });

  it('shifts by the road distance', () => {
    expect(bandShift(0)).toBe(0);
    expect(bandShift(100)).toBe(100 % BAND_WRAP);
  });
});
