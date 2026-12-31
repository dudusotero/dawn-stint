/**
 * Where an online race's own panels go, in CSS px (spec 014; research R14). Pure. The standings:
 * the buttons side by side at the bottom and the panel above them, centred in both orientations,
 * with room for the heading, 8 rows, the best line and the trophy line. Over the race: the rows of
 * every player under the horizon at the left edge, the out notice, the bar of the watching view, and
 * the quick messages' button and open choice (spec 015 research R10).
 */
import {
  FONT_SHARE,
  GAP_PX,
  LINE_SHARE,
  MAX_BUTTON_WIDTH_PX,
  MAX_FONT_PX,
  MAX_TEXT_PX,
  MIN_BUTTON_PX,
  PANEL_PAD_PX,
  type Rect,
} from './menu-layout';
import { wrapLines } from './end-reason';
import { QUICK_COUNT } from '../net/quick';
import { nearDisc, type Disc } from './radar-sign-layout';
import { EDGE, SWEEP_MARGIN, type Box, type Viewport } from './scoreboard-layout';
import { brakeRect, nitroRect, ringOverhang, type TouchArea } from './touch-layout';

/** The smallest text of the standings' rows. */
export const MIN_ROW_PX = 14;
/**
 * The room's line in the panel (spec 051 FR-001, FR-005: who joined, or the rematch count): beside
 * the heading on one-line rows, where the panel is at least `STANDINGS_EMS` wide, and on a line of
 * its own under it on two-line rows.
 */
export const ROOM_LINE_LINES = 1;
/** The standings' lines: the heading (1.5), 8 rows, the best line and the trophy line (1.2). */
export const STANDINGS_LINES = 1.5 + 8 + 1 + 1.2;
/** The same with every row on two lines (spec 047 research R9), and the room's line. */
export const TWO_LINE_LINES = 1.5 + 16 + 1 + 1.2 + ROOM_LINE_LINES;
/**
 * The standings row's columns in ems of the text typeface (spec 047 FR-007), measured on Barlow
 * Condensed 600 with a little room: the place ("8." 0.65), the nickname (12 W 7.98), the days
 * ("12 dias" 2.39), the distance ("104,3 km" 3.11), the overtakes ("148 ultrapassagens" 6.81) and
 * the reason ("Vencedor · Parou de dirigir" 9.41); `style.css` uses the same numbers. Spec 051 took
 * 0.4 em of the room of the nickname, the days and the distance for the overtakes' lead.
 */
export const ROW_COLUMNS_EMS = {
  place: 1,
  name: 8,
  days: 2.45,
  distance: 3.25,
  overtakes: 7,
  reason: 9.6,
} as const;
/** Between two columns, and the row's own padding on both sides. */
export const ROW_GAP_EMS = 0.3;
export const ROW_PAD_EMS = 0.4;
/**
 * More room before the overtakes on one line, so they never read as one phrase with the distance
 * (right-aligned) before them: 0.8 em between the two with the gap (spec 051, the owner's point of
 * 2026-12-31 on issue #212). `style.css` pads the overtakes' column by it.
 */
export const OVERTAKES_LEAD_EMS = 0.5;
/** The widest one-line row: every column, five gaps, the overtakes' lead and the padding (33.7). */
export const STANDINGS_EMS =
  Object.values(ROW_COLUMNS_EMS).reduce((sum, ems) => sum + ems, 0) +
  5 * ROW_GAP_EMS +
  OVERTAKES_LEAD_EMS +
  ROW_PAD_EMS;
/**
 * The widest two-line row: its second line under the name, the overtakes and the reason with a gap
 * of 0.8 em ("148 ultrapassagens" and "Vencedor · Parou de dirigir": 1.3 + 6.81 + 0.8 + 9.41 + 0.4).
 */
export const TWO_LINE_EMS = 19;
/** The panel gets no wider than this. */
export const MAX_STANDINGS_PX = 760;
/** The widest the beside form's buttons get, and the ems of the switch's label with its mark. */
const MAX_BESIDE_BUTTON_PX = 200;
const SWITCH_LABEL_EMS = 8.8;
/** The longest line of the two-line invite, "Chamar um" (9 characters, spec 051 R10). */
const INVITE_LINE_EMS = 9 * 0.68 + 0.5;
/** "Invite a friend" and "Chamar um amigo" on one line (15 characters) with the label's padding. */
const INVITE_EMS = 15 * 0.68 + 1;

/**
 * The three forms (spec 047 research R9): the buttons `below` the panel with one-line rows; on a
 * landscape window too low for that, the buttons `beside` it in a column at its right; on an upright
 * window too narrow for a one-line row, the overtakes and the reason under the name (`two-line`).
 */
export type StandingsForm = 'below' | 'beside' | 'two-line';

