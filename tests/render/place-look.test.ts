import { describe, expect, it } from 'vitest';
import { swatch } from '../../src/assets/palette';
import { placeAt, placeEverywhere, PLACE_CHANGE, type PlaceAt } from '../../src/core/places';
import {
  COAST_OUTLINE,
  GROUND_AHEAD,
  GROUND_COLOURS,
  OUTLINE_LIMIT,
  groundChange,
  outlineShares,
  outlineTop,
} from '../../src/render/place-look';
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

  it('shows the mountains alone in the countryside and the coast alone on the coast', () => {
    expect(outlineShares(placeEverywhere('country'))).toEqual({ mountains: 1, coast: 0 });
    expect(outlineShares(placeEverywhere('coast'))).toEqual({ mountains: 0, coast: 1 });
  });

  it('crossfades the outlines through a change, the two shares summing to one', () => {
    const into = intoCoast(1);
    for (let s = into.changeStart; s <= into.changeEnd; s += 20) {
      const shares = outlineShares(placeAt(1, s));
      expect(shares.mountains + shares.coast).toBeCloseTo(1, 9);
    }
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

  it('draws the desert and the city as the countryside until slice 2, and obeys a forced place', () => {
    for (let s = 0; s < 40_000; s += 97) {
      const drawn = drawnAt(3, null, s);
      expect(drawn.from === 'desert' || drawn.from === 'city').toBe(false);
      expect(drawn.to === 'desert' || drawn.to === 'city').toBe(false);
      expect(drawnAt(3, 'coast', s).from).toBe('coast');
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
