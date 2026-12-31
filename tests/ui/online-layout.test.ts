import { describe, expect, it } from 'vitest';
import type { Rect } from '../../src/ui/menu-layout';
import {
  MAX_ROWS_PX,
  MIN_ROW_PX,
  OVERTAKES_LEAD_EMS,
  ROW_COLUMNS_EMS,
  ROW_GAP_EMS,
  STANDINGS_EMS,
  STANDINGS_LINES,
  TWO_LINE_EMS,
  TWO_LINE_LINES,
  type StandingsForm,
  RACE_MENU_HEIGHT,
  RACE_MENU_WIDTH,
  clampLabel,
  menuButtonLayout,
  noticeLayout,
  raceMenuLayout,
  quickButtonLayout,
  quickChoiceLayout,
  rowsLayout,
  standingsLayout,
  watchLayout,
} from '../../src/ui/online-layout';
import {
  RING_RADIUS,
  brakeRect,
  joystickCentre,
  nitroRect,
  plainArea,
  ringOverhang,
} from '../../src/ui/touch-layout';

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Spec 047's nine sizes (and two more) with the standings' form at each (research R9). */
const STANDINGS_SIZES: [number, number, StandingsForm][] = [
  [1280, 720, 'below'],
  [844, 390, 'below'],
  [390, 844, 'two-line'],
  [390, 664, 'two-line'],
  [393, 659, 'two-line'],
  [360, 640, 'two-line'],
  [412, 732, 'two-line'],
  [800, 280, 'beside'],
  [740, 280, 'beside'],
  [640, 280, 'beside'],
  [667, 331, 'beside'],
];

/** The lines and the ems a form's rows need. */
const needs = (form: StandingsForm): [number, number] =>
  form === 'two-line' ? [TWO_LINE_LINES, TWO_LINE_EMS] : [STANDINGS_LINES, STANDINGS_EMS];

describe('the standings (spec 014 FR-006, SC-001; spec 047 FR-014)', () => {
  it('keep 0.8 em between the distance and the overtakes, every column whole (spec 051)', () => {
    expect(ROW_GAP_EMS + OVERTAKES_LEAD_EMS).toBeGreaterThanOrEqual(0.8);
    // The widest texts measured on Barlow Condensed 600, in ems (spec 047 FR-007).
    const widest = {
      place: 0.65,
      name: 7.98,
      days: 2.39,
      distance: 3.11,
      overtakes: 6.81,
      reason: 9.41,
    };
    for (const [column, ems] of Object.entries(widest))
      expect(ROW_COLUMNS_EMS[column as keyof typeof widest], column).toBeGreaterThanOrEqual(ems);
    // The row's ems hold every column, its gaps, the lead and the padding, so a panel at least
    // STANDINGS_EMS × textPx wide (tested at every size below) shows every reason whole.
    const sum = Object.values(ROW_COLUMNS_EMS).reduce((a, b) => a + b, 0);
    expect(STANDINGS_EMS).toBeCloseTo(sum + 5 * ROW_GAP_EMS + OVERTAKES_LEAD_EMS + 0.4, 6);
  });

  it.each(STANDINGS_SIZES)(
    'fit 8 rows and 12-character names at %d × %d, %s',
    (width, height, form) => {
      const layout = standingsLayout(width, height);
      const { panel, message, buttons, textPx } = layout;
      expect(layout.form).toBe(form);
      const { rematch, menu } = buttons;
      for (const r of [panel, rematch, menu]) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(width);
        expect(r.y + r.height).toBeLessThanOrEqual(height);
      }
      expect(overlap(panel, rematch) || overlap(panel, menu) || overlap(rematch, menu)).toBe(false);
      for (const r of [rematch, menu])
        expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(48);
      expect(message).toEqual(rematch);
      expect(textPx).toBeGreaterThanOrEqual(MIN_ROW_PX);
      const [lines, ems] = needs(form);
      expect(lines * 1.4 * textPx).toBeLessThanOrEqual(panel.height - 24);
      expect(ems * textPx).toBeLessThanOrEqual(panel.width - 24);
      expect(buttons.open).toBeUndefined();
    },
  );

  it.each(STANDINGS_SIZES)(
    'with the host’s switch too, at %d × %d, %s (spec 015)',
    (width, height, form) => {
      const layout = standingsLayout(width, height, true);
      const { panel, message, buttons, textPx } = layout;
      expect(layout.form).toBe(form);
      const rects = [panel, buttons.rematch, buttons.menu, buttons.open!];
      rects.forEach((r, i) => {
        expect(Math.min(r.x, r.y)).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(width);
        expect(r.y + r.height).toBeLessThanOrEqual(height);
        expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(48);
        for (const other of rects.slice(i + 1)) expect(overlap(r, other)).toBe(false);
      });
      expect(message).toEqual(buttons.rematch);
      expect(textPx).toBeGreaterThanOrEqual(MIN_ROW_PX);
      const [lines, ems] = needs(form);
      expect(lines * 1.4 * textPx).toBeLessThanOrEqual(panel.height - 24);
      expect(ems * textPx).toBeLessThanOrEqual(panel.width - 24);
    },
  );

  it.each(STANDINGS_SIZES.filter(([, , form]) => form === 'beside'))(
    'gives the switch’s label room in the beside column at %d × %d',
    (width, height) => {
      const { buttons, fontPx } = standingsLayout(width, height, true);
      // "Open to everyone" with its mark: 8.8 em at most (measured: 6.22 em plus the mark).
      expect(8.8 * fontPx + 8).toBeLessThanOrEqual(buttons.open!.width);
      // Spec 047's own sizes give 14 px or more; 640 × 280 (spec 044's, not FR-007's) gives 11 px.
      if (width !== 640) expect(fontPx).toBeGreaterThanOrEqual(14);
      else expect(fontPx).toBeGreaterThanOrEqual(11);
      expect(buttons.menu.y).toBeGreaterThan(buttons.rematch.y);
      expect(buttons.rematch.y).toBeGreaterThan(buttons.open!.y);
    },
  );
});

