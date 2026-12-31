import { describe, expect, it } from 'vitest';
import { mayPause } from '../../src/ui/pause';

describe('when a race may be paused (spec 017 FR-001)', () => {
  const running = { onTop: true, online: false, noMenu: false, ended: false };

  it('is while a single-player race runs, from Play’s press (spec 049: during the handover too)', () => {
    expect(mayPause(running)).toBe(true);
    expect(Object.keys(running)).not.toContain('mayTick');
  });

  it.each([
    ['another screen on top', { onTop: false }],
    ['an online race', { online: true }],
    ['?race=1', { noMenu: true }],
    ['a race that has ended', { ended: true }],
  ])('is not with %s', (_name, change) => {
    expect(mayPause({ ...running, ...change })).toBe(false);
  });
});
