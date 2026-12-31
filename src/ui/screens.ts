/**
 * The menu's screen machine (data-model.md "Screen and MenuInput", research R1): pure, fed with plain
 * inputs by the DOM adapter and with the menu clock by the loop. One gesture does one thing: keys act
 * on a fresh `keydown` only, pointers act on the lift of a press that started on the same button of
 * the same screen, and every key held when a screen opens is ignored until it is released.
 */

/** `online` is Play together's screen (spec 013): its own DOM overlay, no canvas-drawn buttons. */
export type ScreenId =
  | 'first'
  | 'title'
  | 'options'
  | 'race'
  | 'result'
  | 'online'
  /** Over a paused race (spec 017): the pause screen, and the question before giving it up. */
  | 'pause'
  | 'giveUp'
  /** The list of achievements, from the title screen (spec 021). */
  | 'achievements'
  /** The choice of a car, from the title screen (spec 022). */
  | 'car';
export type ButtonId =
  | 'start'
  | 'play'
  | 'car'
  /** The race of the day (spec 043), and Share on its result. */
  | 'daily'
  | 'together'
  | 'achievements'
  | 'options'
  | 'language'
  | 'volumeDown'
  | 'volumeUp'
  | 'mute'
  | 'effects'
  /** Spec 040: the full-screen switch, or the way to the home screen. */
  | 'fullScreen'
  | 'sides'
  | 'previousCar'
  | 'nextCar'
  | 'back'
  | 'raceAgain'
  | 'share'
  /** "Invite a friend" on the results and the standings (spec 051 FR-001). */
  | 'invite'
  | 'rematch'
  | 'menu'
  | 'open'
  | 'resume'
  | 'giveUp';

export type MenuInput =
  | { kind: 'key'; phase: 'down' | 'up'; code: string; repeat: boolean }
  | {
      kind: 'pointer';
      phase: 'down' | 'move' | 'up' | 'cancel';
      pointerId: number;
      pointerType: 'mouse' | 'touch' | 'pen';
      /** The button under the pointer (hit-tested on the settled layout), or `null`. */
      button: ButtonId | null;
    }
  /** The menu clock now, in ms; it never changes the screen on its own. */
  | { kind: 'time'; ms: number }
  /** The page's first finger touch: the options screen gains the sides button (spec 006 FR-004). */
  | { kind: 'touch' }
  /** Whether the options screen shows the full-screen button (spec 040 FR-001: not on the home screen). */
  | { kind: 'fullScreen'; shown: boolean }
  /** The race on top has ended: the result screen opens (spec 007 FR-005). */
  /** `tap`: the arrest scene was skipped by a pointer press, so the result takes the tap guard (spec 028). */
  | { kind: 'raceEnded'; tap?: boolean }
  /** Spec 013: a room link at load or a join opens the online screen; Leave goes to the title. */
  | { kind: 'openOnline' }
  | { kind: 'leaveOnline' }
  /** The room's race starts (spec 049: at the press): the race comes on top (from the online or the result screen). */
  | { kind: 'onlineRace' }
  /** The race on top belongs to a room: its result has the standings' buttons. */
  | { kind: 'online'; on: boolean }
  /** The race on top is the race of the day: its result has Share (spec 043 FR-006). */
  | { kind: 'daily'; on: boolean }
  /**
   * Highlights a button of the screen on top; from the first screen it opens the title screen first,
   * as a room link opens the online screen (spec 043 FR-007: the `?daily=1` link).
   */
  | { kind: 'highlight'; button: ButtonId }
  /** The standings' Rematch is offered to this player, or no longer (spec 014 FR-007). */
  | { kind: 'rematch'; offered: boolean }
  /** The same for the standings' switch "Open to everyone" (spec 015 FR-001). */
  | { kind: 'open'; offered: boolean }
  /** Spec 017: the pause button was tapped, or the page was hidden; Esc and P come as keys. */
  | { kind: 'pause'; by: 'button' | 'hidden' };

