import { describe, expect, it } from 'vitest';
import { clipHidden, convexHull, convexOverlap } from '../../src/render/landscape-view';

const square = (x: number, y: number, size: number) =>
  convexHull([
    { x, y },
    { x: x + size, y },
    { x, y: y + size },
    { x: x + size, y: y + size },
    { x: x + size / 2, y: y + size / 2 },
  ]);

describe('the landscape outline (spec 010 plan R3)', () => {
  it('hulls a box and finds overlaps', () => {
    expect(square(0, 0, 10)).toHaveLength(4);
    expect(convexOverlap(square(0, 0, 10), square(5, 5, 10))).toBe(true);
    expect(convexOverlap(square(0, 0, 10), square(10, 0, 10))).toBe(false);
    expect(convexOverlap(square(0, 0, 10), square(30, 30, 1))).toBe(false);
    const diamond = convexHull([
      { x: 5, y: 0 },
      { x: 10, y: 5 },
      { x: 5, y: 10 },
      { x: 0, y: 5 },
    ]);
    expect(convexOverlap(diamond, square(8.5, 8.5, 2))).toBe(false);
  });

  it('moves the corners the ground hides up to the horizon line', () => {
    const clipped = clipHidden(
      [
        { x: 1, y: 300, ahead: 60 },
        { x: 2, y: 300, ahead: 40 },
        { x: 3, y: 100, ahead: 60 },
      ],
      150,
      50,
    );
    expect(clipped).toEqual([
      { x: 1, y: 150 },
      { x: 2, y: 300 },
      { x: 3, y: 100 },
    ]);
  });
});