export interface StandingsLayout {
  readonly form: StandingsForm;
  readonly panel: Rect;
  /** The waiting text, in Rematch's place when Rematch is not offered. */
  readonly message: Rect;
  readonly buttons: {
    readonly rematch: Rect;
    readonly menu: Rect;
    /** "Invite a friend", for every player (spec 051 FR-001). */
    readonly invite: Rect;
    /** The room's switch, for its host only (spec 015). */
    readonly open?: Rect;
  };
  /** The invite's label is on two lines ("Invite a / friend"): the beside form's column (spec 051 R10). */
  readonly inviteTwoLines: boolean;
  /** The rows' text size (the heading is 1.5×). */
  readonly textPx: number;
  /** The buttons' label size. */
  readonly fontPx: number;
}

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** The widest each of the three buttons side by side gets. */
const MAX_THIRD_PX = 240;

/** The text size a panel gives `lines` lines of rows `ems` wide. */
const textFor = (panel: { width: number; height: number }, lines: number, ems: number): number =>
  Math.floor(
    Math.min(
      (panel.height - 2 * PANEL_PAD_PX) / (lines * LINE_SHARE),
      (panel.width - 2 * PANEL_PAD_PX) / ems,
    ),
  );

/**
 * With the switch (spec 015 research R6): a third button beside the two in landscape, where the panel
 * has no height to give, and a row of its own above them in portrait; in the beside form a third
 * button in the column.
 */
export function standingsLayout(
  width: number,
  height: number,
  withSwitch = false,
  safe?: Box,
): StandingsLayout {
  // Inside the safe area (spec 040 FR-006): laid out in its size, moved by its top left.
  if (safe && (safe.left > 0 || safe.top > 0 || safe.right < width || safe.bottom < height)) {
    const inner = standingsLayout(safe.right - safe.left, safe.bottom - safe.top, withSwitch);
    const at = (r: Rect): Rect => ({
      x: Math.round(r.x + safe.left),
      y: Math.round(r.y + safe.top),
      width: r.width,
      height: r.height,
    });
    const { rematch, menu, invite, open } = inner.buttons;
    return {
      ...inner,
      panel: at(inner.panel),
      message: at(inner.message),
      buttons: {
        rematch: at(rematch),
        menu: at(menu),
        invite: at(invite),
        ...(open && { open: at(open) }),
      },
    };
  }
  const margin = Math.round(clamp(Math.min(width, height) * 0.04, 12, 32));
  const landscape = width >= height;
  const share = landscape ? 0.1 : 0.07;
  const buttonHeight = Math.round(clamp(height * share, MIN_BUTTON_PX, 72));
  const buttonFont = Math.min(MAX_FONT_PX, Math.round(buttonHeight * FONT_SHARE));
  const panelWidth = Math.min(width - 2 * margin, MAX_STANDINGS_PX);
  const left = Math.round((width - panelWidth) / 2);
  const top = height - margin - buttonHeight;
  // Spec 051 (research R10): on a landscape screen the invite is one more button of the bottom row
  // (Rematch, Menu, Invite a friend and the host's switch); upright it takes a row of its own above
  // that row, and the host's switch one above it.
  const rowsAbove = landscape ? 0 : withSwitch ? 2 : 1;
  const panelHeight = top - rowsAbove * (buttonHeight + GAP_PX) - GAP_PX - margin;
  const panel = { x: left, y: margin, width: panelWidth, height: panelHeight };
  const oneLine = textFor(panel, STANDINGS_LINES, STANDINGS_EMS);
  if (landscape && oneLine < MIN_ROW_PX) {
    return besideLayout(width, height, margin, buttonHeight, buttonFont, withSwitch);
  }
  const form: StandingsForm = oneLine >= MIN_ROW_PX ? 'below' : 'two-line';
  const textPx = clamp(
    form === 'below' ? oneLine : textFor(panel, TWO_LINE_LINES, TWO_LINE_EMS),
    MIN_ROW_PX,
    MAX_TEXT_PX,
  );
  if (landscape) {
    const count = withSwitch ? 4 : 3;
    const cell = Math.min(
      MAX_THIRD_PX,
      Math.floor((width - 2 * margin - (count - 1) * GAP_PX) / count),
    );
    const first = Math.round((width - count * cell - (count - 1) * GAP_PX) / 2);
    const at = (i: number): Rect => ({
      x: first + i * (cell + GAP_PX),
      y: top,
      width: cell,
      height: buttonHeight,
    });
    return {
      form,
      panel,
      message: at(0),
      buttons: { rematch: at(0), menu: at(1), invite: at(2), ...(withSwitch && { open: at(3) }) },
      inviteTwoLines: false,
      textPx,
      fontPx: Math.min(buttonFont, Math.floor((cell - 8) / INVITE_EMS)),
    };
  }
  const half = Math.min(MAX_BUTTON_WIDTH_PX, Math.floor((panelWidth - GAP_PX) / 2));
  const at = (x: number): Rect => ({ x, y: top, width: half, height: buttonHeight });
  const inviteY = top - GAP_PX - buttonHeight;
  const row = (y: number): Rect => ({ x: left, y, width: panelWidth, height: buttonHeight });
  return {
    form,
    panel,
    message: at(left),
    buttons: {
      rematch: at(left),
      menu: at(left + panelWidth - half),
      invite: row(inviteY),
      ...(withSwitch && { open: row(inviteY - GAP_PX - buttonHeight) }),
    },
    inviteTwoLines: false,
    textPx,
    fontPx: buttonFont,
  };
}

