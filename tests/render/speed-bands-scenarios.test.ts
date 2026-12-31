import { describe, expect, it } from 'vitest';
import { swatch } from '../../src/assets/palette';
import { NITRO_SPEED } from '../../src/core/car';
import { DAY_SECONDS } from '../../src/core/day-clock';
import {
  createRoadPath,
  ensureRoad,
  headingAt,
  MAX_HEADING_DEG,
  sampleCentreLine,
  type RoadPath,
} from '../../src/core/road-path';
import { skyAt } from '../../src/render/day-sky';
import { GROUND_COLOURS } from '../../src/render/place-look';
import {
  BAND_WRAP,
  bandFactor,
  bandFade,
  bandsFor,
  bandShift,
  bandsView,
  FADE_FROM_PX,
  FADE_TO_PX,
  GROUND_BANDS,
  RAIL_BANDS,
  SHOULDER_BANDS,
  snowShare,
  type Bands,
} from '../../src/render/speed-bands';

/** Spec 055's acceptance scenarios and the spec review's notes, on the pure part of the bands. */

const ALL: Record<string, Bands> = {
  ground: GROUND_BANDS,
  shoulders: SHOULDER_BANDS,
  rails: RAIL_BANDS,
};

/** Where a point of the pattern is, in metres along it, wrapped to [−24, 24) around `from`. */
const wrapped = (value: number, from: number): number => {
  const d = (value - from) % BAND_WRAP;
  return d >= BAND_WRAP / 2 ? d - BAND_WRAP : d < -BAND_WRAP / 2 ? d + BAND_WRAP : d;
};

/**
 * The pattern's coordinate of a ground point at road distance `s`, `across` metres left of the
 * centre line, seen from a car at `distance`: the flat world's z around the floating origin (the
 * centre line at the car's distance, as `stage.ts` draws it) plus the shift.
 */
function patternAt(path: RoadPath, s: number, across: number, distance: number): number {
  const sample = sampleCentreLine(path, distance, s, 1, 1);
  const z = (sample.z[0] ?? 0) - across * (sample.sin[0] ?? 0);
  return z + bandShift(distance);
}

