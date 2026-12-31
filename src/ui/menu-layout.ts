/**
 * Where the menu's logo and buttons settle on each screen, in CSS px from the viewport's top
 * left, and which button a pointer is over (research R7). Pure: the DOM adapter draws each button
 * at its rectangle and adds the animation's transform on top, while hit-testing uses the settled
 * rectangles, so a lifted button is hit where it rests.
 *
 * Landscape (width ≥ height): the logo in the sky at the top left, the buttons in a column over
 * the left 40% of the width, below it; the title camera puts the car right of centre. Portrait:
 * the logo in the sky under the top edge, the buttons stacked at the bottom, the car in the middle
 * band. The first screen centres its logo and its one Start button. The title screen keeps a line
 * under the logo for the best result; the result screen (spec 007) puts its two buttons where the
 * title's column ends and its texts in a panel above them, and the race of the day's has Share beside
 * Menu (spec 043). The car screen (spec 022) has the car's
 * name between its two arrows, over Back, there too.
 */

import { ALL_TIPS, LONGEST_REASONS, mostLines, wrapLines } from './end-reason';
import { achievementsLayout } from './achievements-layout';
import { linePxFor, MIN_LINE_PX } from './full-screen';
import { highlightRise } from './menu-anim';
import { standingsLayout } from './online-layout';
import type { Box } from './scoreboard-layout';
import type { ButtonId, ScreenId } from './screens';

/** A screen that has a menu. */
export type MenuScreen = Exclude<ScreenId, 'race' | 'online'>;

/** A rectangle in CSS px, from the viewport's top left. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface MenuLayout {
  readonly logo: Rect | null;
  readonly buttons: Readonly<Partial<Record<ButtonId, Rect>>>;
  /** The volume's value ("Volume 80%") between − and + on the options screen; null elsewhere. */
  readonly volume: Rect | null;
  /** The labels' font size, in CSS px. */
  readonly fontPx: number;
  /** The sizes of the labels smaller than that, which share a row with a longer one (spec 043). */
  readonly fonts?: Readonly<Partial<Record<ButtonId, number>>>;
  /** The title screen's best-result line under the logo; null elsewhere (spec 007 FR-006). */
  readonly best: Rect | null;
  /**
   * The result screen's texts, above its buttons (spec 007 FR-005), or the pause's heading or
   * question above its own (spec 017 FR-004), or the car's name (spec 022 FR-002), or the list of
   * achievements over Back (spec 021); null elsewhere.
   */
  readonly panel: Rect | null;
  /** The font size of the best line and of the result's rows, in CSS px (the heading is 1.5×). */
  readonly textPx: number;
  /** The home-screen line's font size inside the full-screen button (spec 040). */
  readonly linePx: number;
  /** The result panel's padding above and below its texts, CSS px (spec 044); 12 when absent. */
  readonly panelPad?: number;
  /**
   * The result's reason and tip in a column beside the rows, where the panel has no height for them
   * (the 280 to 331 px high landscape screens, spec 050 FR-004); absent where they are in the panel.
   */
  readonly side?: Rect;
  /** Buttons whose label takes two lines here (the standings' beside column's invite, spec 051). */
  readonly twoLine?: readonly ButtonId[];
  /** The car screen's line under the name (spec 053 FR-007); absent elsewhere. */
  readonly note?: Rect;
  /** Its font size, CSS px: at least `MIN_LINE_PX`, at most the name's. */
  readonly notePx?: number;
}

/** The smallest a button gets, either way (FR-003). */
export const MIN_BUTTON_PX = 48;
/** The widest a button gets. */
export const MAX_BUTTON_WIDTH_PX = 360;
/** The gap between two buttons. */
export const GAP_PX = 12;
/** The label's font size as a share of the button's height. */
export const FONT_SHARE = 0.42;
/** The largest label font size, in CSS px. */
export const MAX_FONT_PX = 24;
/** The widest the − and + buttons get, so the volume's value fits between them. */
export const MAX_STEP_WIDTH_PX = 60;
/** Room kept free on each side of a label, in ems. */
export const LABEL_PAD_EM = 0.5;
/**
 * The width the volume's value needs, in ems: "Volume 100%" (11 characters, the same in both
 * languages) at 0.68 em per character, the heavy system sans-serif shown while Barlow Condensed
 * loads (research R7), plus `LABEL_PAD_EM` on each side.
 */
export const VOLUME_LABEL_EM = 11 * 0.68 + 2 * LABEL_PAD_EM;

/**
 * The width the options' second column needs when split, in ems: "Efeitos: reduzidos" (18
 * characters, the longest of the effects, sides and Back labels) at 0.68 em, plus `LABEL_PAD_EM` on
 * each side (spec 008 research R10).
 */
