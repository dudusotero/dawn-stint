/**
 * What the online screen shows while no room seats the player yet (spec 051 FR-004): the join view
 * of a link, "Connecting…" before any try failed, the unreachable message from the first failed try
 * until the welcome (never blinking back to "Connecting…" at each retry), or the form, which a
 * refusal (`no-room`, `full`, a wrong nickname) reaches with its own message.
 */
import type { Connection } from '../net/session';

export type PendingView = 'join' | 'connecting' | 'unreachable' | 'form';

export interface PendingInput {
  /** The room the session is joining or making, or null. */
  readonly code: string | null;
  /** A room's link opened its join view and Join was not pressed yet. */
  readonly joinView: boolean;
  readonly connection: Connection;
  /** Failed tries since the last connect or welcome. */
  readonly failures: number;
  /** The refusal's message, or null. */
  readonly refusal: string | null;
}

export function pendingView(input: PendingInput): PendingView {
  if (input.code === null) return input.joinView ? 'join' : 'form';
  if (input.refusal !== null) return 'form';
  if (input.failures > 0) return 'unreachable';
  return input.connection === 'closed' ? 'form' : 'connecting';
}