// As drawn by the production build (research R14): the horizon, the car's sweep, spec 007's
// scoreboard in a race and while watching (no brake button then), and the brake button.
const rect = (left: number, top: number, right: number, bottom: number): Rect => ({
  x: left,
  y: top,
  width: right - left,
  height: bottom - top,
});
const SCREENS = [
  {
    viewport: { width: 1280, height: 720 },
    horizonY: 126,
    sweep: rect(498, 368, 831, 537),
    board: rect(12, 594, 184, 708),
    watchBoard: rect(12, 594, 184, 708),
    brake: null,
  },
  {
    viewport: { width: 390, height: 844 },
    horizonY: 148,
    sweep: rect(53, 430, 387, 598),
    board: rect(134, 604, 305, 718),
    watchBoard: rect(134, 604, 305, 718),
    brake: rect(16, 740, 104, 828),
  },
  {
    viewport: { width: 844, height: 390 },
    horizonY: 68,
    sweep: rect(345, 200, 526, 291),
    board: rect(660, 264, 832, 378),
    watchBoard: rect(12, 264, 184, 378),
    brake: rect(16, 286, 104, 374),
  },
];
/** 8 rows of "8. WWWWWWWWWWWW Out · day 12 That was close!" at 14 px. */
const ROWS_WIDTH = MAX_ROWS_PX;

function expectInside(
  r: Rect,
  viewport: { width: number; height: number },
  horizonY: number,
): void {
  expect(r.x).toBeGreaterThanOrEqual(0);
  expect(r.y).toBeGreaterThan(horizonY);
  expect(r.x + r.width).toBeLessThanOrEqual(viewport.width);
  expect(r.y + r.height).toBeLessThanOrEqual(viewport.height);
}

describe('the panels over an online race (spec 014 FR-002 to FR-004, SC-001)', () => {
  it.each(SCREENS)(
    'keep 8 rows clear of the race at $viewport.width × $viewport.height (US2-3)',
    ({ viewport, horizonY, sweep, board, brake }) => {
      const rows = rowsLayout(viewport, horizonY, ROWS_WIDTH, 8);
      expectInside(rows, viewport, horizonY);
      expect(rows.height).toBeGreaterThanOrEqual(8 * 18);
      for (const other of [sweep, board, brake])
        if (other) expect(overlap(rows, other)).toBe(false);
    },
  );

  it.each(SCREENS)(
    'keep the notice and the watch bar clear at $viewport.width × $viewport.height',
    ({ viewport, horizonY, sweep, watchBoard }) => {
      const rows = rowsLayout(viewport, horizonY, ROWS_WIDTH, 8);
      const notice = noticeLayout(viewport, horizonY, rows);
      const { left, top } = { left: watchBoard.x, top: watchBoard.y };
      const bar = watchLayout(viewport, {
        left,
        top,
        right: left + watchBoard.width,
        bottom: top + watchBoard.height,
      });
      const { label, previous, next, menu } = bar;
      const boxes = [notice, label, previous, next, menu];
      for (const box of boxes) expectInside(box, viewport, horizonY);
      for (const button of [previous, next, menu]) {
        expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(48);
      }
      const all = [rows, sweep, watchBoard, ...boxes];
      all.forEach((a, i) => {
        for (const b of all.slice(i + 1)) expect(overlap(a, b)).toBe(false);
      });
    },
  );
});

