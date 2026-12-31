/**
 * A room's rules as the relay applies them (spec 013 FR-002, FR-003, FR-006, FR-007; data-model.md
 * Room): pure functions of plain data and a time in ms, so they are unit-tested without a network.
 * They hold no game rule: the pages tell the room how each player's race ended (`reportEnd`), and
 * the room keeps the race's table of ends (spec 014 research R1, R3).
 */
import type { CarId } from '../assets/cars';
import { COUNT_TICKS } from '../core/count';
import { DAY_TICKS } from '../core/day-clock';
import { IDLE_OUT_TICKS } from '../core/idle';
import {
  MAX_AWAY_TICK,
  MAX_OVERTAKES,
  PROTOCOL_VERSION,
  isReachable,
  type RaceParams,
  type Status,
} from './protocol';
import { shownName } from './names';
import type { EndKind, Entry, Report } from './standings';

export const MAX_PLAYERS = 8;
/**
 * A racing seat lost with no away state (a page dropped while shown) is held this long, then goes
 * out (spec 047 FR-004): the 30 s a player may go without a command.
 */
export const SHOWN_HOLD_MS = 30_000;
/**
 * A racing seat lost while away is held this long: the pages carrying its car report its end by
 * the idle rule at most 30 s after its last command, which came before it hid.
 */
export const AWAY_HOLD_MS = 40_000;
export const LOBBY_HOLD_MS = 15_000;
/**
 * A racing seat whose page is connected and shown sends 10 statuses a second. One that says nothing
 * for this long is a phone that froze before it could say it was hidden (the race began while it
 * was in another app) or a connection that hangs: it goes out as a lost one does, so nobody waits
 * for it. The 30 s a player may go without a command, after the race's 4 s count, and a second.
 */
export const SILENT_HOLD_MS = 35_000;
/**
 * What a racing seat released after its connection was lost becomes (the owner's decision of
 * 2026-12-30): out "stopped driving" with its last status's mark. The one switch, should the owner
 * choose "Left" (`'released'`: no mark, below everyone) instead.
 */
export const LOST_SEAT_END: EndKind = 'stopped';
/** Room codes: 4 letters without I and O. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;

/**
 * The rematch count (spec 051 FR-005): a guest's Rematch starts it, and the race starts when every
 * connected player is ready or when it runs out, whichever comes first. The one constant.
 */
export const REMATCH_MS = 15_000;

/**
 * A rematch asked for by a guest (spec 051 FR-005, data-model.md Rematch request), in the relay's
 * memory only: when the count began, the ready seats in the order of their presses and the race
 * settings sent by the press that began it.
 */
export interface Rematch {
  readonly startAt: number;
  readonly ready: readonly number[];
  readonly params: RaceParams;
}

/** A room's phase: the race starts at the host's press, its count being the race's own (spec 049). */
export type Phase = 'lobby' | 'race';

export interface Seat {
  readonly number: number;
  readonly nickname: string;
  /**
   * The name every page shows (spec 051 FR-007): decided when the seat is made, the nickname with a
   * number when another present seat shows the same, and kept while the seat lasts.
   */
  readonly name: string;
  /** The page's seat key (research R8); never sent to the other pages. */
  readonly seat: string;
  /** Join order: the smallest present is the host. */
  readonly order: number;
  readonly connected: boolean;
  /** Ms the connection was lost, or null while connected. */
  readonly lostAt: number | null;
  readonly away: boolean;
  readonly racing: boolean;
  /** Took part in the room's current or last race. */
  readonly raced: boolean;
  /** The car the player joined with, kept as long as the seat (spec 022 FR-007). */
  readonly car: CarId;
  /** The race state sent on hide (JSON), kept for the room's life only. */
  readonly awayState: string | null;
}

/** An entry of the race's table as the relay keeps it. */
export interface RaceEntry extends Entry {
  /** The player's seat key, so they find their entry again; never sent. */
  readonly seat: string;
  /** The last status received; never sent in the table. */
  readonly last: Status | null;
}

export interface RoomRace {
  /** One more for each race of the room, from 1. */
  readonly id: number;
  readonly seed: number;
  readonly target: number | null;
  readonly day: number | null;
  /** Ms of the race's tick 0: the host's press (spec 049). */
  readonly startAt: number;
  /** Who races, fixed at the start but for their ends. */
  readonly entries: readonly RaceEntry[];
}