export const SECOND_COLUMN_EM = 18 * 0.68 + 2 * LABEL_PAD_EM;
/** The same with the full-screen button: "Tela cheia: desligada" (21 characters, spec 040 plan D8). */
export const FULL_SCREEN_COLUMN_EM = 21 * 0.68 + 2 * LABEL_PAD_EM;
/** Split, the options' first column holds the language, the volume and the mute. */
const FIRST_COLUMN_ROWS = 3;

/**
 * The width the title's buttons need where they share a row, in ems, counted as `SECOND_COLUMN_EM`
 * is: "Race of the day" (15 characters), "Play together" (13), "Achievements" (12), "Options" (7)
 * and "Português" (9).
 */
export const DAILY_EM = 15 * 0.68 + 2 * LABEL_PAD_EM;
export const TITLE_PAIR_EM = 13 * 0.68 + 2 * LABEL_PAD_EM;
export const ACHIEVEMENTS_EM = 12 * 0.68 + 2 * LABEL_PAD_EM;
export const OPTIONS_EM = 7 * 0.68 + 2 * LABEL_PAD_EM;
export const LAST_ROW_EM = 9 * 0.68 + 2 * LABEL_PAD_EM;
/** The last row on a short landscape screen: the achievements, the options and the language. */
const LAST_THREE_EMS = [ACHIEVEMENTS_EM, OPTIONS_EM, LAST_ROW_EM];
/** The same for "Compartilhar" (12 characters), beside Menu on the race of the day's result. */
export const SHARE_EM = 12 * 0.68 + 2 * LABEL_PAD_EM;
/** The same for "Correr de novo" (14 characters), beside Menu on a low landscape screen's result. */
export const RACE_AGAIN_EM = 14 * 0.68 + 2 * LABEL_PAD_EM;
/** The same for "Invite a friend" and "Chamar um amigo" (15 characters, spec 051 FR-001). */
export const INVITE_EM = 15 * 0.68 + 2 * LABEL_PAD_EM;
/** The same for "Menu", in that row with Share between them on the race of the day's. */
const MENU_EM = 4 * 0.68 + 2 * LABEL_PAD_EM;
/** The same for the longest car's name, "Early Riser" or "Hora Violeta" (12 characters). */
export const CAR_NAME_EM = 12 * 0.68 + 2 * LABEL_PAD_EM;
/** The smallest and largest text of the car's name (spec 022 FR-002). */
export const MIN_NAME_PX = 20;
export const MAX_NAME_PX = 28;
/** The car screen's line (spec 053 FR-007): its longer text's characters, and a character's em. */
export const NOTE_CHARS = 41;
export const NOTE_EM = 0.6;
/** The title's two columns end at this share of a landscape screen, left of the car (spec 021). */
export const TITLE_PAIR_SHARE = 0.56;

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function rect(x: number, y: number, width: number, height: number): Rect {
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  };
}

/**
 * The smallest the logo gets when the options' rows need its room (spec 006 research R7); with less
 * than that over them the options go without it.
 */
export const MIN_LOGO_PX = 32;

/** The smallest and largest text of the best line and the result's rows (spec 007). */
export const MIN_TEXT_PX = 16;
export const MAX_TEXT_PX = 22;
/** A line of text's height as a multiple of its font size. */
export const LINE_SHARE = 1.4;
/**
 * The result panel's lines in text sizes: the heading (1.5), four rows, the new-best mark and the
 * trophy line (1.5, spec 011), each `LINE_SHARE` high, plus `PANEL_PAD_PX` above and below.
 */
export const PANEL_LINES = 8 * LINE_SHARE;
/**
 * The gap between the reason or the tip and the rows in the stacked result, in text sizes
 * (`.result-rows`' margin in style.css, #211).
 */
export const RESULT_GAP_LINES = 0.4;
export const PANEL_PAD_PX = 12;
/**
 * The widest result row in ems of the text typeface: "Recorde   12 dias · 104,3 km", 29 characters
 * at 0.6 em, so the rows' size also follows the panel's width.
 */
export const ROW_EMS = 29 * 0.6;
/** The result box's padding beside its texts, CSS px (`.result-box` in style.css). */
export const RESULT_PAD_X = 16;
/** The best line and the result panel may be wider than the landscape column, up to this. */
export const WIDE_TEXT_PX = 420;

/**
 * The reason and the tip in the column beside the rows (spec 050 FR-004): the largest size from
 * the rows' own down to 16 px at which both fit its height, else the reason alone at the rows' size
 * (the tip left out).
 */