// The scoreboard with the brake on either side, racing and watching (spec 015 research R10).
const PHONES = [
  [390, 844, 'left', rect(134, 604, 305, 718), rect(128, 604, 299, 718)],
  [390, 844, 'right', rect(134, 604, 305, 718), rect(128, 604, 299, 718)],
  [844, 390, 'left', rect(660, 264, 832, 378), rect(12, 264, 184, 378)],
  [844, 390, 'right', rect(12, 264, 184, 378), rect(12, 264, 184, 378)],
  [1280, 720, 'left', rect(1096, 594, 1268, 708), rect(12, 594, 184, 708)],
  [1280, 720, 'right', rect(12, 594, 184, 708), rect(12, 594, 184, 708)],
] as const;

describe('the quick messages over a race (spec 015 FR-006, FR-007)', () => {
  it.each(PHONES)(
    'keep their places at %d × %d with the brake on the %s',
    (width, height, side, board, watchBoard) => {
      const { viewport, horizonY, sweep } = SCREENS.find((s) => s.viewport.width === width)!;
      const area = plainArea(width, height, horizonY, side);
      const toBox = (r: Rect) => ({
        left: r.x,
        top: r.y,
        right: r.x + r.width,
        bottom: r.y + r.height,
      });
      const rows = rowsLayout(viewport, horizonY, MAX_ROWS_PX, 8);
      const bar = Object.values(watchLayout(viewport, toBox(watchBoard)));
      const choice = quickChoiceLayout(area, toBox(sweep));
      expect(choice.items).toHaveLength(8);
      choice.items.forEach((item, i) => {
        expectInside(item, viewport, horizonY);
        expect(item.height).toBeGreaterThanOrEqual(48);
        expect(item.width).toBeGreaterThanOrEqual(98);
        for (const other of choice.items.slice(i + 1)) expect(overlap(item, other)).toBe(false);
      });
      for (const mustClear of [
        [sweep, board, brakeRect(area)],
        [sweep, watchBoard, ...bar],
      ]) {
        const button = quickButtonLayout(area, [rows, ...mustClear]);
        expectInside(button, viewport, horizonY);
        expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(48);
        expect(side === 'left' ? button.x + 48 <= width / 2 : button.x >= width / 2).toBe(true);
        for (const other of [rows, choice.panel, ...mustClear])
          expect(overlap(button, other)).toBe(false);
        for (const other of mustClear) expect(overlap(choice.panel, other)).toBe(false);
      }
    },
  );

  it('keep a label with a message on screen and under the horizon', () => {
    const viewport = { width: 390, height: 844 };
    expect(clampLabel(200, 400, 90, 40, viewport, 148)).toEqual({ x: 200, y: 400 });
    expect(clampLabel(5, 160, 90, 40, viewport, 148)).toEqual({ x: 45, y: 196 });
    expect(clampLabel(389, 400, 90, 40, viewport, 148)).toEqual({ x: 345, y: 400 });
  });
});

