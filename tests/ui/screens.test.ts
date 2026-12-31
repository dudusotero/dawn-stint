import { describe, expect, it } from 'vitest';
import {
  RESULT_GUARD_MS,
  PRESS_ACTION_MS,
  buttonsOf,
  createScreenState,
  reduceScreen,
  type ButtonId,
  type MenuAction,
  type MenuInput,
  type ScreenId,
  type ScreenState,
  type ScreenStep,
} from '../../src/ui/screens';

const keyDown = (code: string, repeat = false): MenuInput => ({
  kind: 'key',
  phase: 'down',
  code,
  repeat,
});
const keyUp = (code: string): MenuInput => ({ kind: 'key', phase: 'up', code, repeat: false });
const pointer = (
  phase: 'down' | 'move' | 'up' | 'cancel',
  button: ButtonId | null,
  pointerType: 'mouse' | 'touch' | 'pen' = 'mouse',
  pointerId = 1,
): MenuInput => ({ kind: 'pointer', phase, pointerId, pointerType, button });
const time = (ms: number): MenuInput => ({ kind: 'time', ms });

/** Feeds inputs in order; returns the last step and every action given on the way. */
function run(state: ScreenState, inputs: readonly MenuInput[]) {
  let step: ScreenStep = { state, action: null, cue: null };
  const actions: MenuAction[] = [];
  for (const input of inputs) {
    step = reduceScreen(step.state, input);
    if (step.action !== null) actions.push(step.action);
  }
  return { step, state: step.state, actions };
}

/** The title screen opened by Enter, with Enter released and the open animation time passed. */
function titleScreen(): ScreenState {
  return run(createScreenState(), [keyDown('Enter'), keyUp('Enter'), time(1000)]).state;
}

/** The screen of the title's button `downs` places after Play, opened by Enter. */
function fromTitle(downs: number): ScreenState {
  const moves = Array.from({ length: downs }, () => [keyDown('ArrowDown'), keyUp('ArrowDown')]);
  return run(titleScreen(), [
    ...moves.flat(),
    keyDown('Enter'),
    keyUp('Enter'),
    time(2000),
    time(2500),
  ]).state;
}

// Play, Car, Race of the day, Play together, Achievements, Options (specs 013, 021, 022 and 043
// added the four in the middle).
const carScreen = (): ScreenState => fromTitle(1);
const achievementsScreen = (): ScreenState => fromTitle(4);
const optionsScreen = (): ScreenState => fromTitle(5);

describe('the first screen (SC-001)', () => {
  it('never changes on time alone', () => {
    const { state, actions } = run(
      createScreenState(),
      Array.from({ length: 50 }, (_, i) => time(i * 100)),
    );
    expect(state.screen).toBe('first');
    expect(actions).toEqual([]);
  });

  it('opens the title on a key, with Play highlighted', () => {
    const step = reduceScreen(createScreenState(), keyDown('KeyA'));
    expect(step.action).toBe('openTitle');
    expect(step.state.screen).toBe('title');
    expect(step.state.highlighted).toBe('play');
  });

  it('ignores Escape and a lone modifier', () => {
    for (const code of ['Escape', 'ShiftLeft', 'ControlRight', 'AltLeft', 'MetaLeft', 'OSRight']) {
      const step = reduceScreen(createScreenState(), keyDown(code));
      expect(step.action, code).toBeNull();
      expect(step.state.screen, code).toBe('first');
    }
  });

  it('opens the title on a pointer lift after a down, not on the down', () => {
    const down = reduceScreen(createScreenState(), pointer('down', 'start'));
    expect(down.state.screen).toBe('first');
    const up = reduceScreen(down.state, pointer('up', 'start'));
    expect(up.action).toBe('openTitle');
    expect(up.state.screen).toBe('title');
  });

  it('does not open on a lift with no down before it', () => {
    const step = reduceScreen(createScreenState(), pointer('up', 'start'));
    expect(step.state.screen).toBe('first');
  });
});

describe('leak (a): the Enter that opened the title', () => {
  it('its repeats and its keyup never press Play; a fresh Enter does', () => {
    const opened = run(createScreenState(), [keyDown('Enter')]);
    expect(opened.state.screen).toBe('title');
    const held = run(opened.state, [
      keyDown('Enter', true),
      keyDown('Enter', false),
      keyDown('Enter', true),
      time(500),
      keyUp('Enter'),
      time(1000),
    ]);
    expect(held.actions).toEqual([]);
    expect(held.state.pressed).toBeNull();
    expect(held.state.screen).toBe('title');

    const fresh = run(held.state, [keyDown('Enter')]);
    expect(fresh.step.cue).toBe('press');
    expect(fresh.state.pressed?.button).toBe('play');
    const acted = run(fresh.state, [time(1000 + PRESS_ACTION_MS)]);
    expect(acted.actions).toEqual(['play']);
  });

  it('ignores a repeat without the flag of a key held at open', () => {
    // Some browsers and remote desktops send repeats without the flag, with no keyup in between.
    const opened = run(createScreenState(), [keyDown('Space')]);
    const held = run(opened.state, [keyDown('Space'), time(500)]);
    expect(held.state.pressed).toBeNull();
    expect(held.actions).toEqual([]);
  });
});