export interface Room {
  readonly code: string;
  readonly phase: Phase;
  readonly host: number | null;
  readonly seats: readonly Seat[];
  readonly nextOrder: number;
  /** The race under way, or the last one (its table stays until the next start). */
  readonly race: RoomRace | null;
  /** The races started. */
  readonly races: number;
  /** On the list of open rooms while it can start a race (spec 015); private at first. */
  readonly open: boolean;
  /** The rematch count under way, or null (spec 051 FR-005). */
  readonly rematch: Rematch | null;
}

export function isRoomCode(code: string): boolean {
  if (code.length !== CODE_LENGTH) return false;
  for (const letter of code) if (!CODE_LETTERS.includes(letter)) return false;
  return true;
}

export function createRoom(code: string): Room {
  return {
    code,
    phase: 'lobby',
    host: null,
    seats: [],
    nextOrder: 0,
    race: null,
    races: 0,
    open: false,
    rematch: null,
  };
}

/** The room with its host recomputed: the present seat that joined first. */
function withHost(room: Room): Room {
  let host: Seat | null = null;
  for (const seat of room.seats) if (host === null || seat.order < host.order) host = seat;
  return { ...room, host: host?.number ?? null };
}

function update(room: Room, number: number, change: Partial<Seat>): Room {
  return {
    ...room,
    seats: room.seats.map((seat) => (seat.number === number ? { ...seat, ...change } : seat)),
  };
}

function updateEntry(room: Room, number: number, change: Partial<RaceEntry>): Room {
  if (room.race === null) return room;
  const entries = room.race.entries.map((e) => (e.n === number ? { ...e, ...change } : e));
  return { ...room, race: { ...room.race, entries } };
}

/** The race tick its players start on: a sunrise, later than 0 with the host's `?day`. */
export function startTickOf(race: Pick<RoomRace, 'day'>): number {
  return ((race.day ?? 1) - 1) * DAY_TICKS;
}

/** The room's race tick at `now`, kept within the race's first tick and `MAX_AWAY_TICK`. */
export function roomTick(race: RoomRace, now: number): number {
  const first = startTickOf(race);
  const tick = first + Math.floor(((now - race.startAt) * 60) / 1000);
  return Math.min(MAX_AWAY_TICK, Math.max(first, tick));
}

/** Two or more players race: their own pages decide their ends, and a proxy's may be taken back. */
export function isOpen(race: RoomRace): boolean {
  return race.entries.filter((entry) => entry.end === null).length >= 2;
}

/** A page's tick may be this far past the room's (its clock starts with a message's delay). */
const TICK_SLACK = 60;

/** Whether `tick` can be reached in the room's race at `now`: a made-up one would hold it up. */
export function isTimely(race: RoomRace, tick: number, now: number): boolean {
  return tick >= startTickOf(race) && tick <= roomTick(race, now) + TICK_SLACK;
}

export type JoinError = 'no-room' | 'full' | 'taken';

export type JoinResult =
  | { readonly ok: true; readonly room: Room; readonly number: number; readonly replaced: boolean }
  | { readonly ok: false; readonly error: JoinError };

/**
 * A page joins: a known seat key takes its seat back (`replaced` when that seat was connected),
 * keeping its shown name;
 * the key of a player of the race, its seat released since, takes its number back when free, to
 * watch or see the standings (spec 014 R8); otherwise the lowest free number. `create` asks for a new room (refused when the room has seats);
 * without it a room with no seat does not exist.
 */
export function join(
  room: Room,
  request: {
    readonly seat: string;
    readonly nickname: string;
    readonly car: CarId;
    readonly create: boolean;
  },
): JoinResult {
  const known = room.seats.find((seat) => seat.seat === request.seat);
  if (known) {
    const next = update(room, known.number, {
      connected: true,
      lostAt: null,
      nickname: request.nickname,
    });
    return { ok: true, room: next, number: known.number, replaced: known.connected };
  }
  if (request.create && room.seats.length > 0) return { ok: false, error: 'taken' };
  if (!request.create && room.seats.length === 0) return { ok: false, error: 'no-room' };
  if (room.seats.length >= MAX_PLAYERS) return { ok: false, error: 'full' };
  const isFree = (n: number): boolean => room.seats.every((seat) => seat.number !== n);
  const entry = room.race?.entries.find((e) => e.seat === request.seat && isFree(e.n));
  let number = entry?.n ?? 1;
  while (!isFree(number)) number += 1;
  const seat: Seat = {
    number,
    nickname: request.nickname,
    name: shownName(
      request.nickname,
      room.seats.map((s) => s.name),
    ),
    seat: request.seat,
    order: room.nextOrder,
    connected: true,
    lostAt: null,
    away: false,
    racing: false,
    raced: entry !== undefined,
    car: request.car,
    awayState: null,
  };
  const seats = [...room.seats, seat].sort((a, b) => a.number - b.number);
  return {
    ok: true,
    room: withHost({ ...room, seats, nextOrder: room.nextOrder + 1 }),
    number,
    replaced: false,
  };
}

