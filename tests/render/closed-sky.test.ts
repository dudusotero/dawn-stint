import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import {
  SNOW_RAMP_SECONDS,
  dayStretches,
  snowCover,
  weatherPlan,
  type DayStretches,
} from '../../src/core/weather';
import {
  CLOSED_RIDGE_SHARE,
  CLOSED_TONES,
  RIDGE_LAYER_TONE,
  SNOW_RIDGE,
  closeSeconds,
  closeSky,
  closedPhase,
  closedShare,
  closedTones,
  frontPhase,
  mixRgb,
  ridgeColour,
  ridgeSnowTarget,
  shadowShare,
  shareAt,
  skyMoments,
  type SkyMoments,
} from '../../src/render/closed-sky';
import { FRONT_LAYERS } from '../../src/render/cloud-front';
import { skyAt, type Rgb } from '../../src/render/day-sky';
import { CITY_ANTENNA_TOP } from '../../src/render/place-look';
import { MOUNTAIN_HEIGHT } from '../../src/render/backdrop-layout';
import { HORIZON_SHARE } from '../../src/render/framing';
import { farCover, fogLook, weatherLookAt } from '../../src/render/weather-look';

const fog = { kind: 'fog', start: 150, end: 170 } as const;
const day = (start: number, end: number): DayStretches => ({
  snow: { kind: 'snow', start, end },
  fog,
});
const LENGTHS = Array.from({ length: 11 }, (_, i) => 15 + i);

/** The share's closed form of FR-003. */
function expected(start: number, end: number, s: number): number {
  const w = start - SNOW_RAMP_SECONDS / 2;
  const c = end + SNOW_RAMP_SECONDS / 2;
  const from = Math.max(8, w - 12);
  if (s <= from || s >= c + 12) return 0;
  if (s < w) return (s - from) / (w - from);
  if (s <= c) return 1;
  return (c + 12 - s) / 12;
}

describe('the closed share (spec 053 FR-003, SC-002)', () => {
  it.each(LENGTHS)('the earliest stretch, 18 s long %d: open to 8 s, closed at 13 s', (length) => {
    const m = skyMoments(day(18, 18 + length));
    expect(m).toEqual({ closeStart: 8, closed: 13, openStart: 23 + length, open: 35 + length });
    for (let s = 0; s <= 60; s += 0.25)
      expect(shareAt(m, s)).toBeCloseTo(expected(18, 18 + length, s), 12);
    expect(shareAt(m, 10.5)).toBeCloseTo(0.5, 12);
  });

  it.each(LENGTHS)('the latest stretch, ending at 90 s, %d long: open again at 107 s', (length) => {
    const m = skyMoments(day(90 - length, 90));
    expect([m.openStart, m.open]).toEqual([95, 107]);
    expect(m.closed - m.closeStart).toBe(12);
    for (let s = 40; s <= 110; s += 0.25)
      expect(shareAt(m, s)).toBeCloseTo(expected(90 - length, 90, s), 12);
    expect(shareAt(m, 101)).toBeCloseTo(0.5, 12);
  });

  it('a stretch from 50 s: closing from 33 s, wholly closed at 45 s (US2-1)', () => {
    const m = skyMoments(day(50, 70));
    expect([m.closeStart, m.closed, m.openStart, m.open]).toEqual([33, 45, 75, 87]);
    expect(shareAt(m, 33)).toBe(0);
    expect(shareAt(m, 39)).toBeCloseTo(0.5, 12);
    expect(shareAt(m, 45)).toBe(1);
    expect(frontPhase(m, 30)).toBe('none');
    expect(frontPhase(m, 40)).toBe('closing');
    expect(frontPhase(m, 60)).toBe('closed');
    expect(frontPhase(m, 80)).toBe('opening');
    expect(frontPhase(m, 87)).toBe('none');
  });

  it('over seeds 1 to 1000 and days 1 to 10: closed while the ground whitens, open in the fog', () => {
    const ramp = SNOW_RAMP_SECONDS * TICKS_PER_SECOND;
    let shortest = Infinity;
    for (let seed = 1; seed <= 1000; seed++) {
      for (let d = 1; d <= 10; d++) {
        const stretches = dayStretches(seed, d);
        const m = skyMoments(stretches);
        shortest = Math.min(shortest, m.closed - m.closeStart);
        const snowFrom = stretches.snow.start * TICKS_PER_SECOND;
        const snowTo = stretches.snow.end * TICKS_PER_SECOND;
        for (let t = 0; t < DAY_TICKS; t++) {
          const share = shareAt(m, t / TICKS_PER_SECOND);
          // spec 018's cover at the car, `snowRamps`' closed form.
          const cover = Math.min((t - snowFrom) / ramp + 0.5, (snowTo - t) / ramp + 0.5);
          if (cover > 0 && share !== 1)
            throw new Error(`seed ${seed} day ${d} tick ${t}: ${share}`);
          if (t < 8 * TICKS_PER_SECOND && share !== 0) throw new Error(`early ${seed} ${d} ${t}`);
          if (share > 0 && fogLook(stretches.fog, t / TICKS_PER_SECOND).amount > 0)
            throw new Error(`fog ${seed} ${d} ${t}`);
        }
      }
    }
    expect(shortest).toBeGreaterThanOrEqual(5);
    // The closed form above agrees with the rules' own cover.
    const plan = weatherPlan(7);
    const m = skyMoments(dayStretches(7, 1));
    for (let t = 0; t < DAY_TICKS; t += 7)
      if (snowCover(plan, t) > 0) expect(shareAt(m, t / TICKS_PER_SECOND)).toBe(1);
  });

  it('reads the race tick only: 0 with no weather, the same day after day for the same stretches', () => {
    expect(closedShare(null, 3000)).toBe(0);
    expect(closedPhase(null, 3000)).toBe('none');
    expect(closeSeconds(null, 3000)).toBe(0);
    const plan = weatherPlan(1);
    const m = skyMoments(dayStretches(1, 3));
    const first = 2 * DAY_TICKS;
    for (let t = 0; t < DAY_TICKS; t += 13) {
      expect(closedShare(plan, first + t)).toBe(shareAt(m, t / TICKS_PER_SECOND));
      expect(closedPhase(plan, first + t)).toBe(frontPhase(m, t / TICKS_PER_SECOND));
    }
    expect(closeSeconds(plan, first + (m.closeStart + 2) * TICKS_PER_SECOND)).toBeCloseTo(2, 9);
  });
});