/**
 * The beside form (spec 047 research R9): the panel the whole height at the left, as wide as a
 * one-line row at 14 px needs and wider when there is room; the buttons in a column at its right,
 * bottom up Menu, Rematch (or the waiting text), Invite a friend (on two lines) and the host's
 * switch, each 48 px high or more, their labels sized so the switch's fits.
 */
function besideLayout(
  width: number,
  height: number,
  margin: number,
  buttonHeight: number,
  buttonFont: number,
  withSwitch: boolean,
): StandingsLayout {
  const needed = Math.ceil(STANDINGS_EMS * MIN_ROW_PX + 2 * PANEL_PAD_PX);
  const column = clamp(width - 2 * margin - GAP_PX - needed, MIN_BUTTON_PX, MAX_BESIDE_BUTTON_PX);
  const panel = {
    x: margin,
    y: margin,
    width: width - 2 * margin - GAP_PX - column,
    height: height - 2 * margin,
  };
  const x = panel.x + panel.width + GAP_PX;
  const at = (fromBottom: number): Rect => ({
    x,
    y: height - margin - buttonHeight - fromBottom * (buttonHeight + GAP_PX),
    width: column,
    height: buttonHeight,
  });
  const fontPx = Math.min(
    buttonFont,
    Math.floor((column - 8) / SWITCH_LABEL_EMS),
    Math.floor((column - 8) / INVITE_LINE_EMS),
  );
  return {
    form: 'beside',
    panel,
    message: at(1),
    buttons: { rematch: at(1), menu: at(0), invite: at(2), ...(withSwitch && { open: at(3) }) },
    inviteTwoLines: true,

    textPx: clamp(textFor(panel, STANDINGS_LINES, STANDINGS_EMS), MIN_ROW_PX, MAX_TEXT_PX),
    fontPx,
  };
}

/** A row of the scoreboard of every player, and its text. */
export const ROW_PX = 18;
/** Above the first row and below the last one. */
export const ROWS_PAD_PX = 4;
/**
 * The widest the rows get, with the longest message on one (318 as drawn with "Stopped · day 12",
 * spec 047).
 */
export const MAX_ROWS_PX = 320;
/** Room between the horizon and what lies under it. */
const UNDER_HORIZON_PX = 8;

/** The whole viewport as a safe area, where none is given. */
const whole = (viewport: Viewport): Box => ({
  left: 0,
  top: 0,
  right: viewport.width,
  bottom: viewport.height,
});

/**
 * The panel of `count` rows, `width` wide as its texts need (spec 014 FR-004), inside the safe area
 * (spec 040 FR-006).
 */
export function rowsLayout(
  viewport: Viewport,
  horizonY: number,
  width: number,
  count: number,
  safe: Box = whole(viewport),
): Rect {
  return {
    x: Math.round(safe.left) + EDGE,
    y: Math.round(Math.max(horizonY, safe.top)) + UNDER_HORIZON_PX,
    width: Math.min(width, Math.round(safe.right - safe.left) - 2 * EDGE),
    height: count * ROW_PX + 2 * ROWS_PAD_PX,
  };
}

export const NOTICE_HEIGHT_PX = 100;
export const MAX_NOTICE_PX = 400;
/** The out notice's text size and line height (`.out-notice` in style.css). */
export const NOTICE_TEXT_PX = 17;
export const NOTICE_LINE_PX = Math.ceil(NOTICE_TEXT_PX * 1.3);
/** Its padding beside the reason and the tip, which wrap inside it. */
export const NOTICE_PAD_X = 12;

/** The reason and the tip under the out notice's texts (spec 050 FR-006). */
export interface NoticeExtra {
  readonly reason: string;
  readonly tip: string;
  /** The touch buttons and the messages, which the notice keeps clear of. */
  readonly avoid: readonly Rect[];
}

/**
 * The out notice under the horizon (FR-002): on a portrait screen under the rows; on a landscape one
 * in the middle, but right of the widest rows, so that a message on one neither meets nor moves it.
 * With `extra` it grows by the reason's and the tip's lines (spec 050 FR-006); the tip is left out
 * where the box with it would reach the safe area's bottom or a rectangle of `extra.avoid`.
 */