/** The connection of seat `number` is lost at `now`; the seat is held (`expire`). */
export function lose(room: Room, number: number, now: number): Room {
  return update(room, number, { connected: false, lostAt: now });
}

/**
 * The end of a racing player whose seat is released at `now` (spec 047 FR-004): `kind` at the
 * room's tick with the mark (day and metres) and the overtakes of their last status, or the race's
 * start day, 0 m and 0 with none, kept within what the pages accept (research R11): rounded down,
 * never past the bound. A seat that already ended keeps its end.
 */
function release(room: Room, number: number, now: number, kind: EndKind): Room {
  const entry = room.race?.entries.find((e) => e.n === number);
  if (room.race === null || !entry || entry.end !== null) return room;
  const first = startTickOf(room.race);
  // A car end is never on the race's first tick (the pages refuse it there).
  const tick = Math.max(roomTick(room.race, now), kind === 'released' ? first : first + 1);
  const last = entry.last;
  const metres = last?.markDistance ?? 0;
  const distance = isReachable(metres, tick) ? Math.floor(metres * 100) / 100 : 0;
  const startDay = room.race.day ?? 1;
  const day = Math.min(Math.floor(tick / DAY_TICKS) + 1, Math.max(1, last?.markDay ?? startDay));
  const overtakes = Math.min(MAX_OVERTAKES, last?.overtakes ?? 0);
  const end = { kind, tick, day, distance, overtakes, own: false };
  return updateEntry(room, number, { end });
}

/** Seat `number` leaves the room at `now` (Leave race: "Left"); the host passes on at once. */
export function leave(room: Room, number: number, now: number, kind: EndKind = 'released'): Room {
  const seat = room.seats.find((s) => s.number === number);
  const released = seat?.racing ? release(room, number, now, kind) : room;
  return withHost({ ...released, seats: room.seats.filter((s) => s.number !== number) });
}

/** The hold of a lost seat: 30 s racing and shown, 40 s racing and away, else the lobby's 15 s. */
export function holdOf(seat: Seat): number {
  if (!seat.racing) return LOBBY_HOLD_MS;
  return seat.away ? AWAY_HOLD_MS : SHOWN_HOLD_MS;
}

/** Releases every lost seat whose hold has run out at `now`; a racing one goes out `LOST_SEAT_END`. */
export function expire(room: Room, now: number): Room {
  let next = room;
  for (const seat of room.seats) {
    if (seat.lostAt !== null && now - seat.lostAt >= holdOf(seat)) {
      next = leave(next, seat.number, now, LOST_SEAT_END);
    }
  }
  return next;
}

/**
 * Puts out, `LOST_SEAT_END`, every racing seat that is connected, not away and silent for
 * `SILENT_HOLD_MS` at `now`; `heard` gives the ms of each player's last message (the race's start
 * counts as one). They keep their seat: the page may wake. The same room when nobody is silent.
 */
export function expireSilent(room: Room, heard: ReadonlyMap<number, number>, now: number): Room {
  const race = room.race;
  if (race === null) return room;
  let next = room;
  for (const seat of room.seats) {
    if (!seat.racing || !seat.connected || seat.away) continue;
    if (now - Math.max(race.startAt, heard.get(seat.number) ?? 0) < SILENT_HOLD_MS) continue;
    next = update(release(next, seat.number, now, LOST_SEAT_END), seat.number, { racing: false });
  }
  return next;
}

/** Whether the relay takes a page's `hello`: only from a page of this protocol version (spec 047 R11). */
export function acceptsHello(hello: { readonly v: number }): boolean {
  return hello.v === PROTOCOL_VERSION;
}

/** A room with no seat has ended. */
export function hasEnded(room: Room): boolean {
  return room.seats.length === 0;
}