describe('the pause button (spec 017 FR-002)', () => {
  it.each(PHONES)(
    'has its place by the brake at %d × %d with the brake on the %s',
    (width, height, side, board) => {
      const { viewport, horizonY, sweep } = SCREENS.find((s) => s.viewport.width === width)!;
      const area = plainArea(width, height, horizonY, side);
      const button = quickButtonLayout(area, [ringOverhang(area), sweep, board]);
      expectInside(button, viewport, horizonY);
      expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(48);
      expect(side === 'left' ? button.x + 48 <= width / 2 : button.x >= width / 2).toBe(true);
      const grown = (r: Rect, by: number): Rect =>
        rect(r.x - by, r.y - by, r.x + r.width + by, r.y + r.height + by);
      expect(overlap(button, grown(brakeRect(area), 12))).toBe(false);
      for (const other of [sweep, board]) expect(overlap(button, grown(other, 6))).toBe(false);
      const inner = side === 'left' ? width / 2 : width / 2 - 1;
      const centre = joystickCentre(inner, height / 2, area).x;
      const ring = rect(centre - RING_RADIUS, 0, centre + RING_RADIUS, height);
      expect(overlap(button, ring)).toBe(false);
    },
  );
});

describe('the menu during an online race (spec 023 FR-006, SC-001)', () => {
  const grown = (r: Rect, by: number): Rect =>
    rect(r.x - by, r.y - by, r.x + r.width + by, r.y + r.height + by);

  it.each(PHONES)(
    'keeps the Menu button and the panel clear at %d × %d with the brake on the %s',
    (width, height, side, board) => {
      const { viewport, horizonY, sweep } = SCREENS.find((s) => s.viewport.width === width)!;
      const area = plainArea(width, height, horizonY, side);
      const brake = brakeRect(area);
      const widest = rowsLayout(viewport, horizonY, MAX_ROWS_PX, 8);
      const first = raceMenuLayout(area, []).panel;
      const quick = quickButtonLayout(area, [sweep, widest, board, brake, first]);
      const menu = menuButtonLayout(area, quick, [widest, brake, sweep, board, first]);
      expectInside(menu, viewport, horizonY);
      expect(Math.min(menu.width, menu.height)).toBeGreaterThanOrEqual(48);
      expect(side === 'left' ? menu.x + 48 <= width / 2 : menu.x >= width / 2).toBe(true);
      for (const other of [brake, quick, board, widest, sweep])
        expect(overlap(menu, grown(other, 8))).toBe(false);

      const portrait = width < height;
      for (let players = 2; players <= 8; players += 1) {
        const rows = rowsLayout(viewport, horizonY, MAX_ROWS_PX, players);
        const { panel, cells } = raceMenuLayout(area, [widest, sweep, board, brake, quick, menu]);
        expectInside(panel, viewport, horizonY);
        expect([panel.width, panel.height]).toEqual([RACE_MENU_WIDTH, RACE_MENU_HEIGHT]);
        for (const other of [sweep, board, brake, quick, menu])
          expect(overlap(panel, other)).toBe(false);
        if (portrait) expect(panel.y + panel.height).toBeLessThan(300);
        else expect(overlap(panel, rows)).toBe(false);
        for (const c of Object.values(cells)) {
          expect(c.x + c.width).toBeLessThanOrEqual(RACE_MENU_WIDTH);
          expect(c.y + c.height).toBeLessThanOrEqual(RACE_MENU_HEIGHT);
          expect(c.height).toBeGreaterThanOrEqual(48);
        }
      }
    },
  );

  // Small portrait phones with the brake on the left, as measured in Chromium: the horizon, the
  // car's sweep and the scoreboard. There the quick button's rule has no clear place beside the
  // brake and falls back to the quick button's own place, which the Menu button must never take.
  // Since spec 033 the nitro button takes the room above the brake, so with 8 rows there is no
  // place clear of the car's widest sweep on the brake's side at these sizes: the buttons may meet
  // its corner (the car at the barrier), never another control.
  const SMALL = [
    [360, 640, 112, rect(68.02, 326.64, 330.92, 459.11), rect(113.47, 465.11, 284.97, 579.11)],
    [375, 667, 116.725, rect(70.81, 340.42, 344.77, 478.47), rect(121.78, 484.45, 293.28, 598.45)],
    [320, 568, 99.4, rect(60.59, 289.89, 293.98, 407.5), rect(136, 442, 307.5, 556)],
  ] as const;

  it.each(SMALL)(
    'keeps the Menu button off the quick button at %d × %d with the brake on the left',
    (width, height, horizonY, sweep, board) => {
      const viewport = { width, height };
      const area = plainArea(width, height, horizonY, 'left');
      const brake = brakeRect(area);
      const widest = rowsLayout(viewport, horizonY, MAX_ROWS_PX, 8);
      const first = raceMenuLayout(area, []).panel;
      const quick = quickButtonLayout(area, [sweep, widest, board, brake, first]);
      const menu = menuButtonLayout(area, quick, [widest, brake, sweep, board, first]);
      expectInside(menu, viewport, horizonY);
      expect(Math.min(menu.width, menu.height)).toBeGreaterThanOrEqual(48);
      expect(menu.x + 48 <= width / 2).toBe(true);
      for (const other of [quick, brake, board, widest, first])
        expect(overlap(menu, grown(other, 8))).toBe(false);
      const centre = joystickCentre(width / 2, height / 2, area).x;
      const ring = rect(centre - RING_RADIUS, 0, centre + RING_RADIUS, height);
      expect(overlap(menu, ring)).toBe(false);
      expect(overlap(menu, nitroRect(area))).toBe(false);
      expect(overlap(quick, nitroRect(area))).toBe(false);
    },
  );

  it('keeps the question’s Leave race off the menu’s, under Back (FR-004)', () => {
    const { cells } = raceMenuLayout(plainArea(844, 390, 68, 'left'), []);
    expect(overlap(cells.confirm, cells.leave)).toBe(false);
    expect(cells.back).toEqual(cells.leave);
    const menuCells = [
      cells.continue,
      cells.volumeDown,
      cells.volume,
      cells.volumeUp,
      cells.mute,
      cells.language,
      cells.leave,
    ];
    menuCells.forEach((a, i) => {
      for (const b of menuCells.slice(i + 1)) expect(overlap(a, b)).toBe(false);
    });
  });

  it('lies where the prototype measured it', () => {
    expect(raceMenuLayout(plainArea(1280, 720, 126, 'left'), []).panel).toMatchObject({
      x: 968,
      y: 134,
    });
    expect(raceMenuLayout(plainArea(844, 390, 68, 'left'), []).panel).toMatchObject({
      x: 532,
      y: 76,
    });
    expect(raceMenuLayout(plainArea(390, 844, 148, 'left'), []).panel).toMatchObject({
      x: 45,
      y: 156,
    });
  });
});

