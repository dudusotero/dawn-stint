import { describe, expect, it } from 'vitest';
import { ROAD_LAYOUT } from '../../src/core/road';
import { SCENERY_WINDOW, sceneryBetween } from '../../src/core/scenery';

const SEEDS = [0, 1, 42, 123456789, 4294967295];
const { behind, ahead } = SCENERY_WINDOW;

describe('scenery along the road', () => {
  it('gives the same items for the same seed and window', () => {
    expect(sceneryBetween(42, ROAD_LAYOUT, -behind, ahead)).toEqual(
      sceneryBetween(42, ROAD_LAYOUT, -behind, ahead),
    );
  });

  it('agrees on the shared slots of two overlapping windows', () => {
    for (const seed of SEEDS) {
      const a = sceneryBetween(seed, ROAD_LAYOUT, 0, 100);
      const b = sceneryBetween(seed, ROAD_LAYOUT, 50, 150);
      const shared = (item: { s: number }) => item.s >= 50 && item.s < 100;
      expect(a.filter(shared).length).toBeGreaterThan(0);
      expect(b.filter(shared)).toEqual(a.filter(shared));
    }
  });

  it('gives different items for a different seed', () => {
    expect(sceneryBetween(1, ROAD_LAYOUT, -behind, ahead)).not.toEqual(
      sceneryBetween(2, ROAD_LAYOUT, -behind, ahead),
    );
  });

  it('puts every item beyond a barrier, 16 per side in every 100 m', () => {
    for (const seed of SEEDS) {
      for (const from of [-behind, 0, 3.1, 1234.5, 99999]) {
        const items = sceneryBetween(seed, ROAD_LAYOUT, from, from + 100);
        for (const item of items) {
          expect(Math.abs(item.offset)).toBeGreaterThanOrEqual(ROAD_LAYOUT.barrierOffset + 2);
        }
        expect(items.filter((item) => item.offset > 0)).toHaveLength(16);
        expect(items.filter((item) => item.offset < 0)).toHaveLength(16);
      }
    }
  });

  it('gives the drawn window 30 m behind and 90 m ahead, at most 20 items per side', () => {
    expect(SCENERY_WINDOW).toEqual({ behind: 30, ahead: 90 });
    for (const seed of SEEDS) {
      for (const anchor of [0, 3.1, 1234.5, 99999]) {
        const items = sceneryBetween(seed, ROAD_LAYOUT, anchor - behind, anchor + ahead);
        for (const side of [1, -1]) {
          const count = items.filter((item) => Math.sign(item.offset) === side).length;
          expect(count).toBeGreaterThanOrEqual(19);
          expect(count).toBeLessThanOrEqual(20);
        }
      }
    }
  });
});
