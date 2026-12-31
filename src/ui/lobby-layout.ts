/**
 * The lobby on a phone held sideways (issue #212, the owner's point of 2026-12-31), pure: the two
 * columns `style.css` draws under `(max-height: 430px) and (min-width: 560px)` and their heights, so
 * a test can check that Start, the line and Leave stay in view with 1 to 4 players at every size.
 * The numbers mirror the stylesheet's; change both together.
 */

/** The media query's bounds. */
export const SIDE_MAX_HEIGHT = 430;
export const SIDE_MIN_WIDTH = 560;
/** Under this height the gaps, the heading, the rows, Start and the line get smaller. */
export const SIDE_COMPACT_MAX_HEIGHT = 300;

/** The page's padding (12 px) and the panel's (16 px), top and bottom. */
const PADDING_PX = 2 * 12 + 2 * 16;
/** The page's padding (12 px) and the panel's (18 px) at the sides, and the gap between the columns. */
const PADDING_X_PX = 2 * 12 + 2 * 18;
const COLUMN_GAP_PX = 18;
/** The panel's widest. */
const SIDE_PANEL_MAX_PX = 720;
/** The buttons' labels: 20 px of Barlow Condensed 800 italic, about 0.42 em a letter, 16 px padding. */
const LABEL_EM_PER_CHAR = 0.42;
const LABEL_PX = 20;
const BUTTON_PAD_PX = 16;
/** The link field's least useful width. */
export const MIN_LINK_PX = 64;

/** The width of a button whose label is `label`. */
export function buttonWidth(label: string): number {
  return Math.ceil([...label].length * LABEL_EM_PER_CHAR * LABEL_PX + 2 * BUTTON_PAD_PX);
}

/** Each column's width: two equal columns, whatever the labels (`minmax(0, 1fr)`). */
export function lobbyColumnWidth(width: number): number {
  const panel = Math.min(SIDE_PANEL_MAX_PX, width - 2 * 12);
  return Math.floor((panel - (PADDING_X_PX - 2 * 12) - COLUMN_GAP_PX) / 2);
}

const SIZES = {
  full: { gap: 8, heading: 35, row: 32, rowGap: 4, linePx: 22, start: 56 },
  compact: { gap: 4, heading: 28, row: 28, rowGap: 4, linePx: 19, start: 48 },
} as const;
/** The link row, the switch and the messages button: 48 px each. */
const BUTTON_PX = 48;
/** The room's state ("Private room"): one line of 18 px text. */
const STATE_PX = 22;

/** Whether the lobby takes two columns at this window size. */
export function lobbySideBySide(width: number, height: number): boolean {
  return height <= SIDE_MAX_HEIGHT && width >= SIDE_MIN_WIDTH;
}

export interface LobbySideInput {
  readonly height: number;
  /** Players in the room, 1 to 8. */
  readonly players: number;
  /** The host has the switch. */
  readonly host: boolean;
  /** Lines the room's line takes (0 while it has no text). */
  readonly lineLines: number;
}

/** The room available to each column and what each needs with every row whole. */
export function lobbySideHeights(input: LobbySideInput): {
  available: number;
  room: number;
  players: number;
} {
  const sizes = input.height <= SIDE_COMPACT_MAX_HEIGHT ? SIZES.compact : SIZES.full;
  const sum = (parts: readonly number[]) =>
    parts.reduce((a, b) => a + b, 0) + (parts.length - 1) * sizes.gap;
  const room = sum([
    sizes.heading,
    BUTTON_PX,
    STATE_PX,
    ...(input.host ? [BUTTON_PX] : []),
    BUTTON_PX,
  ]);
  const list = input.players * sizes.row + (input.players - 1) * sizes.rowGap;
  const players = sum([
    list,
    ...(input.lineLines > 0 ? [input.lineLines * sizes.linePx] : []),
    sizes.start,
  ]);
  return { available: input.height - PADDING_PX, room, players };
}

/** The eight quick messages; an item of the list is a 48 px button, 8 px apart. */
const QUICK_ITEMS = 8;
const QUICK_ITEM_PX = 48;
const QUICK_GAP_PX = 8;
/** The quick items' text: 15 px of Barlow Condensed 600, about 0.45 em a letter. */
const QUICK_TEXT_PX = 15;
const QUICK_EM_PER_CHAR = 0.45;
/** An item's padding (8 px each side), its number (one digit) and the 6 px gap after it. */
const QUICK_ITEM_FIXED_PX = 2 * 8 + 9 + 6;
/** Two lines of the item's 15 px text at a line height of 1.1. */
const QUICK_TWO_LINES_PX = 2 * QUICK_TEXT_PX * 1.1;

/**
 * A press on the list of messages that starts sooner than this after it opened does nothing in this
 * layout: the list opens where the room's column was, under the finger of a double tap.
 */
export const QUICK_OPEN_GUARD_MS = 300;

/** The list's columns: three under `SIDE_COMPACT_MAX_HEIGHT`, as `style.css` draws them. */
export function quickColumns(height: number): number {
  return height <= SIDE_COMPACT_MAX_HEIGHT ? 3 : 2;
}

/**
 * The room's column with the messages open (it holds only their button and the list): the room
 * available, what the button and the list need, and whether every message fits its item on at most
 * two lines with no word cut.
 */
export function lobbyQuickHeights(
  width: number,
  height: number,
  messages: readonly string[],
): { available: number; needed: number; fits: boolean } {
  const sizes = height <= SIDE_COMPACT_MAX_HEIGHT ? SIZES.compact : SIZES.full;
  const columns = quickColumns(height);
  const rows = Math.ceil(QUICK_ITEMS / columns);
  const needed = BUTTON_PX + sizes.gap + rows * QUICK_ITEM_PX + (rows - 1) * QUICK_GAP_PX;
  const item = (lobbyColumnWidth(width) - (columns - 1) * QUICK_GAP_PX) / columns;
  const textPx = item - QUICK_ITEM_FIXED_PX;
  const wordPx = (word: string) => [...word].length * QUICK_EM_PER_CHAR * QUICK_TEXT_PX;
  const fits = messages.every((message) => {
    const words = message.split(' ');
    if (words.some((word) => wordPx(word) > textPx)) return false;
    let lines = 1;
    let line = 0;
    for (const word of words) {
      const next = line === 0 ? wordPx(word) : line + wordPx(` ${word}`);
      if (next > textPx) {
        lines++;
        line = wordPx(word);
      } else line = next;
    }
    return lines * QUICK_TEXT_PX * 1.1 <= QUICK_TWO_LINES_PX;
  });
  return { available: height - PADDING_PX, needed, fits };
}

/** What moves the lobby's Start and Leave: the line taking room or not, and Start shown or not. */
export interface LobbyButtonsShape {
  lineShown: boolean;
  startShown: boolean;
}

/**
 * Whether Start and Leave moved between two frames of the lobby, so a press on them is ignored for
 * the lobby's guard: the line got or lost its text, or Start came or went (a guest's Rematch appears
 * where Leave was when a count starts, and goes when it is cancelled, spec 051 slice 2).
 */
export function lobbyButtonsMoved(before: LobbyButtonsShape, after: LobbyButtonsShape): boolean {
  return before.lineShown !== after.lineShown || before.startShown !== after.startShown;
}