describe('the nitro button and the buttons it moved (spec 033 FR-004, US1-5)', () => {
  const grown = (r: Rect, by: number): Rect =>
    rect(r.x - by, r.y - by, r.x + r.width + by, r.y + r.height + by);

  it.each(PHONES.filter(([width]) => width !== 1280))(
    'stands directly above the brake at %d × %d with the brake on the %s, clear of every control',
    (width, height, side, board) => {
      const { viewport, horizonY, sweep } = SCREENS.find((s) => s.viewport.width === width)!;
      const area = plainArea(width, height, horizonY, side);
      const brake = brakeRect(area);
      const nitro = nitroRect(area);
      expect(Math.min(nitro.width, nitro.height)).toBeGreaterThanOrEqual(64);
      expect(nitro.y + nitro.height).toBeLessThanOrEqual(brake.y);
      expect(nitro.x >= brake.x && nitro.x + nitro.width <= brake.x + brake.width).toBe(true);
      expectInside(nitro, viewport, horizonY);
      // Clear of the joystick's reach past the middle, the brake and the scoreboard.
      const inner = side === 'left' ? width / 2 : width / 2 - 1;
      const centre = joystickCentre(inner, height / 2, area).x;
      expect(overlap(nitro, rect(centre - RING_RADIUS, 0, centre + RING_RADIUS, height))).toBe(
        false,
      );
      expect(overlap(nitro, brake)).toBe(false);
      expect(overlap(nitro, board)).toBe(false);
      // The pause button (a solo race) and the messages and Menu buttons (online) never on it.
      const pause = quickButtonLayout(area, [ringOverhang(area), sweep, board]);
      const widest = rowsLayout(viewport, horizonY, MAX_ROWS_PX, 8);
      const first = raceMenuLayout(area, []).panel;
      const quick = quickButtonLayout(area, [sweep, widest, board, brake, first]);
      const menu = menuButtonLayout(area, quick, [widest, brake, sweep, board, first]);
      for (const button of [pause, quick, menu]) {
        expectInside(button, viewport, horizonY);
        for (const other of [nitro, brake, board, sweep])
          expect(overlap(button, other)).toBe(false);
      }
      expect(overlap(grown(quick, 8), menu)).toBe(false);
    },
  );
});