/** The switch "Open to everyone", for the host only (spec 015 FR-001): the same room otherwise. */
export function setOpen(room: Room, from: number, open: boolean): Room {
  return room.host !== from || room.open === open ? room : { ...room, open };
}

export function anyoneRacing(room: Room): boolean {
  return room.seats.some((seat) => seat.racing);
}

/**
 * The host's Start (and their Rematch, the same message) starts the race at once, in the lobby,
 * with 2 or more players connected and nobody racing; a guest's press is a rematch request (`ask`).
 */
export function canStart(room: Room, number: number): boolean {
  const connected = room.seats.filter((seat) => seat.connected).length;
  return room.phase === 'lobby' && room.host === number && connected >= 2 && !anyoneRacing(room);
}

/**
 * The host starts the race at `now`: every connected player races from tick 0 there, its count
 * being the race's own first ticks (spec 049 FR-006). It ends a rematch count under way.
 */
export function start(room: Room, number: number, params: RaceParams, now: number): Room | null {
  return canStart(room, number) ? begin(room, params, now) : null;
}

/** Every connected player races from `now`, with `params` (the host's press or a rematch count). */
function begin(room: Room, params: RaceParams, now: number): Room {
  return {
    ...room,
    phase: 'race',
    rematch: null,
    race: {
      id: room.races + 1,
      seed: params.seed,
      target: params.target,
      day: params.day,
      startAt: now,
      entries: room.seats
        .filter((seat) => seat.connected)
        .map((s) => ({
          n: s.number,
          nick: s.nickname,
          name: s.name,
          seat: s.seat,
          end: null,
          last: null,
        })),
    },
    races: room.races + 1,
    seats: room.seats.map((seat) => ({
      ...seat,
      racing: seat.connected,
      raced: seat.connected,
      away: false,
      awayState: null,
    })),
  };
}

const connectedCount = (room: Room): number => room.seats.filter((s) => s.connected).length;

/**
 * Whether a guest's Rematch counts (spec 051 FR-005): a connected guest of a room whose race has
 * ended, in the lobby with 2 or more connected and nobody racing, not yet ready.
 */
export function canAsk(room: Room, number: number): boolean {
  const seat = room.seats.find((s) => s.number === number);
  return (
    seat !== undefined &&
    seat.connected &&
    room.host !== number &&
    room.phase === 'lobby' &&
    room.race !== null &&
    connectedCount(room) >= 2 &&
    !anyoneRacing(room) &&
    !(room.rematch?.ready.includes(number) ?? false)
  );
}

/**
 * Player `number` presses Rematch (or Start) at `now` with their page's race settings (spec 051
 * FR-005): the host starts the race at once, also during a count; a guest begins the count, or joins
 * the one under way as ready without restarting it. Null when the press does nothing.
 */
export function ask(room: Room, number: number, params: RaceParams, now: number): Room | null {
  if (canStart(room, number)) return begin(room, params, now);
  if (!canAsk(room, number)) return null;
  const rematch: Rematch =
    room.rematch === null
      ? { startAt: now, ready: [number], params }
      : { ...room.rematch, ready: [...room.rematch.ready, number] };
  return settleRematch({ ...room, rematch }, now);
}

/**
 * The rematch count at `now` (spec 051 FR-005): a mark goes with its seat's connection; with no mark
 * left, fewer than 2 connected or a race under way the count goes; once every connected player is
 * ready, or the count has run out, the race starts with the settings of the press that began it.
 * The same room when nothing changes.
 */
export function settleRematch(room: Room, now: number): Room {
  const rematch = room.rematch;
  if (rematch === null) return room;
  if (room.phase !== 'lobby' || anyoneRacing(room)) return { ...room, rematch: null };
  const ready = rematch.ready.filter((n) => room.seats.some((s) => s.number === n && s.connected));
  const connected = room.seats.filter((s) => s.connected);
  if (ready.length === 0 || connected.length < 2) return { ...room, rematch: null };
  if (now >= rematch.startAt + REMATCH_MS || connected.every((s) => ready.includes(s.number)))
    return begin(room, rematch.params, now);
  return ready.length === rematch.ready.length ? room : { ...room, rematch: { ...rematch, ready } };
}

/** The ms left of the rematch count at `now`, or null with none. */
export function rematchLeft(room: Room, now: number): number | null {
  return room.rematch === null
    ? null
    : Math.min(REMATCH_MS, Math.max(0, room.rematch.startAt + REMATCH_MS - now));
}