export function noticeLayout(
  viewport: Viewport,
  horizonY: number,
  rows: Rect | null,
  safe: Box = whole(viewport),
  extra: NoticeExtra | null = null,
): Rect & { readonly tipShown: boolean } {
  const landscape = viewport.width >= viewport.height;
  const edge = Math.round(safe.left) + EDGE;
  const right = Math.round(safe.right) - EDGE;
  const left = landscape ? edge + MAX_ROWS_PX + SWEEP_MARGIN : edge;
  const width = Math.min(MAX_NOTICE_PX, right - left);
  const x = Math.max(left, Math.round((safe.left + safe.right - width) / 2));
  const y =
    landscape || rows === null
      ? Math.round(Math.max(horizonY, safe.top)) + UNDER_HORIZON_PX
      : rows.y + rows.height + SWEEP_MARGIN;
  if (extra === null) return { x, y, width, height: NOTICE_HEIGHT_PX, tipShown: false };
  const linesIn = (text: string, w: number) =>
    wrapLines(text, w - 2 * NOTICE_PAD_X, NOTICE_TEXT_PX);
  const sized = (bx: number, w: number, withTip: boolean) => ({
    x: bx,
    y,
    width: w,
    height:
      NOTICE_HEIGHT_PX +
      (w < NOTICE_ONE_LINE_PX ? 1 : 0) * NOTICE_LINE_PX +
      (linesIn(extra.reason, w) + (withTip ? linesIn(extra.tip, w) : 0)) * NOTICE_LINE_PX,
  });
  // A button in the box's way (the messages button beside the rows on an upright phone) narrows it
  // to the side away from the button, so the reason never stands over it.
  const dodge = (withTip: boolean) => {
    let lo = x;
    let hi = x + width;
    for (let pass = 0; pass < 3; pass += 1) {
      const box = sized(lo, hi - lo, withTip);
      const hit = extra.avoid.filter((r) => overlaps(box, r, SWEEP_MARGIN));
      if (hit.length === 0) return box;
      for (const r of hit) {
        if (r.x + r.width / 2 < (lo + hi) / 2) lo = Math.max(lo, r.x + r.width + SWEEP_MARGIN);
        else hi = Math.min(hi, r.x - SWEEP_MARGIN);
      }
      if (hi - lo < NOTICE_MIN_PX) return null;
    }
    const box = sized(lo, hi - lo, withTip);
    return extra.avoid.some((r) => overlaps(box, r, SWEEP_MARGIN)) ? null : box;
  };
  const fits = (box: Rect | null): box is Rect =>
    box !== null && box.y + box.height <= safe.bottom - EDGE;
  const withTip = extra.tip !== '' ? dodge(true) : null;
  if (fits(withTip)) return { ...withTip, tipShown: true };
  const plain = dodge(false) ?? sized(x, width, false);
  return { ...plain, tipShown: false };
}

/** The narrowest the out notice gets beside a button. */
const NOTICE_MIN_PX = 240;
/**
 * Below this width the days and the distance take two lines ("Dias completos: 9" over "Distância:
 * 72,0 km", `.out-notice-line` wraps), and the box grows by one line.
 */
export const NOTICE_ONE_LINE_PX = 280;

export interface WatchLayout {
  /** "Watching Ana", over the buttons. */
  readonly label: Rect;
  readonly previous: Rect;
  readonly next: Rect;
  readonly menu: Rect;
}

const WATCH_LABEL_PX = 24;
const WATCH_MENU_PX = 96;
const MAX_WATCH_LABEL_PX = 320;
/** The watching label in the sky: clear of the safe area's top, px (#211). */
export const WATCH_SKY_PX = 8;

/**
 * The watching view's bar at the bottom (FR-003): centred on a portrait screen, where the scoreboard
 * is higher up, else in the wider room beside the scoreboard. On a portrait screen where the label
 * over the buttons would meet the scoreboard (the small upright phones), the label stands in the
 * sky, `WATCH_SKY_PX` under the safe area's top (#211).
 */
export function watchLayout(
  viewport: Viewport,
  scoreboard: Box,
  safe: Box = whole(viewport),
): WatchLayout {
  const { width, height } = viewport;
  let left = Math.round(safe.left);
  let right = Math.round(safe.right);
  if (width >= height) {
    if (right - scoreboard.right >= scoreboard.left - left) left = scoreboard.right;
    else right = scoreboard.left;
  }
  const middle = (left + right) / 2;
  const top = Math.round(safe.bottom) - EDGE - MIN_BUTTON_PX;
  const total = 2 * MIN_BUTTON_PX + WATCH_MENU_PX + 2 * GAP_PX;
  const x = Math.round(middle - total / 2);
  const button = (at: number, wide: number): Rect => ({
    x: at,
    y: top,
    width: wide,
    height: MIN_BUTTON_PX,
  });
  const labelWidth = Math.min(MAX_WATCH_LABEL_PX, right - left - 2 * EDGE);
  const label: Rect = {
    x: Math.round(middle - labelWidth / 2),
    y: top - SWEEP_MARGIN - WATCH_LABEL_PX,
    width: labelWidth,
    height: WATCH_LABEL_PX,
  };
  const board: Rect = {
    x: scoreboard.left,
    y: scoreboard.top,
    width: scoreboard.right - scoreboard.left,
    height: scoreboard.bottom - scoreboard.top,
  };
  const meets = width < height && overlaps(label, board, 0);
  return {
    label: meets ? { ...label, y: Math.round(Math.max(0, safe.top)) + WATCH_SKY_PX } : label,
    previous: button(x, MIN_BUTTON_PX),
    next: button(x + MIN_BUTTON_PX + GAP_PX, MIN_BUTTON_PX),
    menu: button(x + 2 * (MIN_BUTTON_PX + GAP_PX), WATCH_MENU_PX),
  };
}

