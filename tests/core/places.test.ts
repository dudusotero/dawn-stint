/**
 * Spec 042 SC-001 and acceptance scenarios US1-1, US1-2, US4-1: the order of the places, a pure
 * function of the seed and the road distance.
 */
import { describe, expect, it } from 'vitest';
import {
  PLACES,
  PLACE_CHANGE,
  PLACE_JITTER,
  PLACE_SLOT,
  borderOf,
  groupOrder,
  placeAt,
  placeNow,
  placeOfSlot,
  shareOf,
  slotAt,
  type Place,
} from '../../src/core/places';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const REACH = 40_000;
const lastSlot = Math.ceil(REACH / PLACE_SLOT) + 1;

describe('the order of the places (spec 042 SC-001)', () => {
  it('starts every road in the countryside, with group 0 led by it', () => {
    for (const seed of SEEDS) {
      expect(placeOfSlot(seed, 0)).toBe('country');
      expect(groupOrder(seed, 0)[0]).toBe('country');
      expect(placeNow(placeAt(seed, 0))).toBe('country');
      expect(placeAt(seed, 1000).share).toBe(0);
    }
  });

  it('holds each place once in every group of four and never repeats a place across slots', () => {
    for (const seed of SEEDS) {
      for (let b = 0; b * 4 < lastSlot; b++) {
        expect([...groupOrder(seed, b)].sort()).toEqual([...PLACES].sort());
      }
      for (let k = 0; k < lastSlot; k++) {
        expect(placeOfSlot(seed, k + 1), `seed ${seed} slot ${k}`).not.toBe(placeOfSlot(seed, k));
      }
    }
  });

  it('starts every change within 250 m of k × 1 800 m, as whole metres, and runs it over 300 m', () => {
    for (const seed of SEEDS) {
      for (let k = 1; k < lastSlot; k++) {
        const border = borderOf(seed, k);
        expect(Number.isInteger(border)).toBe(true);
        expect(Math.abs(border - k * PLACE_SLOT)).toBeLessThanOrEqual(PLACE_JITTER);
        const at = placeAt(seed, border + 1);
        expect(at.changeEnd - at.changeStart).toBe(PLACE_CHANGE);
        expect(at.share).toBeGreaterThan(0);
        expect(placeAt(seed, border + PLACE_CHANGE).share).toBe(0);
        expect(placeAt(seed, border - 1).slot).toBe(k - 1);
      }
    }
  });

  it('keeps every place 1 300 to 2 300 m from change start to change start (slot 0 from 0 m)', () => {
    for (const seed of SEEDS) {
      // Slot 0 starts at 0 m, not at a change (the spec review's note): it lasts to its first border.
      expect(borderOf(seed, 1)).toBeGreaterThanOrEqual(PLACE_SLOT - PLACE_JITTER);
      for (let k = 1; k < lastSlot; k++) {
        const length = borderOf(seed, k + 1) - borderOf(seed, k);
        expect(length).toBeGreaterThanOrEqual(1300);
        expect(length).toBeLessThanOrEqual(2300);
      }
    }
  });

  it('changes the share by at most 0.005 per metre, 0.01 per tick at the nitro speed', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const border = borderOf(seed, 1);
      const to = placeOfSlot(seed, 1);
      const weight = (s: number): number => shareOf(placeAt(seed, s), to);
      let before = weight(border - 1);
      for (let s = border; s <= border + PLACE_CHANGE + 1; s++) {
        const share = weight(s);
        expect(Math.abs(share - before)).toBeLessThanOrEqual(0.005 + 1e-12);
        before = share;
      }
      expect(weight(border - 1)).toBe(0);
      expect(weight(border + PLACE_CHANGE)).toBe(1);
      const tick = 56 / 60;
      let last = weight(border);
      for (let s = border; s <= border + PLACE_CHANGE + 1; s += tick) {
        const share = weight(s);
        expect(Math.abs(share - last)).toBeLessThan(0.01);
        last = share;
      }
    }
  });

  it('turns the place now on the metre its share reaches one half', () => {
    const seed = 7;
    const border = borderOf(seed, 1);
    const at = placeAt(seed, border + 149.9);
    expect(at.share).toBeLessThan(0.5);
    expect(placeNow(at)).toBe(at.from);
    const after = placeAt(seed, border + 150);
    expect(after.share).toBeGreaterThanOrEqual(0.5);
    expect(placeNow(after)).toBe(after.to);
    expect(shareOf(after, after.to) + shareOf(after, after.from)).toBeCloseTo(1, 12);
  });

  it('gives the same places for the same seed and different orders for different seeds', () => {
    const orderOf = (seed: number): Place[] =>
      Array.from({ length: 24 }, (_, k) => placeOfSlot(seed, k));
    expect(orderOf(3)).toEqual(orderOf(3));
    const orders = new Set(SEEDS.map((seed) => orderOf(seed).join()));
    expect(orders.size).toBeGreaterThan(150);
    expect(orderOf(1).join()).not.toBe(orderOf(2).join());
  });

  it('agrees for queries in any order and over overlapping stretches (one world for a room)', () => {
    const seed = 42;
    const points = Array.from({ length: 400 }, (_, i) => (i * 7919) % REACH);
    const forward = points.map((s) => placeAt(seed, s));
    const backward = [...points]
      .reverse()
      .map((s) => placeAt(seed, s))
      .reverse();
    expect(backward).toEqual(forward);
    // A far query first costs the same: no state is kept between calls.
    expect(placeAt(seed, 39_000)).toEqual(placeAt(seed, 39_000));
    expect(slotAt(seed, 39_000)).toBe(slotAt(seed, 39_000));
  });

  it('finds the place far down the road with bounded work', () => {
    const seed = 5;
    const far = 1e9;
    const at = placeAt(seed, far);
    expect(at.slot).toBeGreaterThan(500_000);
    expect(PLACES).toContain(at.from);
  });
});

