import { describe, expect, it } from 'vitest';
import { backdropLayout } from '../../src/render/backdrop-layout';
import { HORIZON_SHARE } from '../../src/render/framing';

const SIZES: ReadonlyArray<readonly [number, number]> = [
  [1280, 720],
  [390, 844],
  [844, 390],
];

describe('backdropLayout', () => {
  for (const [width, height] of SIZES) {
    describe(`at ${width} × ${height}`, () => {
      const layout = backdropLayout(HORIZON_SHARE, width / height);

      it('puts the whole sun inside the viewport, above the horizon line', () => {
        const { sun } = layout;
        expect(sun.x - sun.radiusX).toBeGreaterThan(0);
        expect(sun.x + sun.radiusX).toBeLessThan(1);
        expect(sun.y - sun.radius).toBeGreaterThan(0);
        expect(sun.y).toBeLessThan(HORIZON_SHARE);
      });

      it('keeps the sun round on screen', () => {
        expect(layout.sun.radiusX * width).toBeCloseTo(layout.sun.radius * height, 9);
      });

      it('stands the mountains on the horizon with their peaks below the top edge', () => {
        expect(layout.mountains.base).toBe(HORIZON_SHARE);
        expect(layout.mountains.peak).toBeGreaterThan(0);
        expect(layout.mountains.peak).toBeLessThan(layout.mountains.base);
      });
    });
  }
});
