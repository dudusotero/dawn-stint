/**
 * Spec 042 FR-003, FR-005, FR-006: the shore's ribbons as numbers. The columns stay in order
 * wherever the foam and the waterline are (a column that passed another would fold the ribbon over
 * itself: the saw-toothed foam of the first build), the sand goes on under the foam, the foam
 * stands still with Reduce effects, and every colour is a swatch of the coast's table or lies
 * between two.
 */
import { describe, expect, it } from 'vitest';
import { swatch } from '../../src/assets/palette';
import { shoreOffset } from '../../src/core/place-scenery';
import { placeEverywhere } from '../../src/core/places';
import { ROAD_LAYOUT } from '../../src/core/road';
import {
  BEACH,
  FOAM_REACH,
  SEA,
  SHOULDER_EDGE,
  columnAt,
  columnColour,
  foamShift,
} from '../../src/render/shore-look';

const SHIFTS = [-FOAM_REACH, -FOAM_REACH / 2, 0, FOAM_REACH / 2, FOAM_REACH];

/** Waterlines of a whole coast on several roads, and one far out during a change. */
const SHORES = [
  ...[1, 2, 3, 4].flatMap((seed) =>
    Array.from({ length: 200 }, (_, i) =>
      shoreOffset(seed, ROAD_LAYOUT, i * 5, () => placeEverywhere('coast')),
    ),
  ),
  60,
  125,
];

describe('the shore’s ribbons (spec 042 FR-003, FR-005)', () => {
  it('keeps every ribbon’s columns in order across, wherever the foam is', () => {
    for (const shore of SHORES) {
      for (const shift of SHIFTS) {
        for (const columns of [BEACH, SEA]) {
          const at = columns.map((column) => columnAt(column, shore, shift));
          for (let k = 1; k < at.length; k++) expect(at[k]!).toBeGreaterThanOrEqual(at[k - 1]!);
        }
      }
    }
  });

  it('shows wet sand between the dry sand and the foam, and sand under the foam’s edge', () => {
    const wet = BEACH.findIndex((column) => column.colour === 'coast.wetSand');
    for (const shore of SHORES) {
      for (const shift of SHIFTS) {
        const foam = columnAt(SEA[0]!, shore, shift);
        expect(foam - columnAt(BEACH[wet]!, shore, shift)).toBeGreaterThan(0.3);
        expect(columnAt(BEACH[BEACH.length - 1]!, shore, shift)).toBeGreaterThan(foam + 0.3);
      }
    }
  });

  it('starts the sand at the shoulder’s edge where the coast is whole', () => {
    for (const shore of SHORES.slice(0, -2)) {
      expect(columnAt(BEACH[0]!, shore, 0)).toBe(SHOULDER_EDGE);
    }
    expect(columnAt(BEACH[0]!, 60, 0)).toBe(47);
  });

  it('moves the foam within its reach, not all at once along the shore', () => {
    let moved = 0;
    for (let tick = 0; tick < 720; tick += 7) {
      for (let s = 0; s < 400; s += 13) {
        const shift = foamShift(tick, s, false);
        expect(Math.abs(shift)).toBeLessThanOrEqual(FOAM_REACH + 1e-12);
        moved = Math.max(moved, Math.abs(shift));
      }
    }
    expect(moved).toBeGreaterThan(FOAM_REACH * 0.95);
    expect(foamShift(45, 0, false)).not.toBeCloseTo(foamShift(45, 28, false), 2);
  });

  it('holds the foam’s waves still with Reduce effects', () => {
    for (let s = 0; s < 400; s += 13) {
      expect(foamShift(500, s, true)).toBe(foamShift(0, s, true));
    }
  });

  it('paints with the coast’s swatches, alone or between two', () => {
    for (const column of [...BEACH, ...SEA]) {
      expect(column.colour.startsWith('coast.')).toBe(true);
      expect(() => swatch(column.colour)).not.toThrow();
      if (column.toward === undefined) {
        expect(columnColour(column)).toBe(swatch(column.colour));
      } else {
        expect(() => swatch(column.toward!)).not.toThrow();
        expect(column.share).toBeGreaterThan(0);
        expect(column.share).toBeLessThanOrEqual(1);
      }
    }
    expect(columnColour(SEA[SEA.length - 1]!)).toBe(swatch('coast.deepSea'));
  });
});
