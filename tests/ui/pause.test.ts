import { describe, expect, it } from 'vitest';
import { mayPause } from '../../src/ui/pause';

describe('when a race may be paused (spec 017 FR-001)', () => {
  const running = { onTop: true, online: false, noMenu: false, mayTick: true, ended: false };

  it('is while a single-player race runs', () => {
    expect(mayPause(running)).toBe(true);
  });

  it.each([
    ['another screen on top', { onTop: false }],
    ['an online race', { online: true }],
    ['?race=1', { noMenu: true }],
    ['Play’s camera move', { mayTick: false }],
    ['a race that has ended', { ended: true }],
  ])('is not with %s', (_name, change) => {
    expect(mayPause({ ...running, ...change })).toBe(false);
  });
});
