import { describe, expect, it } from 'vitest';
import { readUrlFlags } from '../../src/debug/flags';

describe('url flags', () => {
  it('are off without parameters', () => {
    expect(readUrlFlags('')).toEqual({
      debug: false,
      seed: undefined,
      race: false,
      daily: false,
      tod: undefined,
      target: undefined,
      day: undefined,
      nitro: undefined,
    });
  });

  it('read debug mode and a fixed seed', () => {
    expect(readUrlFlags('?debug=1&seed=42')).toEqual({
      debug: true,
      seed: 42,
      race: false,
      daily: false,
      tod: undefined,
      target: undefined,
      day: undefined,
      nitro: undefined,
    });
  });

  it('accept a seed without debug mode', () => {
    expect(readUrlFlags('?seed=4294967295')).toEqual({
      debug: false,
      seed: 4294967295,
      race: false,
      daily: false,
      tod: undefined,
      target: undefined,
      day: undefined,
      nitro: undefined,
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

  it('read a share of the day with debug mode only', () => {
    expect(readUrlFlags('?debug=1&tod=0.6').tod).toBe(0.6);
    expect(readUrlFlags('?debug=1&tod=.97').tod).toBe(0.97);
    expect(readUrlFlags('?debug=1&tod=0').tod).toBe(0);
    for (const bad of ['1', '-0.1', 'abc', '', '1.0', '0.', '0.99999999999999999']) {
      expect(readUrlFlags(`?debug=1&tod=${bad}`).tod).toBeUndefined();
    }
    expect(readUrlFlags('?tod=0.6').tod).toBeUndefined();
    expect(readUrlFlags('?debug=0&tod=0.6').tod).toBeUndefined();
  });

  it("read day 1's target from 1 to 150 with debug mode only (spec 007 FR-008)", () => {
    expect(readUrlFlags('?debug=1&target=1').target).toBe(1);
    expect(readUrlFlags('?debug=1&target=150').target).toBe(150);
    for (const bad of ['0', '151', '1.5', '-1', 'abc', '', '0010']) {
      expect(readUrlFlags(`?debug=1&target=${bad}`).target).toBeUndefined();
    }
    expect(readUrlFlags('?target=5').target).toBeUndefined();
  });

  it('read a start day from 1 to 20 only in debug mode (spec 011)', () => {
    expect(readUrlFlags('?debug=1&day=5').day).toBe(5);
    expect(readUrlFlags('?debug=1&day=20').day).toBe(20);
    expect(readUrlFlags('?day=5').day).toBeUndefined();
    for (const bad of ['0', '21', '2.5', '-1', 'x', '', '005']) {
      expect(readUrlFlags(`?debug=1&day=${bad}`).day).toBeUndefined();
    }
  });

  it('read a start count of nitros from 0 to 2 only in debug mode (spec 035 FR-007)', () => {
    expect(readUrlFlags('?debug=1&nitro=2').nitro).toBe(2);
    expect(readUrlFlags('?debug=1&nitro=0').nitro).toBe(0);
    expect(readUrlFlags('?nitro=2').nitro).toBeUndefined();
    for (const bad of ['3', '-1', '1.5', 'x', '', '02']) {
      expect(readUrlFlags(`?debug=1&nitro=${bad}`).nitro).toBeUndefined();
    }
  });

  it('read start close-pass marks from 0 to 4 only in debug mode (spec 039 FR-008)', () => {
    expect(readUrlFlags('?debug=1&close=4').close).toBe(4);
    expect(readUrlFlags('?debug=1&close=0').close).toBe(0);
    expect(readUrlFlags('?close=3').close).toBeUndefined();
    for (const bad of ['5', '-1', '1.5', 'x', '', '03']) {
      expect(readUrlFlags(`?debug=1&close=${bad}`).close).toBeUndefined();
    }
  });

  it('read the race of the day link, which is not a debug flag (spec 043 FR-007)', () => {
    expect(readUrlFlags('?daily=1').daily).toBe(true);
    expect(readUrlFlags('?daily=0').daily).toBe(false);
    expect(readUrlFlags('?daily=1&room=ABCD')).toMatchObject({ daily: true, room: 'ABCD' });
  });
});