export function resultSide(
  side: Rect,
  pad: number,
  textPx: number,
  reason: string,
  tip: string,
): { readonly px: number; readonly tipShown: boolean } {
  const width = side.width - 2 * RESULT_PAD_X;
  const height = side.height - 2 * pad;
  const fits = (px: number, withTip: boolean) =>
    LINE_SHARE * px * (wrapLines(reason, width, px) + (withTip ? wrapLines(tip, width, px) : 0)) <=
    height;
  for (let px = textPx; px >= MIN_TEXT_PX; px--) {
    if (fits(px, true)) return { px, tipShown: tip !== '' };
  }
  for (let px = textPx; px >= MIN_TEXT_PX; px--) {
    if (fits(px, false)) return { px, tipShown: false };
  }
  return { px: MIN_TEXT_PX, tipShown: false };
}

/** What the pause's screens keep inside of and under (spec 017 FR-004). */
export interface RaceArea {
  readonly safe: Box;
  /** The race camera's horizon line. */
  readonly horizonY: number;
}

/**
 * The pause's buttons: this wide at most and this far apart, so that a highlighted one, lifted and
 * tilted, stays clear of its neighbours and of the text above.
 */
export const PAUSE_BUTTON_PX = 300;
export const PAUSE_GAP_PX = 16;
/** The pause's text: its largest font, the widest its plate gets, and a character's width in ems. */
const MAX_PAUSE_TEXT_PX = 32;
const MAX_PAUSE_PLATE_PX = 480;
const HEAVY_EM = 0.68;
/** The longest text of each screen: "Em pausa", "Desistir desta corrida?". */
const PAUSE_CHARS = { pause: 8, giveUp: 23 } as const;

/**
 * The pause screen and its question (spec 017 FR-004, FR-005): a text over a column of buttons,
 * centred inside the safe area and wholly below the horizon, at the bottom on a portrait screen and
 * in the middle of that room on a landscape one. Where a landscape window is too low for the three
 * rows (a phone on its side with the browser's bar), Options and Give up share the second, and the
 * question's two buttons the first. The question leaves the place of the pause's Give up empty, so a
 * double tap there never gives up.
 */
function pauseLayout(
  screen: 'pause' | 'giveUp',
  landscape: boolean,
  margin: number,
  buttonHeight: number,
  fontPx: number,
  { safe, horizonY }: RaceArea,
): MenuLayout {
  const room = safe.right - safe.left - 2 * margin;
  const middle = (safe.left + safe.right) / 2;
  const plateWidth = Math.min(room, MAX_PAUSE_PLATE_PX);
  const textPx = clamp(
    Math.floor(plateWidth / (PAUSE_CHARS[screen] * HEAVY_EM + 2 * LABEL_PAD_EM)),
    MIN_TEXT_PX,
    Math.min(MAX_PAUSE_TEXT_PX, Math.round(buttonHeight * 0.55)),
  );
  // One height for both screens, so their buttons share their places.
  const plateHeight = Math.round(buttonHeight * 0.8);
  const stackOf = (rows: number) => plateHeight + rows * (buttonHeight + PAUSE_GAP_PX);
  const roomTop = Math.ceil(Math.max(horizonY, safe.top)) + GAP_PX;
  const bottom = safe.bottom - margin;
  const low = landscape && roomTop + stackOf(3) > bottom;
  const stack = stackOf(low ? 2 : 3);
  const top = landscape
    ? Math.max(roomTop, roomTop + (bottom - roomTop - stack) / 2)
    : bottom - stack;
  const width = Math.min(room, PAUSE_BUTTON_PX);
  const half = (width - PAUSE_GAP_PX) / 2;
  /** A row's button: the whole of it, or its left (0) or right (1) half. */
  const at = (row: number, side?: 0 | 1) =>
    rect(
      middle - width / 2 + (side === 1 ? half + PAUSE_GAP_PX : 0),
      top + plateHeight + PAUSE_GAP_PX + row * (buttonHeight + PAUSE_GAP_PX),
      side === undefined ? width : half,
      buttonHeight,
    );
  const buttons = low
    ? screen === 'pause'
      ? { resume: at(0), options: at(1, 0), giveUp: at(1, 1) }
      : { back: at(0, 0), giveUp: at(0, 1) }
    : screen === 'pause'
      ? { resume: at(0), options: at(1), giveUp: at(2) }
      : { back: at(0), giveUp: at(1) };
  return {
    logo: null,
    buttons,
    volume: null,
    fontPx,
    best: null,
    panel: rect(middle - plateWidth / 2, top, plateWidth, plateHeight),
    textPx,
    linePx: MIN_LINE_PX,
  };
}

/** The menus' margin around the screen and their buttons' height. */
export function menuSizes(width: number, height: number): { margin: number; buttonHeight: number } {
  const share = width >= height ? 0.1 : 0.07;
  return {
    margin: clamp(Math.min(width, height) * 0.04, 12, 32),
    buttonHeight: Math.round(clamp(height * share, MIN_BUTTON_PX, 72)),
  };
}

