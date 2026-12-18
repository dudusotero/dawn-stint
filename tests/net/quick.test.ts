import { describe, expect, it } from 'vitest';
import {
  NEVER_AWAKE,
  hear,
  isAwake,
  keepPresent,
  mayPass,
  noteFrame,
  quickKey,
  saidNow,
  type Awake,
} from '../../src/net/quick';

const press = (code: string, more = {}) => ({
  code,
  repeat: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  typing: false,
  ...more,
});

describe('the keys (spec 015 FR-005, US3-5)', () => {
  it('are 1 to 8 of the number row and the number pad', () => {
    expect(quickKey(press('Digit1'))).toBe(1);
    expect(quickKey(press('Numpad8'))).toBe(8);
    for (const code of ['Digit0', 'Digit9', 'Numpad0', 'NumpadEnter', 'KeyA', 'F1', 'Space'])
      expect(quickKey(press(code)), code).toBeNull();
  });

  it('send on a fresh press, with no modifier, and not while the player types', () => {
    for (const flag of ['repeat', 'ctrlKey', 'altKey', 'metaKey', 'typing'])
      expect(quickKey(press('Digit3', { [flag]: true })), flag).toBeNull();
  });
});

describe('what shows (spec 015 FR-006, US3-2)', () => {
  it('a message for 4 s, and a newer one in its place for its own 4 s', () => {
    let said = hear(new Map(), 2, 5, 1000);
    expect(saidNow(said, 2, 4999)?.id).toBe(5);
    expect(saidNow(said, 2, 5000)).toBeNull();
    expect(saidNow(said, 3, 1000)).toBeNull();
    said = hear(said, 2, 6, 3000);
    expect(saidNow(said, 2, 6999)?.id).toBe(6);
    expect(saidNow(said, 2, 7000)).toBeNull();
  });

  it('nothing of a player who left, whose number a newcomer may get', () => {
    const said = keepPresent(hear(hear(new Map(), 1, 1, 0), 2, 2, 0), [1]);
    expect([...said.keys()]).toEqual([1]);
  });
});

it('one message a second passes (spec 015 FR-008, US3-2)', () => {
  expect(mayPass(null, 0)).toBe(true);
  expect(mayPass(500, 1499)).toBe(false);
  expect(mayPass(500, 1500)).toBe(true);
});

describe('a page that was frozen (spec 015 research R9)', () => {
  const frames = (awake: Awake, from: number, to: number): Awake => {
    let next = awake;
    for (let at = from; at <= to; at += 100) next = noteFrame(next, at);
    return next;
  };

  it('drops what arrives after a gap in the frames and for 1 s after it', () => {
    const before = frames(NEVER_AWAKE, 0, 2000);
    expect(isAwake(before, 2050)).toBe(true);
    expect(isAwake(before, 3001)).toBe(false);
    const after = frames(before, 60_000, 60_900);
    expect(isAwake(after, 60_950)).toBe(false);
    expect(isAwake(frames(after, 61_000, 61_000), 61_050)).toBe(true);
  });

  it('is awake again 1 s after the clock is set back', () => {
    const back = frames(frames(NEVER_AWAKE, 3_600_000, 3_602_000), 2000, 3000);
    expect(isAwake(back, 3050)).toBe(true);
  });

  it('shows nothing before its first frames', () => {
    expect(isAwake(NEVER_AWAKE, 0)).toBe(false);
  });
});
