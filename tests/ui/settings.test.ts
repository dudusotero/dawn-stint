import { describe, expect, it } from 'vitest';
import { CAR_IDS } from '../../src/assets/cars';
import {
  defaultSettings,
  parseSettings,
  serializeSettings,
  stepVolume,
} from '../../src/ui/settings';

describe('defaultSettings', () => {
  it('follows the browser language, with volume 80 and the sound on', () => {
    expect(defaultSettings(['pt-BR', 'en-US'])).toEqual({
      language: 'pt',
      volume: 80,
      muted: false,
      brakeSide: 'left',
      reduceEffects: false,
      nickname: '',
      car: 'earlyRiser',
      fullScreen: false,
    });
    expect(defaultSettings(['en-US'])).toEqual({
      language: 'en',
      volume: 80,
      muted: false,
      brakeSide: 'left',
      reduceEffects: false,
      nickname: '',
      car: 'earlyRiser',
      fullScreen: false,
    });
  });
});

describe('parseSettings', () => {
  const browser = ['en-US'];

  it('reads valid saved settings', () => {
    const saved = {
      language: 'pt',
      volume: 30,
      muted: true,
      brakeSide: 'right',
      reduceEffects: true,
      nickname: '',
      car: 'earlyRiser',
      fullScreen: false,
    } as const;
    expect(parseSettings(serializeSettings(saved), browser)).toEqual(saved);
    expect(parseSettings('{"language":"en","volume":0,"muted":false}', ['pt-BR'])).toEqual({
      language: 'en',
      volume: 0,
      muted: false,
      brakeSide: 'left',
      reduceEffects: false,
      nickname: '',
      car: 'earlyRiser',
      fullScreen: false,
    });
  });

  it('reads settings saved before the side existed, or with an invalid side, as the brake on the left', () => {
    const old = parseSettings('{"language":"pt","volume":30,"muted":true}', browser);
    expect(old.brakeSide).toBe('left');
    for (const side of ['Right', 'up', 1, null, true]) {
      const raw = JSON.stringify({ language: 'pt', volume: 30, muted: true, brakeSide: side });
      expect(parseSettings(raw, browser).brakeSide, String(side)).toBe('left');
    }
  });

  it('reads settings saved before Reduce effects existed, or with an invalid value, as off (spec 008)', () => {
    const old = parseSettings(
      '{"language":"pt","volume":30,"muted":true,"brakeSide":"right"}',
      browser,
    );
    expect(old.reduceEffects).toBe(false);
    for (const value of ['true', 1, null, 'on']) {
      const raw = JSON.stringify({ language: 'pt', reduceEffects: value });
      expect(parseSettings(raw, browser).reduceEffects, String(value)).toBe(false);
    }
    const on = { ...defaultSettings(browser), reduceEffects: true };
    expect(parseSettings(serializeSettings(on), browser)).toEqual(on);
  });

  it('keeps each car, and reads none or an unknown one as the first, the rest as saved (spec 022)', () => {
    const kept = { ...defaultSettings(browser), language: 'pt', volume: 30 } as const;
    for (const car of CAR_IDS)
      expect(parseSettings(serializeSettings({ ...kept, car }), browser)).toEqual({ ...kept, car });
    for (const car of [undefined, null, 'spaceship', 'Heavyweight', 2, true, ['heavyweight'], {}])
      expect(parseSettings(JSON.stringify({ ...kept, car }), browser)).toEqual({
        ...kept,
        car: 'earlyRiser',
        fullScreen: false,
      });
  });

  it('gives the defaults for nothing saved and for broken text', () => {
    const defaults = defaultSettings(browser);
    for (const raw of [null, '', '{', 'not json', '[1,2]', '42', 'null', '"pt"']) {
      expect(parseSettings(raw, browser), String(raw)).toEqual(defaults);
    }
  });

  it('falls back field by field', () => {
    const good = {
      language: 'pt',
      volume: 30,
      muted: true,
      brakeSide: 'right',
      reduceEffects: true,
      nickname: '',
      car: 'violetHour',
      fullScreen: false,
    };
    const bad: Record<string, unknown[]> = {
      language: ['es', 'PT', 1, null],
      volume: [-10, 110, 35, 50.5, '50', null],
      muted: ['true', 1, null],
      brakeSide: ['RIGHT', 0, null],
      reduceEffects: ['true', 1, null],
      car: ['spaceship', 2, null],
    };
    const defaults = defaultSettings(browser);
    for (const [field, values] of Object.entries(bad)) {
      for (const value of values) {
        const parsed = parseSettings(JSON.stringify({ ...good, [field]: value }), browser);
        expect(parsed, `${field}=${JSON.stringify(value)}`).toEqual({
          ...good,
          [field]: defaults[field as keyof typeof defaults],
        });
      }
    }
    expect(parseSettings('{"volume":40}', browser)).toEqual({ ...defaults, volume: 40 });
  });
});

describe('stepVolume', () => {
  it('moves in steps of 10 and clamps at 0 and 100', () => {
    expect(stepVolume(80, 1)).toBe(90);
    expect(stepVolume(80, -1)).toBe(70);
    expect(stepVolume(100, 1)).toBe(100);
    expect(stepVolume(0, -1)).toBe(0);
    expect(stepVolume(10, -1)).toBe(0);
    expect(stepVolume(90, 1)).toBe(100);
  });
});

describe('the nickname (spec 013 FR-001)', () => {
  const browser = ['en-US'];
  it('is saved with the settings and read back', () => {
    const saved = { ...parseSettings(null, browser), nickname: 'João 2' };
    expect(parseSettings(serializeSettings(saved), browser).nickname).toBe('João 2');
  });

  it('reads as empty when missing or not valid', () => {
    expect(parseSettings('{"language":"en"}', browser).nickname).toBe('');
    expect(parseSettings('{"nickname":"a  b"}', browser).nickname).toBe('');
    expect(parseSettings('{"nickname":42}', browser).nickname).toBe('');
  });
});