export interface ScreenState {
  readonly screen: ScreenId;
  /** Ms of the menu clock when the screen opened. */
  readonly openedAt: number;
  readonly highlighted: ButtonId | null;
  readonly highlightedAt: number;
  /** The press under way; `acted` once its action has been given, so it is given only once. */
  readonly pressed: {
    readonly button: ButtonId;
    readonly at: number;
    readonly acted: boolean;
  } | null;
  readonly armed: {
    readonly pointerId: number;
    readonly button: ButtonId | null;
    readonly screen: ScreenId;
  } | null;
  /** Key codes down when the screen opened; their `keydown`s are ignored until their `keyup`. */
  readonly heldAtOpen: readonly string[];
  /** Key codes down now. */
  readonly down: readonly string[];
  /** The menu clock, ms. */
  readonly now: number;
  /** The touch controls are on (spec 006 FR-001). */
  readonly touch: boolean;
  /** The options screen shows the full-screen button (spec 040 FR-001). */
  readonly fullScreen: boolean;
  /** The page is in an online room (spec 013): the result screen is the standings'. */
  readonly online: boolean;
  /** The race on top is the race of the day (spec 043): its result has Share. */
  readonly daily: boolean;
  /** The standings offer Rematch (spec 014). */
  readonly rematch: boolean;
  /** The standings offer the room's switch (spec 015). */
  readonly open: boolean;
  /** The race on top may be paused now (`mayPause`); the caller keeps it true to the moment. */
  readonly racing: boolean;
  /** A paused race lies under this screen: the pause, the question, or Options opened from it. */
  readonly paused: boolean;
  /** This screen or the one before it is one of the pause's or opens from the title: see `TAP_GUARD_MS`. */
  readonly tapGuard: boolean;
}

export type MenuAction =
  | 'openTitle'
  | 'play'
  | 'daily'
  | 'together'
  | 'openOptions'
  | 'openAchievements'
  | 'openCar'
  | 'previousCar'
  | 'nextCar'
  | 'toggleLanguage'
  | 'volumeDown'
  | 'volumeUp'
  | 'toggleMute'
  | 'toggleEffects'
  | 'toggleFullScreen'
  | 'toggleSides'
  | 'back'
  | 'raceAgain'
  | 'share'
  | 'invite'
  | 'rematch'
  | 'menu'
  | 'open'
  | 'pause'
  | 'resume'
  | 'askGiveUp'
  | 'giveUp';

export type MenuCue = 'highlight' | 'press';

export interface ScreenStep {
  readonly state: ScreenState;
  readonly action: MenuAction | null;
  readonly cue: MenuCue | null;
}

/** A press gives its action this long after it starts, so its animation shows first. */
export const PRESS_ACTION_MS = 100;
/**
 * A race's result screen opens under the hands of a player who may still be driving: a press (key or
 * pointer) that starts sooner than this after it opened does nothing. Online since spec 014; on every
 * result since spec 051, whose Invite opens a share sheet and makes a room (the owner's point of
 * 2026-12-31 on issue 212).
 */
export const RESULT_GUARD_MS = 700;
/**
 * The second tap of a double tap lands on whatever has just appeared under the finger: on the
 * pause's screens, on those opened from the title, and on the one that follows them, a pointer press
 * that starts sooner than this after it opened does nothing (spec 017, plan D8; spec 022 FR-002).
 */
export const TAP_GUARD_MS = 400;
const FROM_TITLE: ReadonlySet<ScreenId> = new Set(['options', 'achievements', 'car']);

const BUTTONS: Readonly<Record<ScreenId, readonly ButtonId[]>> = {
  first: ['start'],
  title: ['play', 'car', 'daily', 'together', 'achievements', 'options', 'language'],
  options: ['language', 'volumeDown', 'volumeUp', 'mute', 'effects', 'fullScreen', 'back'],
  race: [],
  result: ['raceAgain', 'invite', 'menu'],
  online: [],
  pause: ['resume', 'options', 'giveUp'],
  giveUp: ['back', 'giveUp'],
  achievements: ['back'],
  car: ['previousCar', 'nextCar', 'back'],
};

/** The result of the race of the day (spec 043 FR-006). */
const RESULT_DAILY: readonly ButtonId[] = ['raceAgain', 'invite', 'share', 'menu'];

/**
 * An online race's result screen, with Rematch while it is offered (spec 014 FR-006) and the room's
 * switch for its host, last so that Rematch keeps the first highlight (spec 015 research R6).
 */
