import { describe, expect, it } from 'vitest';
import { BEST_KEY, loadBest, parseBest, saveBest, serializeBest } from '../../src/save/best-store';
import { SETTINGS_KEY, loadSettings } from '../../src/save/settings-store';

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

const throwing = {
  getItem: (): string | null => {
    throw new Error('blocked');
  },
  setItem: (): void => {
    throw new Error('blocked');
  },
};

describe('the best result kept on the device (spec 007 FR-006, SC-002)', () => {
  const best = { days: 2, distance: 15000.5, overtakes: 151 };

  it('round-trips through its own key, leaving the saved settings as they were', () => {
    const settings = '{"language":"pt","volume":40,"muted":true,"brakeSide":"right"}';
    const storage = memoryStorage({ [SETTINGS_KEY]: settings });
    expect(loadBest(storage)).toBeNull();
    saveBest(storage, best);
    expect(storage.items.get(BEST_KEY)).toBe(serializeBest(best));
    expect(loadBest(storage)).toEqual(best);
    expect(storage.items.get(SETTINGS_KEY)).toBe(settings);
    expect(loadSettings(storage, ['en'])).toEqual({
      language: 'pt',
      volume: 40,
      muted: true,
      brakeSide: 'right',
      reduceEffects: false,
      nickname: '',
      car: 'earlyRiser',
      fullScreen: false,
    });
  });

  it('reads missing, non-JSON or invalid saved text as no best', () => {
    for (const raw of [
      null,
      '',
      'not json',
      '[]',
      'null',
      '{"days":1}',
      '{"days":-1,"distance":10,"overtakes":0}',
      '{"days":1.5,"distance":10,"overtakes":0}',
      '{"days":1,"distance":"10","overtakes":0}',
      '{"days":1,"distance":10,"overtakes":-3}',
    ]) {
      expect(parseBest(raw), String(raw)).toBeNull();
    }
    expect(parseBest('{"days":0,"distance":0,"overtakes":0}')).toEqual({
      days: 0,
      distance: 0,
      overtakes: 0,
    });
  });

  it('never throws with a storage that throws on read or write, or with none', () => {
    expect(loadBest(throwing)).toBeNull();
    expect(() => saveBest(throwing, best)).not.toThrow();
    expect(loadBest(undefined)).toBeNull();
    expect(() => saveBest(undefined, best)).not.toThrow();
  });
});
