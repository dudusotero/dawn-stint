/**
 * The join view a room's link opens on (spec 051 FR-004; research R9), as plain data: the code, the
 * nickname in the field and where it came from. Join holds the focus when the view opens, the field
 * none, so no phone raises its keyboard over the button. Nothing is saved here: the nickname is
 * saved when the room seats the player.
 */
import { drawFunny } from '../net/funny';
import { isValidNickname, normalizeNickname } from '../net/nickname';
import type { Language } from './text';

export type NicknameSource = 'saved' | 'funny' | 'typed';

export interface JoinState {
  readonly code: string;
  readonly nickname: string;
  readonly source: NicknameSource;
  /** One more at each draw, so the field takes the drawn nickname. */
  readonly draws: number;
}

/** The control that has the focus when the view opens. */
export const JOIN_FOCUS = 'join';

/** The view for `code`: the saved nickname, else a funny one of `language`'s list. */
export function openJoin(
  code: string,
  saved: string,
  language: Language,
  random: () => number,
): JoinState {
  return saved !== ''
    ? { code, nickname: saved, source: 'saved', draws: 0 }
    : { code, nickname: drawFunny(language, '', random), source: 'funny', draws: 0 };
}

/** The draw button: another funny nickname, never the one shown. */
export function drawAgain(state: JoinState, language: Language, random: () => number): JoinState {
  return {
    ...state,
    nickname: drawFunny(language, state.nickname, random),
    source: 'funny',
    draws: state.draws + 1,
  };
}

/** The player typed `raw` in the field. */
export function typedIn(state: JoinState, raw: string): JoinState {
  return { ...state, nickname: raw, source: 'typed' };
}

/** Whether Join is enabled: the field holds a valid nickname. */
export function canJoin(state: JoinState): boolean {
  return isValidNickname(normalizeNickname(state.nickname));
}

/**
 * The join view's heights in px, as `style.css` lays it out (measured on the build): the panel's
 * padding, each row and the gap between rows. Below `JOIN_COMPACT_BELOW` px of window height (a
 * phone held sideways) the gaps and the heading shrink and the field's label is for screen readers
 * only, so the view fits whole, the hint of a wrong nickname included (SC-004). Change both together.
 */
export const JOIN_SIZES = {
  full: { padding: 32, heading: 35, label: 22, row: 48, hint: 18, join: 56, back: 48, gap: 10 },
  compact: { padding: 32, heading: 28, label: 0, row: 48, hint: 18, join: 56, back: 48, gap: 4 },
} as const;
/** `@media (max-height: 340px)` in `style.css`. */
export const JOIN_COMPACT_BELOW = 340;

/** The join view's panel height at a window `height` px high, with or without the hint shown. */
export function joinViewHeight(height: number, hint: boolean): number {
  const sizes = height <= JOIN_COMPACT_BELOW ? JOIN_SIZES.compact : JOIN_SIZES.full;
  const rows = [
    sizes.heading,
    sizes.label,
    sizes.row,
    hint ? sizes.hint : 0,
    sizes.join,
    sizes.back,
  ];
  const shown = rows.filter((px) => px > 0);
  return sizes.padding + shown.reduce((a, b) => a + b, 0) + (shown.length - 1) * sizes.gap;
}
