import { describe, expect, it } from 'vitest';
import { swatch } from '../../src/assets/palette';
import { placeAt, placeEverywhere, PLACE_CHANGE, type PlaceAt } from '../../src/core/places';
import {
  CITY_ANTENNA_TOP,
  CITY_OUTLINE,
  CITY_TOWER_TOP,
  CITY_WINDOWS,
  COAST_OUTLINE,
  DESERT_OUTLINE,
  GROUND_AHEAD,
  GROUND_COLOURS,
  LAMP_POOL_NEAREST,
  LAMP_POOL_WIDTH,
  LIGHTHOUSE_DIM,
  LIGHTHOUSE_PERIOD,
  LIGHTHOUSE_RISEN,
  LIGHTHOUSE_SWELL,
  OUTLINE_LEAD,
  OUTLINE_LIMIT,
  WINDOW_GLOW,
  cityTops,
  groundChange,
  lighthouseLamp,
  outlineShares,
  outlineTop,
  poolOffset,
  windowGlow,
} from '../../src/render/place-look';
import { BARRIER_THICKNESS } from '../../src/core/scenery';
import { ROAD_LAYOUT } from '../../src/core/road';
import { CITY_PAVEMENT_REACH } from '../../src/core/place-scenery';
import { drawnAt } from '../../src/render/place-view';