/** Room between the messages button and the brake, and between the messages. */
const QUICK_GAP_PX = 12;
/** Room between the button and the nitro button under it (spec 033 plan D10). */
const ABOVE_NITRO_PX = 8;
const CHOICE_GAP_PX = 10;

const overlaps = (a: Rect, b: Rect, margin: number): boolean =>
  a.x < b.x + b.width + margin &&
  b.x < a.x + a.width + margin &&
  a.y < b.y + b.height + margin &&
  b.y < a.y + a.height + margin;

/**
 * The messages button on the brake's half (spec 015 FR-007), and in a single-player race the pause
 * button in its place (spec 017 FR-002), moved by spec 033 (plan D10), whose nitro button stands
 * above the brake: (a) above the nitro button, centred on it, when that is clear of `avoid`, of the
 * nitro button and of the joystick's overhang; else (b) on the brake's bottom line, the first clear
 * place from beside the brake towards the middle; else (c) up the column of (a) towards the horizon,
 * the first clear place under it. With no clear place, (a).
 */
export function quickButtonLayout(area: TouchArea, avoid: readonly Rect[]): Rect {
  const brake = brakeRect(area);
  const nitro = nitroRect(area);
  const size = MIN_BUTTON_PX;
  const onLeft = area.side === 'left';
  const others = [...avoid, nitro, ringOverhang(area)];
  const at = (x: number, y: number): Rect => ({ x, y, width: size, height: size });
  const clear = (place: Rect): boolean =>
    others.every((other) => !overlaps(place, other, SWEEP_MARGIN));
  const column = nitro.x + (nitro.width - size) / 2;
  const above = at(column, nitro.y - ABOVE_NITRO_PX - size);
  if (clear(above)) return above;
  const y = brake.y + brake.height - size;
  const middle = area.width / 2;
  let x = onLeft ? brake.x + brake.width + QUICK_GAP_PX : brake.x - QUICK_GAP_PX - size;
  while (onLeft ? x + size <= middle : x >= middle) {
    const beside = at(x, y);
    if (clear(beside)) return beside;
    x += onLeft ? 1 : -1;
  }
  const top = Math.max(area.horizonY, area.safe.top) + UNDER_HORIZON_PX;
  for (let up = above.y - 1; up >= top; up -= 1) {
    const higher = at(column, up);
    if (clear(higher)) return higher;
  }
  return above;
}

export interface QuickChoiceLayout {
  readonly panel: Rect;
  readonly columns: 2 | 3;
  /** The eight messages in the order of their keys, row by row. */
  readonly items: readonly Rect[];
}

/**
 * The open messages over a race (spec 015 FR-007), under the horizon: the full width on a portrait
 * screen, where the car's sweep is lower; left of the sweep on a landscape one. They may cover the
 * rows.
 */
export function quickChoiceLayout(area: TouchArea, sweep: Box): QuickChoiceLayout {
  const { safe } = area;
  const landscape = area.width >= area.height;
  const columns = landscape ? 3 : 2;
  const x = safe.left + EDGE;
  const y = Math.round(Math.max(area.horizonY, safe.top)) + UNDER_HORIZON_PX;
  const right = Math.min(safe.right - EDGE, landscape ? sweep.left - SWEEP_MARGIN : Infinity);
  const width = Math.floor((right - x - (columns - 1) * CHOICE_GAP_PX) / columns);
  const items = Array.from({ length: QUICK_COUNT }, (_, i) => ({
    x: x + (i % columns) * (width + CHOICE_GAP_PX),
    y: y + Math.floor(i / columns) * (MIN_BUTTON_PX + CHOICE_GAP_PX),
    width,
    height: MIN_BUTTON_PX,
  }));
  const rows = Math.ceil(QUICK_COUNT / columns);
  return {
    panel: {
      x,
      y,
      width: columns * width + (columns - 1) * CHOICE_GAP_PX,
      height: rows * MIN_BUTTON_PX + (rows - 1) * CHOICE_GAP_PX,
    },
    columns,
    items,
  };
}

/**
 * Where the label at (x, y), its bottom middle, goes while it shows a message: wholly on screen and
 * under the horizon (spec 015 FR-006).
 */
export function clampLabel(
  x: number,
  y: number,
  width: number,
  height: number,
  viewport: Viewport,
  horizonY: number,
): { x: number; y: number } {
  return {
    x: clamp(x, width / 2, Math.max(width / 2, viewport.width - width / 2)),
    y: clamp(y, horizonY + UNDER_HORIZON_PX + height, viewport.height),
  };
}

