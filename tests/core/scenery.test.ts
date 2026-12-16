import { describe, expect, it } from 'vitest';
import { ROAD_LAYOUT } from '../../src/core/road';
import { SCENERY_COUNT, placeScenery } from '../../src/core/scenery';

const SEEDS = [0, 1, 42, 123456789, 4294967295];

describe('scenery placement', () => {
  it('gives the same items for the same seed', () => {
    expect(placeScenery(42, ROAD_LAYOUT)).toEqual(placeScenery(42, ROAD_LAYOUT));
  });

  it('gives different items for a different seed', () => {
    expect(placeScenery(1, ROAD_LAYOUT)).not.toEqual(placeScenery(2, ROAD_LAYOUT));
  });

  it('puts every item beyond a barrier, 16 on each side', () => {
    for (const seed of SEEDS) {
      const items = placeScenery(seed, ROAD_LAYOUT);
      expect(items).toHaveLength(SCENERY_COUNT);
      for (const item of items) {
        expect(Math.abs(item.x)).toBeGreaterThan(ROAD_LAYOUT.barrierOffset);
      }
      expect(items.filter((item) => item.x > 0)).toHaveLength(16);
      expect(items.filter((item) => item.x < 0)).toHaveLength(16);
    }
  });

  it('reaches beyond 60 m, past every horizon distance', () => {
    for (const seed of SEEDS) {
      const items = placeScenery(seed, ROAD_LAYOUT);
      expect(items[items.length - 1]!.z).toBeGreaterThan(60);
    }
  });

  it('is plain data that survives JSON', () => {
    const items = placeScenery(7, ROAD_LAYOUT);
    expect(JSON.parse(JSON.stringify(items))).toEqual(items);
  });
});
