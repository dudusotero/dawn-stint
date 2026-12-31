/**
 * Spec 047 research R10 (SC-003): the Still there warning and the missing-km line keep 4 px clear of
 * the road ahead, the scoreboard, the players' rows (8 of them, the widest), the touch buttons, the
 * messages and, for the line, the watching view and the warning, at the nine sizes, touch on and off.
 * The road ahead, the horizon, the car's sweep and the board are measured on the production build
 * (`tests/ui/fixtures/online-lines-screens.json`); the rest comes from the pure layouts, as `main.ts`
 * places it.
 */
import { describe, expect, it } from 'vitest';
import { MAX_PLAYERS } from '../../src/net/room';
import type { Rect } from '../../src/ui/menu-layout';
import {
  MAX_ROWS_PX,
  MISSING_LINE_EMS,
  MISSING_LINE_MIN_PX,
  MISSING_TWO_LINE_EMS,
  PASS_LINE_EMS,
  SPOT_CLEAR_PX,
  STILL_THERE_MIN_PX,
  menuButtonLayout,
  missingLineLayout,
  noticeLayout,
  quickButtonLayout,
  raceMenuLayout,
  rowsLayout,
  stillThereLayout,
  watchLayout,
  type LineLayout,
} from '../../src/ui/online-layout';
import { brakeRect, nitroRect, plainArea, type Box } from '../../src/ui/touch-layout';
import { ALL_TIPS, LONGEST_REASONS } from '../../src/ui/end-reason';
import screens from './fixtures/online-lines-screens.json';

type Screen = (typeof screens)['1280x720'];
/** Spec 047's and spec 049's nine sizes (spec 050 added 740 × 280 and 640 × 280 to the fixture). */
const SIZES = Object.keys(screens).filter((size) => size !== '740x280' && size !== '640x280');
const MODES = ['keys', 'touch-left', 'touch-right'] as const;
type Mode = (typeof MODES)[number];

const toRect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});
const gap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width + SPOT_CLEAR_PX &&
  b.x < a.x + a.width + SPOT_CLEAR_PX &&
  a.y < b.y + b.height + SPOT_CLEAR_PX &&
  b.y < a.y + a.height + SPOT_CLEAR_PX;

interface Scene {
  w: number;
  h: number;
  horizon: number;
  rows: Rect;
  avoid: Rect[];
  /** While watching: no brake, nitro or Menu button of the race (the bar has its own Menu). */
  watching: Rect[];
  sweep: Rect;
  /** The touch buttons over a watched race (the messages button; spec 006's hide), none with keys. */
  buttons: Rect[];
}

/** What an online race shows at a size, as `main.ts` lays it out. */
function sceneAt(size: string, mode: Mode): Scene {
  const screen = (screens as Record<string, Screen>)[size]!;
  const [w, h] = size.split('x').map(Number) as [number, number];
  const board = toRect((screen.boards as Record<string, Box>)[mode]!);
  const sweep = toRect(screen.sweep);
  const road = screen.road.map(([top, height, left, right]) => ({
    x: left!,
    y: top!,
    width: right! - left!,
    height: height!,
  }));
  const viewport = { width: w, height: h };
  const rows = rowsLayout(viewport, screen.horizon, MAX_ROWS_PX, MAX_PLAYERS);
  const avoid: Rect[] = [...road, board, rows];
  const bar = Object.values(watchLayout(viewport, (screen.boards as Record<string, Box>)[mode]!));
  const watching: Rect[] = [...avoid, ...bar];
  const buttons: Rect[] = [];
  if (mode !== 'keys') {
    const area = plainArea(w, h, screen.horizon, mode === 'touch-left' ? 'left' : 'right');
    const brake = brakeRect(area);
    const nitro = nitroRect(area);
    const panel = raceMenuLayout(area, []).panel;
    const quick = quickButtonLayout(area, [sweep, rows, board, brake, nitro, panel]);
    const menu = menuButtonLayout(area, quick, [rows, brake, panel, sweep, board]);
    avoid.push(brake, nitro, quick, menu);
    watching.push(quick);
    buttons.push(quick);
  }
  return { w, h, horizon: screen.horizon, rows, avoid, watching, sweep, buttons };
}

const CASES = SIZES.flatMap((size) => MODES.map((mode) => ({ size, mode })));

function expectClear(line: LineLayout | null, scene: Scene, avoid: Rect[], least: number) {
  expect(line).not.toBeNull();
  const { rect, fontPx } = line!;
  expect(fontPx).toBeGreaterThanOrEqual(least);
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(scene.w);
  expect(rect.y).toBeGreaterThanOrEqual(scene.horizon + 8);
  expect(rect.y + rect.height).toBeLessThanOrEqual(scene.h);
  for (const other of avoid) expect(gap(rect, other), JSON.stringify(other)).toBe(false);
}

