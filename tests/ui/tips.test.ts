import { describe, expect, it } from 'vitest';
import { quickButtonLayout } from '../../src/ui/online-layout';
import { scoreboardLayout, type Box } from '../../src/ui/scoreboard-layout';
import { TEXT } from '../../src/ui/text';
import { HORIZON_BAND_BOTTOM, TIP_PX, tipAt, tipLayout, tipText } from '../../src/ui/tips';
import { brakeRect, nitroRect, plainArea } from '../../src/ui/touch-layout';

// The car's sweep measured by spec 005 (`tests/ui/scoreboard-layout.test.ts`).
const SIZES = [
  { width: 1280, height: 720, sweepTop: 368.31 },
  { width: 390, height: 844, sweepTop: 430.46 },
  { width: 844, height: 390, sweepTop: 199.5 },
];

describe('the tips of a first race (spec 007 FR-004, SC-005)', () => {
  it('shows the controls from tick 0 to 239, the target from 240 to 479, then nothing', () => {
    expect([0, 239, 240, 479, 480, 10000].map((tick) => tipAt(tick, true))).toEqual([
      'controls',
      'controls',
      'target',
      'target',
      null,
      null,
    ]);
  });

  it('shows nothing once a race has ended on the device', () => {
    expect([0, 240].map((tick) => tipAt(tick, false))).toEqual([null, null]);
  });

  it('names the controls in use and the day target, in both languages', () => {
    expect(tipText('controls', 'en', false, 'left', 60)).toBe(
      'Steer between the vehicles with ← → or A D, brake with ↓ or S, nitro with Space',
    );
    expect(tipText('controls', 'en', true, 'left', 60)).toBe(
      'Drag on the right to steer, hold Brake to slow down, tap Nitro to boost',
    );
    expect(tipText('controls', 'en', true, 'right', 60)).toBe(
      'Drag on the left to steer, hold Brake to slow down, tap Nitro to boost',
    );
    expect(tipText('controls', 'pt', true, 'left', 60)).toBe(
      'Arraste à direita para virar, segure Freio para frear, toque Nitro para acelerar',
    );
    expect(tipText('controls', 'pt', true, 'right', 60)).toContain('à esquerda');
    expect(tipText('controls', 'pt', false, 'left', 60)).toBe(TEXT.pt.tipKeys);
    expect(tipText('target', 'en', false, 'left', 60)).toBe(
      'Overtake 60 vehicles before the next sunrise',
    );
    expect(tipText('target', 'pt', true, 'left', 1)).toBe(
      'Ultrapasse 1 veículos antes do próximo nascer do sol',
    );
  });

  it.each(SIZES)(
    'lies inside the screen, below the horizon band and above the car at $width × $height',
    ({ width, height, sweepTop }) => {
      const layout = tipLayout({ width, height }, 0.175 * height);
      expect(layout.fontPx).toBeGreaterThanOrEqual(16);
      expect(layout.left).toBeGreaterThanOrEqual(0);
      expect(layout.left + layout.width).toBeLessThanOrEqual(width);
      expect(layout.top).toBeGreaterThanOrEqual(0.2 * height);
      // The longest tip, wrapped at about 0.5 em per character, with 8 px of padding around it.
      const longest = Math.max(
        ...(['en', 'pt'] as const).flatMap((l) =>
          [TEXT[l].tipKeys, TEXT[l].tipTarget, TEXT[l].tipTouch].map((t) => t.length + 12),
        ),
      );
      const lines = Math.ceil((longest * 0.5 * TIP_PX) / (layout.width - 24));
      const bottom = layout.top + lines * 1.3 * TIP_PX + 16;
      expect(bottom).toBeLessThan(sweepTop);
    },
  );

  it('goes beside the touch buttons where a low window brings them as high as the tip', () => {
    // The column of a 640 × 280 window as drawn: the pause, the nitro and the brake.
    const column = { left: 16, top: 44, right: 88 };
    const low = tipLayout({ width: 640, height: 280 }, 49, undefined, column);
    expect(low.left).toBeGreaterThanOrEqual(column.right);
    expect(low.left + low.width).toBeLessThanOrEqual(640 - 12);
    // The brake on the right.
    const right = { left: 552, top: 44, right: 624 };
    const mirrored = tipLayout({ width: 640, height: 280 }, 49, undefined, right);
    expect(mirrored.left).toBeGreaterThanOrEqual(12);
    expect(mirrored.left + mirrored.width).toBeLessThanOrEqual(right.left);
    // Higher windows and upright phones keep it centred.
    for (const [width, height] of [
      [740, 360],
      [844, 390],
      [390, 664],
    ] as const) {
      const below = { left: 16, top: 0.37 * height, right: 88 };
      const at = tipLayout({ width, height }, 0.175 * height, undefined, below);
      expect(at).toEqual(tipLayout({ width, height }, 0.175 * height));
      expect(at.left + at.width / 2).toBeCloseTo(width / 2);
    }
  });

  it('US1 AS3: at 640 × 280 the Portuguese tips stay clear of the touch buttons and the board (spec 044)', () => {
    const [width, height] = [640, 280];
    // The sweep and the board as `tests/ui/scoreboard-layout.test.ts` measures them at this size.
    const sweep = { left: 264.78, top: 143.23, right: 394.47, bottom: 208.76 };
    const measure = (n: number, l: number) => ({
      width: 157 + 7 * (l - 14),
      height: 131 + (n - 28) + 4 * (l - 14),
    });
    const overlaps = (a: Box, b: Box) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const box = (r: { x: number; y: number; width: number; height: number }): Box => ({
      left: r.x,
      top: r.y,
      right: r.x + r.width,
      bottom: r.y + r.height,
    });
    const rect = (b: Box) => ({
      x: b.left,
      y: b.top,
      width: b.right - b.left,
      height: b.bottom - b.top,
    });
    for (const side of ['left', 'right'] as const) {
      const area = plainArea(width, height, 0.175 * height, side);
      const brake = box(brakeRect(area));
      const nitro = box(nitroRect(area));
      const placed = scoreboardLayout({ width, height }, sweep, measure, {
        left: Math.min(brake.left, nitro.left),
        top: nitro.top,
        right: Math.max(brake.right, nitro.right),
        bottom: brake.bottom,
      });
      const board = {
        left: placed.left,
        top: placed.top,
        right: placed.left + placed.width,
        bottom: placed.top + placed.height,
      };
      const pause = box(quickButtonLayout(area, [rect(sweep), rect(board)]));
      // `touchColumn()` in `main.ts`.
      const column = {
        left: Math.min(brake.left, nitro.left, pause.left),
        top: Math.min(nitro.top, pause.top),
        right: Math.max(brake.right, nitro.right, pause.right),
      };
      const layout = tipLayout({ width, height }, area.horizonY, undefined, column);
      for (const id of ['controls', 'target'] as const) {
        const text = tipText(id, 'pt', true, side, 60);
        // Wrapped at about 0.5 em per character inside 12 px of padding each side, as above.
        const lines = Math.ceil((text.length * 0.5 * TIP_PX) / (layout.width - 24));
        const tip = {
          left: layout.left,
          top: layout.top,
          right: layout.left + layout.width,
          bottom: layout.top + lines * 1.3 * TIP_PX + 16,
        };
        expect(tip.left).toBeGreaterThanOrEqual(0);
        expect(tip.right).toBeLessThanOrEqual(width);
        expect(tip.bottom).toBeLessThanOrEqual(height);
        expect(tip.top).toBeGreaterThanOrEqual(HORIZON_BAND_BOTTOM * height);
        for (const other of [pause, nitro, brake, board]) {
          expect(overlaps(tip, other), `${side} ${id}`).toBe(false);
        }
      }
    }
  });
});