const RESULT_ONLINE: readonly ButtonId[] = ['menu', 'invite'];
const RESULT_REMATCH: readonly ButtonId[] = ['rematch', 'menu', 'invite'];
const RESULT_OPEN: readonly ButtonId[] = ['menu', 'invite', 'open'];
const RESULT_REMATCH_OPEN: readonly ButtonId[] = ['rematch', 'menu', 'invite', 'open'];

/** The options screen with the touch controls on: the sides button before Back. */
const OPTIONS_WITH_TOUCH: readonly ButtonId[] = [
  'language',
  'volumeDown',
  'volumeUp',
  'mute',
  'effects',
  'fullScreen',
  'sides',
  'back',
];

const ACTION_OF: Readonly<Record<ButtonId, MenuAction>> = {
  start: 'openTitle',
  play: 'play',
  car: 'openCar',
  daily: 'daily',
  together: 'together',
  achievements: 'openAchievements',
  options: 'openOptions',
  language: 'toggleLanguage',
  volumeDown: 'volumeDown',
  volumeUp: 'volumeUp',
  mute: 'toggleMute',
  effects: 'toggleEffects',
  fullScreen: 'toggleFullScreen',
  sides: 'toggleSides',
  previousCar: 'previousCar',
  nextCar: 'nextCar',
  back: 'back',
  raceAgain: 'raceAgain',
  share: 'share',
  invite: 'invite',
  rematch: 'rematch',
  menu: 'menu',
  open: 'open',
  resume: 'resume',
  giveUp: 'giveUp',
};

/** What a button does on `screen`: the pause's Give up only asks. */
const actionOf = (screen: ScreenId, button: ButtonId): MenuAction =>
  screen === 'pause' && button === 'giveUp' ? 'askGiveUp' : ACTION_OF[button];

/** The screen each screen-changing action opens (Rematch opens none: the race's start does). */
const OPENS: Partial<Record<MenuAction, ScreenId>> = {
  openTitle: 'title',
  play: 'race',
  daily: 'race',
  openOptions: 'options',
  openAchievements: 'achievements',
  openCar: 'car',
  back: 'title',
  raceAgain: 'race',
  menu: 'title',
  together: 'online',
  resume: 'race',
  askGiveUp: 'giveUp',
  giveUp: 'title',
};

/** The screen `action` opens now, if any: Back returns to the pause while a race is paused. */
const opensOf = (state: ScreenState, action: MenuAction): ScreenId | undefined =>
  action === 'back' && state.paused ? 'pause' : OPENS[action];

const PRESS_KEYS = new Set(['Enter', 'Space', 'NumpadEnter']);
const PREVIOUS_KEYS = new Set(['ArrowUp', 'ArrowLeft']);
const NEXT_KEYS = new Set(['ArrowDown', 'ArrowRight']);
const MODIFIER = /^(Shift|Control|Alt|Meta|OS)(Left|Right)?$/;
const COMMAND_KEY = /^(Control|Alt|Meta|OS)(Left|Right)?$/;

/** Esc, or P with no Ctrl, Alt or Cmd down: pauses a race and resumes it (spec 017 FR-001). */
const isPauseKey = (code: string, down: readonly string[]): boolean =>
  code === 'Escape' || (code === 'KeyP' && !down.some((held) => COMMAND_KEY.test(held)));

/**
 * The buttons of a screen in highlight order; the first screen's whole area is the Start button.
 * The options screen has the sides button only with the touch controls on, and the full-screen
 * button only with `fullScreen` (spec 040), after the effects.
 */
export function buttonsOf(
  screen: ScreenId,
  touch = false,
  online = false,
  rematch = false,
  open = false,
  fullScreen = false,
  daily = false,
): readonly ButtonId[] {
  if (online && screen === 'result') {
    if (open) return rematch ? RESULT_REMATCH_OPEN : RESULT_OPEN;
    return rematch ? RESULT_REMATCH : RESULT_ONLINE;
  }
  if (daily && screen === 'result') return RESULT_DAILY;
  if (screen !== 'options') return BUTTONS[screen];
  const all = touch ? OPTIONS_WITH_TOUCH : BUTTONS.options;
  return fullScreen ? all : all.filter((id) => id !== 'fullScreen');
}

