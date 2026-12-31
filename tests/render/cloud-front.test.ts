import { describe, expect, it } from 'vitest';
import { shareAt, frontPhase, skyMoments, type SkyMoments } from '../../src/render/closed-sky';
import {
  FRONT_LAYERS,
  GONE,
  LONGEST_FRONT_S,
  STRIP_LENGTH,
  SUN_COVERED,
  TALL,
  frontMeshesShown,
  highestTop,
  layerOffset,
  layerTop,
  outlineOf,
  stripLeft,
  sunCover,
  sunStrength,
  topAt,
  undersideAt,
} from '../../src/render/cloud-front';
import { MOUNTAIN_HEIGHT } from '../../src/render/backdrop-layout';
import { frameFor } from '../../src/render/framing';
import { CITY_ANTENNA_TOP } from '../../src/render/place-look';

/** The eleven sizes of spec 053 FR-007 and 1280 × 720. */
const SIZES: [number, number][] = [
  [1280, 720],
  [844, 390],
  [800, 280],
  [740, 280],
  [640, 280],
  [667, 331],
  [390, 664],
  [393, 659],
  [360, 640],
  [412, 732],
  [390, 844],
];
/** The screen's width in band heights at the race's horizon. */
const bandWidth = (w: number, h: number) => w / h / frameFor(w / h).horizonShare;
const DRIFT_SECONDS = Array.from({ length: LONGEST_FRONT_S + 1 }, (_, i) => i);
const day = (start: number, end: number) =>
  skyMoments({
    snow: { kind: 'snow', start, end },
    fog: { kind: 'fog', start: 150, end: 170 },
  });