describe('leak (b): the tap that opened the title', () => {
  it('a pointerup at Play with no arm does nothing', () => {
    const tapped = run(createScreenState(), [
      pointer('down', 'start', 'touch', 7),
      pointer('up', 'start', 'touch', 7),
    ]);
    expect(tapped.state.screen).toBe('title');
    // What a late click or a second lift could bring: a lift over Play that no down armed.
    const late = run(tapped.state, [pointer('up', 'play', 'touch', 7), time(1000)]);
    expect(late.actions).toEqual([]);
    expect(late.state.pressed).toBeNull();
    expect(late.state.screen).toBe('title');
  });
});

describe('leak (c): a mouse down on the first screen and up over Play', () => {
  it('opens the title only; Play needs its own down and up', () => {
    const opened = run(createScreenState(), [
      pointer('down', null),
      pointer('up', 'play'),
      time(1000),
    ]);
    expect(opened.actions).toEqual(['openTitle']);
    expect(opened.state.screen).toBe('title');
    expect(opened.state.pressed).toBeNull();

    const pressed = run(opened.state, [pointer('down', 'play'), pointer('up', 'play'), time(2000)]);
    expect(pressed.actions).toEqual(['play']);
  });
});

describe('pointer presses on the menu', () => {
  it('slide off cancels', () => {
    const { state, actions } = run(titleScreen(), [
      pointer('down', 'play'),
      pointer('move', null),
      pointer('move', 'play'),
      pointer('up', 'play'),
      time(5000),
    ]);
    expect(actions).toEqual([]);
    expect(state.pressed).toBeNull();
  });

  it('a lift over another button presses nothing', () => {
    const { actions } = run(titleScreen(), [
      pointer('down', 'play'),
      pointer('up', 'options'),
      time(5000),
    ]);
    expect(actions).toEqual([]);
  });

  it('a cancelled pointer presses nothing', () => {
    const { actions } = run(titleScreen(), [
      pointer('down', 'play', 'touch'),
      pointer('cancel', 'play', 'touch'),
      pointer('up', 'play', 'touch'),
      time(5000),
    ]);
    expect(actions).toEqual([]);
  });

  it('a mouse over a button highlights it; a touch move does not', () => {
    const over = reduceScreen(titleScreen(), pointer('move', 'options'));
    expect(over.state.highlighted).toBe('options');
    expect(over.cue).toBe('highlight');
    expect(reduceScreen(over.state, pointer('move', 'options')).cue).toBeNull();
    const touch = reduceScreen(titleScreen(), pointer('move', 'options', 'touch'));
    expect(touch.state.highlighted).toBe('play');
  });
});