/** The state at load: the first screen on top at menu clock `now`. */
export function createScreenState(now = 0): ScreenState {
  return {
    screen: 'first',
    openedAt: now,
    highlighted: null,
    highlightedAt: now,
    pressed: null,
    armed: null,
    heldAtOpen: [],
    down: [],
    now,
    touch: false,
    fullScreen: false,
    online: false,
    daily: false,
    rematch: false,
    open: false,
    racing: false,
    paused: false,
    tapGuard: false,
  };
}

const shownButtons = (state: ScreenState): readonly ButtonId[] =>
  buttonsOf(
    state.screen,
    state.touch,
    state.online,
    state.rematch,
    state.open,
    state.fullScreen,
    state.daily,
  );

/** Too soon after a race's result screen opened for a press to be meant for it. */
const isGuarded = (state: ScreenState): boolean =>
  state.screen === 'result' && state.now - state.openedAt < RESULT_GUARD_MS;

/** Too soon after one of the guarded screens changed for a tap to be meant for what is there now. */
const isTapGuarded = (state: ScreenState): boolean =>
  state.tapGuard && state.now - state.openedAt < TAP_GUARD_MS;

const NOTHING = (state: ScreenState): ScreenStep => ({ state, action: null, cue: null });

export function reduceScreen(state: ScreenState, input: MenuInput): ScreenStep {
  if (input.kind === 'time') return onTime(state, input.ms);
  if (input.kind === 'key') return onKey(state, input);
  if (input.kind === 'touch') return NOTHING(state.touch ? state : { ...state, touch: true });
  if (input.kind === 'fullScreen') return NOTHING(fullScreenShown(state, input.shown));
  if (input.kind === 'raceEnded') {
    // Keys held now are ignored on the result screen until released, as on every screen that opens.
    // A room's race also ends for a page that waits on its result or in the lobby (spec 014).
    const waiting = state.online && (state.screen === 'result' || state.screen === 'online');
    if (state.screen !== 'race' && !waiting) return NOTHING(state);
    const opened = open(state, 'result');
    // A press meant for the race never lands on the result (`RESULT_GUARD_MS`, which also covers
    // spec 043's Share); a tap that skipped the arrest scene keeps the tap guard (spec 028).
    return NOTHING(input.tap === true ? { ...opened, tapGuard: true } : opened);
  }
  if (input.kind === 'rematch' || input.kind === 'open')
    return NOTHING(offer(state, input.kind, input.offered));
  if (input.kind === 'online') return NOTHING({ ...state, online: input.on });
  if (input.kind === 'daily') return NOTHING({ ...state, daily: input.on });
  if (input.kind === 'highlight') {
    const on = state.screen === 'first' ? open(state, 'title') : state;
    if (!shownButtons(on).includes(input.button)) return NOTHING(on);
    return NOTHING({ ...on, highlighted: input.button, highlightedAt: state.now });
  }
  if (input.kind === 'openOnline') {
    return NOTHING(open({ ...state, online: true }, 'online'));
  }
  if (input.kind === 'leaveOnline') {
    // Also from a room's race: the Menu and Esc of a player who watches it (spec 014 FR-003).
    const inRoom = state.screen === 'online' || (state.screen === 'race' && state.online);
    return NOTHING(inRoom ? open({ ...state, online: false }, 'title') : state);
  }
  if (input.kind === 'onlineRace') {
    return NOTHING(
      state.screen === 'online' || state.screen === 'result' ? open(state, 'race') : state,
    );
  }
  if (input.kind === 'pause') {
    if (!state.racing || (input.by === 'button' && isTapGuarded(state))) return NOTHING(state);
    return { state: open(state, 'pause'), action: 'pause', cue: null };
  }
  // The layout keeps Rematch's place while it is not offered: nothing is there then.
  const gone =
    (input.button === 'rematch' || input.button === 'open') &&
    !shownButtons(state).includes(input.button);
  const early = input.phase === 'down' && (isGuarded(state) || isTapGuarded(state));
  return onPointer(state, gone || early ? { ...input, button: null } : input);
}

/** The full-screen button comes or goes: a highlight, a press or a finger on it does not outlive it. */
function fullScreenShown(state: ScreenState, shown: boolean): ScreenState {
  if (state.fullScreen === shown) return state;
  const next = { ...state, fullScreen: shown };
  if (shown) return next;
  return {
    ...next,
    highlighted: state.highlighted === 'fullScreen' ? 'back' : state.highlighted,
    pressed: state.pressed?.button === 'fullScreen' ? null : state.pressed,
    armed: state.armed?.button === 'fullScreen' ? null : state.armed,
  };
}

