import { describe, expect, it } from 'vitest';
import {
  MENU_CLOSED,
  RACE_MENU_BUTTONS,
  reduceRaceMenu,
  type RaceMenuInput,
  type RaceMenuState,
} from '../../src/ui/race-menu';

const key = (code: string, shift = false, command = false): RaceMenuInput => ({
  kind: 'key',
  code,
  shift,
  command,
});

/** Feeds the inputs in order and gives the last step, with every action given on the way. */
function run(inputs: readonly RaceMenuInput[], from: RaceMenuState = MENU_CLOSED) {
  let state = from;
  const actions: string[] = [];
  let used = false;
  for (const input of inputs) {
    const step = reduceRaceMenu(state, input);
    state = step.state;
    used = step.used;
    if (step.action) actions.push(step.action);
  }
  return { state, actions, used };
}

const DRIVING = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'ArrowDown', 'KeyS', 'Digit1'];

describe('the menu during an online race (spec 023 SC-001)', () => {
  it.each(['Escape', 'KeyP'])(
    'opens with %s on Continue and closes with it again (US1-1, US1-4)',
    (code) => {
      const opened = run([key(code)]);
      expect(opened.state).toEqual({ view: 'menu', highlighted: 'continue' });
      expect(opened.used).toBe(true);
      expect(run([key(code), key(code)]).state).toEqual(MENU_CLOSED);
    },
  );

  it('does not open with Ctrl, Alt or Cmd and P', () => {
    expect(run([key('KeyP', false, true)])).toMatchObject({ state: MENU_CLOSED, used: false });
  });

  it('opens with the Menu button with nothing highlighted, and closes with it (US1-1, US1-4)', () => {
    expect(run([{ kind: 'toggle' }]).state).toEqual({ view: 'menu', highlighted: null });
    expect(run([{ kind: 'toggle' }, { kind: 'toggle' }]).state).toEqual(MENU_CLOSED);
  });

  it.each([MENU_CLOSED, { view: 'menu', highlighted: 'volumeUp' } as RaceMenuState])(
    'leaves the driving keys alone, open or closed (US1-2)',
    (from) => {
      for (const code of DRIVING) {
        const step = reduceRaceMenu(from, key(code));
        expect(step).toEqual({ state: from, action: null, used: false });
      }
    },
  );

  it('goes round the panel’s buttons with Tab and Shift+Tab', () => {
    const order = RACE_MENU_BUTTONS.menu;
    let state = run([key('Escape')]).state;
    const seen = [];
    for (let i = 0; i < order.length; i += 1) {
      state = reduceRaceMenu(state, key('Tab')).state;
      seen.push(state.highlighted);
    }
    expect(seen).toEqual([...order.slice(1), 'continue']);
    expect(reduceRaceMenu(state, key('Tab', true)).state.highlighted).toBe('leave');
    expect(run([{ kind: 'toggle' }, key('Tab', true)]).state.highlighted).toBe('leave');
    expect(run([{ kind: 'toggle' }, key('Tab')]).state.highlighted).toBe('continue');
  });

  it('changes the settings with Enter, Space and the buttons, staying open (US1-3)', () => {
    const tabs = (n: number) => Array.from({ length: n }, () => key('Tab'));
    expect(run([key('Escape'), key('Tab'), key('Enter'), key('Space')])).toMatchObject({
      state: { view: 'menu', highlighted: 'volumeDown' },
      actions: ['volumeDown', 'volumeDown'],
    });
    expect(run([key('Escape'), ...tabs(3), key('NumpadEnter')]).actions).toEqual(['toggleMute']);
    const pressed = run([
      { kind: 'toggle' },
      { kind: 'press', button: 'volumeUp' },
      { kind: 'press', button: 'mute' },
      { kind: 'press', button: 'language' },
    ]);
    expect(pressed.actions).toEqual(['volumeUp', 'toggleMute', 'toggleLanguage']);
    expect(pressed.state).toEqual({ view: 'menu', highlighted: null });
  });

  it('presses nothing with Enter while nothing is highlighted', () => {
    expect(run([{ kind: 'toggle' }, key('Enter')])).toMatchObject({
      state: { view: 'menu', highlighted: null },
      actions: [],
      used: true,
    });
  });

  it('closes with Continue (US1-4)', () => {
    expect(run([key('Escape'), key('Enter')]).state).toEqual(MENU_CLOSED);
    expect(run([{ kind: 'toggle' }, { kind: 'press', button: 'continue' }]).state).toEqual(
      MENU_CLOSED,
    );
  });

  it('asks before leaving, and Back returns to the menu (US2-1, US2-2)', () => {
    const asked = run([{ kind: 'toggle' }, { kind: 'press', button: 'leave' }]);
    expect(asked.state).toEqual({ view: 'question', highlighted: null });
    expect(asked.actions).toEqual([]);
    expect(reduceRaceMenu(asked.state, { kind: 'press', button: 'back' }).state).toEqual({
      view: 'menu',
      highlighted: null,
    });
    // A tap on the menu's Leave race where it is not shown does nothing.
    expect(reduceRaceMenu(asked.state, { kind: 'press', button: 'continue' }).state).toBe(
      asked.state,
    );
    const byKey = run([key('Escape'), key('Tab', true), key('Enter')]);
    expect(byKey.state).toEqual({ view: 'question', highlighted: 'back' });
    expect(run([key('Enter')], byKey.state).state).toEqual({ view: 'menu', highlighted: 'leave' });
    expect(run([key('Tab'), key('Enter')], byKey.state)).toMatchObject({
      state: MENU_CLOSED,
      actions: ['leave'],
    });
  });

  it.each(['Escape', 'KeyP'])('closes the whole panel with %s on the question (US2-2)', (code) => {
    const asked = { view: 'question', highlighted: 'back' } as const;
    expect(run([key(code)], asked)).toMatchObject({ state: MENU_CLOSED, actions: [] });
    expect(run([{ kind: 'toggle' }], asked).state).toEqual(MENU_CLOSED);
  });

  it('leaves when the question is confirmed (US2-3, US3-3)', () => {
    expect(
      run([
        { kind: 'toggle' },
        { kind: 'press', button: 'leave' },
        { kind: 'press', button: 'confirm' },
      ]),
    ).toMatchObject({ state: MENU_CLOSED, actions: ['leave'] });
  });

  it('is closed by the own elimination and the standings (FR-005)', () => {
    for (const from of [
      { view: 'menu', highlighted: 'mute' },
      { view: 'question', highlighted: null },
    ] as const) {
      expect(run([{ kind: 'close' }], from)).toMatchObject({ state: MENU_CLOSED, actions: [] });
    }
  });

  it('drops the highlight on closing: a later Enter presses nothing', () => {
    const closed = run([key('Escape'), key('Tab'), key('Escape')]).state;
    expect(closed).toEqual(MENU_CLOSED);
    expect(run([key('Enter')], closed)).toMatchObject({ actions: [], used: false });
  });
});