/**
 * Buttons side by side in `width`, each as wide as its label (`ems`) asks at the largest font that
 * lets them all in, up to `maxPx`, and sharing what is left.
 */
function sharedRow(
  x: number,
  y: number,
  width: number,
  height: number,
  ems: readonly number[],
  maxPx: number,
): { rects: Rect[]; px: number } {
  const room = width - (ems.length - 1) * GAP_PX;
  const widthsAt = (px: number) => ems.map((em) => Math.ceil(em * px));
  const total = (widths: readonly number[]) => widths.reduce((sum, w) => sum + w, 0);
  let px = Math.min(maxPx, Math.floor(room / total(ems)));
  if (total(widthsAt(px)) > room) px -= 1;
  const widths = widthsAt(px);
  const spare = (room - total(widths)) / ems.length;
  const rects = widths.map((w, i) =>
    rect(x + total(widths.slice(0, i)) + i * (spare + GAP_PX), y, w + spare, height),
  );
  return { rects, px };
}

function moved(r: Rect, dx: number, dy: number): Rect {
  return rect(r.x + dx, r.y + dy, r.width, r.height);
}

/** A layout moved by `dx`, `dy` CSS px. */
export function shiftLayout(layout: MenuLayout, dx: number, dy: number): MenuLayout {
  const buttons: Partial<Record<ButtonId, Rect>> = {};
  for (const [id, r] of Object.entries(layout.buttons) as [ButtonId, Rect][])
    buttons[id] = moved(r, dx, dy);
  const or = (r: Rect | null) => r && moved(r, dx, dy);
  return {
    ...layout,
    logo: or(layout.logo),
    buttons,
    volume: or(layout.volume),
    best: or(layout.best),
    panel: or(layout.panel),
    ...(layout.side && { side: moved(layout.side, dx, dy) }),
    ...(layout.note && { note: moved(layout.note, dx, dy) }),
  };
}

/**
 * The settled layout of a screen's menu for a viewport of `width` × `height` CSS px. The options
 * screen has the language, the volume, the mute, the effects (spec 008), the full-screen button with
 * `fullScreen` (spec 040) and Back; with `touch` the sides button comes before Back (spec 006
 * FR-004). In landscape, when its rows do not fit one column under a logo of `MIN_BUTTON_PX`, they
 * are laid out in two columns (spec 008 research R10). Every screen keeps inside `area.safe` (spec
 * 040 FR-006); the pause's screens also under its horizon. Without `area`, the whole viewport under
 * the horizon band. With `daily` the result is the race of the day's (spec 043 FR-006).
 */
export function menuLayout(
  screen: MenuScreen,
  width: number,
  height: number,
  touch = false,
  online = false,
  open = false,
  area: RaceArea = {
    safe: { left: 0, top: 0, right: width, bottom: height },
    horizonY: 0.2 * height,
  },
  fullScreen = false,
  daily = false,
): MenuLayout {
  const args = [touch, online, open] as const;
  // The pause's screens and the achievements lay themselves out inside the safe area.
  if (screen === 'pause' || screen === 'giveUp' || screen === 'achievements')
    return settledLayout(screen, width, height, ...args, area, fullScreen, daily);
  const left = Math.max(0, area.safe.left);
  const top = Math.max(0, area.safe.top);
  const innerWidth = Math.min(width, area.safe.right) - left;
  const innerHeight = Math.min(height, area.safe.bottom) - top;
  if (left === 0 && top === 0 && innerWidth === width && innerHeight === height)
    return settledLayout(screen, width, height, ...args, area, fullScreen, daily);
  const inner: RaceArea = {
    safe: { left: 0, top: 0, right: innerWidth, bottom: innerHeight },
    horizonY: area.horizonY - top,
  };
  return shiftLayout(
    settledLayout(screen, innerWidth, innerHeight, ...args, inner, fullScreen, daily),
    left,
    top,
  );
}

