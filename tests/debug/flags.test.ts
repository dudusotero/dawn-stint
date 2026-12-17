import { describe, expect, it } from 'vitest';
import { readUrlFlags } from '../../src/debug/flags';

describe('url flags', () => {
  it('are off without parameters', () => {
    expect(readUrlFlags('')).toEqual({ debug: false, seed: undefined, race: false });
  });

  it('read debug mode and a fixed seed', () => {
    expect(readUrlFlags('?debug=1&seed=42')).toEqual({ debug: true, seed: 42, race: false });
  });

  it('accept a seed without debug mode', () => {
    expect(readUrlFlags('?seed=4294967295')).toEqual({
      debug: false,
      seed: 4294967295,
      race: false,
    });
  });

  it('ignore seeds that are not unsigned 32-bit integers', () => {
    for (const bad of ['abc', '-1', '1.5', '4294967296', '']) {
      expect(readUrlFlags(`?seed=${bad}`).seed).toBeUndefined();
    }
  });

  it('turn debug mode on only with debug=1', () => {
    expect(readUrlFlags('?debug=0').debug).toBe(false);
    expect(readUrlFlags('?debug=true').debug).toBe(false);
  });

  it('open straight on the race only with race=1', () => {
    expect(readUrlFlags('?race=1').race).toBe(true);
    expect(readUrlFlags('?race=0').race).toBe(false);
    expect(readUrlFlags('?race').race).toBe(false);
    expect(readUrlFlags('').race).toBe(false);
  });
});
