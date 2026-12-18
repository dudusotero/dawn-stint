/**
 * The list of open rooms (spec 015 FR-002, FR-003; research R1, R2): which rooms are on it, the
 * entries the relay keeps in memory, the one message a page gets and what a page says. Pure
 * functions of plain data and a time in ms, shared by the relay and the pages. An entry holds a
 * room's code and its number of players, never anything of a player.
 */
import { MAX_PLAYERS, anyoneRacing, isRoomCode, type Room } from './room';

/** An open room asks its pages for a sign of life, and tells the list it is there, this often. */
export const BEAT_MS = 15_000;
/** A room none of whose pages was heard for this long is off the list. */
export const SILENT_MS = 40_000;
/** The list drops a room that has not told it anything for this long. */
export const ENTRY_MS = 40_000;
export const SWEEP_MS = 5_000;
/** The most rooms a page is shown. */
export const MAX_LISTED = 20;

export interface OpenRoom {
  readonly code: string;
  /** The places taken, held seats included: 1 to 8. */
  readonly players: number;
}

export interface ListEntry extends OpenRoom {
  /** Ms of the room's last report; never sent to a page. */
  readonly seenAt: number;
}

/** The latest room to come onto the list first. */
export type ListEntries = readonly ListEntry[];

/** Whether `room`, one of its pages last heard at `heardAt`, is on the list at `now`. */
export function isListed(room: Room, heardAt: number, now: number): boolean {
  return (
    room.open &&
    room.phase === 'lobby' &&
    room.seats.length > 0 &&
    !anyoneRacing(room) &&
    now - heardAt < SILENT_MS
  );
}

/** A room tells the list how many players it has; 0 takes it off. */
export function report(
  entries: ListEntries,
  code: string,
  players: number,
  now: number,
): ListEntries {
  const known = entries.some((entry) => entry.code === code);
  if (players === 0) return known ? entries.filter((entry) => entry.code !== code) : entries;
  const told = { code, players, seenAt: now };
  return known ? entries.map((e) => (e.code === code ? told : e)) : [told, ...entries];
}

/** Drops the rooms that stopped telling the list; the same array when there is none. */
export function sweep(entries: ListEntries, now: number): ListEntries {
  const kept = entries.filter((entry) => now - entry.seenAt < ENTRY_MS);
  return kept.length === entries.length ? entries : kept;
}

/** What a page is shown: the first `MAX_LISTED`, code and players only. */
export function listed(entries: ListEntries): OpenRoom[] {
  return entries.slice(0, MAX_LISTED).map(({ code, players }) => ({ code, players }));
}

export const isFull = (room: OpenRoom): boolean => room.players >= MAX_PLAYERS;

/** The list's one message (contracts/relay-protocol.md). */
export function encodeList(rooms: readonly OpenRoom[]): string {
  return JSON.stringify({ t: 'list', rooms: rooms.map(({ code, players }) => [code, players]) });
}

/** The rooms of a list message, or null when anything in it is out of shape. */
export function parseList(text: string): OpenRoom[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Object.keys(data).length !== 2) return null;
  const { t, rooms } = data as { t?: unknown; rooms?: unknown };
  if (t !== 'list' || !Array.isArray(rooms) || rooms.length > MAX_LISTED) return null;
  const list: OpenRoom[] = [];
  for (const entry of rooms as unknown[]) {
    if (!Array.isArray(entry) || entry.length !== 2) return null;
    const [code, players] = entry as unknown[];
    if (typeof code !== 'string' || !isRoomCode(code)) return null;
    if (typeof players !== 'number' || !Number.isInteger(players)) return null;
    if (players < 1 || players > MAX_PLAYERS) return null;
    if (list.some((room) => room.code === code)) return null;
    list.push({ code, players });
  }
  return list;
}

export type ListState = 'closed' | 'connecting' | 'open' | 'failed';

/** What the list's screen says: `empty` only with an answer in hand. */
export function listView(
  state: ListState,
  rooms: readonly OpenRoom[],
): 'connecting' | 'failed' | 'empty' | 'rooms' {
  if (state === 'failed') return 'failed';
  if (state !== 'open') return 'connecting';
  return rooms.length === 0 ? 'empty' : 'rooms';
}