/** The menu during an online race (spec 023 FR-006; plan D5): its size and room. */
export const RACE_MENU_WIDTH = 300;
export const RACE_MENU_HEIGHT = 136;
/** The heading's line, then two rows of buttons. */
const MENU_HEAD_PX = 28;
const MENU_ROW_GAP_PX = 4;
const MENU_ROWS_GAP_PX = 8;
/** Room the Menu button keeps from everything else (FR-006). */
export const MENU_CLEAR_PX = 8;

export type RaceMenuCell =
  | 'continue'
  | 'volumeDown'
  | 'volume'
  | 'volumeUp'
  | 'mute'
  | 'language'
  | 'leave'
  | 'confirm'
  | 'back';

export interface RaceMenuLayout {
  readonly panel: Rect;
  readonly heading: Rect;
  /** Every button and the volume's value, relative to the panel. */
  readonly cells: Readonly<Record<RaceMenuCell, Rect>>;
}

/**
 * The cells, relative to the panel. The question's Leave race lies on the first row and its Back
 * where the menu's Leave race was, so a double tap never leaves (FR-004).
 */
const cell = (x: number, row: 0 | 1, width: number): Rect => ({
  x,
  y: MENU_HEAD_PX + MENU_ROW_GAP_PX + row * (MIN_BUTTON_PX + MENU_ROWS_GAP_PX),
  width,
  height: MIN_BUTTON_PX,
});
const CELLS: Readonly<Record<RaceMenuCell, Rect>> = {
  continue: cell(0, 0, 96),
  volumeDown: cell(102, 0, MIN_BUTTON_PX),
  volume: cell(150, 0, 102),
  volumeUp: cell(252, 0, MIN_BUTTON_PX),
  mute: cell(0, 1, 100),
  language: cell(104, 1, 82),
  leave: cell(190, 1, 110),
  confirm: cell(0, 0, 146),
  back: cell(190, 1, 110),
};

const clearOf = (place: Rect, avoid: readonly Rect[], margin: number): boolean =>
  avoid.every((other) => !overlaps(place, other, margin));

/**
 * The panel under the horizon, inside the safe area: on a landscape screen at the right edge, else
 * at the left one when the right one meets anything of `avoid`; on a portrait one centred over the
 * rows, which are hidden while it is open.
 */
export function raceMenuLayout(area: TouchArea, avoid: readonly Rect[]): RaceMenuLayout {
  const { safe } = area;
  const y = Math.round(Math.max(area.horizonY, safe.top)) + UNDER_HORIZON_PX;
  const at = (x: number): Rect => ({ x, y, width: RACE_MENU_WIDTH, height: RACE_MENU_HEIGHT });
  let panel: Rect;
  if (area.width >= area.height) {
    const right = at(Math.round(safe.right) - EDGE - RACE_MENU_WIDTH);
    const left = at(Math.round(safe.left) + EDGE);
    panel = clearOf(right, avoid, 0) || !clearOf(left, avoid, 0) ? right : left;
  } else {
    const middle = Math.round((safe.left + safe.right - RACE_MENU_WIDTH) / 2);
    panel = at(Math.max(Math.round(safe.left), middle));
  }
  return {
    panel,
    heading: { x: 0, y: 0, width: RACE_MENU_WIDTH, height: MENU_HEAD_PX },
    cells: CELLS,
  };
}

const grown = (r: Rect, by: number): Rect => ({
  x: r.x - by,
  y: r.y - by,
  width: r.width + 2 * by,
  height: r.height + 2 * by,
});

/**
 * The touch Menu button of an online race (FR-006; plan D4): 12 px above the quick message button
 * when that is clear of `avoid` by 8 px and under the horizon, else by the quick button's rule with
 * the quick button avoided too; when that rule finds no place it never takes the quick button's own,
 * but the place above it (or the first clear one higher up). `avoid` holds the panel's first place, so the button stays clear of
 * the open menu (with the brake on the right of a landscape phone it goes beside the brake).
 */
export function menuButtonLayout(area: TouchArea, quick: Rect, avoid: readonly Rect[]): Rect {
  const above = {
    x: quick.x,
    y: quick.y - QUICK_GAP_PX - MIN_BUTTON_PX,
    width: MIN_BUTTON_PX,
    height: MIN_BUTTON_PX,
  };
  const top = Math.max(area.horizonY, area.safe.top);
  if (above.y > top && clearOf(above, avoid, MENU_CLEAR_PX)) return above;
  const more = MENU_CLEAR_PX - SWEEP_MARGIN;
  const beside = quickButtonLayout(
    area,
    [...avoid, quick].map((r) => grown(r, more)),
  );
  // That rule's last fallback is the quick button's own place: never take it, or a tap on the
  // Menu button would open the messages (small portrait phones with the brake on the left).
  if (!overlaps(beside, quick, MENU_CLEAR_PX)) return beside;
  if (above.y > top && clearOf(above, avoid, 0)) return above;
  for (let y = above.y - 1; y > top; y -= 1) {
    const higher = { ...above, y };
    if (clearOf(higher, avoid, MENU_CLEAR_PX)) return higher;
  }
  return above;
}