/** WCAG relative luminance of an sRGB colour. */
function luminance(c: Rgb): number {
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}
const spread = (c: Rgb) => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);

describe('the closed sky (spec 053 FR-004, FR-005, SC-003)', () => {
  it('has the tones of the hour: warm, white and violet greys', () => {
    for (let s = 0; s <= 15; s += 0.5)
      for (const c of [closedTones(s).top, closedTones(s).horizon]) {
        expect(c.r - c.b).toBeGreaterThanOrEqual(0.02);
        expect(spread(c)).toBeLessThanOrEqual(0.15);
      }
    for (let s = 38; s <= 74; s += 0.5)
      for (const c of [closedTones(s).top, closedTones(s).horizon]) {
        expect(Math.min(c.r, c.g, c.b)).toBeGreaterThanOrEqual(0.7);
        expect(spread(c)).toBeLessThanOrEqual(0.06);
      }
    for (let s = 86; s <= 180; s += 0.5)
      for (const c of [closedTones(s).top, closedTones(s).horizon]) {
        expect(c.r - c.g).toBeGreaterThanOrEqual(0.02);
        expect(c.b - c.g).toBeGreaterThanOrEqual(0.02);
        expect(spread(c)).toBeLessThanOrEqual(0.15);
      }
    expect(CLOSED_TONES.map((row) => row.seconds)).toEqual([15, 38, 74, 86, 107]);
  });

  it('is the open sky itself at share 0', () => {
    const sky = skyAt(40);
    expect(closeSky(sky, 40, 0)).toBe(sky);
  });

  it('tones the sky by the square of the share and keeps the sun’s direction', () => {
    const open = skyAt(50);
    const half = closeSky(open, 50, 0.5);
    const tone = closedTones(50);
    expect(half.colors.top.r).toBeCloseTo(
      open.colors.top.r + (tone.top.r - open.colors.top.r) * 0.25,
      12,
    );
    expect(half.light.key.elevationDeg).toBe(open.light.key.elevationDeg);
    expect(half.light.key.sideDeg).toBe(open.light.key.sideDeg);
    expect(half.sun).toBe(open.sun);
  });

  it('pales the light and softens the shadows within bounds at share 1, every second 8 to 107', () => {
    for (let s = 8; s <= 107; s++) {
      const open = skyAt(s);
      const closed = closeSky(open, s, 1);
      expect(closed.shadows.visibility).toBeLessThanOrEqual(0.3 * open.shadows.visibility + 1e-12);
      const ratio = closed.light.level / open.light.level;
      expect(ratio).toBeGreaterThanOrEqual(0.6);
      expect(ratio).toBeLessThanOrEqual(0.9);
    }
    expect(shadowShare(0)).toBe(1);
    expect(shadowShare(1)).toBeCloseTo(0.3, 12);
  });

  /** The earliest and the latest close and opening a day can draw, as (moments, from, to) seconds. */
  const WALKS: [SkyMoments, number, number][] = [
    [skyMoments(day(18, 33)), 7, 14],
    [skyMoments(day(18, 43)), 7, 14],
    [skyMoments(day(65, 90)), 47, 61],
    [skyMoments(day(75, 90)), 94, 108],
    [skyMoments(day(18, 33)), 37, 51],
  ];

  it('changes by at most 1/300 per 1/60 s, and spec 004’s 0.1 per second for the lights, the level, the shadows and the clouds’ tones', () => {
    for (const [m, from, to] of WALKS) {
      const frames = Math.round((to - from) * 60);
      const at = (k: number) => {
        const s = from + k / 60;
        const share = shareAt(m, s);
        const sky = closeSky(skyAt(s), s, share);
        const tones = closedTones(s);
        const layers = FRONT_LAYERS.map((l) => mixRgb(tones.top, tones.horizon, l.tone));
        const values = [
          sky.light.key.strength,
          sky.light.key.color.r,
          sky.light.key.color.g,
          sky.light.key.color.b,
          sky.light.sky.strength,
          sky.light.sky.color.r,
          sky.light.sky.color.g,
          sky.light.sky.color.b,
          sky.light.level,
          sky.shadows.visibility,
          ...layers.flatMap((c) => [c.r, c.g, c.b]),
        ];
        return { share, values };
      };
      let before = at(0);
      for (let k = 1; k <= frames; k++) {
        const now = at(k);
        expect(Math.abs(now.share - before.share)).toBeLessThanOrEqual(1 / 300 + 1e-12);
        before = now;
      }
      for (let k = 0; k + 60 <= frames; k += 15) {
        const a = at(k).values;
        const b = at(k + 60).values;
        a.forEach((v, i) =>
          expect(Math.abs((b[i] ?? 0) - v), `${from} ${k} ${i}`).toBeLessThanOrEqual(0.1),
        );
      }
    }
  });

  it('whitens the ridge’s snow toward the near layer’s grey under the closed sky', () => {
    expect(ridgeSnowTarget(50, 0)).toBe(SNOW_RIDGE);
    const tones = closedTones(50);
    const layer = mixRgb(tones.top, tones.horizon, RIDGE_LAYER_TONE);
    expect(ridgeSnowTarget(50, 1).g).toBeCloseTo(layer.g * CLOSED_RIDGE_SHARE, 12);
    expect(RIDGE_LAYER_TONE).toBe(FRONT_LAYERS[2]!.tone);
  });

  /**
   * SC-003's horizon gap on the states the race draws: the closed share and the far cover of the
   * same tick, walking the earliest, a middle and the latest snow stretch of seeds 1 to 1000 (day 1)
   * every quarter second from 8 to 107 s; the colour above the ridge is the sky there with every
   * stack of the three layers composited over it at their opacities (stricter than drawn).
   */
  it('keeps the mountains 0.05 of luminance from what is drawn above them', () => {
    let earliest = 1;
    let latest = 1;
    for (let seed = 1; seed <= 1000; seed++) {
      const snow = dayStretches(seed, 1).snow;
      if (snow.start < dayStretches(earliest, 1).snow.start) earliest = seed;
      if (snow.end > dayStretches(latest, 1).snow.end) latest = seed;
    }
    const ridgeTops = [
      MOUNTAIN_HEIGHT / HORIZON_SHARE,
      (CITY_ANTENNA_TOP * MOUNTAIN_HEIGHT) / HORIZON_SHARE,
    ];
    const stacks = [[], [0], [0, 1], [0, 1, 2], [1], [1, 2], [2], [0, 2]];
    let smallest = Infinity;
    for (const seed of [earliest, 1, latest]) {
      const plan = weatherPlan(seed);
      for (let s = 8; s <= 107; s += 0.25) {
        const tick = s * TICKS_PER_SECOND;
        const share = closedShare(plan, tick);
        const cover = farCover(weatherLookAt(plan, tick).snow);
        const sky = closeSky(skyAt(s), s, share);
        const ridge = luminance(ridgeColour(sky.colors.mountains, cover, s, share));
        const tones = closedTones(s);
        for (const y of ridgeTops) {
          const above = mixRgb(sky.colors.horizon, sky.colors.top, y);
          for (const stack of share === 0 ? [[]] : stacks) {
            let c = above;
            for (const i of stack) {
              const layer = FRONT_LAYERS[i]!;
              c = mixRgb(c, mixRgb(tones.top, tones.horizon, layer.tone), layer.opacity);
            }
            smallest = Math.min(smallest, Math.abs(ridge - luminance(c)));
          }
        }
      }
    }
    expect(smallest).toBeGreaterThanOrEqual(0.05);
  });
});
