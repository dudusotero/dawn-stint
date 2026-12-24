/**
 * The canister's look (spec 034 SC-005's unit part, US2-1, FR-002, plan D3): the turn and the pulse
 * from the drawn tick, none with Reduce effects, the beam's own fog veil while the rest keeps 15 m and
 * 25 m, the beam within the body's width and the glow within a lane.
 */
import { describe, expect, it } from 'vitest';
import {
  BEAM_COLUMNS,
  BEAM_STRENGTH,
  BEAM_WIDTH,
  CANISTER_WIDTH,
  GLOW_SIZE,
  REDUCED_BEAM_SHARE,
  beamVeil,
  canisterLook,
} from '../../src/render/canister-look';
import { FOG_CLEAR, FOG_HIDDEN } from '../../src/render/weather-look';
import { ROAD_LAYOUT, laneCentre } from '../../src/core/road';

describe('the canister look', () => {
  it('turns once in 4 s and pulses between 80 % and 100 % once a second, from the drawn tick', () => {
    expect(canisterLook(0, false).angle).toBe(0);
    expect(canisterLook(60, false).angle).toBeCloseTo(Math.PI / 2);
    expect(canisterLook(240, false).angle).toBeCloseTo(0);
    expect(canisterLook(0, false).beamStrength).toBeCloseTo(BEAM_STRENGTH);
    expect(canisterLook(30, false).beamStrength).toBeCloseTo(BEAM_STRENGTH * 0.8);
    expect(canisterLook(17.5, false)).toEqual(canisterLook(17.5, false));
    for (let tick = 0; tick < 120; tick += 7) {
      const { beamStrength } = canisterLook(tick, false);
      expect(beamStrength).toBeGreaterThanOrEqual(BEAM_STRENGTH * 0.8 - 1e-9);
      expect(beamStrength).toBeLessThanOrEqual(0.5);
    }
  });

  it('stands still and steady at 0.6 of the strength with Reduce effects (US2-1)', () => {
    for (const tick of [0, 13, 60, 61, 119.5]) {
      expect(canisterLook(tick, true)).toEqual({
        angle: 0,
        beamStrength: BEAM_STRENGTH * REDUCED_BEAM_SHARE,
        dimmed: false,
      });
    }
  });

  it('veils the beam from 60 m to 90 m by the fog amount, the rest still at 15 m and 25 m', () => {
    expect(beamVeil(60, 1)).toBe(0);
    expect(beamVeil(75, 1)).toBeCloseTo(0.5);
    expect(beamVeil(90, 1)).toBe(1);
    expect(beamVeil(120, 0.5)).toBe(0.5);
    expect(beamVeil(90, 0)).toBe(0);
    expect(FOG_CLEAR).toBe(15);
    expect(FOG_HIDDEN).toBe(25);
  });

  it('keeps the beam within the body and the glow within a lane', () => {
    expect(BEAM_WIDTH).toBeLessThanOrEqual(CANISTER_WIDTH);
    for (const column of BEAM_COLUMNS)
      expect(Math.abs(column.x)).toBeLessThanOrEqual(BEAM_WIDTH / 2);
    expect(GLOW_SIZE).toBeLessThanOrEqual(
      Math.abs(laneCentre(ROAD_LAYOUT, 1) - laneCentre(ROAD_LAYOUT, 0)),
    );
  });
});
