import { describe, expect, it } from 'vitest';
import { menuLayout, type MenuScreen, type Rect } from '../../src/ui/menu-layout';
import { noticeLayout, rowsLayout, standingsLayout, watchLayout } from '../../src/ui/online-layout';
import { scoreboardLayout, type Box } from '../../src/ui/scoreboard-layout';
import { startLayout } from '../../src/ui/start-layout';

/** A notched phone upright and sideways with the bars gone (spec 040 SC-006, plan R6). */
const CASES: { width: number; height: number; safe: Box; sweep: Box }[] = [
  {
    width: 390,
    height: 844,
    safe: { left: 0, top: 47, right: 390, bottom: 810 },
    sweep: { left: 52.83, top: 430.46, right: 386.58, bottom: 598.5 },
  },
  {
    width: 844,
    height: 390,
    safe: { left: 47, top: 0, right: 797, bottom: 369 },
    sweep: { left: 345.08, top: 199.5, right: 525.72, bottom: 290.78 },
  },
];
const MENUS: MenuScreen[] = ['first', 'title', 'options', 'car', 'result'];

function inside(r: Rect, safe: Box, what: string): void {
  expect(r.x, what).toBeGreaterThanOrEqual(safe.left);
  expect(r.y, what).toBeGreaterThanOrEqual(safe.top);
  expect(r.x + r.width, what).toBeLessThanOrEqual(safe.right);
  expect(r.y + r.height, what).toBeLessThanOrEqual(safe.bottom);
}

describe('the interface inside the safe area (spec 040 FR-006)', () => {
  for (const { width, height, safe, sweep } of CASES) {
    const viewport = { width, height };
    const horizonY = 0.2 * height;
    it(`keeps the menus inside at ${width} × ${height}`, () => {
      for (const screen of MENUS)
        for (const touch of [false, true]) {
          const layout = menuLayout(
            screen,
            width,
            height,
            touch,
            false,
            false,
            {
              safe,
              horizonY,
            },
            true,
          );
          const rects = [
            ...Object.values(layout.buttons),
            layout.logo,
            layout.best,
            layout.panel,
            layout.volume,
          ].filter((r): r is Rect => r !== null && r !== undefined);
          for (const r of rects) inside(r, safe, screen);
        }
    });

    it(`keeps the standings, the rows, the notice, the watching bar, the count and the tip inside at ${width} × ${height}`, () => {
      for (const withSwitch of [false, true]) {
        const standings = standingsLayout(width, height, withSwitch, safe);
        for (const r of [standings.panel, standings.message, ...Object.values(standings.buttons)])
          inside(r, safe, 'standings');
      }
      const rows = rowsLayout(viewport, horizonY, 302, 8, safe);
      inside(rows, safe, 'rows');
      inside(noticeLayout(viewport, horizonY, rows, safe), safe, 'notice');
      const board = {
        left: safe.right - 160,
        top: safe.bottom - 90,
        right: safe.right - 8,
        bottom: safe.bottom - 8,
      };
      for (const r of Object.values(watchLayout(viewport, board, safe))) inside(r, safe, 'watch');
      const start = startLayout(
        { viewport, safe, horizonY, discs: [], avoid: [] },
        { count: true, tip: { id: 'steer', form: 'touch', keys: [] } },
      );
      for (const r of [start.count, start.goal, start.tip]) {
        expect(r, 'start').not.toBeNull();
        inside(r!, safe, 'start');
      }
    });

    it(`keeps the scoreboard inside at ${width} × ${height}`, () => {
      const board = scoreboardLayout(
        viewport,
        sweep,
        () => ({ width: 150, height: 80 }),
        undefined,
        safe,
      );
      inside(
        { x: board.left, y: board.top, width: board.width, height: board.height },
        safe,
        'scoreboard',
      );
    });
  }
});