function settledLayout(
  screen: MenuScreen,
  width: number,
  height: number,
  touch: boolean,
  online: boolean,
  open: boolean,
  area: RaceArea,
  fullScreen: boolean,
  daily: boolean,
): MenuLayout {
  const landscape = width >= height;
  const { margin, buttonHeight } = menuSizes(width, height);
  let fontPx = Math.min(MAX_FONT_PX, Math.round(buttonHeight * FONT_SHARE));
  const square = Math.min(MAX_STEP_WIDTH_PX, buttonHeight);
  // Options in landscape: the column widens past 40% when a narrow screen leaves the volume's value
  // too little room between − and + (a 667 × 375 or 568 × 320 phone); the title screen keeps 40%,
  // so the car stays clear of its buttons (FR-002).
  const volumeColumn = Math.ceil(VOLUME_LABEL_EM * fontPx) + 2 * (square + GAP_PX);
  // The car screen does too, for the car's name between its arrows.
  const wanted = {
    options: volumeColumn,
    car: Math.max(
      Math.ceil(CAR_NAME_EM * MIN_NAME_PX) + 2 * (square + GAP_PX),
      Math.ceil(NOTE_CHARS * NOTE_EM * MIN_LINE_PX),
    ),
  };
  const landscapeColumn = Math.max(
    Math.floor(width * 0.4) - margin,
    screen === 'options' || screen === 'car' ? Math.min(wanted[screen], width - 2 * margin) : 0,
  );
  const columnWidth = Math.min(
    MAX_BUTTON_WIDTH_PX,
    landscape ? landscapeColumn : width - 2 * margin,
  );
  let logoHeight = Math.round(clamp(height * (landscape ? 0.16 : 0.1), MIN_BUTTON_PX, 120));
  const centredX = (width - columnWidth) / 2;

  if (screen === 'pause' || screen === 'giveUp')
    return pauseLayout(screen, landscape, margin, buttonHeight, fontPx, area);

  const none = { best: null, panel: null, textPx: MIN_TEXT_PX, linePx: MIN_LINE_PX };

  if (screen === 'achievements') {
    // Only Back is the menu's; the list is `achievements-dom.ts`'s (spec 021).
    const { back, list } = achievementsLayout(width, height, area.safe);
    return { logo: null, buttons: { back }, volume: null, fontPx, ...none, panel: list };
  }

  if (screen === 'first') {
    // The logo in the sky, the Start button centred in the lower half.
    const logo = rect(centredX, margin, columnWidth, logoHeight);
    const start = rect(centredX, height * 0.75 - buttonHeight / 2, columnWidth, buttonHeight);
    return { logo, buttons: { start }, volume: null, fontPx, ...none };
  }

  const x = landscape ? margin : centredX;
  const bottom = height - margin;
  // The best line and the result's texts may run wider than the landscape column: nothing is
  // beside them, the buttons are below.
  const wideWidth = Math.min(width - 2 * margin, Math.max(columnWidth, WIDE_TEXT_PX));
  const wideX = landscape ? margin : (width - wideWidth) / 2;

  if (screen === 'result' && online) {
    // The standings: Rematch and Menu side by side (spec 014), and the host's switch (spec 015).
    const {
      panel,
      buttons,
      textPx,
      fontPx: font,
      inviteTwoLines,
    } = standingsLayout(width, height, open);
    return {
      ...(inviteTwoLines && { twoLine: ['invite'] as const }),
      logo: null,
      buttons,
      volume: null,
      fontPx: font,
      best: null,
      panel,
      textPx,
      linePx: MIN_LINE_PX,
    };
  }

  if (screen === 'result') {
    // Race again and Menu at the bottom of the column; the texts in the room above them. The race of
    // the day has Share beside Menu, and both rows run wider where "Compartilhar" needs it. Where a
    // landscape window leaves the texts less than they need (a phone on its side with the browser's
    // bar), all the buttons share a row as wide as the panel.
    const roomOver = (rows: number) => bottom - margin - rows * (buttonHeight + GAP_PX);
    const panelWidth = wideWidth;
    // The reason and the tip (spec 050 FR-004, research R8): stacked in the panel wherever the
    // longest of either language fits there at 16 px or more, the buttons in one row if two leave
    // too little; else (the lowest screens) in a column beside the rows.
    const innerWidth = panelWidth - 2 * RESULT_PAD_X;
    const linesAt = (px: number) =>
      PANEL_LINES +
      RESULT_GAP_LINES +
      LINE_SHARE *
        (mostLines(LONGEST_REASONS, innerWidth, px) + mostLines(ALL_TIPS, innerWidth, px));
    const padFor = (rows: number) => (rows === 1 ? PANEL_PAD_PX - 2 : PANEL_PAD_PX);
    const stackedFits = (rows: number) =>
      roomOver(rows) >= linesAt(MIN_TEXT_PX) * MIN_TEXT_PX + 2 * padFor(rows);
    // Three rows (spec 051 FR-001): Race again, Invite a friend, then Menu or Share | Menu.
    const oldLow = landscape && roomOver(3) < PANEL_LINES * MIN_TEXT_PX + 2 * PANEL_PAD_PX;
    const low = oldLow || (landscape && !stackedFits(3));
    const stacked = !landscape || stackedFits(low ? 1 : 3);
    const panelHeight = roomOver(low ? 1 : 3);
    const top = margin + panelHeight + GAP_PX;
    // The low panel's padding is 2 px less above and below, so its lines fit at 280 px high.
    const panelPad = low ? PANEL_PAD_PX - 2 : PANEL_PAD_PX;
    const widthPx = (panelWidth - 2 * PANEL_PAD_PX) / ROW_EMS;
    let textPx = clamp(
      Math.floor(Math.min((panelHeight - 2 * panelPad) / PANEL_LINES, widthPx)),
      MIN_TEXT_PX,
      MAX_TEXT_PX,
    );
    if (stacked) {
      textPx = MIN_TEXT_PX;
      for (let px = MAX_TEXT_PX; px > MIN_TEXT_PX; px--) {
        if (px <= widthPx && linesAt(px) * px + 2 * panelPad <= panelHeight) {
          textPx = px;
          break;
        }
      }
    }
    // Beside the rows: the panel as wide as its rows, the column to the safe area's edge.
    const rowsWidth = Math.ceil(ROW_EMS * textPx) + 2 * RESULT_PAD_X;
    const rowWidth = stacked ? panelWidth : width - 2 * margin;
    const textsWidth = stacked ? panelWidth : Math.min(panelWidth, rowsWidth);
    const texts = {
      logo: null,
      volume: null,
      best: null,
      panel: rect(wideX, margin, textsWidth, panelHeight),
      textPx,
      linePx: MIN_LINE_PX,
      panelPad,
      ...(!stacked && {
        side: rect(
          wideX + textsWidth + GAP_PX,
          margin,
          rowWidth - textsWidth - GAP_PX,
          panelHeight,
        ),
      }),
    };
    if (low) {
      // One row of every button; wider than the panel where its labels need it (spec 051 R10).
      const ems = daily
        ? [RACE_AGAIN_EM, INVITE_EM, SHARE_EM, MENU_EM]
        : [RACE_AGAIN_EM, INVITE_EM, MENU_EM];
      const total = ems.reduce((sum, em) => sum + em, 0);
      const fits = (w: number) => (w - (ems.length - 1) * GAP_PX) / total >= MIN_TEXT_PX;
      const lowWidth = fits(rowWidth) ? rowWidth : Math.max(rowWidth, width - 2 * margin);
      const { rects, px } = sharedRow(x, top, lowWidth, buttonHeight, ems, fontPx);
      const [raceAgain, invite, ...others] = rects as [Rect, Rect, ...Rect[]];
      const menu = others.at(-1)!;
      return {
        ...texts,
        buttons: daily
          ? { raceAgain, invite, share: others[0]!, menu }
          : { raceAgain, invite, menu },
        fontPx: px,
      };
    }
    const inviteY = top + buttonHeight + GAP_PX;
    const secondY = inviteY + buttonHeight + GAP_PX;
    const half = Math.max(
      Math.floor((columnWidth - GAP_PX) / 2),
      Math.ceil(MIN_TEXT_PX * SHARE_EM),
    );
    const smallPx = Math.min(fontPx, Math.floor(half / SHARE_EM));
    return {
      ...texts,
      buttons: daily
        ? {
            raceAgain: rect(x, top, Math.max(columnWidth, 2 * half + GAP_PX), buttonHeight),
            invite: rect(x, inviteY, Math.max(columnWidth, 2 * half + GAP_PX), buttonHeight),
            share: rect(x, secondY, half, buttonHeight),
            menu: rect(x + half + GAP_PX, secondY, half, buttonHeight),
          }
        : {
            raceAgain: rect(x, top, columnWidth, buttonHeight),
            invite: rect(x, inviteY, columnWidth, buttonHeight),
            menu: rect(x, secondY, columnWidth, buttonHeight),
          },
      fontPx,
      ...(daily && { fonts: { share: smallPx, menu: smallPx } }),
    };
  }

  if (screen === 'car') {
    const nameX = x + square + GAP_PX;
    const nameWidth = columnWidth - 2 * (square + GAP_PX);
    const namePx = clamp(Math.floor(nameWidth / CAR_NAME_EM), MIN_NAME_PX, MAX_NAME_PX);
    // The line under the name (spec 053 FR-007): the rows above Back move up by its height.
    const notePx = clamp(Math.floor(columnWidth / (NOTE_CHARS * NOTE_EM)), MIN_LINE_PX, namePx);
    const noteHeight = Math.ceil(notePx * LINE_SHARE);
    const nameY = bottom - 2 * buttonHeight - 2 * GAP_PX - noteHeight;
    return {
      note: rect(x, nameY + buttonHeight + GAP_PX, columnWidth, noteHeight),
      notePx,
      logo: null,
      buttons: {
        previousCar: rect(x, nameY, square, buttonHeight),
        nextCar: rect(x + columnWidth - square, nameY, square, buttonHeight),
        back: rect(x, bottom - buttonHeight, columnWidth, buttonHeight),
      },
      volume: null,
      fontPx,
      best: null,
      panel: rect(nameX, nameY, nameWidth, buttonHeight),
      textPx: namePx,
      linePx: MIN_LINE_PX,
    };
  }

  const sides = screen === 'options' && touch;
  const withFullScreen = screen === 'options' && fullScreen;
  const optionRows = 5 + (sides ? 1 : 0) + (withFullScreen ? 1 : 0);
  // The second column's longest label (plan D8).
  const secondEm = withFullScreen ? FULL_SCREEN_COLUMN_EM : SECOND_COLUMN_EM;
  // Two columns of half the rows when one column leaves the logo less than a button's height.
  const oneColumnTop = height - margin - (optionRows * buttonHeight + (optionRows - 1) * GAP_PX);
  const split = screen === 'options' && landscape && oneColumnTop - GAP_PX - margin < MIN_BUTTON_PX;
  // The title's best line under the logo, kept free whether or not there is a best yet.
  const textPx = Math.max(MIN_TEXT_PX, Math.round(fontPx * 0.8));
  const bestHeight = Math.ceil(textPx * LINE_SHARE);
  const extra = screen === 'title' ? bestHeight + GAP_PX : 0;
  // The title's seven buttons (specs 021, 022 and 043) take five rows: Play and Car share the first,
  // the race of the day is right under Play, Options and the language share the last. They go in two
  // columns of three rows when that leaves the logo less than a button's height (a phone held
  // sideways). On a portrait screen Play together and the achievements share a row too where both
  // labels fit: four rows, so the car above stays clear.
  const titleTop = height - margin - (5 * buttonHeight + 4 * GAP_PX);
  const titleSplit =
    screen === 'title' && landscape && titleTop - GAP_PX - extra - margin < MIN_BUTTON_PX;
  const titlePairs =
    !landscape && columnWidth >= 2 * Math.ceil(MIN_TEXT_PX * TITLE_PAIR_EM) + GAP_PX;
  const rows =
    screen === 'title'
      ? titleSplit
        ? 3
        : titlePairs
          ? 4
          : 5
      : split
        ? Math.max(FIRST_COLUMN_ROWS, optionRows - FIRST_COLUMN_ROWS)
        : optionRows;
  const stackHeight = rows * buttonHeight + (rows - 1) * GAP_PX;
  // Portrait: at the bottom. Landscape: centred in the room under the logo; when it does not fit
  // there (five rows on a phone held sideways), on the bottom margin with the logo shrunk above it.
  const roomTop = margin + logoHeight + 2 * GAP_PX + extra;
  let top = landscape ? roomTop + (bottom - roomTop - stackHeight) / 2 : bottom - stackHeight;
  let logoRoom = logoHeight;
  const shrunk = landscape && top < roomTop;
  if (shrunk) {
    top = bottom - stackHeight;
    logoRoom = Math.floor(top - GAP_PX - extra - margin);
    logoHeight = Math.max(MIN_LOGO_PX, logoRoom);
  }
  const logo = rect(x, margin, columnWidth, logoHeight);
  const rowY = (row: number) => top + row * (buttonHeight + GAP_PX);

  if (screen === 'title') {
    // The longest label that shares a row with one other sets the least width of the rows; on a short
    // landscape screen the last row's three labels do too.
    const longest = titleSplit ? DAILY_EM : titlePairs ? TITLE_PAIR_EM : LAST_ROW_EM;
    const least = titleSplit
      ? Math.max(
          MIN_TEXT_PX * longest,
          (LAST_THREE_EMS.reduce((sum, em) => sum + Math.ceil(MIN_TEXT_PX * em), 0) + GAP_PX) / 2,
        )
      : MIN_TEXT_PX * longest;
    const pairWidth = titleSplit ? width * TITLE_PAIR_SHARE - margin : columnWidth;
    const half = Math.max(Math.floor((pairWidth - GAP_PX) / 2), Math.ceil(least));
    const rowWidth = titleSplit ? 2 * half + GAP_PX : Math.max(columnWidth, 2 * half + GAP_PX);
    const full = (row: number) => rect(x, rowY(row), rowWidth, buttonHeight);
    const cell = (row: number, column: number) =>
      rect(x + column * (half + GAP_PX), rowY(row), half, buttonHeight);
    // The race of the day's label has a whole row, narrow in a small square window.
    if (!titleSplit) fontPx = Math.min(fontPx, Math.floor(rowWidth / DAILY_EM));
    const smallPx = Math.min(fontPx, Math.floor(half / longest));
    const common = {
      logo,
      volume: null,
      best: rect(wideX, margin + logoHeight + GAP_PX, wideWidth, bestHeight),
      panel: null,
      textPx,
      linePx: MIN_LINE_PX,
    };
    if (titleSplit) {
      const { rects, px } = sharedRow(x, rowY(2), rowWidth, buttonHeight, LAST_THREE_EMS, smallPx);
      const [achievements, options, language] = rects as [Rect, Rect, Rect];
      return {
        ...common,
        buttons: {
          play: cell(0, 0),
          car: cell(0, 1),
          daily: cell(1, 0),
          together: cell(1, 1),
          achievements,
          options,
          language,
        },
        fontPx: px,
      };
    }
    const last = rows - 1;
    return {
      ...common,
      buttons: {
        play: cell(0, 0),
        car: cell(0, 1),
        daily: full(1),
        together: titlePairs ? cell(2, 0) : full(2),
        achievements: titlePairs ? cell(2, 1) : full(3),
        options: cell(last, 0),
        language: cell(last, 1),
      },
      fontPx,
      fonts: {
        ...(titlePairs && { together: smallPx, achievements: smallPx }),
        options: smallPx,
        language: smallPx,
      },
    };
  }

  // Options: the language, then − with the value and + on one row, the mute, the effects, the sides
  // with touch, Back; split, the second column starts at the effects. Split on a narrow screen, the
  // labels shrink until the volume's row and the second column's longest label fit side by side.
  const room = width - 2 * margin - GAP_PX;
  if (split) {
    const fitting = Math.floor((room - 2 * (square + GAP_PX)) / (VOLUME_LABEL_EM + secondEm));
    fontPx = Math.min(fontPx, fitting);
  } else if (withFullScreen) {
    fontPx = Math.min(fontPx, Math.floor(columnWidth / secondEm));
  }
  const half = Math.min(columnWidth, Math.floor(room / 2));
  const firstWidth = split
    ? Math.max(half, Math.ceil(VOLUME_LABEL_EM * fontPx) + 2 * (square + GAP_PX))
    : columnWidth;
  // The second column may run wider than the others for its longest label (plan D8).
  const second = split
    ? Math.min(room - firstWidth, Math.max(half, Math.ceil(secondEm * fontPx)))
    : columnWidth;
  const secondX = split ? x + firstWidth + GAP_PX : x;
  // The logo shrunk over the first row keeps clear of its widest button highlighted (spec 044 FR-003):
  // the lift and the tilt reach above the row's top, more than the gap for a wide button.
  if (shrunk) {
    const reach = Math.max(
      GAP_PX,
      highlightRise(split ? Math.max(firstWidth, second) : firstWidth),
    );
    logoRoom = Math.floor(top - reach - margin);
    logoHeight = Math.max(MIN_LOGO_PX, logoRoom);
  }
  const at = (index: number) =>
    split && index >= FIRST_COLUMN_ROWS
      ? rect(secondX, rowY(index - FIRST_COLUMN_ROWS), second, buttonHeight)
      : rect(x, rowY(index), firstWidth, buttonHeight);
  const fullScreenAt = 4;
  const sidesAt = fullScreenAt + (withFullScreen ? 1 : 0);
  const backAt = sidesAt + (sides ? 1 : 0);
  const fullScreenRect = withFullScreen ? at(fullScreenAt) : null;
  const volume = rect(
    x + square + GAP_PX,
    rowY(1),
    firstWidth - 2 * (square + GAP_PX),
    buttonHeight,
  );
  return {
    logo:
      logoRoom < MIN_LOGO_PX ? null : rect(x, margin, split ? firstWidth : columnWidth, logoHeight),
    buttons: {
      language: at(0),
      volumeDown: rect(x, rowY(1), square, buttonHeight),
      volumeUp: rect(x + firstWidth - square, rowY(1), square, buttonHeight),
      mute: at(2),
      effects: at(3),
      ...(fullScreenRect && { fullScreen: fullScreenRect }),
      ...(sides && { sides: at(sidesAt) }),
      back: at(backAt),
    },
    volume,
    fontPx,
    ...none,
    linePx: fullScreenRect ? linePxFor(fullScreenRect.width) : MIN_LINE_PX,
  };
}

/**
 * The room over a button, CSS px: from its settled top up to the lowest thing drawn over any part of
 * its width; Infinity with nothing there. The highlight's lift and tilt keep inside it (spec 046).
 */
export function roomAbove(layout: MenuLayout, id: ButtonId): number {
  const { logo, best, panel, volume, buttons, note = null } = layout;
  const own = buttons[id];
  if (own === undefined) return Number.POSITIVE_INFINITY;
  const above = [logo, best, panel, volume, note, ...Object.values(buttons)].filter(
    (r): r is Rect =>
      r !== null && r.y + r.height <= own.y && r.x < own.x + own.width && own.x < r.x + r.width,
  );
  return Math.min(...above.map((r) => own.y - r.y - r.height));
}

function contains(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;
}

/** The button whose settled rectangle holds the point (CSS px), or null. */
export function hitTest(layout: MenuLayout, x: number, y: number): ButtonId | null {
  for (const [id, r] of Object.entries(layout.buttons) as [ButtonId, Rect][]) {
    if (contains(r, x, y)) return id;
  }
  return null;
}
