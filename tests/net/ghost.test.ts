import { describe, expect, it } from 'vitest';
import { createRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import {
  AWAY_STEPS_PER_FRAME,
  BLEND_MS,
  NO_CORRECTION,
  corrected,
  gapOf,
  ghostPlace,
  inDrawnStretch,
  isStale,
  newCorrection,
  stepAwayCar,
} from '../../src/net/ghost';
import { layoutMarkers, markerText } from '../../src/net/markers';

const status = {
  tick: 600,
  distance: 1000,
  offset: 2,
  speed: 30,
  heading: 0.1,
  left: 10,
  crash: false,
};

describe('the ghost (spec 013 FR-004, SC-001)', () => {
  it('is moved on at its speed to the viewer’s tick, for 0.5 s at most', () => {
    expect(ghostPlace(status, 606).distance).toBeCloseTo(1003);
    expect(ghostPlace(status, 594).distance).toBeCloseTo(997);
    expect(ghostPlace(status, 700).distance).toBeCloseTo(1015);
    expect(ghostPlace(status, 600).offset).toBe(2);
  });

  it('blends a new status in over 200 ms instead of jumping', () => {
    const drawn = { distance: 1002, offset: 2, heading: 0 };
    const next = ghostPlace(status, 600);
    const c = newCorrection(drawn, next, 10_000);
    expect(corrected(next, c, 10_000).distance).toBeCloseTo(1002);
    expect(corrected(next, c, 10_000 + BLEND_MS / 2).distance).toBeCloseTo(1001);
    expect(corrected(next, c, 10_000 + BLEND_MS).distance).toBe(1000);
    expect(corrected(next, NO_CORRECTION, 5).distance).toBe(1000);
  });

  it('is dimmed after 0.5 s without a status; drawn from 26 m behind to 116 m ahead', () => {
    expect(isStale(1000, 1500)).toBe(false);
    expect(isStale(1000, 1501)).toBe(true);
    expect(inDrawnStretch(gapOf(1116, 1000))).toBe(true);
    expect(inDrawnStretch(gapOf(1117, 1000))).toBe(false);
    expect(inDrawnStretch(-26)).toBe(true);
    expect(inDrawnStretch(-27)).toBe(false);
  });
});

describe('markers (spec 013 FR-005, SC-001)', () => {
  it('give the nickname and the signed distance in 10 m steps', () => {
    expect(markerText('Ana', 123)).toBe('Ana +120 m');
    expect(markerText('Ana', 125)).toBe('Ana +130 m');
    expect(markerText('Ana', -38)).toBe('Ana \u221240 m');
  });

  it('stay below the horizon, clear of each other and of the rects to avoid', () => {
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [844, 390],
    ] as const) {
      const avoid = [
        { x: 0, y: height - 120, width: 200, height: 120 },
        { x: width - 120, y: height - 120, width: 120, height: 120 },
      ];
      const horizonY = height * 0.2;
      const boxes = layoutMarkers(
        ['ahead', 'ahead', 'behind', 'ahead', 'behind', 'behind', 'ahead'],
        { width, height, horizonY, margin: 12, avoid },
      );
      const placed = boxes.filter((b) => b !== null);
      expect(placed.length).toBe(7);
      for (const [i, a] of placed.entries()) {
        expect(a.y).toBeGreaterThan(horizonY);
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width);
        for (const b of [...placed.slice(i + 1), ...avoid]) {
          const apart =
            a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y;
          expect(apart).toBe(true);
        }
      }
    }
  });
});

describe('away cars', () => {
  it('steps an away car at most AWAY_STEPS_PER_FRAME ticks a frame', () => {
    const path = createRoadPath(7);
    const car = createRace(7);
    const once = stepAwayCar(car, 1_000_000, path);
    expect(once?.tick).toBe(AWAY_STEPS_PER_FRAME);
    const twice = once && stepAwayCar(once, AWAY_STEPS_PER_FRAME + 10, path);
    expect(twice?.tick).toBe(AWAY_STEPS_PER_FRAME + 10);
  });

  it('drops an away car the rules throw on', () => {
    const path = createRoadPath(7);
    const broken = { ...createRace(7), crash: undefined } as unknown as RaceState;
    expect(stepAwayCar(broken, 10, path)).toBeNull();
  });
});