/** A race with nobody racing goes back to the lobby, its table kept for the standings. */
export function advance(room: Room): Room {
  if (room.phase !== 'lobby' && !anyoneRacing(room)) return { ...room, phase: 'lobby' };
  return room;
}

/** The last status of player `number`, for a released seat's distance and for who joins later. */
export function noteStatus(room: Room, number: number, status: Status): Room {
  return updateEntry(room, number, { last: status });
}

/**
 * Seat `number` is hidden with its race state (JSON, with the status it holds), or back (`null`).
 */
export function setAway(
  room: Room,
  number: number,
  state: string | null,
  status: Status | null = null,
): Room {
  const seat = room.seats.find((s) => s.number === number);
  if (!seat || !seat.racing) return room;
  const next = update(room, number, { away: state !== null, awayState: state });
  return status === null ? next : noteStatus(next, number, status);
}

/**
 * Player `from` tells that player `n`'s race ended (research R3): their own, over a proxy's while
 * the race is open; or an away player's with no end yet, after the last tick that player's own page
 * was still racing on. A win only once nobody else races. The same room when it is refused.
 */
export function reportEnd(room: Room, from: number, n: number, end: Report, now: number): Room {
  const { race } = room;
  const seat = room.seats.find((s) => s.number === n);
  const entry = race?.entries.find((e) => e.n === n);
  if (race === null || !seat?.raced || !entry || !isTimely(race, end.tick, now)) return room;
  if (end.kind === 'released' || (end.kind === 'won' && isOpen(race))) return room;
  if (isCarEnd(end.kind) && end.tick <= startTickOf(race)) return room;
  if (from === n) {
    if (entry.end !== null && !(isProxyOut(entry) && isOpen(race))) return room;
  } else {
    if (!seat.away || entry.end !== null) return room;
    const last = entry.last?.tick ?? 0;
    if (end.tick < last || (isCarEnd(end.kind) && end.tick === last)) return room;
    // The idle count grows by at most 1 a tick: no car stops before the last status allows.
    if (end.kind === 'stopped' && end.tick < earliestStop(race, entry.last)) return room;
  }
  const ended = updateEntry(room, n, { end: { ...end, own: from === n } });
  return update(ended, n, { racing: false, away: false, awayState: null });
}

/**
 * The tick the race's count ends (spec 049 FR-001): `COUNT_TICKS` for a race that starts at tick 0,
 * its start tick for a host `?day` room, which has no count. No idle tick is counted before it.
 */
export function countEnd(race: Pick<RoomRace, 'day'>): number {
  const first = startTickOf(race);
  return first === 0 ? COUNT_TICKS : first;
}

/**
 * The first tick a car can end `stopped` after its last status (the count's end with none); a
 * status sent during the count holds idle 0, so the count's end bounds it too (spec 049 R5).
 */
export function earliestStop(race: RoomRace, last: Status | null): number {
  const end = countEnd(race);
  return last === null
    ? end + IDLE_OUT_TICKS
    : Math.max(last.tick, end) + IDLE_OUT_TICKS - last.idle;
}

/** An end the rules give a car: out at a sunrise, busted (spec 026) or stopped driving (spec 047). */
const isCarEnd = (kind: string): boolean => isOutKind(kind) || kind === 'stopped';
/** The car ends a player's own page may take back from a proxy: never `stopped` (spec 047 R5). */
const isOutKind = (kind: string): boolean => kind === 'out' || kind === 'busted';
const isProxyOut = (entry: RaceEntry): boolean =>
  entry.end !== null && isOutKind(entry.end.kind) && !entry.end.own;

/**
 * Player `number` drives again: an away seat is back, and while the race is open a proxy's end for
 * their car is taken back (research R3). Null when there is nothing to come back from.
 */
export function comeBack(room: Room, number: number): Room | null {
  const seat = room.seats.find((s) => s.number === number);
  if (!seat) return null;
  if (seat.away) return setAway(room, number, null);
  const entry = room.race?.entries.find((e) => e.n === number);
  if (!seat.raced || !entry || !isProxyOut(entry)) return null;
  if (room.race === null || !isOpen(room.race)) return null;
  return update(updateEntry(room, number, { end: null }), number, { racing: true });
}

/** Ms since the race's tick 0 at `now` (never negative, spec 049), or null when no race runs. */
export function elapsedOf(room: Room, now: number): number | null {
  return room.race === null || room.phase === 'lobby' ? null : now - room.race.startAt;
}
