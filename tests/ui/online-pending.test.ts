import { describe, expect, it } from 'vitest';
import { pendingView, type PendingInput } from '../../src/ui/online-pending';

const base: PendingInput = {
  code: 'QXUE',
  joinView: false,
  connection: 'connecting',
  failures: 0,
  refusal: null,
};

describe('pendingView', () => {
  it('opens a link on its join view and the form with no room', () => {
    expect(pendingView({ ...base, code: null, joinView: true })).toBe('join');
    expect(pendingView({ ...base, code: null })).toBe('form');
  });

  it('says Connecting… before any try failed', () => {
    expect(pendingView(base)).toBe('connecting');
    expect(pendingView({ ...base, joinView: true })).toBe('connecting');
  });

  it('says the room cannot be reached from the first failure, also while it tries again', () => {
    for (const joinView of [true, false]) {
      expect(pendingView({ ...base, joinView, connection: 'closed', failures: 1 })).toBe(
        'unreachable',
      );
      expect(pendingView({ ...base, joinView, connection: 'connecting', failures: 3 })).toBe(
        'unreachable',
      );
    }
  });

  it('sends a refusal to the form with its message', () => {
    expect(pendingView({ ...base, connection: 'closed', refusal: 'No room' })).toBe('form');
    expect(pendingView({ ...base, connection: 'closed', failures: 2, refusal: 'Full' })).toBe(
      'form',
    );
  });
});
