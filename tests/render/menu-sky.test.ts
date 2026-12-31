import { describe, expect, it } from 'vitest';
import { DAY_TICKS, offsetForShare } from '../../src/core/day-clock';
import { skyAt } from '../../src/render/day-sky';
import { MENU_HOLD_SECONDS, MENU_HOLD_TICKS, skyTick } from '../../src/render/menu-sky';

/** The sky the stage draws for a drive's tick under a hold, with a debug offset. */
const drawn = (tick: number, hold: number | null, offset = 0) =>
  skyAt(((skyTick(tick, hold) + offset) % DAY_TICKS) / 60);

describe('the menu stays at dawn (spec 053 FR-001, SC-001)', () => {
  it('holds at 12 s', () => {
    expect(MENU_HOLD_SECONDS).toBe(12);
    expect(MENU_HOLD_TICKS).toBe(720);
  });

  it('draws 0, 6 and 12 s of a race day at 0, 6 and 12 s, then exactly 12 s at 60 and 600 s', () => {
    for (const [after, as] of [
      [0, 0],
      [6, 6],
      [12, 12],
      [60, 12],
      [600, 12],
    ] as const) {
      expect(drawn(after * 60, MENU_HOLD_TICKS)).toEqual(skyAt(as));
    }
    const twelve = drawn(720, MENU_HOLD_TICKS);
    expect(drawn(3600, MENU_HOLD_TICKS)).toEqual(twelve);
    expect(drawn(36_000, MENU_HOLD_TICKS)).toEqual(twelve);
  });

  it('runs evenly from the sunrise between ticks (the drawn, interpolated tick)', () => {
    expect(skyTick(359.5, MENU_HOLD_TICKS)).toBe(359.5);
    expect(skyTick(720.25, MENU_HOLD_TICKS)).toBe(720);
  });

  it('starts again at 0 for a fresh title drive, and is never above 12 s at Play', () => {
    expect(skyTick(0, MENU_HOLD_TICKS)).toBe(0);
    for (const tick of [0, 100, 720, 5000, 1e7])
      expect(skyTick(tick, MENU_HOLD_TICKS)).toBeLessThanOrEqual(MENU_HOLD_TICKS);
  });

  it('follows the drive with no hold (every race)', () => {
    for (const tick of [0, 720, 3600, 10_799.5]) expect(skyTick(tick, null)).toBe(tick);
  });

  it('adds the debug offset to the menu time', () => {
    const offset = offsetForShare(0, 0.6);
    expect(drawn(6000, MENU_HOLD_TICKS, offset)).toEqual(skyAt((720 + offset) / 60));
    // A jump on the menu after 12 s lands where it was asked.
    const jump = offsetForShare(skyTick(6000, MENU_HOLD_TICKS), 0.5);
    expect(drawn(6000, MENU_HOLD_TICKS, jump)).toEqual(skyAt(90));
  });
});
