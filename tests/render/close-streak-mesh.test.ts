/** Spec 039 FR-004, plan D11: the wind strips beside the car. */
import { describe, expect, it } from 'vitest';
import { createRoadPath, sampleCentreLine } from '../../src/core/road-path';
import type { CloseStreakLook } from '../../src/render/close-look';
import {
  STREAK_GROW_TICKS,
  STREAK_STRIPS,
  parkStreaks,
  placeStreaks,
  streakGeometry,
} from '../../src/render/close-streak-mesh';
import { pointAt, type RoadPoint } from '../../src/render/props';

const samples = sampleCentreLine(createRoadPath(21), 500, 460, 1, 100);
const look = (since: number, toward: 1 | -1 = 1): CloseStreakLook => ({
  shown: true,
  opacity: 1,
  since,
  place: 500,
  edge: 1 + toward,
  toward,
});
const ends = () => ({ ax: 0, az: 0, bx: 0, bz: 0 });

/** Each strip's corners as [along from the car's middle, across from the road's middle, height]. */
function strips(at: CloseStreakLook): [number, number, number][][] {
  const geometry = streakGeometry();
  expect(placeStreaks(geometry, samples, at, ends())).toBe(true);
  const position = geometry.getAttribute('position');
  const here: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  pointAt(samples, at.place, here);
  const all = Array.from({ length: position.count }, (_, i): [number, number, number] => {
    const dx = position.getX(i) - here.x;
    const dz = position.getZ(i) - here.z;
    return [dx * here.sin + dz * here.cos, dx * here.cos - dz * here.sin, position.getY(i)];
  });
  const each = all.length / STREAK_STRIPS.length;
  return STREAK_STRIPS.map((_, s) => all.slice(s * each, (s + 1) * each));
}

describe('the wind strips', () => {
  it('trail back along the road from the car, pointed at both ends, on the passed side', () => {
    for (const toward of [1, -1] as const) {
      strips(look(STREAK_GROW_TICKS + 2, toward)).forEach((corners, s) => {
        const strip = STREAK_STRIPS[s]!;
        const along = corners.map(([a]) => a);
        expect(Math.max(...along)).toBeCloseTo(strip.head, 1);
        expect(Math.min(...along)).toBeCloseTo(strip.head - strip.length, 1);
        for (const [, across, y] of corners) {
          expect((across - (1 + toward)) * toward).toBeGreaterThan(-0.05);
          expect(y).toBeCloseTo(strip.y, 6);
        }
        const widths = [0, 2, 4, 6, 8].map((i) => Math.abs(corners[i]![1] - corners[i + 1]![1]));
        expect(widths[0]).toBeCloseTo(0, 6);
        expect(widths[4]).toBeCloseTo(0, 6);
        expect(Math.max(...widths)).toBeCloseTo(strip.width, 2);
      });
    }
  });

  it('grow back from their heads, the doors’ a tick after the road’s', () => {
    const long = (at: CloseStreakLook) =>
      strips(at).map((c) => Math.max(...c.map(([a]) => a)) - Math.min(...c.map(([a]) => a)));
    const [road, doors] = long(look(0)) as [number, number];
    expect(road).toBeCloseTo(STREAK_STRIPS[0]!.length / STREAK_GROW_TICKS, 1);
    expect(doors).toBeCloseTo(0, 6);
    expect(long(look(3))[0]).toBeGreaterThan(road);
    expect(long(look(3))[1]).toBeGreaterThan(0);
  });

  it('report the road strip’s ends, are not placed off the drawn road and park underground', () => {
    const geometry = streakGeometry();
    const at = ends();
    expect(placeStreaks(geometry, samples, look(STREAK_GROW_TICKS), at)).toBe(true);
    expect(Math.hypot(at.bx - at.ax, at.bz - at.az)).toBeCloseTo(STREAK_STRIPS[0]!.length, 1);
    expect(placeStreaks(geometry, samples, { ...look(9), place: 463 }, ends())).toBe(false);
    parkStreaks(geometry, -1000);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) expect(position.getY(i)).toBe(-1000);
  });
});
