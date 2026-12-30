/**
 * Spec 042 SC-003 (slice 1: the countryside and the coast): every place object stands wholly beyond
 * the barrier's outer face, at most 6 m tall, with no footprint overlapping another, the trap sign's
 * room or the officer's footprint and landing; the coast's land objects on the sand and its boats on
 * the sea; a window holds at most 160 objects; the countryside's objects at countryside slots are
 * `main`'s.
 */
import { describe, expect, it } from 'vitest';
import { OFFICER_SIZE, officersBetween, trapsBetween } from '../../src/core/police';
import { placeAt, placeEverywhere, placeNow, type Place } from '../../src/core/places';
import {
  BEACH_WIDTH,
  PLACE_BANDS,
  SHORE_BOAT_GAP,
  SHORE_LAND_GAP,
  placeLandscapeBetween,
  placeLandscapeWindow,
  shoreOffset,
  type PlaceItem,
} from '../../src/core/place-scenery';
import { ROAD_LAYOUT } from '../../src/core/road';
import {
  BARRIER_THICKNESS,
  MAX_HEIGHT,
  landscapeBetween,
  trapSignOffset,
} from '../../src/core/scenery';
import { LEAP_BEYOND } from '../../src/render/officer';

const LAYOUT = ROAD_LAYOUT;
const OUTER = LAYOUT.barrierOffset + BARRIER_THICKNESS;
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const REACH = 20_000;
const STEP = 500;
const EPS = 1e-9;

function overlap(
  a: PlaceItem,
  b: { s: number; offset: number; along: number; across: number },
): boolean {
  return (
    Math.abs(a.s - b.s) < (a.along + b.along) / 2 - EPS &&
    Math.abs(a.offset - b.offset) < (a.across + b.across) / 2 - EPS
  );
}

const nearest = (item: PlaceItem): number => Math.abs(item.offset) - item.across / 2 - OUTER;