describe('the highlight on the menu screens', () => {
  const cases: [ScreenId, () => ScreenState][] = [
    ['title', titleScreen],
    ['options', optionsScreen],
  ];
  for (const [screen, make] of cases) {
    it(`moves and wraps with the arrows, Tab and Shift+Tab on ${screen}`, () => {
      const buttons = buttonsOf(screen);
      const start = make();
      expect(start.screen).toBe(screen);
      expect(start.highlighted).toBe(buttons[0]);
      const last = buttons[buttons.length - 1];

      for (const code of ['ArrowDown', 'ArrowRight', 'Tab']) {
        let state = start;
        for (let i = 1; i <= buttons.length; i += 1) {
          const step = reduceScreen(state, keyDown(code));
          expect(step.cue, code).toBe('highlight');
          expect(step.state.highlighted, code).toBe(buttons[i % buttons.length]);
          state = reduceScreen(step.state, keyUp(code)).state;
        }
      }
      for (const code of ['ArrowUp', 'ArrowLeft']) {
        const step = reduceScreen(start, keyDown(code));
        expect(step.cue, code).toBe('highlight');
        expect(step.state.highlighted, code).toBe(last);
      }
      const shiftTab = run(start, [keyDown('ShiftLeft'), keyDown('Tab')]);
      expect(shiftTab.step.cue).toBe('highlight');
      expect(shiftTab.state.highlighted).toBe(last);
    });

    it(`gives every button's action ${PRESS_ACTION_MS} ms after its press on ${screen}`, () => {
      const buttons = buttonsOf(screen);
      for (let i = 0; i < buttons.length; i += 1) {
        let state = make();
        for (let j = 0; j < i; j += 1) {
          state = run(state, [keyDown('ArrowDown'), keyUp('ArrowDown')]).state;
        }
        const button = buttons[i] as ButtonId;
        const pressed = reduceScreen(state, keyDown('Enter'));
        expect(pressed.cue).toBe('press');
        expect(pressed.action).toBeNull();
        const early = reduceScreen(pressed.state, time(state.now + PRESS_ACTION_MS - 1));
        expect(early.action).toBeNull();
        const due = reduceScreen(early.state, time(state.now + PRESS_ACTION_MS));
        const expected: Record<ButtonId, MenuAction> = {
          start: 'openTitle',
          play: 'play',
          car: 'openCar',
          daily: 'daily',
          together: 'together',
          achievements: 'openAchievements',
          options: 'openOptions',
          fullScreen: 'toggleFullScreen',
          language: 'toggleLanguage',
          volumeDown: 'volumeDown',
          volumeUp: 'volumeUp',
          mute: 'toggleMute',
          effects: 'toggleEffects',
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
        expect(due.action, button).toBe(expected[button]);
        expect(reduceScreen(due.state, time(state.now + 1000)).action, button).toBeNull();
      }
    });
  }

  it('opens and leaves the options screen', () => {
    const options = optionsScreen();
    expect(options.screen).toBe('options');
    const back = run(options, [keyDown('Escape')]);
    expect(back.actions).toEqual(['back']);
    expect(back.state.screen).toBe('title');
  });

  it('Escape does nothing on the title screen', () => {
    const step = reduceScreen(titleScreen(), keyDown('Escape'));
    expect(step.action).toBeNull();
    expect(step.state.screen).toBe('title');
  });
});

describe('PR #31 review notes', () => {
  it('a press within 100 ms of a pending press that keeps the screen gives both actions', () => {
    // Options screen: language is highlighted first; press it twice 50 ms apart, then Esc.
    const options = optionsScreen();
    const t = options.now;
    const twice = run(options, [
      keyDown('Enter'),
      keyUp('Enter'),
      time(t + 50),
      keyDown('Enter'),
      keyUp('Enter'),
      time(t + 1000),
    ]);
    expect(twice.actions).toEqual(['toggleLanguage', 'toggleLanguage']);
    const thenEsc = run(options, [
      keyDown('Enter'),
      time(t + 50),
      keyDown('Escape'),
      time(t + 1000),
    ]);
    expect(thenEsc.actions).toEqual(['toggleLanguage', 'back']);
    expect(thenEsc.state.screen).toBe('title');
    // A pending press that changes the screen still drops a second press.
    const title = titleScreen();
    const play = run(title, [
      keyDown('Enter'),
      pointer('down', 'options'),
      pointer('up', 'options'),
      time(title.now + 1000),
    ]);
    expect(play.actions).toEqual(['play']);
  });

  it("a second pointer down on empty space keeps the first pointer's arm", () => {
    const { actions } = run(titleScreen(), [
      pointer('down', 'options', 'touch', 1),
      pointer('down', null, 'touch', 2),
      pointer('up', null, 'touch', 2),
      pointer('up', 'options', 'touch', 1),
      time(5000),
    ]);
    expect(actions).toEqual(['openOptions']);
  });
});

describe('the race screen', () => {
  it('ignores every input', () => {
    const race = run(titleScreen(), [keyDown('Enter'), keyUp('Enter'), time(5000)]).state;
    expect(race.screen).toBe('race');
    const { state, actions } = run(race, [
      keyDown('Escape'),
      keyDown('Enter'),
      keyDown('ArrowDown'),
      pointer('down', 'play'),
      pointer('up', 'play'),
      time(9000),
    ]);
    expect(actions).toEqual([]);
    expect(state.screen).toBe('race');
    expect(state.highlighted).toBeNull();
    expect(state.pressed).toBeNull();
  });
});

describe('the sides button (spec 006 FR-004)', () => {
  it('is on the options screen only once the touch controls are on, before Back', () => {
    expect(buttonsOf('options')).not.toContain('sides');
    expect(buttonsOf('options', true)).toEqual([
      'language',
      'volumeDown',
      'volumeUp',
      'mute',
      'effects',
      'sides',
      'back',
    ]);
    expect(buttonsOf('title', true)).toEqual(buttonsOf('title'));
  });

  it('gives toggleSides when tapped, keeping the options screen', () => {
    const options = run(optionsScreen(), [{ kind: 'touch' }]).state;
    expect(options.touch).toBe(true);
    const { state, actions } = run(options, [
      pointer('down', 'sides', 'touch'),
      pointer('up', 'sides', 'touch'),
      time(options.now + 1000),
    ]);
    expect(actions).toEqual(['toggleSides']);
    expect(state.screen).toBe('options');
  });

  it('is reached with the keys once touch is on', () => {
    const options = run(optionsScreen(), [{ kind: 'touch' }]).state;
    const { state } = run(options, [keyDown('ArrowUp'), keyUp('ArrowUp'), keyDown('ArrowUp')]);
    expect(state.highlighted).toBe('sides');
  });
});

describe('the result screen (spec 007 FR-005)', () => {
  /** The race on top after Play from the title screen, Enter released. */
  function raceScreen(): ScreenState {
    return run(titleScreen(), [keyDown('Enter'), keyUp('Enter'), time(3000)]).state;
  }

  function resultScreen(): ScreenState {
    return run(raceScreen(), [{ kind: 'raceEnded' }, time(4000)]).state;
  }

  it('opens when the race ends, with Race again highlighted, and only from the race', () => {
    const race = raceScreen();
    expect(race.screen).toBe('race');
    const step = reduceScreen(race, { kind: 'raceEnded' });
    expect(step.state.screen).toBe('result');
    expect(step.state.highlighted).toBe('raceAgain');
    // Spec 051: Invite between them, never the first highlight.
    expect(buttonsOf('result')).toEqual(['raceAgain', 'invite', 'menu']);
    expect(reduceScreen(titleScreen(), { kind: 'raceEnded' }).state.screen).toBe('title');
  });

  it('has Share between Race again and Menu in the race of the day only (spec 043 FR-006)', () => {
    const title = titleScreen();
    const tap = (button: ButtonId) => [
      pointer('down', button, 'touch', 3),
      pointer('up', button, 'touch', 3),
    ];
    const { state, actions } = run(title, [
      ...tap('daily'),
      time(title.now + PRESS_ACTION_MS),
      { kind: 'daily', on: true },
    ]);
    expect([state.screen, actions]).toEqual(['race', ['daily']]);
    const result = run(state, [{ kind: 'raceEnded' }, time(4000)]).state;
    expect(result.highlighted).toBe('raceAgain');
    expect(buttonsOf('result', false, false, false, false, false, true)).toEqual([
      'raceAgain',
      'invite',
      'share',
      'menu',
    ]);
    // Share keeps the screen; the next race started from the title has none.
    const shared = run(result, [
      keyDown('ArrowDown'),
      keyUp('ArrowDown'),
      keyDown('ArrowDown'),
      keyDown('Enter'),
      time(5000),
    ]);
    expect([shared.state.screen, shared.state.highlighted]).toEqual(['result', 'share']);
    expect(shared.actions).toEqual(['share']);
    const usual = reduceScreen(result, { kind: 'daily', on: false }).state;
    expect(run(usual, [keyDown('ArrowDown')]).state.highlighted).toBe('invite');
    // A tap still meant for the race does nothing on the result that has just opened.
    const opened = run(state, [{ kind: 'raceEnded' }]).state;
    const at = (ms: number) => run(opened, [time(opened.now + ms), ...tap('share')]).state.pressed;
    expect([at(RESULT_GUARD_MS - 1), at(RESULT_GUARD_MS)?.button]).toEqual([null, 'share']);
  });

  it('ignores presses in the first 700 ms of a race alone’s result, keys and taps (spec 051)', () => {
    const opened = run(raceScreen(), [{ kind: 'raceEnded' }]).state;
    expect(opened.screen).toBe('result');
    const presses = (at: number): MenuInput[] => [
      time(at),
      pointer('down', 'invite', 'touch', 3),
      pointer('up', 'invite', 'touch', 3),
      keyDown('Enter'),
      keyUp('Enter'),
      keyDown('Escape'),
      keyUp('Escape'),
    ];
    const early = run(opened, [
      ...presses(opened.now),
      ...presses(opened.now + RESULT_GUARD_MS - 1),
      time(opened.now + RESULT_GUARD_MS + 500),
    ]);
    expect([early.actions, early.state.screen]).toEqual([[], 'result']);
    const tap = [pointer('down', 'invite', 'touch', 3), pointer('up', 'invite', 'touch', 3)];
    const later = run(early.state, [...tap, time(early.state.now + 500)]);
    expect(later.actions).toEqual(['invite']);
  });

  it('starts a new race with Race again and opens the title with Menu', () => {
    const again = run(resultScreen(), [keyDown('Enter'), keyUp('Enter'), time(5000)]);
    expect(again.actions).toEqual(['raceAgain']);
    expect(again.state.screen).toBe('race');
    const menu = run(resultScreen(), [
      keyDown('ArrowDown'),
      keyUp('ArrowDown'),
      keyDown('ArrowDown'),
      keyUp('ArrowDown'),
      keyDown('Enter'),
      time(5000),
    ]);
    expect(menu.actions).toEqual(['menu']);
    expect(menu.state.screen).toBe('title');
    expect(menu.state.highlighted).toBe('play');
  });

  it('ignores Space, the nitro, so a boost just after the end never starts a new race', () => {
    const { actions, state } = run(resultScreen(), [
      time(1000),
      keyDown('Space'),
      keyUp('Space'),
      time(5000),
    ]);
    expect(actions).toEqual([]);
    expect(state.screen).toBe('result');
    expect(state.highlighted).toBe('raceAgain');
  });

  it('presses Menu with Esc', () => {
    const { actions, state } = run(resultScreen(), [keyDown('Escape'), time(5000)]);
    expect(actions).toEqual(['menu']);
    expect(state.screen).toBe('title');
  });

  it('ignores a key held when it opens until it is released', () => {
    const held = run(raceScreen(), [keyDown('Enter'), { kind: 'raceEnded' }, time(4000)]).state;
    expect(held.screen).toBe('result');
    expect(run(held, [keyDown('Enter'), time(5000)]).actions).toEqual([]);
    expect(run(held, [keyUp('Enter'), keyDown('Enter'), time(5000)]).actions).toEqual([
      'raceAgain',
    ]);
  });

  it('presses nothing when a finger that went down during the race lifts, and works by touch', () => {
    const down = reduceScreen(raceScreen(), pointer('down', null, 'touch', 7)).state;
    const result = run(down, [{ kind: 'raceEnded' }, time(4000)]).state;
    expect(run(result, [pointer('up', 'raceAgain', 'touch', 7), time(5000)]).actions).toEqual([]);
    const tap = run(result, [
      pointer('down', 'menu', 'touch', 8),
      pointer('up', 'menu', 'touch', 8),
      time(5000),
    ]);
    expect(tap.actions).toEqual(['menu']);
  });
});

describe('Play together (spec 013)', () => {
  it('opens the online screen from the title, which ignores menu input, and Leave goes back', () => {
    const title = titleScreen();
    const opened = run(title, [
      ...[1, 2, 3].flatMap(() => [keyDown('ArrowDown'), keyUp('ArrowDown')]),
      keyDown('Enter'),
      time(2000),
    ]);
    expect(opened.actions).toEqual(['together']);
    expect(opened.state.screen).toBe('online');
    const ignored = run(opened.state, [keyDown('Escape'), keyDown('Enter'), pointer('up', 'play')]);
    expect(ignored.actions).toEqual([]);
    expect(ignored.state.screen).toBe('online');
    expect(reduceScreen(opened.state, { kind: 'leaveOnline' }).state.screen).toBe('title');
  });

  it('a room link opens the online screen straight; the race’s start puts it on top', () => {
    const online = reduceScreen(createScreenState(), { kind: 'openOnline' }).state;
    expect(online.screen).toBe('online');
    expect(online.online).toBe(true);
    const race = reduceScreen(online, { kind: 'onlineRace' }).state;
    expect(race.screen).toBe('race');
  });

  /** An online race's result screen, with Rematch offered or not. */
  const onlineResult = (offered: boolean): ScreenState => {
    let state = reduceScreen(createScreenState(), { kind: 'openOnline' }).state;
    state = reduceScreen(state, { kind: 'onlineRace' }).state;
    state = reduceScreen(state, { kind: 'rematch', offered }).state;
    return reduceScreen(state, { kind: 'raceEnded' }).state;
  };
  const shown = (s: ScreenState) => buttonsOf(s.screen, s.touch, s.online, s.rematch, s.open);

  it('the standings offer Rematch, which waits for the race’s start to open it (spec 014)', () => {
    const opened = onlineResult(true);
    const state = run(opened, [time(opened.now + RESULT_GUARD_MS)]).state;
    expect(shown(state)).toEqual(['rematch', 'menu', 'invite']);
    expect(state.highlighted).toBe('rematch');
    const pressed = run(state, [keyDown('Enter'), time(state.now + 1000)]);
    expect(pressed.actions).toEqual(['rematch']);
    expect(pressed.state.screen).toBe('result');
    expect(reduceScreen(pressed.state, { kind: 'onlineRace' }).state.screen).toBe('race');
  });

  it('the standings offer the host the switch, also alone, with Rematch still first (spec 015)', () => {
    const withSwitch = (rematch: boolean) =>
      run(
        reduceScreen(reduceScreen(onlineResult(rematch), { kind: 'open', offered: true }).state, {
          kind: 'raceEnded',
        }).state,
        [time(RESULT_GUARD_MS)],
      ).state;
    const alone = withSwitch(false);
    expect([shown(alone), alone.highlighted]).toEqual([['menu', 'invite', 'open'], 'menu']);
    const state = withSwitch(true);
    expect([shown(state), state.highlighted]).toEqual([
      ['rematch', 'menu', 'invite', 'open'],
      'rematch',
    ]);
    const tap = [pointer('down', 'open', 'touch', 3), pointer('up', 'open', 'touch', 3)];
    const pressed = run(state, [...tap, time(5000)]);
    expect([pressed.actions, pressed.state.screen]).toEqual([['open'], 'result']);
    const gone = reduceScreen(pressed.state, { kind: 'open', offered: false }).state;
    expect(gone.highlighted).toBe('menu');
    expect(run(gone, [...tap, time(9000)]).actions).toEqual([]);
  });

  it('without Rematch only Menu is there, also where Rematch would be', () => {
    const state = onlineResult(false);
    expect(shown(state)).toEqual(['menu', 'invite']);
    expect(state.highlighted).toBe('menu');
    const tap = run(state, [
      time(state.now + RESULT_GUARD_MS),
      pointer('down', 'rematch', 'touch', 3),
      pointer('up', 'rematch', 'touch', 3),
      time(state.now + 2000),
    ]);
    expect(tap.actions).toEqual([]);
    const gone = reduceScreen(onlineResult(true), { kind: 'rematch', offered: false }).state;
    expect(gone.highlighted).toBe('menu');
  });

  it('ignores a press that starts as it opens, again when the standings replace the panel', () => {
    /** Taps on both buttons, Enter and Esc, all started and lifted at `at`. */
    const presses = (at: number): MenuInput[] => [
      time(at),
      pointer('down', 'rematch', 'touch', 3),
      pointer('up', 'rematch', 'touch', 3),
      pointer('down', 'menu', 'touch', 4),
      pointer('up', 'menu', 'touch', 4),
      keyDown('Enter'),
      keyUp('Enter'),
      keyDown('Escape'),
      keyUp('Escape'),
    ];
    const last = RESULT_GUARD_MS - 1;
    const panel = run(onlineResult(true), [...presses(0), ...presses(last), time(5000)]);
    expect(panel.actions).toEqual([]);
    const standings = reduceScreen(panel.state, { kind: 'raceEnded' }).state;
    const early = run(standings, [...presses(5000 + last), time(5000 + last + 1)]);
    expect(early.actions).toEqual([]);
    const tap = [pointer('down', 'rematch', 'touch', 3), pointer('up', 'rematch', 'touch', 3)];
    expect(run(early.state, [...tap, time(7000)]).actions).toEqual(['rematch']);
  });

  it('the race’s end opens the standings from the wait for it and from the lobby', () => {
    const waiting = onlineResult(false);
    const offered = reduceScreen(waiting, { kind: 'rematch', offered: true }).state;
    expect(reduceScreen(offered, { kind: 'raceEnded' }).state.highlighted).toBe('rematch');
    const lobby = reduceScreen(createScreenState(), { kind: 'openOnline' }).state;
    expect(reduceScreen(lobby, { kind: 'raceEnded' }).state.screen).toBe('result');
  });

  it('leaves a room’s race for the title, and never a race played alone (spec 014 US4-3)', () => {
    const online = reduceScreen(createScreenState(), { kind: 'openOnline' }).state;
    const race = reduceScreen(online, { kind: 'onlineRace' }).state;
    const left = reduceScreen(race, { kind: 'leaveOnline' }).state;
    expect([left.screen, left.online]).toEqual(['title', false]);
    const alone = { ...race, online: false };
    expect(reduceScreen(alone, { kind: 'leaveOnline' }).state.screen).toBe('race');
  });
});

describe('the pause (spec 017)', () => {
  /** A single-player race running, Enter released. */
  function running(): ScreenState {
    const race = run(titleScreen(), [keyDown('Enter'), keyUp('Enter'), time(5000)]).state;
    return { ...race, racing: true };
  }
  const tap = (button: ButtonId): MenuInput[] => [
    pointer('down', button, 'touch'),
    pointer('up', button, 'touch'),
  ];
  const paused = (): ScreenState => run(running(), [keyDown('Escape'), keyUp('Escape')]).state;
  /** On the pause screen, past the guard against second taps. */
  const settled = (): ScreenState => run(paused(), [time(6000)]).state;

  it.each(['Escape', 'KeyP'])('US1-1, US1-2: %s pauses and resumes', (code) => {
    const pause = run(running(), [keyDown(code), keyUp(code)]);
    expect(pause.actions).toEqual(['pause']);
    expect(pause.state).toMatchObject({ screen: 'pause', paused: true, highlighted: 'resume' });
    expect(buttonsOf('pause')).toEqual(['resume', 'options', 'giveUp']);
    const resume = run(pause.state, [keyDown(code), keyUp(code)]);
    expect(resume.actions).toEqual(['resume']);
    expect(resume.state).toMatchObject({ screen: 'race', paused: false });
    const pressed = run(pause.state, [keyDown('Enter'), time(5100)]);
    expect(pressed.actions).toEqual(['resume']);
    expect(pressed.state.screen).toBe('race');
  });

  it('pauses once with Esc kept down, repeating', () => {
    const held = run(running(), [
      keyDown('Escape'),
      keyDown('Escape', true),
      time(6000),
      keyDown('Escape', true),
      keyDown('Escape'),
    ]);
    expect(held.actions).toEqual(['pause']);
    expect(held.state.screen).toBe('pause');
  });

  it.each(['ControlLeft', 'AltLeft', 'MetaLeft'])('ignores P with %s', (modifier) => {
    expect(run(running(), [keyDown(modifier), keyDown('KeyP')]).actions).toEqual([]);
    expect(run(paused(), [keyDown(modifier), keyDown('KeyP')]).actions).toEqual([]);
  });

  it('does not pause a race that may not be: online, in Play’s move, after the end', () => {
    const { state, actions } = run({ ...running(), racing: false }, [
      keyDown('Escape'),
      keyDown('KeyP'),
      { kind: 'pause', by: 'hidden' },
      { kind: 'pause', by: 'button' },
    ]);
    expect(actions).toEqual([]);
    expect(state.screen).toBe('race');
  });

  it('US3-1: pauses when the page is hidden, and leaves the pause’s screens as they are', () => {
    const hidden: MenuInput = { kind: 'pause', by: 'hidden' };
    const pause = run(running(), [hidden]);
    expect(pause.actions).toEqual(['pause']);
    expect(pause.state).toMatchObject({ screen: 'pause', highlighted: 'resume' });
    const question = run({ ...settled(), racing: false }, [...tap('giveUp'), time(6200)]).state;
    const still = run(question, [hidden]);
    expect(still.actions).toEqual([]);
    expect(still.state.screen).toBe('giveUp');
  });

  it('US4-1: opens Options over the paused race, and Back and Esc return to the pause', () => {
    const options = run(settled(), [...tap('options'), time(6500), time(7000)]);
    expect(options.actions).toEqual(['openOptions']);
    expect(options.state).toMatchObject({ screen: 'options', paused: true });
    const changed = run(options.state, [...tap('language'), time(8000)]);
    expect(changed.actions).toEqual(['toggleLanguage']);
    expect(changed.state).toMatchObject({ screen: 'options', paused: true });
    for (const back of [tap('back'), [keyDown('Escape')]]) {
      const { state } = run(changed.state, [...back, time(9000)]);
      expect(state).toMatchObject({ screen: 'pause', paused: true, highlighted: 'resume' });
    }
    expect(run(optionsScreen(), [keyDown('Escape')]).state.screen).toBe('title');
  });

  it('US4-2, US4-3: asks before giving up, with Back highlighted', () => {
    const asked = run(settled(), [...tap('giveUp'), time(6500), time(7000)]);
    expect(asked.actions).toEqual(['askGiveUp']);
    expect(asked.state).toMatchObject({ screen: 'giveUp', paused: true, highlighted: 'back' });
    expect(run(asked.state, [keyDown('KeyP')]).state.screen).toBe('giveUp');
    for (const back of [[keyDown('Escape')], [keyDown('Enter')]]) {
      const { state, actions } = run(asked.state, [...back, time(8000)]);
      expect(actions).toEqual(['back']);
      expect(state.screen).toBe('pause');
    }
    const given = run(asked.state, [...tap('giveUp'), time(8000)]);
    expect(given.actions).toEqual(['giveUp']);
    expect(given.state).toMatchObject({ screen: 'title', paused: false });
  });

  it('ignores the second tap of a double tap, whatever lies under it', () => {
    // On the pause button, then on Options or Resume where it was.
    const opened = run(running(), [{ kind: 'pause', by: 'button' }]).state;
    for (const under of ['options', 'resume'] as const)
      expect(run(opened, [time(5300), ...tap(under), time(6000)]).actions).toEqual([]);
    // On a button of the pause, of the question and of Options opened from it.
    const chains: [ButtonId[], ButtonId][] = [
      [['giveUp'], 'giveUp'],
      [['options'], 'mute'],
      [['giveUp', 'back'], 'resume'],
      [['options', 'back'], 'giveUp'],
      [['giveUp', 'giveUp'], 'play'],
    ];
    for (const [path, under] of chains) {
      let { state } = run(settled(), []);
      for (const button of path)
        state = run(state, [time(state.now + 1000), ...tap(button), time(state.now + 1110)]).state;
      const { screen } = state;
      const second = run(state, [time(state.now + 300), ...tap(under), time(state.now + 600)]);
      expect(second.actions, path.join()).toEqual([]);
      expect(second.state.screen).toBe(screen);
    }
    // On Resume, over the pause button; Esc still pauses at once.
    const resumed = run(settled(), [...tap('resume'), time(6100)]).state;
    const again = { ...resumed, racing: true };
    expect(run(again, [{ kind: 'pause', by: 'button' }]).actions).toEqual([]);
    expect(run(again, [keyDown('Escape')]).actions).toEqual(['pause']);
  });
});

describe('the achievements screen (spec 021 US2, plan D15)', () => {
  it('opens from the title, fifth, with Back alone, and Back or Escape returns (US2-1, US2-2)', () => {
    expect(buttonsOf('title')).toEqual([
      'play',
      'car',
      'daily',
      'together',
      'achievements',
      'options',
      'language',
    ]);
    const list = achievementsScreen();
    expect(list).toMatchObject({ screen: 'achievements', highlighted: 'back', paused: false });
    const escaped = run(list, [keyDown('Escape')]);
    expect([escaped.state.screen, escaped.actions]).toEqual(['title', ['back']]);
    const pressed = run(list, [keyDown('Enter'), time(list.now + 200)]);
    expect([pressed.state.screen, pressed.actions]).toEqual(['title', ['back']]);
  });

  it('keeps Back highlighted while the arrows scroll the rows', () => {
    const { state, actions } = run(achievementsScreen(), [
      keyDown('ArrowDown'),
      keyUp('ArrowDown'),
      keyDown('ArrowUp'),
    ]);
    expect([state.screen, state.highlighted, actions]).toEqual(['achievements', 'back', []]);
  });

  it('a second tap does nothing on the list nor on the title that follows it', () => {
    const title = titleScreen();
    const tap = (button: ButtonId) => [
      pointer('down', button, 'touch'),
      pointer('up', button, 'touch'),
    ];
    const opened = run(title, [...tap('achievements'), time(title.now + PRESS_ACTION_MS)]).state;
    expect(opened.screen).toBe('achievements');
    const twice = run(opened, [time(opened.now + 200), ...tap('back'), time(opened.now + 900)]);
    expect([twice.state.screen, twice.actions]).toEqual(['achievements', []]);
    const t = twice.state.now;
    const back = run(twice.state, [...tap('back'), time(t + PRESS_ACTION_MS)]).state;
    expect(back.screen).toBe('title');
    const onTitle = run(back, [time(t + 300), ...tap('options'), time(t + 1500)]);
    expect([onTitle.state.screen, onTitle.actions]).toEqual(['title', []]);
    expect(run(onTitle.state, [...tap('play'), time(t + 2000)]).actions).toEqual(['play']);
  });
});

describe('the car screen (spec 022 FR-002, plan D14 and D16)', () => {
  it('opens from the title, second, with Next highlighted, and Back or Escape returns (US1-1, US1-3)', () => {
    expect(buttonsOf('car')).toEqual(['previousCar', 'nextCar', 'back']);
    const car = carScreen();
    expect(car).toMatchObject({ screen: 'car', highlighted: 'nextCar', paused: false });
    const escaped = run(car, [keyDown('Escape')]);
    expect([escaped.state.screen, escaped.actions]).toEqual(['title', ['back']]);
    const down = run(car, [keyDown('ArrowDown'), keyUp('ArrowDown')]).state;
    expect(down.highlighted).toBe('back');
    const pressed = run(down, [keyDown('Enter'), time(car.now + 200)]);
    expect([pressed.state.screen, pressed.actions]).toEqual(['title', ['back']]);
  });

  it('steps with the left and right arrows, which move no highlight, and with Enter (US1-2)', () => {
    const car = carScreen();
    const onBack = run(car, [keyDown('Tab'), keyUp('Tab')]).state;
    for (const state of [car, onBack])
      for (const [code, action] of [
        ['ArrowLeft', 'previousCar'],
        ['ArrowRight', 'nextCar'],
      ] as const) {
        const stepped = run(state, [keyDown(code), time(state.now + PRESS_ACTION_MS)]);
        expect(stepped.actions).toEqual([action]);
        expect(stepped.state).toMatchObject({ screen: 'car', highlighted: state.highlighted });
      }
    expect(run(car, [keyDown('Enter'), time(car.now + 200)]).actions).toEqual(['nextCar']);
    // Quick steps are all given, the first at the second's press.
    const quick = [keyDown('ArrowRight'), keyUp('ArrowRight'), keyDown('ArrowRight')];
    expect(run(car, [...quick, time(car.now + 200)]).actions).toEqual(['nextCar', 'nextCar']);
  });

  it.each([
    ['car', 'back'],
    ['options', 'back'],
  ] as const)('a second tap does nothing on %s nor on the title after it', (screen, under) => {
    const tap = (button: ButtonId) => [
      pointer('down', button, 'touch'),
      pointer('up', button, 'touch'),
    ];
    const title = titleScreen();
    const opened = run(title, [...tap(screen), time(title.now + PRESS_ACTION_MS)]).state;
    expect(opened.screen).toBe(screen);
    const twice = run(opened, [time(opened.now + 300), ...tap(under), time(opened.now + 900)]);
    expect([twice.state.screen, twice.actions]).toEqual([screen, []]);
    const t = twice.state.now;
    const back = run(twice.state, [...tap('back'), time(t + PRESS_ACTION_MS)]).state;
    expect(back.screen).toBe('title');
    expect(run(back, [time(t + 300), ...tap('language'), time(t + 1500)]).actions).toEqual([]);
  });
});

describe('the race of the day link (spec 043 FR-007)', () => {
  it('opens the title from the first screen with Race of the day highlighted; one Enter starts it', () => {
    const landed = reduceScreen(createScreenState(), { kind: 'highlight', button: 'daily' }).state;
    expect([landed.screen, landed.highlighted]).toEqual(['title', 'daily']);
    const { state, actions } = run(landed, [
      time(1000),
      keyDown('Enter'),
      keyUp('Enter'),
      time(1500),
    ]);
    expect([state.screen, actions]).toEqual(['race', ['daily']]);
  });

  it('highlights nothing that the screen on top does not show', () => {
    const title = titleScreen();
    const step = reduceScreen(title, { kind: 'highlight', button: 'share' });
    expect(step.state.highlighted).toBe(title.highlighted);
  });
});