/** Rematch or the switch comes or goes: a highlight, a press or a finger on it does not outlive it. */
function offer(state: ScreenState, button: 'rematch' | 'open', offered: boolean): ScreenState {
  if (state[button] === offered) return state;
  const next = { ...state, [button]: offered };
  if (offered || state.screen !== 'result') return next;
  return {
    ...next,
    highlighted: state.highlighted === button ? 'menu' : state.highlighted,
    pressed: state.pressed?.button === button ? null : state.pressed,
    armed: state.armed?.button === button ? null : state.armed,
  };
}

/** Opens `screen` with its first button highlighted (Next on the car screen), remembering the keys held now. */
function open(state: ScreenState, screen: ScreenId): ScreenState {
  const paused =
    screen === 'pause' || screen === 'giveUp' || (screen === 'options' && state.paused);
  return {
    ...state,
    screen,
    paused,
    tapGuard: paused || state.paused || FROM_TITLE.has(screen) || FROM_TITLE.has(state.screen),
    openedAt: state.now,
    highlighted: screen === 'car' ? 'nextCar' : (shownButtons({ ...state, screen })[0] ?? null),
    highlightedAt: state.now,
    pressed: null,
    armed: null,
    heldAtOpen: [...state.down],
  };
}

function onTime(state: ScreenState, ms: number): ScreenStep {
  const now = Math.max(state.now, ms);
  const next = { ...state, now };
  const pressed = next.pressed;
  if (pressed === null || pressed.acted || now - pressed.at < PRESS_ACTION_MS) return NOTHING(next);
  const action = actionOf(next.screen, pressed.button);
  const opens = opensOf(next, action);
  const acted = { ...next, pressed: { ...pressed, acted: true } };
  return { state: opens === undefined ? acted : open(acted, opens), action, cue: null };
}

/**
 * Starts a press of `button`. A press still waiting for its action is not lost: when its button
 * keeps the screen (language, volume, mute) its action is given now and the new press starts, so
 * no animation makes the player wait to press again (FR-003); when it changes the screen the new
 * press is dropped, since its screen is about to go. The button takes the highlight, unless
 * `highlighted` says who has it: the car screen's arrows move none.
 */
function press(state: ScreenState, button: ButtonId, highlighted = button): ScreenStep {
  const pending = state.pressed;
  let flushed: MenuAction | null = null;
  if (pending !== null && !pending.acted) {
    flushed = actionOf(state.screen, pending.button);
    if (opensOf(state, flushed) !== undefined) return NOTHING(state);
  }
  return {
    state: {
      ...state,
      highlighted,
      highlightedAt: state.highlighted === highlighted ? state.highlightedAt : state.now,
      pressed: { button, at: state.now, acted: false },
    },
    action: flushed,
    cue: 'press',
  };
}

function highlight(state: ScreenState, button: ButtonId): ScreenStep {
  if (state.highlighted === button) return NOTHING(state);
  return {
    state: { ...state, highlighted: button, highlightedAt: state.now },
    action: null,
    cue: 'highlight',
  };
}

