import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../../src/core/car';
import { DAY_SECONDS, DAY_TICKS } from '../../src/core/day-clock';
import {
  SKY_KEYS,
  SUNSET_S,
  SUN_HIGHEST_S,
  skyAt,
  type Rgb,
  type SkyKey,
  type SkyState,
} from '../../src/render/day-sky';
import { backdropLayout } from '../../src/render/backdrop-layout';
import { TITLE_CAMERA, frameFor, projectShare, titleAimSide } from '../../src/render/framing';
import { lightDirection, shadowTip } from '../../src/render/light-geometry';

/** Every tick of two days, in seconds. */
const TICK_SECONDS = Array.from({ length: 2 * DAY_TICKS }, (_, k) => k / TICKS_PER_SECOND);
/** Every second of a day and the first second of the next. */
const SECONDS = Array.from({ length: DAY_SECONDS + 2 }, (_, i) => i);

/** A deep copy with every number rounded to 9 decimals, for comparing across float rounding. */
function rounded(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_, v: unknown) => (typeof v === 'number' ? Number(v.toFixed(9)) : v)),
  );
}

const sum = (c: Rgb) => c.r + c.g + c.b;
const channels = (c: Rgb) => [c.r, c.g, c.b];

/** The race camera at 1280 × 720, for the shadows' on-screen direction. */
const ASPECT = 1280 / 720;
const RACE = frameFor(ASPECT);

/** The on-screen direction (degrees, y down) of the shadow of a 1 m pole at the car, or undefined. */
function shadowScreenDeg(sky: SkyState): number {
  const { elevationDeg, sideDeg } = sky.light.key;
  const direction = lightDirection(RACE.heading, elevationDeg, sideDeg);
  const foot = projectShare({ x: 0, y: 0, z: 0 }, RACE, ASPECT);
  const tip = projectShare(shadowTip({ x: 0, y: 1, z: 0 }, direction), RACE, ASPECT);
  return Math.atan2((tip.y - foot.y) / ASPECT, tip.x - foot.x) * (180 / Math.PI);
}

describe('the colour keys', () => {
  it('keep every channel at least 15 s per unit of change from its neighbour', () => {
    for (let i = 0; i < SKY_KEYS.length; i++) {
      const a = SKY_KEYS[i] as SkyKey;
      const b = SKY_KEYS[(i + 1) % SKY_KEYS.length] as SkyKey;
      const gap = i + 1 < SKY_KEYS.length ? b.seconds - a.seconds : DAY_SECONDS - a.seconds;
      const pairs: Array<[number, number]> = [[a.skyStrength, b.skyStrength]];
      for (const name of ['top', 'horizon', 'mountains', 'skyLight'] as const) {
        const ca = channels(a[name]);
        const cb = channels(b[name]);
        ca.forEach((v, c) => pairs.push([v, cb[c] as number]));
      }
      for (const [va, vb] of pairs) expect(gap).toBeGreaterThanOrEqual(15 * Math.abs(vb - va));
    }
  });
});