describe('US1: the speed shows beside the road', () => {
  it('SC-001(a): a ground point keeps its place in the pattern within 0.9 m, from 52 m ahead to 20 m behind (scenarios 1, 2)', () => {
    let worst = 0;
    let widest = 0;
    for (const seed of [1, 7, 42, 104, 162]) {
      const path = createRoadPath(seed);
      ensureRoad(path, 3200);
      for (let s = 100; s < 3000; s += 37) {
        widest = Math.max(widest, Math.abs((headingAt(path, s) * 180) / Math.PI));
        for (const across of [-9, -6.5, 0, 6.5, 30]) {
          const first = patternAt(path, s, across, s - 52);
          // Every frame at the nitro's 56 m/s and 20 frames a second, and a car standing still.
          for (let distance = s - 52; distance <= s + 20; distance += NITRO_SPEED / 20) {
            worst = Math.max(worst, Math.abs(wrapped(patternAt(path, s, across, distance), first)));
          }
        }
      }
    }
    expect(widest).toBeGreaterThan(MAX_HEADING_DEG - 1);
    expect(worst).toBeLessThan(0.9);
  });

  it('SC-001(a): exactly fixed where the road runs along the world z (the first straight, heading 0°)', () => {
    const path = createRoadPath(104);
    ensureRoad(path, 200);
    for (const s of [53, 60, 70]) {
      expect(headingAt(path, s)).toBe(0);
      const first = patternAt(path, s, 3, s - 52);
      for (let distance = s - 52; distance <= Math.min(s + 20, 79); distance += 0.37) {
        expect(wrapped(patternAt(path, s, 3, distance), first)).toBeCloseTo(0, 9);
      }
    }
  });

  it('SC-001(b), (c): the mean is the plain colour and the pattern repeats every 48 m with no jump', () => {
    for (const bands of Object.values(ALL)) {
      let sum = 0;
      const steps = 9600;
      for (let i = 0; i < steps; i++) {
        sum += bandFactor(bands, (i * bands.period) / steps, 0, 0, 0.05);
      }
      expect(Math.abs(sum / steps - 1)).toBeLessThan(0.001);
      for (const ahead of [-17, 0, 2.9, 31.4]) {
        expect(bandFactor(bands, ahead, 48 + 5.5, 0, 0.05)).toBeCloseTo(
          bandFactor(bands, ahead, 5.5, 0, 0.05),
          9,
        );
        // Across the wrap of the shift: just before and at 48 m.
        expect(bandFactor(bands, ahead, BAND_WRAP - 1e-7, 0, 0.05)).toBeCloseTo(
          bandFactor(bands, ahead, BAND_WRAP, 0, 0.05),
          5,
        );
      }
    }
    expect(bandShift(BAND_WRAP * 1000 + 3)).toBeCloseTo(3, 9);
    expect(bandShift(-1)).toBe(BAND_WRAP - 1);
  });

  it('scenario 3: the bands follow the distance only, not the place (the shift and the shade know no place)', () => {
    // `bandFactor` and `bandShift` take no place: the same distance gives the same pattern on both
    // sides of a change of place, so the pattern keeps its place across it.
    expect(bandFactor.length).toBeGreaterThanOrEqual(3);
    expect(bandShift(7435)).toBe(7435 % BAND_WRAP);
  });

  it('SC-001(d), scenario 4: at 56 m/s and 20 frames a second a band moves less than half its period per frame', () => {
    const perFrame = NITRO_SPEED / 20;
    expect(perFrame).toBeCloseTo(2.8, 9);
    for (const bands of Object.values(ALL)) expect(perFrame).toBeLessThan(bands.period / 2);
  });

  it('SC-001(e), scenario 5: plain below 3 pixels a period, whole above 8 (review note 4)', () => {
    const fadeAt = (pixelsPerPeriod: number): number => bandFade(1 / pixelsPerPeriod);
    expect(FADE_TO_PX).toBeLessThan(3);
    expect(FADE_FROM_PX).toBeGreaterThan(8);
    expect(FADE_FROM_PX).toBeLessThan(8.5);
    for (const px of [1, 2, FADE_TO_PX]) expect(fadeAt(px)).toBe(0);
    expect(fadeAt(2.99)).toBeLessThan(0.02);
    expect(fadeAt(8)).toBeGreaterThan(0.99);
    for (const px of [FADE_FROM_PX, 12, 100]) expect(fadeAt(px)).toBe(1);
    // In between it only grows with the pixels per period.
    let before = 0;
    for (let px = 2; px <= 9; px += 0.05) {
      expect(fadeAt(px)).toBeGreaterThanOrEqual(before);
      before = fadeAt(px);
    }
  });

  it('scenario 6: a car standing still has a still shift, so the bands stand still', () => {
    const view = bandsView(1234.5, false, 0);
    expect(bandsView(1234.5, false, 0).shift).toBe(view.shift);
    expect(view.shift).toBeCloseTo(1234.5 % 48, 9);
  });
});

/** WCAG relative luminance of a linear colour from an sRGB hex (the sRGB curve undone). */
function linearOf(hex: number): [number, number, number] {
  const channel = (c: number): number => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return [channel((hex >> 16) & 255), channel((hex >> 8) & 255), channel(hex & 255)];
}
const lum = ([r, g, b]: [number, number, number]): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const mixLinear = (
  a: [number, number, number],
  b: [number, number, number],
  k: number,
): [number, number, number] => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

/** The light level of the day at a share of it (`skyAt`'s, 1 at the sun's highest). */
const levelAt = (share: number): number => skyAt(share * DAY_SECONDS).light.level;

/**
 * The light on the ground at midday, calibrated on the issue's measure: the desert's plain ground
 * shows a relative luminance of about 0.275 on screen at `tod=0.25` (its bands 0.24 and 0.31). The
 * rest scales with the day's light level; the bands act on the surface's colour before the light,
 * so the step on screen is the lit colour × the two factors.
 */
const MIDDAY_LIGHT = 0.275 / lum(linearOf(GROUND_COLOURS.desert));
const lightAt = (share: number): number => (MIDDAY_LIGHT * levelAt(share)) / levelAt(0.25);

/** The snow's colours as `road-mesh.ts`'s `SNOW` has them (it loads Three.js): tint and mix. */
const GROUND_SNOW = { tint: swatch('snow'), mix: 0.9 };
const SHOULDER_SNOW = { tint: swatch('drift'), mix: 0.85 };

/** The luminance step between a light band and the next dark band of a lit surface. */
function step(
  colour: number,
  snow: { tint: number; mix: number },
  bands: Bands,
  cover: number,
  light: number,
): number {
  const base = mixLinear(linearOf(colour), linearOf(snow.tint), Math.min(cover * snow.mix, 1));
  const plain = Math.min(1, lum(base) * light);
  const amount = bands.amount * snowShare(bands, cover);
  return Math.min(1, plain * (1 + amount)) - plain * (1 - amount);
}

