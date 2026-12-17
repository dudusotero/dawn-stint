/**
 * Where the menu's logo and buttons settle on each screen, in CSS px from the viewport's top
 * left, and which button a pointer is over (research R7). Pure: the DOM adapter draws each button
 * at its rectangle and adds the animation's transform on top, while hit-testing uses the settled
 * rectangles, so a lifted button is hit where it rests.
 *
 * Landscape (width ≥ height): the logo in the sky at the top left, the buttons in a column over
 * the left 40% of the width, below it; the title camera puts the car right of centre. Portrait:
 * the logo in the sky under the top edge, the buttons stacked at the bottom, the car in the middle
 * band. The first screen centres its logo and its one Start button.
 */

import type { ButtonId, ScreenId } from './screens';

/** A screen that has a menu. */
export type MenuScreen = Exclude<ScreenId, 'race'>;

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

/** The smallest the logo gets when the options' five rows need its room (spec 006 research R7). */
export const MIN_LOGO_PX = 32;

/**
 * The settled layout of a screen's menu for a viewport of `width` × `height` CSS px; with `touch`
 * the options screen has a fifth row, the sides button before Back (spec 006 FR-004).
 */
export function menuLayout(
  screen: MenuScreen,
  width: number,
  height: number,
  touch = false,
): MenuLayout {
  const landscape = width >= height;
  const margin = clamp(Math.min(width, height) * 0.04, 12, 32);
  const buttonHeight = Math.round(clamp(height * (landscape ? 0.1 : 0.07), MIN_BUTTON_PX, 72));
  const fontPx = Math.min(MAX_FONT_PX, Math.round(buttonHeight * FONT_SHARE));
  const square = Math.min(MAX_STEP_WIDTH_PX, buttonHeight);
  // Options in landscape: the column widens past 40% when a narrow screen leaves the volume's value
  // too little room between − and + (a 667 × 375 or 568 × 320 phone); the title screen keeps 40%,
  // so the car stays clear of its buttons (FR-002).
  const volumeColumn = Math.ceil(VOLUME_LABEL_EM * fontPx) + 2 * (square + GAP_PX);
  const landscapeColumn = Math.max(
    Math.floor(width * 0.4) - margin,
    screen === 'options' ? Math.min(volumeColumn, width - 2 * margin) : 0,
  );
  const columnWidth = Math.min(
    MAX_BUTTON_WIDTH_PX,
    landscape ? landscapeColumn : width - 2 * margin,
  );
  let logoHeight = Math.round(clamp(height * (landscape ? 0.16 : 0.1), MIN_BUTTON_PX, 120));
  const centredX = (width - columnWidth) / 2;

  if (screen === 'first') {
    // The logo in the sky, the Start button centred in the lower half.
    const logo = rect(centredX, margin, columnWidth, logoHeight);
    const start = rect(centredX, height * 0.75 - buttonHeight / 2, columnWidth, buttonHeight);
    return { logo, buttons: { start }, volume: null, fontPx };
  }

  const x = landscape ? margin : centredX;
  const sides = screen === 'options' && touch;
  const rows = screen === 'title' ? 3 : sides ? 5 : 4;
  const stackHeight = rows * buttonHeight + (rows - 1) * GAP_PX;
  const bottom = height - margin;
  // Portrait: at the bottom. Landscape: centred in the room under the logo; when it does not fit
  // there (five rows on a phone held sideways), on the bottom margin with the logo shrunk above it.
  const roomTop = margin + logoHeight + 2 * GAP_PX;
  let top = landscape ? roomTop + (bottom - roomTop - stackHeight) / 2 : bottom - stackHeight;
  if (landscape && top < roomTop) {
    top = bottom - stackHeight;
    logoHeight = Math.max(MIN_LOGO_PX, Math.floor(top - GAP_PX - margin));
  }
  const logo = rect(x, margin, columnWidth, logoHeight);
  const rowY = (row: number) => top + row * (buttonHeight + GAP_PX);
  const full = (row: number) => rect(x, rowY(row), columnWidth, buttonHeight);

  if (screen === 'title') {
    return {
      logo,
      buttons: { play: full(0), options: full(1), language: full(2) },
      volume: null,
      fontPx,
    };
  }

  // Options: the language, then − with the value and + on one row, the mute, the sides with touch, Back.
  const volume = rect(
    x + square + GAP_PX,
    rowY(1),
    columnWidth - 2 * (square + GAP_PX),
    buttonHeight,
  );
  return {
    logo,
    buttons: {
      language: full(0),
      volumeDown: rect(x, rowY(1), square, buttonHeight),
      volumeUp: rect(x + columnWidth - square, rowY(1), square, buttonHeight),
      mute: full(2),
      ...(sides && { sides: full(3) }),
      back: full(sides ? 4 : 3),
    },
    volume,
    fontPx,
  };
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
