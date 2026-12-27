/** Spec 037 FR-004, SC-002: the large warning stands in the sky, clear of the horizon, the sun and the moon. */
import { describe, expect, it } from 'vitest';
import { backdropLayout } from '../../src/render/backdrop-layout';
import { skyAt } from '../../src/render/day-sky';
import { HORIZON_SHARE } from '../../src/render/framing';
import {
  DISC_GAP,
  HORIZON_GAP,
  MAX_WIDTH_SHARE,
  RADAR_SIGN_FORMS,
  nearDisc,
  radarSignLayout,
  type Disc,
} from '../../src/ui/radar-sign-layout';

const SIZES = [
  { width: 1280, height: 720, form: 'full', notch: 0 },
  { width: 390, height: 844, form: 'full', notch: 0 },
  { width: 390, height: 844, form: 'full', notch: 47 },
  { width: 844, height: 390, form: 'compact', notch: 0 },
] as const;

const discsAt = (seconds: number, width: number, height: number): Disc[] => {
  const layout = backdropLayout(HORIZON_SHARE, width / height, skyAt(seconds));
  return [layout.sun, layout.moon]
    .filter((d) => d.visible)
    .map((d) => ({ x: d.x * width, y: d.y * height, r: d.radius * height }));
};

describe('the radar warning in the sky (spec 037 FR-004)', () => {
  for (const { width, height, form, notch } of SIZES) {
    it(`fits the sky at ${width} × ${height} (notch ${notch}) at every second of the day`, () => {
      const horizonY = HORIZON_SHARE * height;
      const safe = { top: notch, left: 0, right: width };
      let moved = 0;
      for (let s = 0; s < 180; s += 0.25) {
        const discs = discsAt(s, width, height);
        const place = radarSignLayout({ width, safe, horizonY, discs });
        const { rect } = place;
        expect(place.form).toBe(form);
        expect(rect.y).toBeGreaterThanOrEqual(notch);
        expect(rect.y + rect.height).toBeLessThanOrEqual(horizonY - HORIZON_GAP);
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width);
        expect(rect.width).toBeLessThanOrEqual(width * MAX_WIDTH_SHARE);
        for (const disc of discs) expect(nearDisc(rect, disc)).toBe(false);
        if (rect.x !== Math.round((width - rect.width) / 2)) moved += 1;
      }
      // The discs pass the centre at noon and midnight: it moves aside then, and comes back.
      expect(moved).toBeGreaterThan(0);
      expect(moved).toBeLessThan(720);
    });
  }

  it('keeps its texts readable: "120" at least 18 px, the rest at least 12 px, the compact disc 44 px', () => {
    for (const form of Object.values(RADAR_SIGN_FORMS)) {
      expect(form.numberPx).toBeGreaterThanOrEqual(18);
      expect(form.textPx).toBeGreaterThanOrEqual(12);
    }
    expect(RADAR_SIGN_FORMS.compact.disc).toBeGreaterThanOrEqual(44);
    expect(DISC_GAP).toBe(4);
  });
});