describe('US2: comfortable at every hour, in every weather', () => {
  const surfaces: [string, number, { tint: number; mix: number }, Bands][] = [
    ...Object.entries(GROUND_COLOURS).map(
      ([place, colour]) =>
        [`ground (${place})`, colour, GROUND_SNOW, GROUND_BANDS] as [
          string,
          number,
          { tint: number; mix: number },
          Bands,
        ],
    ),
    ['shoulders', swatch('gravel'), SHOULDER_SNOW, SHOULDER_BANDS],
  ];

  it('scenario 1: at midday and the brightest hours (tod 0.25, 0.30 to 0.35) every step is under 0.1 (review note 1)', () => {
    expect(levelAt(0.32)).toBeGreaterThan(levelAt(0.25));
    for (const share of [0.25, 0.3, 0.32, 0.35]) {
      for (const [, colour, snow, bands] of surfaces) {
        expect(step(colour, snow, bands, 0, lightAt(share))).toBeLessThan(0.1);
      }
    }
    // The issue's desert numbers come back from the calibration: about 0.07.
    expect(step(GROUND_COLOURS.desert, GROUND_SNOW, GROUND_BANDS, 0, lightAt(0.25))).toBeCloseTo(
      0.066,
      2,
    );
  });

  it('scenario 2: the snow fades the ground and shoulder bands to a quarter, steps under 0.1 at every cover, mid-ramp included (review note 2)', () => {
    expect(snowShare(GROUND_BANDS, 0)).toBe(1);
    expect(snowShare(GROUND_BANDS, 1)).toBe(0.25);
    expect(snowShare(SHOULDER_BANDS, 1)).toBe(0.25);
    expect(snowShare(RAIL_BANDS, 1)).toBe(1);
    expect(bandFactor(GROUND_BANDS, 0, 0, 1)).toBeCloseTo(1.03, 9);
    for (const share of [0.25, 0.32]) {
      for (const cover of [0, 0.2, 0.36, 0.5, 0.8, 1]) {
        for (const [, colour, snow, bands] of surfaces) {
          expect(step(colour, snow, bands, cover, lightAt(share))).toBeLessThan(0.1);
        }
      }
    }
  });

  it('scenario 3: at night under the headlights (at most about 1.04 of the light) the step stays under midday\u2019s limit (review note 5)', () => {
    const beam = MIDDAY_LIGHT * 1.04 + lightAt(0.8);
    for (const [, colour, snow, bands] of surfaces) {
      expect(step(colour, snow, bands, 0, beam)).toBeLessThan(0.1);
    }
  });

  it('scenarios 4, 5: only the ground, the shoulders and the rails carry bands; the road, the lines, the posts, the beach, the sea and the pavement stay plain', () => {
    expect(bandsFor('ground')).toBe(GROUND_BANDS);
    expect(bandsFor('shoulders')).toBe(SHOULDER_BANDS);
    expect(bandsFor('barrier-rails')).toBe(RAIL_BANDS);
    for (const plain of [
      'asphalt',
      'edge-lines',
      'lane-dashes',
      'barrier-posts',
      'beach',
      'sea',
      'pavement',
      'toString',
    ]) {
      expect(bandsFor(plain)).toBeUndefined();
    }
  });
});

describe('US3: everywhere the road is drawn, and plain with Reduce effects', () => {
  it('scenarios 1, 2, 4: the shift is the drawn car\u2019s distance only, so any drive (menu, watched, arrest, first screen) draws it alike', () => {
    for (const distance of [0, 52.25, 7200, 1e6 + 0.5]) {
      expect(bandsView(distance, false, 0).shift).toBe(bandShift(distance));
      expect(bandsView(distance, false, 0).shift).toBeGreaterThanOrEqual(0);
      expect(bandsView(distance, false, 0).shift).toBeLessThan(BAND_WRAP);
    }
  });

  it('scenario 3: Reduce effects turns them off in the view; the numbers stay', () => {
    const off = bandsView(100, true, 0.5);
    expect(off.on).toBe(false);
    expect(bandsView(100, false, 0.5).on).toBe(true);
    expect(off.snowShare).toBeCloseTo(1 - 0.75 * 0.5, 9);
    expect(off.ground).toEqual({ period: 16, amount: 0.12, inSnow: 0.25 });
    expect(off.shoulders).toEqual({ period: 6, amount: 0.12, inSnow: 0.25 });
    expect(off.rails).toEqual({ period: 8, amount: 0.22, inSnow: 1 });
    expect(off.wrap).toBe(48);
  });
});
