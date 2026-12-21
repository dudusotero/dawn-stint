/**
 * The menu during an online race (spec 023; plan D1 to D3): open over a race that goes on for
 * everyone, never a pause. Pure: `main.ts` feeds it the window's fresh keys, the Menu buttons and the
 * panel's presses, and does what the action says. It lives beside the race, never in its state.
 */

export type RaceMenuView = 'menu' | 'question';
export type RaceMenuButton =
  'continue' | 'volumeDown' | 'volumeUp' | 'mute' | 'language' | 'leave' | 'back' | 'confirm';

export interface RaceMenuState {
  /** Null while the menu is closed. */
  readonly view: RaceMenuView | null;
  readonly highlighted: RaceMenuButton | null;
}

export type RaceMenuAction = 'volumeDown' | 'volumeUp' | 'toggleMute' | 'toggleLanguage' | 'leave';

export type RaceMenuInput =
  /** A fresh `keydown` (never a repeat); `command` is Ctrl, Alt or Cmd held. */
  | { kind: 'key'; code: string; shift: boolean; command: boolean }
  /** The touch Menu button or the watching view's Menu button. */
  | { kind: 'toggle' }
  /** A press of one of the panel's buttons by pointer. */
  | { kind: 'press'; button: RaceMenuButton }
  /** The own elimination, the standings, a new race or leaving the room. */
  | { kind: 'close' };

export interface RaceMenuStep {
  readonly state: RaceMenuState;
  readonly action: RaceMenuAction | null;
  /** The key was the menu's: the page keeps the browser from acting on it too. */
  readonly used: boolean;
}

export const MENU_CLOSED: RaceMenuState = Object.freeze({ view: null, highlighted: null });

/** Each view's buttons in Tab order. */
export const RACE_MENU_BUTTONS: Readonly<Record<RaceMenuView, readonly RaceMenuButton[]>> = {
  menu: ['continue', 'volumeDown', 'volumeUp', 'mute', 'language', 'leave'],
  question: ['back', 'confirm'],
};

const SETTING: Partial<Record<RaceMenuButton, RaceMenuAction>> = {
  volumeDown: 'volumeDown',
  volumeUp: 'volumeUp',
  mute: 'toggleMute',
  language: 'toggleLanguage',
};

const PRESS_KEYS = new Set(['Enter', 'NumpadEnter', 'Space']);

const step = (state: RaceMenuState, action: RaceMenuAction | null = null, used = true) => ({
  state,
  action,
  used,
});

/** Esc, or P with no Ctrl, Alt or Cmd: opens and closes the menu, as on the race screen. */
export const isMenuKey = (code: string, command: boolean): boolean =>
  code === 'Escape' || (code === 'KeyP' && !command);

/** What `button` does; `byKey` says whether the next view gets a highlight. */
function press(state: RaceMenuState, button: RaceMenuButton, byKey: boolean): RaceMenuStep {
  switch (button) {
    case 'continue':
      return step(MENU_CLOSED);
    case 'leave':
      return step({ view: 'question', highlighted: byKey ? 'back' : null });
    case 'back':
      return step({ view: 'menu', highlighted: byKey ? 'leave' : null });
    case 'confirm':
      return step(MENU_CLOSED, 'leave');
    default:
      return step(state, SETTING[button] ?? null);
  }
}

export function reduceRaceMenu(state: RaceMenuState, input: RaceMenuInput): RaceMenuStep {
  switch (input.kind) {
    case 'close':
      return step(MENU_CLOSED, null, false);
    case 'toggle':
      return step(state.view === null ? { view: 'menu', highlighted: null } : MENU_CLOSED);
    case 'press': {
      if (state.view === null || !RACE_MENU_BUTTONS[state.view].includes(input.button))
        return step(state, null, false);
      return press(state, input.button, false);
    }
    case 'key': {
      const { code, shift, command } = input;
      if (isMenuKey(code, command)) {
        return step(state.view === null ? { view: 'menu', highlighted: 'continue' } : MENU_CLOSED);
      }
      if (state.view === null) return step(state, null, false);
      if (PRESS_KEYS.has(code)) {
        return state.highlighted === null ? step(state) : press(state, state.highlighted, true);
      }
      if (code !== 'Tab') return step(state, null, false);
      const buttons = RACE_MENU_BUTTONS[state.view];
      const at = state.highlighted === null ? -1 : buttons.indexOf(state.highlighted);
      const index =
        at < 0
          ? shift
            ? buttons.length - 1
            : 0
          : (at + (shift ? buttons.length - 1 : 1)) % buttons.length;
      return step({ ...state, highlighted: buttons[index] ?? null });
    }
  }
}
