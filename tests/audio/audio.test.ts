import { describe, expect, it } from 'vitest';
import { masterGainFor, musicStatusFor, themeStatusForHttp } from '../../src/audio/audio';

describe('masterGainFor', () => {
  it('squares the volume share and is 0 when muted', () => {
    expect(masterGainFor(100, false)).toBe(1);
    expect(masterGainFor(50, false)).toBeCloseTo(0.25, 10);
    expect(masterGainFor(80, false)).toBeCloseTo(0.64, 10);
    expect(masterGainFor(0, false)).toBe(0);
    expect(masterGainFor(80, true)).toBe(0);
  });
});

describe('musicStatusFor', () => {
  it('is off whenever the context is not running', () => {
    expect(musicStatusFor('suspended', true, false)).toBe('off');
    expect(musicStatusFor('none', false, false)).toBe('off');
    expect(musicStatusFor('running', false, false)).toBe('off');
    expect(musicStatusFor('running', true, false)).toBe('playing');
    expect(musicStatusFor('running', true, true)).toBe('fading');
  });
});

describe('themeStatusForHttp', () => {
  it('reports a 404 as missing and other failures as failed', () => {
    expect(themeStatusForHttp(404)).toBe('missing');
    expect(themeStatusForHttp(500)).toBe('failed');
  });
});