function onKey(state: ScreenState, input: Extract<MenuInput, { kind: 'key' }>): ScreenStep {
  const { code } = input;
  if (input.phase === 'up') {
    return NOTHING({
      ...state,
      down: state.down.filter((held) => held !== code),
      heldAtOpen: state.heldAtOpen.filter((held) => held !== code),
    });
  }
  const fresh = !input.repeat && !state.heldAtOpen.includes(code) && !state.down.includes(code);
  const tracked = state.down.includes(code) ? state : { ...state, down: [...state.down, code] };
  if (!fresh) return NOTHING(tracked);

  switch (tracked.screen) {
    case 'race':
      if (!tracked.racing || !isPauseKey(code, tracked.down)) return NOTHING(tracked);
      return { state: open(tracked, 'pause'), action: 'pause', cue: null };
    case 'online':
      return NOTHING(tracked);
    case 'first': {
      if (code === 'Escape' || MODIFIER.test(code)) return NOTHING(tracked);
      return { state: open(tracked, 'title'), action: 'openTitle', cue: null };
    }
    case 'title':
    case 'options':
    case 'result':
    case 'pause':
    case 'giveUp':
    case 'achievements':
    case 'car': {
      if (isGuarded(tracked) && (code === 'Escape' || PRESS_KEYS.has(code)))
        return NOTHING(tracked);
      const waiting = tracked.pressed !== null && !tracked.pressed.acted;
      if (tracked.screen === 'pause' && isPauseKey(code, tracked.down)) {
        // A press still waiting is about to change the screen: it stands.
        if (waiting) return NOTHING(tracked);
        return { state: open(tracked, 'race'), action: 'resume', cue: null };
      }
      if (code === 'Escape') {
        // On the result screen Esc presses Menu (spec 007 FR-005).
        if (tracked.screen === 'result') return press(tracked, 'menu');
        if (tracked.screen === 'title') return NOTHING(tracked);
        // With a press still waiting, Esc presses Back, so the waiting action is not lost.
        if (waiting) return press(tracked, 'back');
        const opens = opensOf(tracked, 'back') ?? 'title';
        return { state: open(tracked, opens), action: 'back', cue: null };
      }
      if (PRESS_KEYS.has(code)) {
        // Space is the nitro in a race (spec 033): on the result it would press Race again unseen.
        if (tracked.screen === 'result' && code === 'Space') return NOTHING(tracked);
        return tracked.highlighted === null
          ? NOTHING(tracked)
          : press(tracked, tracked.highlighted);
      }
      if (tracked.screen === 'car' && (code === 'ArrowLeft' || code === 'ArrowRight')) {
        const step = code === 'ArrowLeft' ? 'previousCar' : 'nextCar';
        return press(tracked, step, tracked.highlighted ?? step);
      }
      const shift = tracked.down.includes('ShiftLeft') || tracked.down.includes('ShiftRight');
      const previous = PREVIOUS_KEYS.has(code) || (code === 'Tab' && shift);
      const next = NEXT_KEYS.has(code) || (code === 'Tab' && !shift);
      if (!previous && !next) return NOTHING(tracked);
      const buttons = shownButtons(tracked);
      const at = tracked.highlighted === null ? -1 : buttons.indexOf(tracked.highlighted);
      const index =
        at < 0
          ? previous
            ? buttons.length - 1
            : 0
          : (at + (previous ? buttons.length - 1 : 1)) % buttons.length;
      return highlight(tracked, buttons[index] as ButtonId);
    }
  }
}

function onPointer(state: ScreenState, input: Extract<MenuInput, { kind: 'pointer' }>): ScreenStep {
  if (state.screen === 'race' || state.screen === 'online') return NOTHING(state);
  const armed = state.armed;
  const mine = armed !== null && armed.pointerId === input.pointerId;

  if (state.screen === 'first') {
    // The whole first screen is the Start button's press area, so a press there never slides off.
    switch (input.phase) {
      case 'down':
        return NOTHING({
          ...state,
          armed: { pointerId: input.pointerId, button: input.button, screen: 'first' },
        });
      case 'up':
        if (mine && armed.screen === 'first') {
          return { state: open(state, 'title'), action: 'openTitle', cue: null };
        }
        return NOTHING(mine ? { ...state, armed: null } : state);
      case 'cancel':
        return NOTHING(mine ? { ...state, armed: null } : state);
      case 'move':
        return NOTHING(state);
    }
  }

  switch (input.phase) {
    case 'down': {
      // Empty space clears only this pointer's arm: a second finger must not cancel the first's.
      if (input.button === null) return NOTHING(mine ? { ...state, armed: null } : state);
      const arm = { pointerId: input.pointerId, button: input.button, screen: state.screen };
      return highlight({ ...state, armed: arm }, input.button);
    }
    case 'move': {
      let next = state;
      if (mine && input.button !== armed.button) next = { ...next, armed: null };
      if (input.pointerType === 'mouse' && input.button !== null)
        return highlight(next, input.button);
      return NOTHING(next);
    }
    case 'up': {
      if (!mine) return NOTHING(state);
      const cleared = { ...state, armed: null };
      if (armed.screen !== state.screen || armed.button === null || input.button !== armed.button) {
        return NOTHING(cleared);
      }
      return press(cleared, armed.button);
    }
    case 'cancel':
      return NOTHING(mine ? { ...state, armed: null } : state);
  }
}