describe('the places’ objects (spec 042 SC-003)', () => {
  it('keep every object clear of the road, the officer, the trap sign and each other', () => {
    const landing = { offset: -(OUTER + LEAP_BEYOND + OFFICER_SIZE / 2), across: OFFICER_SIZE };
    const faults: string[] = [];
    for (const seed of SEEDS) {
      for (let from = 0; from < REACH; from += STEP) {
        const items = placeLandscapeBetween(seed, LAYOUT, from, from + STEP, 'all', true);
        for (const item of items) {
          if (item.trapDay !== undefined) {
            if (item.offset !== trapSignOffset(LAYOUT)) faults.push(`${seed} sign`);
            continue;
          }
          if (nearest(item) <= 0 || item.height > MAX_HEIGHT)
            faults.push(`${seed} ${item.kind} ${item.s}`);
          if (item.place !== 'country' && nearest(item) < 1.5 - EPS)
            faults.push(`${seed} ${item.kind} near`);
        }
        // Footprints are at most 10 m long, so only neighbours within 10 m along can meet.
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length && items[j]!.s - items[i]!.s < 10; j++) {
            if (overlap(items[i]!, items[j]!))
              faults.push(`${seed} ${items[i]!.kind}/${items[j]!.kind} ${items[i]!.s}`);
          }
        }
        for (const officer of officersBetween(seed, from, from + STEP)) {
          const foot = {
            s: officer.place,
            offset: officer.offset,
            along: officer.size,
            across: officer.size,
          };
          const land = {
            s: officer.place,
            offset: landing.offset,
            along: 4,
            across: landing.across,
          };
          for (const item of items)
            if (overlap(item, foot) || overlap(item, land)) faults.push(`${seed} officer`);
        }
      }
    }
    expect(faults.slice(0, 10)).toEqual([]);
  }, 60_000);

  it('keeps the boats on the sea and everything else out of it, in and around every coast', () => {
    let boats = 0;
    let sand = 0;
    let others = 0;
    const faults: string[] = [];
    for (const seed of SEEDS) {
      for (let from = 0; from < REACH; from += STEP) {
        for (const item of placeLandscapeBetween(seed, LAYOUT, from, from + STEP)) {
          if (item.offset > 0) continue;
          const shore = shoreOffset(seed, LAYOUT, item.s);
          const inner = -item.offset - item.across / 2;
          const outer = -item.offset + item.across / 2;
          if (item.kind === 'boat') {
            boats++;
            if (inner < shore + SHORE_BOAT_GAP - 1e-6) faults.push(`${seed} boat ${item.s}`);
            continue;
          }
          if (outer > shore - SHORE_LAND_GAP + 1e-6) faults.push(`${seed} ${item.kind} ${item.s}`);
          // While the sea comes in, no house or tree of another place stands on the sand either,
          // and the beach's own objects stand on nothing else.
          if (item.place !== 'coast') {
            others++;
            if (outer > shore - BEACH_WIDTH + 1e-6) faults.push(`${seed} ${item.kind} on the sand`);
          } else if (item.kind === 'umbrella' || item.kind === 'kiosk') {
            sand++;
            if (inner < shore - BEACH_WIDTH - 1e-6)
              faults.push(`${seed} ${item.kind} on the grass`);
          }
          if (nearest(item) < PLACE_BANDS.furniture.min - EPS) faults.push(`${seed} near`);
        }
      }
    }
    expect(faults.slice(0, 10)).toEqual([]);
    expect(boats).toBeGreaterThan(1000);
    expect(sand).toBeGreaterThan(1000);
    expect(others).toBeGreaterThan(1000);
  }, 60_000);

  it('gives the palms a whole crown, never squeezed into the tree they stand for', () => {
    const widths: number[] = [];
    for (const seed of SEEDS.slice(0, 40)) {
      const items = placeLandscapeBetween(seed, LAYOUT, 0, 2000, 'near', false, () =>
        placeEverywhere('coast'),
      );
      for (const item of items) {
        if (item.kind !== 'palm') continue;
        expect(item.across).toBe(item.along);
        expect(item.across / item.height).toBeCloseTo(0.78, 9);
        widths.push(item.across);
      }
    }
    widths.sort((a, b) => a - b);
    expect(widths[0]).toBeGreaterThanOrEqual(2.6);
    expect(widths[widths.length >> 1]).toBeGreaterThan(3.4);
  });

  it('keeps the waterline about 8 m beyond the outer face where the coast is whole', () => {
    const coast = (): ReturnType<typeof placeAt> => placeEverywhere('coast');
    for (let s = 0; s < 5000; s += 7) {
      const shore = shoreOffset(3, LAYOUT, s, coast);
      expect(shore - OUTER).toBeGreaterThanOrEqual(8 - 1.7 - EPS);
      expect(shore - OUTER).toBeLessThanOrEqual(8 + 1.7 + EPS);
    }
    // Far out where there is no coast.
    expect(shoreOffset(3, LAYOUT, 100, () => placeEverywhere('country')) - OUTER).toBeGreaterThan(
      100,
    );
  });

  it('holds at most 160 objects in a window', () => {
    let most = 0;
    for (const seed of SEEDS.slice(0, 50)) {
      for (let anchor = 0; anchor < REACH; anchor += 97) {
        most = Math.max(most, placeLandscapeWindow(seed, LAYOUT, anchor, true).length);
      }
    }
    expect(most).toBeLessThanOrEqual(160);
    expect(
      placeLandscapeWindow(1, LAYOUT, 3000, true, () => placeEverywhere('coast')).length,
    ).toBeLessThanOrEqual(160);
  });

  it('keeps the countryside’s objects at countryside slots as main has them', () => {
    const faults: string[] = [];
    for (const seed of SEEDS.slice(0, 40)) {
      for (let from = 0; from < REACH; from += STEP) {
        const all = landscapeBetween(seed, LAYOUT, from, from + STEP, 'all', true);
        const keyOf = (i: { s: number; offset: number }) => `${i.s}|${i.offset}`;
        const byKey = new Map(all.map((item) => [keyOf(item), item]));
        for (const item of placeLandscapeBetween(seed, LAYOUT, from, from + STEP, 'all', true)) {
          if (item.place !== 'country') continue;
          const rest: Record<string, unknown> = { ...item };
          delete rest.place;
          if (JSON.stringify(rest) !== JSON.stringify(byKey.get(keyOf(item))))
            faults.push(`${seed} ${item.s}`);
        }
      }
    }
    expect(faults).toEqual([]);
    // A road forced to the countryside is today's landscape, object for object.
    const country = placeLandscapeBetween(7, LAYOUT, 0, 3000, 'all', true, () =>
      placeEverywhere('country'),
    );
    const withoutPlace = (item: PlaceItem): Record<string, unknown> => {
      const rest: Record<string, unknown> = { ...item };
      delete rest.place;
      return rest;
    };
    expect(country.map(withoutPlace)).toEqual(landscapeBetween(7, LAYOUT, 0, 3000, 'all', true));
  });

  it('exchanges the objects one by one through a change', () => {
    const seed = 1;
    // Seed 1's first change leads into the coast (tests/core/places.test.ts).
    const start = placeAt(seed, 3000).changeStart || 1949;
    const counts: number[] = [];
    for (let s = start - 50; s < start + 350; s += 50) {
      const items = placeLandscapeBetween(seed, LAYOUT, s, s + 50);
      counts.push(items.filter((i) => i.place === 'coast').length / Math.max(1, items.length));
    }
    expect(counts[0]).toBe(0);
    expect(counts[counts.length - 1]).toBe(1);
    expect(counts.some((c) => c > 0 && c < 1)).toBe(true);
    const places = new Set<Place>([
      placeNow(placeAt(seed, start - 1)),
      placeNow(placeAt(seed, start + 299)),
    ]);
    expect([...places].sort()).toEqual(['coast', 'country']);
  });

  it('draws trap signs in every place, never re-dressed', () => {
    for (const seed of SEEDS.slice(0, 30)) {
      for (const trap of trapsBetween(seed, 0, REACH)) {
        const items = placeLandscapeBetween(
          seed,
          LAYOUT,
          trap.signPlace - 1,
          trap.signPlace + 1,
          'near',
          true,
        );
        expect(items.some((i) => i.trapDay === trap.roadDay)).toBe(true);
      }
    }
  });
});