describe('skyAt', () => {
  it('is cyclic over the day', () => {
    for (const s of [0, 13.5, 58.5, 117, 150, 179.9]) {
      expect(rounded(skyAt(s + DAY_SECONDS))).toEqual(rounded(skyAt(s)));
    }
  });

  describe('SC-002: the bodies, the stars and the colours', () => {
    it('raises the sun at 0 s, keeps it up until 117 s and highest at 58.5 s', () => {
      expect(skyAt(0).sun.elevationDeg).toBeCloseTo(0, 9);
      let highest = { s: 0, e: -Infinity };
      for (const s of TICK_SECONDS) {
        const t = s % DAY_SECONDS;
        const { sun, moon } = skyAt(s);
        if (t > 0 && t < SUNSET_S) {
          expect(sun.elevationDeg).toBeGreaterThan(0);
          expect(moon.elevationDeg).toBeLessThan(0);
        }
        if (t > SUNSET_S) {
          expect(moon.elevationDeg).toBeGreaterThan(0);
          expect(sun.elevationDeg).toBeLessThan(0);
        }
        if (s < DAY_SECONDS && sun.elevationDeg > highest.e) highest = { s, e: sun.elevationDeg };
      }
      expect(highest.s).toBeCloseTo(SUN_HIGHEST_S, 1);
    });

    it('shows the stars only at night', () => {
      for (const s of TICK_SECONDS) {
        if (s % DAY_SECONDS <= 90) expect(skyAt(s).stars).toBe(0);
      }
      expect(skyAt(148.5).stars).toBeGreaterThanOrEqual(0.9);
      expect(skyAt(179).stars).toBeLessThan(skyAt(148.5).stars);
    });

    it('colours the sky through the day', () => {
      for (const s of [9, 112]) {
        const { horizon } = skyAt(s).colors;
        expect(horizon.r).toBeGreaterThan(horizon.b);
      }
      const noon = skyAt(54).colors.horizon;
      expect(noon.b).toBeGreaterThan(noon.r);
      expect(sum(skyAt(148.5).colors.top)).toBeLessThan(sum(skyAt(54).colors.top));
      expect(sum(skyAt(179).colors.horizon)).toBeGreaterThan(sum(skyAt(148.5).colors.horizon));
    });

    it('keeps the mountains darker than the sky at the horizon', () => {
      for (const s of TICK_SECONDS) {
        const { mountains, horizon } = skyAt(s).colors;
        expect(sum(mountains)).toBeLessThan(sum(horizon));
      }
    });
  });

  it('SC-003: changes gradually, a second apart, the day’s turn included', () => {
    for (const s of TICK_SECONDS) {
      const a = skyAt(s);
      const b = skyAt(s + 1);
      const colours = (x: SkyState) => [
        x.colors.top,
        x.colors.horizon,
        x.colors.mountains,
        x.light.key.color,
        x.light.sky.color,
      ];
      const ca = colours(a);
      const cb = colours(b);
      ca.forEach((colour, i) => {
        channels(colour).forEach((v, c) => {
          expect(Math.abs((channels(cb[i] as Rgb)[c] as number) - v)).toBeLessThanOrEqual(0.1);
        });
      });
      const shares = (x: SkyState) => [
        x.light.key.strength,
        x.light.sky.strength,
        x.stars,
        x.shadows.visibility,
        x.light.level,
      ];
      const sa = shares(a);
      const sb = shares(b);
      sa.forEach((v, i) => expect(Math.abs((sb[i] as number) - v)).toBeLessThanOrEqual(0.1));
      expect(Math.abs(b.sun.elevationDeg - a.sun.elevationDeg)).toBeLessThanOrEqual(3);
      expect(Math.abs(b.moon.elevationDeg - a.moon.elevationDeg)).toBeLessThanOrEqual(3);
      expect(Math.abs(b.light.key.elevationDeg - a.light.key.elevationDeg)).toBeLessThanOrEqual(3);
      if (a.shadows.visibility >= 0.2 && b.shadows.visibility >= 0.2) {
        let turn = Math.abs(shadowScreenDeg(b) - shadowScreenDeg(a));
        if (turn > 180) turn = 360 - turn;
        expect(turn).toBeLessThanOrEqual(10);
      }
    }
  });

  describe('SC-004: the light and the shadows', () => {
    it('shows the shadows whenever the sun is at 5° or more, never at night', () => {
      for (const s of TICK_SECONDS) {
        const sky = skyAt(s);
        if (sky.sun.elevationDeg >= 5) expect(sky.shadows.visibility).toBe(1);
        if (s % DAY_SECONDS >= SUNSET_S) expect(sky.shadows.visibility).toBe(0);
      }
    });

    it('makes the shadows long with a low sun and short at its highest', () => {
      for (const s of TICK_SECONDS) {
        const sky = skyAt(s);
        if (sky.shadows.visibility > 0 && sky.sun.elevationDeg <= 15) {
          expect(sky.shadows.length).toBeGreaterThanOrEqual(3);
        }
      }
      expect(skyAt(SUN_HIGHEST_S).shadows.length).toBeLessThanOrEqual(1.5);
    });

    it('warms the low sun’s light and whitens it at its highest', () => {
      for (const s of TICK_SECONDS) {
        const sky = skyAt(s);
        if (sky.sun.elevationDeg > 0 && sky.sun.elevationDeg <= 15) {
          expect(sky.light.key.color.r).toBeGreaterThan(sky.light.key.color.b);
        }
      }
      const { color } = skyAt(SUN_HIGHEST_S).light.key;
      expect(Math.abs(color.r - color.b)).toBeLessThanOrEqual(0.15);
    });

    it('keeps the light level at 1 at the highest, over 0.25 always, and lower at night than in full daylight', () => {
      expect(skyAt(SUN_HIGHEST_S).light.level).toBeCloseTo(1, 9);
      let nightMax = -Infinity;
      let dayMin = Infinity;
      for (const s of TICK_SECONDS) {
        const t = s % DAY_SECONDS;
        const { level } = skyAt(s).light;
        expect(level).toBeGreaterThanOrEqual(0.25);
        if (t >= SUNSET_S) nightMax = Math.max(nightMax, level);
        if (t >= 18 && t <= 90) dayMin = Math.min(dayMin, level);
      }
      expect(nightMax).toBeLessThan(dayMin);
    });

    it('casts the shadows away from the sun as drawn on the backdrop', () => {
      // The key light's side angle and the backdrop's sun place must agree (research R4): with the
      // sun drawn left of the middle the car's shadow points right on screen, and the reverse.
      for (const aspect of [1280 / 720, 390 / 844]) {
        const frames = [
          frameFor(aspect),
          frameFor(aspect, { ...TITLE_CAMERA, aimSide: titleAimSide(aspect) }),
        ];
        for (const frame of frames) {
          const foot = projectShare({ x: 0, y: 0, z: 0 }, frame, aspect);
          let checked = 0;
          for (let k = 0; k < DAY_TICKS; k += 6) {
            const sky = skyAt(k / TICKS_PER_SECOND);
            if (sky.shadows.visibility <= 0) continue;
            const { elevationDeg, sideDeg } = sky.light.key;
            const d = lightDirection(frame.heading, elevationDeg, sideDeg);
            const ground = Math.hypot(d.x, d.z);
            const along = projectShare({ x: -d.x / ground, y: 0, z: -d.z / ground }, frame, aspect);
            const sunX = backdropLayout(frame.horizonShare, aspect, sky).sun.x;
            if (sunX < 0.45) expect(along.x - foot.x).toBeGreaterThan(0);
            if (sunX > 0.55) expect(along.x - foot.x).toBeLessThan(0);
            checked++;
          }
          expect(checked).toBeGreaterThan(1000);
        }
      }
    });

    it('hands the key light from the sun to the moon at strength 0', () => {
      for (const s of SECONDS) {
        const t = s % DAY_SECONDS;
        expect(skyAt(s).light.key.source).toBe(t < SUNSET_S ? 'sun' : 'moon');
      }
      expect(skyAt(SUNSET_S).light.key.strength).toBe(0);
      expect(skyAt(0).light.key.strength).toBe(0);
    });
  });
});