describe('the places as drawn (spec 042)', () => {
  it('keeps the coast outline within the mountains strip, left to right', () => {
    expect(outlineTop(COAST_OUTLINE)).toBeLessThanOrEqual(OUTLINE_LIMIT.coast);
    expect(COAST_OUTLINE[0]![0]).toBe(0);
    expect(COAST_OUTLINE[COAST_OUTLINE.length - 1]![0]).toBe(1);
    for (let i = 1; i < COAST_OUTLINE.length; i++) {
      expect(COAST_OUTLINE[i]![0]).toBeGreaterThan(COAST_OUTLINE[i - 1]![0]);
    }
  });

  it('shows each place’s own outline alone where the place is whole', () => {
    const none = { mountains: 0, coast: 0, desert: 0, city: 0 };
    expect(outlineShares(placeEverywhere('country'))).toEqual({ ...none, mountains: 1 });
    expect(outlineShares(placeEverywhere('coast'))).toEqual({ ...none, coast: 1 });
    expect(outlineShares(placeEverywhere('desert'))).toEqual({ ...none, desert: 1 });
    expect(outlineShares(placeEverywhere('city'))).toEqual({ ...none, city: 1 });
  });

  it('crossfades the outlines through every change, the shares summing to one', () => {
    for (let s = 0; s < 30_000; s += 20) {
      const shares = outlineShares(placeAt(1, s));
      expect(shares.mountains + shares.coast + shares.desert + shares.city).toBeCloseTo(1, 9);
      expect(Object.values(shares).filter((share) => share > 0).length).toBeLessThanOrEqual(2);
    }
    expect(OUTLINE_LEAD).toBe(60);
  });

  it('keeps the desert’s mesas within the strip and the skyline’s towers and antennas to 1.15 and 1.38', () => {
    expect(outlineTop(DESERT_OUTLINE)).toBeLessThanOrEqual(OUTLINE_LIMIT.desert);
    expect(outlineTop(CITY_OUTLINE)).toBeCloseTo(CITY_ANTENNA_TOP, 9);
    expect(cityTops()).toEqual({ towers: CITY_TOWER_TOP, antennas: CITY_ANTENNA_TOP });
    for (const outline of [DESERT_OUTLINE, CITY_OUTLINE]) {
      expect(outline[0]![0]).toBe(0);
      expect(outline[outline.length - 1]![0]).toBeCloseTo(1, 9);
      for (let i = 1; i < outline.length; i++) {
        expect(outline[i]![0]).toBeGreaterThanOrEqual(outline[i - 1]![0]);
      }
    }
    // The skyline's windows stand on its towers, under their tops.
    expect(CITY_WINDOWS.length).toBeGreaterThan(40);
    for (const [x0, y0, x1, y1] of CITY_WINDOWS) {
      expect(x1).toBeGreaterThan(x0);
      expect(y1).toBeGreaterThan(y0);
      expect(y1).toBeLessThanOrEqual(CITY_TOWER_TOP);
    }
  });

  it('lights the windows at 0.85 of the night share, none by day', () => {
    expect(windowGlow(0)).toBe(0);
    expect(windowGlow(1)).toBe(WINDOW_GLOW);
    expect(WINDOW_GLOW).toBe(0.85);
    expect(windowGlow(0.5)).toBeCloseTo(0.425, 9);
  });

  it('keeps the lighthouse dim at night and swells it for 30 ticks of every 240, only once risen', () => {
    expect(lighthouseLamp(100, 1, 0, false)).toBe(0);
    expect(lighthouseLamp(100, LIGHTHOUSE_RISEN, 1, false)).toBe(0);
    expect(lighthouseLamp(100, 0.99, 1, false)).toBeCloseTo(LIGHTHOUSE_DIM, 9);
    expect(lighthouseLamp(LIGHTHOUSE_SWELL / 2, 1, 1, false)).toBeCloseTo(1, 9);
    expect(lighthouseLamp(LIGHTHOUSE_PERIOD + LIGHTHOUSE_SWELL / 2, 1, 1, false)).toBeCloseTo(1, 9);
    let swelling = 0;
    for (let t = 0; t < LIGHTHOUSE_PERIOD; t++) {
      if (lighthouseLamp(t, 1, 1, false) > LIGHTHOUSE_DIM + 1e-9) swelling++;
    }
    expect(swelling).toBe(LIGHTHOUSE_SWELL - 1);
    // With Reduce effects it stays dim.
    for (let t = 0; t < LIGHTHOUSE_PERIOD; t += 5) {
      expect(lighthouseLamp(t, 1, 1, true)).toBeCloseTo(LIGHTHOUSE_DIM, 9);
    }
  });

  it('keeps every lamp pool off the lanes, under the lamp’s head', () => {
    const outer = ROAD_LAYOUT.barrierOffset + BARRIER_THICKNESS;
    for (let at = outer + 1.5; at <= outer + CITY_PAVEMENT_REACH; at += 0.1) {
      for (const side of [1, -1]) {
        const pool = poolOffset(side * at);
        expect(Math.sign(pool)).toBe(side);
        expect(Math.abs(pool) - LAMP_POOL_WIDTH / 2).toBeGreaterThan(LAMP_POOL_NEAREST);
      }
    }
    expect(LAMP_POOL_WIDTH).toBe(5.2);
  });

  it('gives each place a ground colour of its own', () => {
    expect(new Set(Object.values(GROUND_COLOURS)).size).toBe(4);
    expect(GROUND_COLOURS.desert).toBe(swatch('desert.ground'));
    expect(GROUND_COLOURS.city).toBe(swatch('city.ground'));
  });

  it("gives the coast a light grass of its own, neither the countryside's nor sand", () => {
    expect(GROUND_COLOURS.country).toBe(swatch('grass'));
    expect(GROUND_COLOURS.coast).toBe(swatch('coast.grass'));
    expect(GROUND_COLOURS.coast).not.toBe(GROUND_COLOURS.country);
    expect(GROUND_COLOURS.coast).not.toBe(swatch('coast.sand'));
  });

  it('blends the ground over the change ahead, and over the change under way', () => {
    const into = intoCoast(1);
    const before = into.changeStart - 100;
    const ahead = groundChange(placeAt(1, before), next(before), before);
    expect(ahead).toEqual({ from: 'country', to: 'coast', start: 100, end: 100 + PLACE_CHANGE });
    const far = into.changeStart - GROUND_AHEAD - 50;
    expect(groundChange(placeAt(1, far), next(far), far).to).toBe('country');
    const mid = into.changeStart + 150;
    const under = groundChange(placeAt(1, mid), null, mid);
    expect(under).toEqual({ from: 'country', to: 'coast', start: -150, end: 150 });
  });

  it('draws the seed’s places as the rules have them, and obeys a forced place', () => {
    for (let s = 0; s < 40_000; s += 97) {
      expect(drawnAt(3, null, s)).toEqual(placeAt(3, s));
      expect(drawnAt(3, 'coast', s).from).toBe('coast');
      expect(drawnAt(3, 'city', s).to).toBe('city');
    }
  });
});

/** The place inside the next change, as the stage reads it. */
function next(s: number): PlaceAt {
  return placeAt(1, placeAt(1, s).nextChange + 1);
}

/** The first change into the coast on seed `seed`'s road. */
function intoCoast(seed: number): PlaceAt {
  for (let s = 0; s < 40_000; s += 10) {
    const at = placeAt(seed, s);
    if (at.to === 'coast' && at.from !== 'coast') return at;
  }
  throw new Error('no change into the coast');
}
