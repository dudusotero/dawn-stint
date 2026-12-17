import { describe, expect, it } from 'vitest';
import { DAY_SECONDS } from '../../src/core/day-clock';
import {
  backdropLayout,
  type BackdropLayout,
  type DiscPlace,
} from '../../src/render/backdrop-layout';
import { SUNSET_S, skyAt, type SkyState } from '../../src/render/day-sky';
import { TITLE_CAMERA, frameBetween, frameFor, titleAimSide } from '../../src/render/framing';

const SIZES: ReadonlyArray<readonly [number, number]> = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [320, 568],
];

/** The race's and the title's horizon shares and Play's camera move between them. */
function horizons(aspect: number): ReadonlyArray<readonly [string, number]> {
  const race = frameFor(aspect);
  const title = frameFor(aspect, { ...TITLE_CAMERA, aimSide: titleAimSide(aspect) });
  return [
    ['race', race.horizonShare],
    ['title', title.horizonShare],
    ...[0.25, 0.5, 0.75].map(
      (t) => [`move ${t}`, frameBetween(title, race, t).horizonShare] as const,
    ),
  ];
}

/** Every second of a day, and the first second of the next. */
const SECONDS = Array.from({ length: DAY_SECONDS + 2 }, (_, i) => i);

interface Sample {
  readonly s: number;
  readonly sky: SkyState;
  readonly layout: BackdropLayout;
}

function expectInside(disc: DiscPlace): void {
  expect(disc.x - disc.radiusX).toBeGreaterThan(0);
  expect(disc.x + disc.radiusX).toBeLessThan(1);
  expect(disc.y - disc.radius).toBeGreaterThan(0);
}

describe('backdropLayout', () => {
  for (const [width, height] of SIZES) {
    const aspect = width / height;
    for (const [name, horizon] of horizons(aspect)) {
      describe(`at ${width} × ${height}, ${name} horizon`, () => {
        const layouts = SECONDS.map((s) => ({
          s,
          sky: skyAt(s),
          layout: backdropLayout(horizon, aspect, skyAt(s)),
        }));

        it('never cuts a visible disc by the top or the sides', () => {
          for (const { layout } of layouts) {
            if (layout.sun.visible) expectInside(layout.sun);
            if (layout.moon.visible) expectInside(layout.moon);
          }
        });

        it('keeps the discs round on screen', () => {
          const { sun, moon } = (layouts[0] as Sample).layout;
          expect(sun.radiusX * width).toBeCloseTo(sun.radius * height, 9);
          expect(moon.radiusX * width).toBeCloseTo(moon.radius * height, 9);
        });

        it('raises the sun left of the middle and moves both bodies rightward while up', () => {
          expect((layouts[0] as Sample).layout.sun.x).toBeLessThan(0.5);
          for (let i = 1; i < layouts.length; i++) {
            const a = layouts[i - 1] as Sample;
            const b = layouts[i] as Sample;
            for (const body of ['sun', 'moon'] as const) {
              if (a.sky[body].elevationDeg > 0 && b.sky[body].elevationDeg > 0) {
                expect(b.layout[body].x).toBeGreaterThan(a.layout[body].x);
              }
            }
          }
        });

        it('moves a body by at most 0.02 of the screen per second while up', () => {
          for (let i = 1; i < layouts.length; i++) {
            const a = layouts[i - 1] as Sample;
            const b = layouts[i] as Sample;
            for (const body of ['sun', 'moon'] as const) {
              if (a.sky[body].elevationDeg >= 0 && b.sky[body].elevationDeg >= 0) {
                expect(Math.abs(b.layout[body].x - a.layout[body].x)).toBeLessThanOrEqual(0.02);
                expect(Math.abs(b.layout[body].y - a.layout[body].y)).toBeLessThanOrEqual(0.02);
              }
            }
          }
        });

        it('stands a body at elevation 0 on the horizon line, visible, and hides it once wholly below', () => {
          const sunrise = backdropLayout(horizon, aspect, skyAt(0));
          expect(sunrise.sun.y).toBeCloseTo(horizon, 9);
          expect(sunrise.sun.visible).toBe(true);
          const moonrise = backdropLayout(horizon, aspect, skyAt(SUNSET_S));
          expect(moonrise.moon.y).toBeCloseTo(horizon, 9);
          expect(moonrise.moon.visible).toBe(true);
          expect(backdropLayout(horizon, aspect, skyAt(150)).sun.visible).toBe(false);
          expect(backdropLayout(horizon, aspect, skyAt(60)).moon.visible).toBe(false);
        });

        it('stands the mountains on the horizon with their peaks below the top edge, the stars above them', () => {
          for (const { layout } of layouts) {
            expect(layout.mountains.base).toBe(horizon);
            expect(layout.mountains.peak).toBeGreaterThan(0);
            expect(layout.mountains.peak).toBeLessThan(layout.mountains.base);
            expect(layout.stars.bottom).toBeLessThanOrEqual(layout.mountains.peak);
          }
        });
      });
    }
  }
});
