import { describe, expect, it } from 'vitest';
import { MAX_FRESH_TRIES, nextTry, type Attempt } from '../../src/net/rejoin';

const attempt = (over: Partial<Attempt>): Attempt => ({
  create: false,
  remake: false,
  fresh: false,
  freshTries: 0,
  ...over,
});

describe('what a page tries after a refusal (spec 051 FR-003, FR-004, research R5)', () => {
  it('makes a gone room again under its code when it held a seat or pressed a link’s Join', () => {
    expect(nextTry(attempt({ remake: true }), 'no-room')).toEqual({
      do: 'retry',
      attempt: { create: true, remake: true, fresh: false, freshTries: 0 },
      again: true,
    });
  });

  it('joins a room somebody made again at the same instant', () => {
    expect(nextTry(attempt({ create: true, remake: true }), 'taken')).toEqual({
      do: 'retry',
      attempt: { create: false, remake: true, fresh: false, freshTries: 0 },
      again: false,
    });
  });

  it('stops on a create answered no-room: another protocol version (spec 047 R11)', () => {
    expect(nextTry(attempt({ create: true, remake: true }), 'no-room')).toEqual({ do: 'stop' });
    expect(nextTry(attempt({ create: true, fresh: true }), 'no-room')).toEqual({ do: 'stop' });
  });

  it('keeps “No room has that code” for a typed code and stops on a full room', () => {
    expect(nextTry(attempt({}), 'no-room')).toEqual({ do: 'stop' });
    expect(nextTry(attempt({ remake: true }), 'full')).toEqual({ do: 'stop' });
    expect(nextTry(attempt({}), 'nickname')).toEqual({ do: 'stop' });
  });

  it('draws a new code for a taken fresh create, at most five times', () => {
    let tries = attempt({ create: true, fresh: true });
    for (let i = 1; i <= MAX_FRESH_TRIES; i++) {
      const next = nextTry(tries, 'taken');
      expect(next.do).toBe('newCode');
      if (next.do === 'newCode') tries = next.attempt;
    }
    expect(nextTry(tries, 'taken')).toEqual({ do: 'stop' });
  });
});
