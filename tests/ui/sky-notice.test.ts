/**
 * #211: the police notices' line in the sky on an upright screen (`skyNotice`), and the watching
 * label in the sky where it would meet the scoreboard on an upright phone (`watchLayout`).
 * The boards and horizons are measured on the production build
 * (`tests/ui/fixtures/online-lines-screens.json`).
 */
import { describe, expect, it } from 'vitest';
import { FINE_HEIGHT_PX, SKY_TOP_PX, skyNotice } from '../../src/ui/fine-layout';
import type { Rect } from '../../src/ui/menu-layout';
import { WATCH_SKY_PX, watchLayout } from '../../src/ui/online-layout';
import { plainArea, type Box } from '../../src/ui/touch-layout';
import screens from './fixtures/online-lines-screens.json';

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the sky line of the police notices (#211)', () => {
  const area = plainArea(390, 664, 116, 'left');

  it('stands 8 px under the safe area top, centred', () => {
    expect(skyNotice(area, 200, [])).toEqual({ x: 95, y: SKY_TOP_PX, width: 200, height: 32 });
    const notched = { ...area, safe: { ...area.safe, top: 47 } };
    expect(skyNotice({ ...notched, horizonY: 163 }, 200, [])?.y).toBe(47 + SKY_TOP_PX);
  });

  it('moves along its line clear of a disc and keeps its x while clear', () => {
    const disc = { x: 195, y: 24, r: 12 };
    const moved = skyNotice(area, 120, [disc])!;
    expect(moved.y).toBe(SKY_TOP_PX);
    expect(moved.x + moved.width <= disc.x - disc.r || moved.x >= disc.x + disc.r).toBe(true);
    expect(skyNotice(area, 120, [], 20)?.x).toBe(20);
    // A kept x the disc reaches is left.
    expect(skyNotice(area, 120, [disc], 150)?.x).not.toBe(150);
  });

  it('takes the line under another notice, and none where the sky is too low', () => {
    const first = skyNotice(area, 200, [])!;
    const second = skyNotice(area, 120, [], null, first)!;
    expect(second.y).toBe(first.y + first.height + 6);
    expect(skyNotice(area, 120, [], null, second)).toBeNull();
    expect(skyNotice(plainArea(390, 664, 40, 'left'), 120, [])).toBeNull();
    expect(second.height).toBe(FINE_HEIGHT_PX);
  });

  it('is never used on a screen at least as wide as high', () => {
    expect(skyNotice(plainArea(844, 390, 68, 'left'), 200, [])).toBeNull();
  });
});

describe('the watching label (#211)', () => {
  type Screen = (typeof screens)['1280x720'];
  const all = screens as Record<string, Screen>;
  const toRect = (b: Box): Rect => ({
    x: b.left,
    y: b.top,
    width: b.right - b.left,
    height: b.bottom - b.top,
  });

  it.each(['360x640', '390x664', '393x659', '412x732'])('goes to the sky at %s', (size) => {
    const [w, h] = size.split('x').map(Number) as [number, number];
    const board = all[size]!.boards.keys;
    const { label } = watchLayout({ width: w, height: h }, board);
    expect(label.y).toBe(WATCH_SKY_PX);
    expect(label.y + label.height).toBeLessThanOrEqual(all[size]!.horizon);
    expect(overlap(label, toRect(board))).toBe(false);
  });

  it.each(['390x844', '1280x720', '844x390'])('stays over the buttons at %s', (size) => {
    const [w, h] = size.split('x').map(Number) as [number, number];
    const board = all[size]!.boards.keys;
    const layout = watchLayout({ width: w, height: h }, board);
    expect(layout.label.y + layout.label.height).toBeLessThan(layout.menu.y);
    expect(layout.label.y).toBeGreaterThan(all[size]!.horizon);
    expect(overlap(layout.label, toRect(board))).toBe(false);
  });
});
