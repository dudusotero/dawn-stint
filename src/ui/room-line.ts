/**
 * The room's line in the lobby and on the standings, and the rematch count's texts (spec 051 FR-001,
 * FR-005), pure: `main.ts` gives it what the room view says and draws what it returns.
 */
import type { Text } from './text';

/** The rematch count's length in whole seconds as shown (the relay's `REMATCH_MS`). */
export const REMATCH_SECONDS = 15;
/** The marks the count's line has room for: one per seat. */
export const COUNT_MARKS = 8;

export type RoomLineKind = 'alone' | 'waitPlayers' | 'waitHost' | 'joined' | 'count' | 'none';

/** The rematch count as a page draws it. */
export interface CountLine {
  /** The text before the number ("Ana wants a rematch: "). */
  readonly before: string;
  /** The whole seconds left, 15 to 1. */
  readonly seconds: number;
  /** The text after the number (none in either language today). */
  readonly after: string;
  /** Who asked first, as this page names them. */
  readonly name: string;
}

export interface RoomLine {
  readonly kind: RoomLineKind;
  /** The whole line as read. */
  readonly text: string;
  /** The joined player's name (one), or the count's first ready player. */
  readonly names?: readonly string[];
  /** The number of players who joined (two or more). */
  readonly n?: number;
  readonly count?: CountLine;
}

/** The whole seconds left of a count with `msLeft` ms to run, rounded up, 15 to 1. */
export function countSeconds(msLeft: number): number {
  return Math.min(REMATCH_SECONDS, Math.max(1, Math.ceil(msLeft / 1000)));
}

/** The ms left now of a count the relay said had `ms` left when its view arrived at `arrivedAt`. */
export function countMsLeft(ms: number, arrivedAt: number, now: number): number {
  return Math.max(0, ms - Math.max(0, now - arrivedAt));
}

/** "{name} wants a rematch: {s}" in its parts, around the number. */
export function countLine(text: Text, name: string, seconds: number): CountLine {
  const filled = text.rematchCount.replace('{name}', name);
  const at = filled.indexOf('{s}');
  return { before: filled.slice(0, at), seconds, after: filled.slice(at + 3), name };
}

export function countLineText(line: CountLine): string {
  return `${line.before}${line.seconds}${line.after}`;
}

/** The players in the room now who did not race its last race: connected, not marked `raced`. */
export function joinedPlayers(
  players: readonly { readonly n: number; readonly connected: boolean; readonly raced: boolean }[],
): number[] {
  return players.filter((p) => p.connected && !p.raced).map((p) => p.n);
}

/** "{name} joined the room", or "{n} players joined the room" with two or more, or null. */
export function joinedLine(text: Text, names: readonly string[]): RoomLine | null {
  if (names.length === 0) return null;
  if (names.length === 1) {
    const name = names[0] ?? '';
    return { kind: 'joined', text: text.joinedOne.replace('{name}', name), names: [name] };
  }
  const n = names.length;
  return { kind: 'joined', text: text.joinedMany.replace('{n}', String(n)), n };
}

/** The count's line, the joined line or nothing: the line in the standings' panel (FR-001, FR-005). */
export function standingsLine(
  text: Text,
  count: CountLine | null,
  joinedNames: readonly string[],
): RoomLine {
  if (count !== null)
    return { kind: 'count', text: countLineText(count), names: [count.name], count };
  return joinedLine(text, joinedNames) ?? { kind: 'none', text: '' };
}

/**
 * What Rematch shows to a player on the standings (FR-005): the button for everybody with 2 or more
 * connected (`offered`), pressed once they are ready (`ready`); alone, today's waiting line. The
 * host's press starts the race at once, so the host's button is never shown pressed, also when the
 * host was a ready guest before the seat became the host's.
 */
export type RematchButton = 'offered' | 'ready' | 'alone';

export function rematchButton(
  players: readonly { readonly n: number; readonly connected: boolean }[],
  you: number | null,
  ready: readonly number[],
  host: number | null = null,
): RematchButton {
  if (players.filter((p) => p.connected).length < 2) return 'alone';
  if (you !== null && you === host) return 'offered';
  return you !== null && ready.includes(you) ? 'ready' : 'offered';
}

/**
 * Whether the lobby's Start (the host's) or Rematch (a guest's, only while a count runs) shows
 * (FR-005): with 2 or more connected and nobody racing.
 */
export function lobbyStart(
  room: {
    readonly host: number | null;
    readonly players: readonly {
      readonly n: number;
      readonly connected: boolean;
      readonly racing: boolean;
    }[];
    readonly rematch: { readonly ready: readonly number[] } | null;
  },
  you: number | null,
): 'start' | 'rematch' | 'ready' | null {
  if (you === null || room.players.some((p) => p.racing)) return null;
  if (room.players.filter((p) => p.connected).length < 2) return null;
  if (room.host === you) return 'start';
  if (room.rematch === null) return null;
  return room.rematch.ready.includes(you) ? 'ready' : 'rematch';
}