/** What the online strips keep clear of (spec 039 plan D15, D16, the owner's notes on #166). */
export interface StripAvoid {
  readonly board: Rect | null;
  readonly brake: Rect | null;
  /** The Menu button of an online race (the touch pause button's place), with touch on. */
  readonly menu: Rect | null;
  /** The photo of a fine, or the written notice in its stead (spec 038 FR-006). */
  readonly photo: Rect | null;
  readonly notice: Rect | null;
}

/**
 * The strips' avoid list: the board and the brake (what the messages button also keeps clear of),
 * plus the Menu button, the photo and the written notice, which only the strips avoid, so a resize
 * during a photo never moves the messages button.
 */
export function stripAvoidList(avoid: StripAvoid): Rect[] {
  const list: Rect[] = [];
  for (const box of [avoid.photo, avoid.notice, avoid.board, avoid.brake, avoid.menu])
    if (box !== null) list.push(box);
  return list;
}

// ---------------------------------------------------------------------------------------------
// The Still there warning and the missing-km line (spec 047 research R10).
// ---------------------------------------------------------------------------------------------

/** The grid the search steps over, and the room kept from every rectangle to avoid. */
const SPOT_STEP_PX = 4;
export const SPOT_CLEAR_PX = 4;

/**
 * The places from `low` on a grid of 4 px steps that fit `length` before `high`, and the last one
 * that fits (flush with `high`), which the grid may step over.
 */
function spotSteps(low: number, high: number, length: number): number[] {
  const first = Math.ceil(low);
  const last = Math.floor(high - length);
  const steps: number[] = [];
  for (let at = first; at <= last; at += SPOT_STEP_PX) steps.push(at);
  if (last >= first && steps[steps.length - 1] !== last) steps.push(last);
  return steps;
}

/**
 * The clear place for a box of `size` inside `region` nearest `prefer` (the box's centre), on a grid
 * of 4 px steps plus the last place along each axis, 4 px clear of every rectangle of `avoid` and of
 * every disc of `discs` (the sun and the moon, spec 049); null where there is none. Pure.
 */
export function clearSpot(
  size: { readonly width: number; readonly height: number },
  region: Box,
  avoid: readonly Rect[],
  prefer: { readonly x: number; readonly y: number },
  discs: readonly Disc[] = [],
): Rect | null {
  const at = clearGroup(size, [{ x: 0, y: 0, ...size }], region, avoid, prefer, discs);
  return at === null ? null : { x: at.x, y: at.y, width: size.width, height: size.height };
}

/**
 * `clearSpot` for a group of `parts` (rectangles placed within a box of `size` from its top left):
 * the group's top left where every part is clear, nearest `prefer` for the box's centre (spec 049).
 */
export function clearGroup(
  size: { readonly width: number; readonly height: number },
  parts: readonly Rect[],
  region: Box,
  avoid: readonly Rect[],
  prefer: { readonly x: number; readonly y: number },
  discs: readonly Disc[] = [],
): { x: number; y: number } | null {
  const { width, height } = size;
  let best: { x: number; y: number } | null = null;
  let bestDistance = Infinity;
  const xs = spotSteps(region.left, region.right, width);
  for (const y of spotSteps(region.top, region.bottom, height)) {
    for (const x of xs) {
      const dx = x + width / 2 - prefer.x;
      const dy = y + height / 2 - prefer.y;
      const distance = dx * dx + dy * dy;
      if (distance >= bestDistance) continue;
      const clear = parts.every((part) => {
        const place = { x: x + part.x, y: y + part.y, width: part.width, height: part.height };
        return (
          avoid.every((other) => !overlaps(place, other, SPOT_CLEAR_PX)) &&
          discs.every((disc) => !nearDisc(place, disc))
        );
      });
      if (clear) {
        best = { x, y };
        bestDistance = distance;
      }
    }
  }
  return best;
}

/** A text box: its rectangle, its text size and its lines. */
export interface LineLayout {
  readonly rect: Rect;
  readonly fontPx: number;
  readonly lines: 1 | 2;
}

/** What the warning and the line are laid out among. */
export interface LinesArea {
  readonly viewport: Viewport;
  readonly horizonY: number;
  readonly safe?: Box;
  /** Everything they keep 4 px clear of (research R10). */
  readonly avoid: readonly Rect[];
  /**
   * What they keep clear of where they can (the car's sweep): a place clear of these at any size is
   * taken before a place over them.
   */
  readonly soft?: readonly Rect[];
}

/** Inside a text box, beside and above its text; its lines are this share of the text size. */
const LINE_PAD_X = 8;
const LINE_PAD_Y = 3;
const LINE_HEIGHT_SHARE = 1.2;