describe('the Still there warning (spec 047 FR-005, SC-003)', () => {
  it.each(CASES)('has a clear place at $size, $mode', ({ size, mode }) => {
    const scene = sceneAt(size, mode);
    const viewport = { width: scene.w, height: scene.h };
    const area = { viewport, horizonY: scene.horizon, avoid: scene.avoid, soft: [scene.sweep] };
    const warning = stillThereLayout(area);
    expectClear(warning, scene, scene.avoid, STILL_THERE_MIN_PX);
    // Clear of the car's sweep too, but on the three smallest upright phones.
    const small = ['390x664', '393x659', '360x640'].includes(size);
    expect(gap(warning!.rect, scene.sweep)).toBe(small);
  });
});

describe('the missing-km line (spec 047 FR-009, SC-003)', () => {
  it.each(CASES)(
    'has a clear place on the last player’s page at $size, $mode',
    ({ size, mode }) => {
      const scene = sceneAt(size, mode);
      const viewport = { width: scene.w, height: scene.h };
      const area = { viewport, horizonY: scene.horizon, soft: [scene.sweep] };
      // "Pass {km} to win", with the warning shown as well.
      const warning = stillThereLayout({ ...area, avoid: scene.avoid })!;
      const avoid = [...scene.avoid, warning.rect];
      const line = missingLineLayout({ ...area, avoid }, scene.rows, PASS_LINE_EMS);
      expectClear(line, scene, avoid, MISSING_LINE_MIN_PX);
      expect(line!.lines).toBe(1);
      expect(line!.rect.width).toBeGreaterThanOrEqual(PASS_LINE_EMS * line!.fontPx);
    },
  );

  it.each(CASES)(
    'never stands over the car while the last player drives, at $size, $mode',
    ({ size, mode }) => {
      const scene = sceneAt(size, mode);
      const viewport = { width: scene.w, height: scene.h };
      // Driving: no warning, and the car's sweep counts as hard.
      const area = { viewport, horizonY: scene.horizon, avoid: scene.avoid, soft: [scene.sweep] };
      const line = missingLineLayout(area, scene.rows, PASS_LINE_EMS, true);
      expectClear(line, scene, [...scene.avoid, scene.sweep], MISSING_LINE_MIN_PX);
      expect(line!.lines).toBe(1);
    },
  );

  it('stands under the scoreboard at 360 × 640, at the one place the 4 px grid steps over', () => {
    for (const mode of MODES) {
      const scene = sceneAt('360x640', mode);
      const viewport = { width: scene.w, height: scene.h };
      const area = { viewport, horizonY: scene.horizon, soft: [scene.sweep] };
      const line = missingLineLayout(
        { ...area, avoid: scene.avoid },
        scene.rows,
        PASS_LINE_EMS,
        true,
      )!;
      expect(line.fontPx).toBe(MISSING_LINE_MIN_PX);
      expect(line.rect.y + line.rect.height).toBe(scene.h);
      expect(gap(line.rect, scene.sweep)).toBe(false);
    }
  });

  it('is hidden on the own page rather than over the car where no place is clear of it', () => {
    const viewport = { width: 400, height: 300 };
    // The car's sweep takes everything under the horizon but a strip too low for the line.
    const sweep = { x: 0, y: 150, width: 400, height: 140 };
    const area = { viewport, horizonY: 100, avoid: [], soft: [sweep] };
    const rows = { x: 8, y: 110, width: 100, height: 20 };
    expect(missingLineLayout(area, rows, PASS_LINE_EMS, true)).not.toBeNull();
    const tight = { ...area, avoid: [{ x: 0, y: 100, width: 400, height: 50 }] };
    expect(missingLineLayout(tight, rows, PASS_LINE_EMS, true)).toBeNull();
    // A watching page, whose own car is not shown, still takes a place over the sweep.
    expect(missingLineLayout(tight, rows, PASS_LINE_EMS)).not.toBeNull();
  });

  it.each(CASES)('has a clear place on a watching page at $size, $mode', ({ size, mode }) => {
    const scene = sceneAt(size, mode);
    const viewport = { width: scene.w, height: scene.h };
    // "{nickname} needs {km} to win" with a 12-character name, and the watching view's bar.
    const avoid = scene.watching;
    const area = { viewport, horizonY: scene.horizon, avoid, soft: [scene.sweep] };
    const line = missingLineLayout(area, scene.rows);
    expectClear(line, scene, avoid, MISSING_LINE_MIN_PX);
    const ems = line!.lines === 1 ? MISSING_LINE_EMS : MISSING_TWO_LINE_EMS;
    expect(line!.rect.width).toBeGreaterThanOrEqual(ems * line!.fontPx);
    // Two lines only where one has no clear place (at 667 × 331 and 360 × 640).
    if (line!.lines === 2) expect(['667x331', '360x640']).toContain(size);
  });

  it('prefers the place under the rows where it is clear', () => {
    const scene = sceneAt('1280x720', 'keys');
    const viewport = { width: scene.w, height: scene.h };
    const line = missingLineLayout(
      { viewport, horizonY: scene.horizon, avoid: scene.avoid },
      scene.rows,
    )!;
    expect(line.fontPx).toBe(18);
    expect(line.rect.x).toBe(scene.rows.x);
    expect(line.rect.y).toBeGreaterThanOrEqual(scene.rows.y + scene.rows.height + SPOT_CLEAR_PX);
    expect(line.rect.y).toBeLessThan(scene.rows.y + scene.rows.height + SPOT_CLEAR_PX + 4);
  });
});

