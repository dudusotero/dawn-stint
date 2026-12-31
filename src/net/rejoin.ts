/**
 * A room's link never dies (spec 051 FR-003, FR-004; research R5): what the session tries after the
 * relay refused its hello. A page that held a seat in the room, or opened it by its link and pressed
 * Join, makes the room again under the same code when the relay says it has no such room; a create
 * answered `no-room` can only be the refusal of another protocol version (spec 047 R11), so the page
 * stops and a reload brings the new version.
 */
import type { JoinErrorCode } from './protocol';

/** The CREATE codes tried for a new room before giving up (spec 013 research R10). */
export const MAX_FRESH_TRIES = 5;

export interface Attempt {
  /** The hello asks for a new room. */
  readonly create: boolean;
  /** A `no-room` answer makes the room again under the same code. */
  readonly remake: boolean;
  /** A create under a code the page picked itself: `taken` draws a new code. */
  readonly fresh: boolean;
  /** New codes drawn so far for this create. */
  readonly freshTries: number;
}

export type NextTry =
  /** The same code with this attempt. */
  | { readonly do: 'retry'; readonly attempt: Attempt; readonly again: boolean }
  /** A new random code with this attempt. */
  | { readonly do: 'newCode'; readonly attempt: Attempt }
  /** Stop: the refusal stands. */
  | { readonly do: 'stop' };

export function nextTry(attempt: Attempt, error: JoinErrorCode): NextTry {
  switch (error) {
    case 'no-room':
      if (attempt.create || !attempt.remake) return { do: 'stop' };
      return {
        do: 'retry',
        attempt: { create: true, remake: true, fresh: false, freshTries: 0 },
        again: true,
      };
    case 'taken':
      if (!attempt.create) return { do: 'stop' };
      if (!attempt.fresh) {
        return {
          do: 'retry',
          attempt: { create: false, remake: true, fresh: false, freshTries: 0 },
          again: false,
        };
      }
      if (attempt.freshTries >= MAX_FRESH_TRIES) return { do: 'stop' };
      return { do: 'newCode', attempt: { ...attempt, freshTries: attempt.freshTries + 1 } };
    case 'full':
    case 'nickname':
      return { do: 'stop' };
  }
}