/** The box a text `ems` wide takes at `fontPx` on `lines` lines. */
const lineBox = (ems: number, fontPx: number, lines: 1 | 2 = 1) => ({
  width: Math.ceil(ems * fontPx) + 2 * LINE_PAD_X,
  height: Math.ceil(lines * fontPx * LINE_HEIGHT_SHARE) + 2 * LINE_PAD_Y,
});

/** The region under the horizon line plus 8 px, inside the safe area. */
const underHorizon = ({ viewport, horizonY, safe = whole(viewport) }: LinesArea): Box => ({
  left: safe.left,
  top: Math.max(horizonY, safe.top) + UNDER_HORIZON_PX,
  right: safe.right,
  bottom: safe.bottom,
});

/** A text's widths in ems: on one line, and wrapped on two (null: never wrapped). */
interface LineForms {
  readonly one: number;
  readonly two: number | null;
}

/**
 * The largest text from `most` down to `least` px whose box has a clear place: on one line, else on
 * two; for each, clear of `soft` too where any size allows, before a place over it.
 */
function largestClear(
  area: LinesArea,
  forms: LineForms,
  most: number,
  least: number,
  prefer: (size: { width: number; height: number }) => { x: number; y: number },
  softIsHard = false,
): LineLayout | null {
  const region = underHorizon(area);
  const soft = area.soft ?? [];
  const lists =
    soft.length === 0
      ? [area.avoid]
      : softIsHard
        ? [[...area.avoid, ...soft]]
        : [[...area.avoid, ...soft], area.avoid];
  const shapes: [number, 1 | 2][] = [[forms.one, 1]];
  if (forms.two !== null) shapes.push([forms.two, 2]);
  // One line wherever one has a clear place, two only where it has none (spec 050 FR-007); within
  // each, clear of `soft` first.
  for (const [ems, lines] of shapes) {
    for (const avoid of lists) {
      for (let fontPx = most; fontPx >= least; fontPx--) {
        const size = lineBox(ems, fontPx, lines);
        const rect = clearSpot(size, region, avoid, prefer(size));
        if (rect) return { rect, fontPx, lines };
      }
    }
  }
  return null;
}

/** The warning's text sizes (spec 047 FR-005). */
export const STILL_THERE_MAX_PX = 32;
export const STILL_THERE_MIN_PX = 24;
/** The widest warning, "Ainda está aí? 30" (5.87 em measured with the real typeface). */
export const STILL_THERE_EMS = 6;

/**
 * The Still there warning: under the horizon line, centred where it is clear, else the nearest clear
 * place; 32 px down to 24 px. Null where there is no clear place even at 24 px.
 */
export function stillThereLayout(area: LinesArea, ems = STILL_THERE_EMS): LineLayout | null {
  const region = underHorizon(area);
  const middle = (region.left + region.right) / 2;
  const forms = { one: ems, two: null };
  return largestClear(area, forms, STILL_THERE_MAX_PX, STILL_THERE_MIN_PX, (size) => ({
    x: middle,
    y: region.top + size.height / 2,
  }));
}

/** The line's text sizes (spec 047 FR-009). */
export const MISSING_LINE_MAX_PX = 18;
export const MISSING_LINE_MIN_PX = 14;
/**
 * The widest line of each form, measured with the real typeface: the last player's own "Mais 10,5 km
 * para vencer" (8.88 em; "10.5 km more to win" 7.05 em), and on the other pages "WWWWWWWWWWWW
 * precisa de mais 10,5 km para vencer" (21.09 em) or "WWWWWWWWWWWW stopped driving: 30" (15.03 em).
 */
export const PASS_LINE_EMS = 9.2;
export const MISSING_LINE_EMS = 21.4;
/**
 * The line wrapped on two lines where one has no clear place: as wide as a 12-character name and the
 * word after it ("WWWWWWWWWWWW precisa de", 11.89 em measured; with "mais" 13.80 em, so it goes to the
 * second line, "mais 10,5 km para vencer", 9.01 em), so the rest always fits on the second.
 */
export const MISSING_TWO_LINE_EMS = 12.2;

/**
 * The missing-km line: under the players' rows where that is clear, else the nearest clear place;
 * `ems` and `two` are its text's own widths on one line and at its best split on two (spec 050
 * FR-007: the box as wide as its text plus its padding), by default the widest any name gives;
 * 18 px down to 14 px on one line, else on two. Null where there is no clear place even then. On the
 * last player's own page (`own`) it never stands over the car (`area.soft`): with no place clear of
 * it the line is not shown, since that player is driving to win.
 */
export function missingLineLayout(
  area: LinesArea,
  rows: Rect,
  ems = MISSING_LINE_EMS,
  own = false,
  two: number | null = Math.min(ems, MISSING_TWO_LINE_EMS),
): LineLayout | null {
  const forms = { one: ems, two };
  const prefer = (size: { width: number; height: number }) => ({
    x: rows.x + size.width / 2,
    y: rows.y + rows.height + SPOT_CLEAR_PX + size.height / 2,
  });
  return largestClear(area, forms, MISSING_LINE_MAX_PX, MISSING_LINE_MIN_PX, prefer, own);
}