/**
 * Spec 050 FR-007, SC-004 and US3 scenario 3: the last-player line in a box of its own text's
 * size, one line where one has a clear place, as a busted page watching sees it after the scene.
 * The widths are those of the real typeface, rounded up (`online-lines-dom.ts` measures them).
 */
describe('the last-player line sized by its own text (spec 050 FR-007)', () => {
  const TEXTS = [
    { text: 'Ana needs 0.5 km more to win', one: 11.6, two: 6.2 },
    { text: 'Ana precisa de mais 0,5 km para vencer', one: 14.9, two: 7.6 },
  ];
  const cases = ['390x664', '360x640'].flatMap((size) =>
    MODES.flatMap((mode) => TEXTS.map((t) => ({ size, mode, ...t }))),
  );
  it.each(cases)('is one line as wide as "$text" at $size, $mode', (c) => {
    const scene = sceneAt(c.size, c.mode);
    const viewport = { width: scene.w, height: scene.h };
    const area = { viewport, horizonY: scene.horizon, avoid: scene.watching, soft: [scene.sweep] };
    const line = missingLineLayout(area, scene.rows, c.one, false, c.two);
    expectClear(line, scene, scene.watching, MISSING_LINE_MIN_PX);
    expect(line!.lines).toBe(1);
    // The text's width plus 8 px of padding on each side.
    expect(Math.abs(line!.rect.width - (Math.ceil(c.one * line!.fontPx) + 16))).toBeLessThanOrEqual(
      1,
    );
  });
});

/**
 * Spec 050 FR-006, SC-004 and US3 scenarios 1 and 2: the out notice with the reason and the tip at
 * the eleven sizes, touch on and off, with the longest reason and the longest tip of either language:
 * inside the screen under the horizon, clear of the eight rows and of every touch button; the tip is
 * left out only where the box with it would reach one of them or the safe area's bottom.
 */
describe('the out notice with its reason and tip (spec 050 FR-006)', () => {
  const longest = (texts: readonly string[]) =>
    texts.reduce((a, b) => (b.length > a.length ? b : a), '');
  const reason = longest(LONGEST_REASONS);
  const tip = longest(ALL_TIPS);
  const ALL = Object.keys(screens).flatMap((size) => MODES.map((mode) => ({ size, mode })));
  const overlap = (a: Rect, b: Rect): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it.each(ALL)(
    'stays clear of the rows and the touch buttons at $size, $mode',
    ({ size, mode }) => {
      const scene = sceneAt(size, mode);
      const viewport = { width: scene.w, height: scene.h };
      const { tipShown, ...box } = noticeLayout(viewport, scene.horizon, scene.rows, undefined, {
        reason,
        tip,
        avoid: scene.buttons,
      });
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(scene.w);
      expect(box.y).toBeGreaterThan(scene.horizon);
      expect(box.y + box.height).toBeLessThanOrEqual(scene.h);
      for (const other of [scene.rows, ...scene.buttons])
        expect(overlap(box, other), JSON.stringify(other)).toBe(false);
      // Without a reason or a tip it is spec 014's box; the reason always adds its lines.
      const plain = noticeLayout(viewport, scene.horizon, scene.rows);
      expect(box.height).toBeGreaterThan(plain.height);
      // The tip may be left out only at the four sizes 331 px high or less (FR-004's rule).
      if (scene.h > 331) expect(tipShown).toBe(true);
    },
  );
});
