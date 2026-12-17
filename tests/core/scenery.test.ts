import { describe, expect, it } from 'vitest';
import { ROAD_LAYOUT } from '../../src/core/road';
import {
  BUILDING_BAND,
  FURNITURE_BAND,
  LANDSCAPE_CAPACITY,
  LANDSCAPE_KINDS,
  MAX_HEIGHT,
  SCENERY_WINDOW,
  TREE_BAND,
  beyondBarrier,
  landscapeBetween,
  landscapeWindow,
  type LandscapeItem,
} from '../../src/core/scenery';

const SEEDS = Array.from({ length: 200 }, (_, i) => (i * 2654435761) >>> 0);
const ROAD_KM = 5000;
const EPS = 1e-9;

const roads = new Map<number, LandscapeItem[]>();
function road(seed: number): LandscapeItem[] {
  let items = roads.get(seed);
  if (!items) {
    items = landscapeBetween(seed, ROAD_LAYOUT, 0, ROAD_KM);
    roads.set(seed, items);
  }
  return items;
}

const HEIGHT_CAP = { tree: 6, rock: 1.5, sign: 3, pole: 6, fence: 1.2, building: 7 } as const;

describe('the landscape (spec 010 SC-001)', { timeout: 60_000 }, () => {
  it('keeps every object in its band and under its height, nothing above 6 m near the road', () => {
    for (const seed of SEEDS) {
      for (const item of road(seed)) {
        const beyond = beyondBarrier(item, ROAD_LAYOUT);
        const gap = Math.abs(item.offset) - ROAD_LAYOUT.barrierOffset;
        let ok = beyond > 0 && item.height <= HEIGHT_CAP[item.kind] && item.height <= MAX_HEIGHT;
        if (item.kind === 'tree' || item.kind === 'rock') {
          ok &&= gap >= TREE_BAND.min && gap <= TREE_BAND.max;
        } else if (item.kind === 'building') {
          ok &&=
            beyond >= BUILDING_BAND.min - EPS && beyond + item.across <= BUILDING_BAND.max + EPS;
        } else {
          ok &&= beyond >= FURNITURE_BAND.min - EPS && beyond <= FURNITURE_BAND.max + EPS;
          if (item.kind === 'fence') ok &&= item.along > item.across;
        }
        if (!ok) expect(item).toBe('in its band');
      }
    }
  });

  it('never lets two footprints overlap', () => {
    for (const seed of SEEDS) {
      const items = road(seed);
      for (let i = 0; i < items.length; i++) {
        const a = items[i] as LandscapeItem;
        for (let j = i + 1; j < items.length; j++) {
          const b = items[j] as LandscapeItem;
          if (b.s - a.s > 40) break;
          const apartAlong = Math.abs(a.s - b.s) >= (a.along + b.along) / 2;
          const apartAcross = Math.abs(a.offset - b.offset) >= (a.across + b.across) / 2;
          if (!apartAlong && !apartAcross) expect([a, b]).toBe('apart');
        }
      }
    }
  });

  it('holds all six kinds in every 500 m, none above half, trees and rocks 16 per side per 100 m', () => {
    for (const seed of SEEDS) {
      const items = road(seed);
      for (let from = 0; from < ROAD_KM; from += 500) {
        const block = items.filter((item) => item.s >= from && item.s < from + 500);
        for (const kind of LANDSCAPE_KINDS) {
          const count = block.filter((item) => item.kind === kind).length;
          if (count === 0 || count > block.length / 2)
            expect({ seed, from, kind, count }).toBe('varied');
        }
      }
      for (let from = 0; from < ROAD_KM; from += 100) {
        for (const side of [1, -1]) {
          const count = items.filter(
            (item) =>
              (item.kind === 'tree' || item.kind === 'rock') &&
              Math.sign(item.offset) === side &&
              item.s >= from &&
              item.s < from + 100,
          ).length;
          if (count !== 16) expect({ seed, from, side, count }).toBe(16);
        }
      }
    }
  });

  it('holds at most 160 objects in a window, within each kind capacity', () => {
    const capacity = Object.values(LANDSCAPE_CAPACITY).reduce((a, b) => a + b, 0);
    expect(capacity).toBeLessThanOrEqual(160);
    expect(SCENERY_WINDOW).toEqual({ behind: 30, ahead: 90, buildingsAhead: 120 });
    for (const seed of SEEDS.slice(0, 40)) {
      for (let anchor = 0; anchor < 3000; anchor += 7.3) {
        const items = landscapeWindow(seed, ROAD_LAYOUT, anchor);
        let ok = items.length <= 160;
        for (const kind of LANDSCAPE_KINDS) {
          ok &&= items.filter((item) => item.kind === kind).length <= LANDSCAPE_CAPACITY[kind];
        }
        for (const item of items) {
          const ahead = item.s - anchor;
          const end =
            item.kind === 'building' ? SCENERY_WINDOW.buildingsAhead : SCENERY_WINDOW.ahead;
          ok &&= ahead >= -SCENERY_WINDOW.behind && ahead < end;
        }
        if (!ok) expect({ seed, anchor }).toBe('within capacity');
      }
    }
  });

  it('is the same for the same seed, agrees across windows and differs between seeds', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      expect(landscapeBetween(seed, ROAD_LAYOUT, 0, 300)).toEqual(
        landscapeBetween(seed, ROAD_LAYOUT, 0, 300),
      );
      const a = landscapeBetween(seed, ROAD_LAYOUT, 0, 200);
      const b = landscapeBetween(seed, ROAD_LAYOUT, 100, 300);
      const shared = (item: LandscapeItem) => item.s >= 100 && item.s < 200;
      expect(a.filter(shared).length).toBeGreaterThan(0);
      expect(b.filter(shared)).toEqual(a.filter(shared));
    }
    expect(landscapeBetween(1, ROAD_LAYOUT, 0, 300)).not.toEqual(
      landscapeBetween(2, ROAD_LAYOUT, 0, 300),
    );
  });
});