/**
 * Quick addresses (FR-008, quickstart.md): the first change of each seed from the start into the
 * coast, the desert and the city, pinned so the docs stay true.
 */
describe('quick addresses of first changes (spec 042 FR-008)', () => {
  const firstChangeInto = (seed: number, place: Place): number => {
    for (let k = 1; k < 20; k++) if (placeOfSlot(seed, k) === place) return borderOf(seed, k);
    return -1;
  };

  it('pins seed 1, 2 and 3', () => {
    expect(
      [1, 2, 3].map((seed) => ({
        seed,
        order: [1, 2, 3].map((k) => placeOfSlot(seed, k)),
        coast: firstChangeInto(seed, 'coast'),
        desert: firstChangeInto(seed, 'desert'),
        city: firstChangeInto(seed, 'city'),
      })),
    ).toMatchInlineSnapshot(`
      [
        {
          "city": 5606,
          "coast": 1949,
          "desert": 3837,
          "order": [
            "coast",
            "desert",
            "city",
          ],
          "seed": 1,
        },
        {
          "city": 5646,
          "coast": 1736,
          "desert": 3385,
          "order": [
            "coast",
            "desert",
            "city",
          ],
          "seed": 2,
        },
        {
          "city": 3690,
          "coast": 5605,
          "desert": 1644,
          "order": [
            "desert",
            "city",
            "coast",
          ],
          "seed": 3,
        },
      ]
    `);
  });
  it('pins the day-2 addresses of a live change (from ?day=2, the car at 7 200 m)', () => {
    const four = placeAt(4, 7200);
    expect([four.from, four.to, four.nextChange]).toEqual(['coast', 'coast', 7445]);
    expect(placeAt(4, 7446).to).toBe('city');
    const six = placeAt(6, 7200);
    expect([six.from, six.to]).toEqual(['coast', 'country']);
  });
});
