import { describe, expect, it } from 'vitest';
import {
  fullScreenOffer,
  linePxFor,
  savedAfterChange,
  shouldRestore,
  type FullScreenFeatures,
} from '../../src/ui/full-screen';
import { defaultSettings, parseSettings, serializeSettings } from '../../src/ui/settings';
import { buttonsOf, createScreenState, reduceScreen } from '../../src/ui/screens';

const browser: FullScreenFeatures = {
  api: true,
  enabled: true,
  active: false,
  standalone: false,
  standaloneMode: false,
  fullscreenMode: false,
};

describe('the full-screen offer (spec 040 FR-001, SC-001)', () => {
  it('gives the switch where the standard API is present and enabled', () => {
    expect(fullScreenOffer(browser)).toBe('switch');
  });

  it('gives the home-screen line where the API is missing or disabled', () => {
    expect(fullScreenOffer({ ...browser, api: false, enabled: false })).toBe('addToHome');
    expect(fullScreenOffer({ ...browser, enabled: false })).toBe('addToHome');
  });

  it('gives nothing on the home screen', () => {
    expect(fullScreenOffer({ ...browser, standaloneMode: true })).toBe('none');
    expect(fullScreenOffer({ ...browser, fullscreenMode: true })).toBe('none');
    expect(fullScreenOffer({ ...browser, api: false, enabled: false, standalone: true })).toBe(
      'none',
    );
  });

  it('keeps the switch while the page is in full screen by the API', () => {
    expect(fullScreenOffer({ ...browser, active: true, fullscreenMode: true })).toBe('switch');
  });
});

describe('the saved choice (spec 040 FR-004, SC-001)', () => {
  it('turns on when the page enters full screen', () => {
    expect(savedAfterChange(false, true, false)).toBe(true);
    expect(savedAfterChange(false, true, true)).toBe(true);
  });

  it('turns off when the player leaves while the page stays shown', () => {
    expect(savedAfterChange(true, false, false)).toBe(false);
  });

  it('stays when the page was hidden since it entered full screen', () => {
    expect(savedAfterChange(true, false, true)).toBe(true);
  });

  it('asks again only when pending, saved on, offered as a switch and not in full screen', () => {
    expect(shouldRestore(true, true, 'switch', false)).toBe(true);
    expect(shouldRestore(false, true, 'switch', false)).toBe(false);
    expect(shouldRestore(true, false, 'switch', false)).toBe(false);
    expect(shouldRestore(true, true, 'addToHome', false)).toBe(false);
    expect(shouldRestore(true, true, 'none', false)).toBe(false);
    expect(shouldRestore(true, true, 'switch', true)).toBe(false);
  });

  it('parses to off without the field or with a non-boolean, keeping every other field', () => {
    const others = { language: 'pt', volume: 30, muted: true, brakeSide: 'right' };
    for (const value of [undefined, 'true', 1, null, {}]) {
      const settings = parseSettings(JSON.stringify({ ...others, fullScreen: value }), ['en']);
      expect(settings.fullScreen).toBe(false);
      expect(settings).toMatchObject(others);
    }
  });

  it('round-trips both values', () => {
    for (const fullScreen of [true, false]) {
      const settings = { ...defaultSettings(['en']), fullScreen };
      expect(parseSettings(serializeSettings(settings), ['en'])).toEqual(settings);
    }
  });
});

describe('the options button (spec 040 FR-001)', () => {
  it('sits after the effects, before the sides and Back, and only while shown', () => {
    expect(buttonsOf('options', true, false, false, false, true)).toEqual([
      'language',
      'volumeDown',
      'volumeUp',
      'mute',
      'effects',
      'fullScreen',
      'sides',
      'back',
    ]);
    expect(buttonsOf('options', false, false, false, false, true)).toContain('fullScreen');
    expect(buttonsOf('options', true)).not.toContain('fullScreen');
  });

  it('drops a highlight on the button when it goes', () => {
    const state = { ...createScreenState(), screen: 'options' as const, fullScreen: true };
    const highlighted = { ...state, highlighted: 'fullScreen' as const };
    const gone = reduceScreen(highlighted, { kind: 'fullScreen', shown: false }).state;
    expect(gone.fullScreen).toBe(false);
    expect(gone.highlighted).toBe('back');
  });

  it('sizes the home-screen line from 12 to 14 px', () => {
    expect(linePxFor(200)).toBe(12);
    expect(linePxFor(250)).toBe(13);
    expect(linePxFor(400)).toBe(14);
  });
});
