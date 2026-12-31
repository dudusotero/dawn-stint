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