describe('the front of clouds (spec 053 FR-004 to FR-006, SC-003)', () => {
  it.each(SIZES)('covers the whole sky’s band when closed at %d × %d', (w, h) => {
    const width = bandWidth(w, h);
    const far = FRONT_LAYERS[0]!;
    for (const seconds of DRIFT_SECONDS) {
      const offset = layerOffset(far, seconds, false);
      for (let x = 0; x <= width; x += 0.01) {
        expect(topAt(far, x, 'closed', 1, offset)).toBeGreaterThan(1);
        expect(undersideAt(far, x, 'closed', 1, offset)).toBeLessThan(0);
      }
    }
  });

  it.each(SIZES)('shows no end of a strip at any share, phase and drift at %d × %d', (w, h) => {
    const width = bandWidth(w, h);
    for (const layer of FRONT_LAYERS)
      for (const seconds of DRIFT_SECONDS)
        for (const reduced of [false, true]) {
          const left = stripLeft(layerOffset(layer, seconds, reduced));
          expect(left).toBeLessThan(0);
          expect(left + STRIP_LENGTH).toBeGreaterThan(width);
        }
  });

  it('drifts only to the left, and not at all with Reduce effects', () => {
    for (const layer of FRONT_LAYERS)
      for (const seconds of [0, 1, 10, 59]) {
        expect(layerOffset(layer, seconds, false)).toBeLessThanOrEqual(0);
        expect(layerOffset(layer, seconds, true)).toBe(0);
      }
    expect(layerOffset(FRONT_LAYERS[2]!, 10, false)).toBeLessThan(
      layerOffset(FRONT_LAYERS[0]!, 10, false),
    );
  });

  /** The earliest (5 s) and normal closes and the latest opening, at 1/60 s. */
  const WALKS: [SkyMoments, number, number][] = [
    [day(18, 33), 7, 14],
    [day(50, 70), 32, 46],
    [day(75, 90), 94, 108],
  ];

  it('moves no layer more than 0.01 of the band per 1/60 s, drift included', () => {
    for (const [m, from, to] of WALKS)
      for (const layer of FRONT_LAYERS) {
        let before: { top: number; offset: number } | null = null;
        for (let k = 0; k <= (to - from) * 60; k++) {
          const s = from + k / 60;
          const phase = frontPhase(m, s);
          if (phase === 'none') {
            before = null;
            continue;
          }
          const now = {
            top: layerTop(layer, phase, shareAt(m, s)),
            offset: layerOffset(layer, s - m.closeStart, false),
          };
          if (before)
            expect(
              Math.abs(now.top - before.top) + Math.abs(now.offset - before.offset),
              `${layer.name} ${s}`,
            ).toBeLessThanOrEqual(0.01);
          before = now;
        }
      }
  });

  it('rises from behind the horizon and leaves over the top of the screen', () => {
    for (const layer of FRONT_LAYERS) {
      const o = outlineOf(layer);
      expect(layerTop(layer, 'closing', 0) + o.peak).toBeLessThan(0);
      expect(layerTop(layer, 'closing', 1)).toBeCloseTo(layer.rest, 12);
      expect(layerTop(layer, 'closed', 1)).toBe(layer.rest);
      expect(layerTop(layer, 'opening', 1)).toBeCloseTo(layer.rest, 12);
      expect(layerTop(layer, 'opening', 0)).toBeCloseTo(GONE, 12);
      // Gone: its underside, waves included, above the top of the screen.
      expect(GONE - TALL - 0.15).toBeGreaterThan(1);
      expect(Number.isNaN(layerTop(layer, 'none', 0))).toBe(true);
    }
  });

  it.each(SIZES)(
    'has its first tops above the ridge and every outline by a quarter of the close at %d × %d',
    (w, h) => {
      const horizon = frameFor(w / h).horizonShare;
      const ridge = (CITY_ANTENNA_TOP * MOUNTAIN_HEIGHT) / horizon;
      for (const [m] of WALKS.slice(0, 2)) {
        const quarter = (m.closed - m.closeStart) / 4;
        const offsets = FRONT_LAYERS.map((layer) => layerOffset(layer, quarter, false));
        expect(highestTop(bandWidth(w, h), 'closing', 0.25, offsets)).toBeGreaterThan(ridge);
      }
    },
  );

  it('has round tops: every point of an outline lies on one of its circles', () => {
    for (const layer of FRONT_LAYERS) {
      const o = outlineOf(layer);
      o.tops.forEach((top, i) => {
        const x = i * o.step;
        let cap = -Infinity;
        for (const c of o.circles) {
          const d = x - c.x;
          if (Math.abs(d) < c.r) cap = Math.max(cap, c.y + Math.sqrt(c.r * c.r - d * d));
        }
        expect(top + o.mean).toBeCloseTo(cap, 9);
      });
    }
  });

  it('pales the sun only once the far layer reaches its disc', () => {
    const disc = { x: 3, y: 0.5, r: 0.2 };
    const far = FRONT_LAYERS[0]!;
    let reached = false;
    for (let share = 0.001; share <= 1; share += 0.001) {
      let lowest = Infinity;
      let highest = -Infinity;
      for (let x = disc.x - disc.r; x <= disc.x + disc.r + 1e-9; x += 0.005) {
        const top = topAt(far, x, 'closing', share, 0);
        lowest = Math.min(lowest, top);
        highest = Math.max(highest, top);
      }
      const cover = sunCover(disc, 'closing', share, 0);
      if (lowest <= disc.y - disc.r) expect(cover).toBe(0);
      if (lowest >= disc.y + disc.r) {
        expect(cover).toBe(1);
        reached = true;
      }
    }
    expect(reached).toBe(true);
    expect(sunCover(disc, 'closed', 1, 0)).toBe(1);
    expect(sunCover(disc, 'none', 0, 0)).toBe(0);
    expect(sunCover(disc, 'opening', 0.001, 0)).toBe(0);
    expect(sunStrength(0)).toBe(1);
    expect(sunStrength(1)).toBeCloseTo(SUN_COVERED, 12);
    expect(SUN_COVERED).toBeGreaterThanOrEqual(0.25);
    expect(SUN_COVERED).toBeLessThanOrEqual(0.6);
  });

  it('draws its three meshes only while it shows', () => {
    expect(frontMeshesShown('none')).toBe(0);
    for (const phase of ['closing', 'closed', 'opening'] as const)
      expect(frontMeshesShown(phase)).toBe(3);
  });
});
