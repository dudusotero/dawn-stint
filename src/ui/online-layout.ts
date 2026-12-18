/**
 * Where an online race's own panels go, in CSS px (spec 014; research R14). Pure. The standings:
 * the buttons side by side at the bottom and the panel above them, centred in both orientations,
 * with room for the heading, 8 rows, the best line and the trophy line. Over the race: the rows of
 * every player under the horizon at the left edge, the out notice and the bar of the watching view.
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
import { EDGE, SWEEP_MARGIN, type Box, type Viewport } from './scoreboard-layout';

/** The smallest text of the standings' rows. */
export const MIN_ROW_PX = 14;
/** The standings' lines: the heading (1.5), 8 rows, the best line and the trophy line (1.2). */
export const STANDINGS_LINES = 1.5 + 8 + 1 + 1.2;
/**
 * The widest row in ems of the text typeface: "8. WWWWWWWWWWWW 12 dias 104,3 km Vencedor" with the
 * gaps between its columns (about 21.5 as drawn).
 */
export const STANDINGS_EMS = 23;
/** The panel gets no wider than this. */
export const MAX_STANDINGS_PX = 520;

export interface StandingsLayout {
  readonly panel: Rect;
  /** The waiting text, in Rematch's place when Rematch is not offered. */
  readonly message: Rect;
  readonly buttons: {
    readonly rematch: Rect;
    readonly menu: Rect;
    /** The room's switch, for its host only (spec 015). */
    readonly open?: Rect;
  };
  /** The rows' text size (the heading is 1.5×). */
  readonly textPx: number;
  /** The buttons' label size. */
  readonly fontPx: number;
}

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** The widest each of the three buttons side by side gets. */
const MAX_THIRD_PX = 240;

/**
 * With the switch (spec 015 research R6): a third button beside the two in landscape, where the panel
 * has no height to give, and a row of its own above them in portrait.
 */
export function standingsLayout(
  width: number,
  height: number,
  withSwitch = false,
): StandingsLayout {
  const margin = Math.round(clamp(Math.min(width, height) * 0.04, 12, 32));
  const share = width >= height ? 0.1 : 0.07;
  const buttonHeight = Math.round(clamp(height * share, MIN_BUTTON_PX, 72));
  const panelWidth = Math.min(width - 2 * margin, MAX_STANDINGS_PX);
  const left = Math.round((width - panelWidth) / 2);
  const top = height - margin - buttonHeight;
  const stacked = withSwitch && width < height;
  const panelHeight = top - (stacked ? buttonHeight + GAP_PX : 0) - GAP_PX - margin;
  const textPx = clamp(
    Math.floor(
      Math.min(
        (panelHeight - 2 * PANEL_PAD_PX) / (STANDINGS_LINES * LINE_SHARE),
        (panelWidth - 2 * PANEL_PAD_PX) / STANDINGS_EMS,
      ),
    ),
    MIN_ROW_PX,
    MAX_TEXT_PX,
  );
  const panel = { x: left, y: margin, width: panelWidth, height: panelHeight };
  const half = Math.min(MAX_BUTTON_WIDTH_PX, Math.floor((panelWidth - GAP_PX) / 2));
  const third = Math.min(MAX_THIRD_PX, Math.floor((width - 2 * margin - 2 * GAP_PX) / 3));
  const side = withSwitch && !stacked;
  const wide = side ? third : half;
  const at = (x: number): Rect => ({ x, y: top, width: wide, height: buttonHeight });
  const first = side ? Math.round((width - 3 * third - 2 * GAP_PX) / 2) : left;
  const second = side ? first + third + GAP_PX : left + panelWidth - half;
  const open = side
    ? at(second + third + GAP_PX)
    : { x: left, y: top - GAP_PX - buttonHeight, width: panelWidth, height: buttonHeight };
  return {
    panel,
    message: at(first),
    buttons: { rematch: at(first), menu: at(second), ...(withSwitch && { open }) },
    textPx,
    fontPx: Math.min(MAX_FONT_PX, Math.round(buttonHeight * FONT_SHARE)),
  };
}

/** A row of the scoreboard of every player, and its text. */
export const ROW_PX = 18;
/** Above the first row and below the last one. */
export const ROWS_PAD_PX = 4;
/** Room between the horizon and what lies under it. */
const UNDER_HORIZON_PX = 8;

/** The panel of `count` rows, `width` wide as its texts need (spec 014 FR-004). */
export function rowsLayout(
  viewport: Viewport,
  horizonY: number,
  width: number,
  count: number,
): Rect {
  return {
    x: EDGE,
    y: Math.round(horizonY) + UNDER_HORIZON_PX,
    width: Math.min(width, viewport.width - 2 * EDGE),
    height: count * ROW_PX + 2 * ROWS_PAD_PX,
  };
}

export const NOTICE_HEIGHT_PX = 100;
export const MAX_NOTICE_PX = 400;

/** The out notice: in the middle under the horizon, under the rows on a portrait screen (FR-002). */
export function noticeLayout(viewport: Viewport, horizonY: number, rows: Rect | null): Rect {
  const landscape = viewport.width >= viewport.height;
  const width = Math.min(MAX_NOTICE_PX, viewport.width - 2 * EDGE);
  return {
    x: Math.round((viewport.width - width) / 2),
    y:
      landscape || rows === null
        ? Math.round(horizonY) + UNDER_HORIZON_PX
        : rows.y + rows.height + SWEEP_MARGIN,
    width,
    height: NOTICE_HEIGHT_PX,
  };
}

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

/**
 * The watching view's bar at the bottom (FR-003): centred on a portrait screen, where the scoreboard
 * is higher up, else in the wider room beside the scoreboard.
 */
export function watchLayout(viewport: Viewport, scoreboard: Box): WatchLayout {
  const { width, height } = viewport;
  let left = 0;
  let right = width;
  if (width >= height) {
    if (width - scoreboard.right >= scoreboard.left) left = scoreboard.right;
    else right = scoreboard.left;
  }
  const middle = (left + right) / 2;
  const top = height - EDGE - MIN_BUTTON_PX;
  const total = 2 * MIN_BUTTON_PX + WATCH_MENU_PX + 2 * GAP_PX;
  const x = Math.round(middle - total / 2);
  const button = (at: number, wide: number): Rect => ({
    x: at,
    y: top,
    width: wide,
    height: MIN_BUTTON_PX,
  });
  const labelWidth = Math.min(MAX_WATCH_LABEL_PX, right - left - 2 * EDGE);
  return {
    label: {
      x: Math.round(middle - labelWidth / 2),
      y: top - SWEEP_MARGIN - WATCH_LABEL_PX,
      width: labelWidth,
      height: WATCH_LABEL_PX,
    },
    previous: button(x, MIN_BUTTON_PX),
    next: button(x + MIN_BUTTON_PX + GAP_PX, MIN_BUTTON_PX),
    menu: button(x + 2 * (MIN_BUTTON_PX + GAP_PX), WATCH_MENU_PX),
  };
}
