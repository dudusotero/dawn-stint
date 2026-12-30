import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSettings, saveSettings, SETTINGS_KEY } from '../../src/save/settings-store';
import type { Settings } from '../../src/ui/settings';

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

const throwing = () => {
  throw new Error('storage unavailable');
};

describe('settings store', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gives back what it saved, under its key', () => {
    const storage = memoryStorage();
    const saved: Settings = {
      language: 'pt',
      volume: 30,
      muted: true,
      brakeSide: 'right',
      reduceEffects: true,
      nickname: '',
      car: 'heavyweight',
      fullScreen: false,
    };
    saveSettings(storage, saved);
    expect([...storage.items.keys()]).toEqual([SETTINGS_KEY]);
    expect(loadSettings(storage, ['en-US'])).toEqual(saved);
  });

  it('gives the defaults when nothing is saved or reading throws', () => {
    const defaults = {
      language: 'pt',
      volume: 80,
      muted: false,
      brakeSide: 'left',
      reduceEffects: false,
      nickname: '',
      car: 'earlyRiser',
      fullScreen: false,
    };
    expect(loadSettings(memoryStorage(), ['pt-BR'])).toEqual(defaults);
    expect(loadSettings({ getItem: throwing, setItem: throwing }, ['pt-BR'])).toEqual(defaults);
    expect(loadSettings(undefined, ['pt-BR'])).toEqual(defaults);
  });

  it('neither throws nor logs when writing throws', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    const settings: Settings = {
      language: 'en',
      volume: 50,
      muted: false,
      brakeSide: 'left',
      reduceEffects: false,
      nickname: '',
      car: 'earlyRiser',
      fullScreen: false,
    };
    expect(() => saveSettings({ getItem: throwing, setItem: throwing }, settings)).not.toThrow();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
