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
