/**
 * A room's rules as the relay applies them (spec 013 FR-002, FR-003, FR-006, FR-007; data-model.md
 * Room): pure functions of plain data and a time in ms, so they are unit-tested without a network.
 * They hold no game rule: a race's end is told to the room by the pages (`endRace`).
 */

export const MAX_PLAYERS = 8;
/** A lost seat is held this long while its player races (two race days), else `LOBBY_HOLD_MS`. */
export const RACE_HOLD_MS = 360_000;
export const LOBBY_HOLD_MS = 15_000;
export const COUNTDOWN_MS = 3000;
/** Room codes: 4 letters without I and O. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;

export type Phase = 'lobby' | 'countdown' | 'race';

export interface Seat {
  readonly number: number;
  readonly nickname: string;
  /** The page's seat key (research R8); never sent to the other pages. */
  readonly seat: string;
  /** Join order: the smallest present is the host. */
  readonly order: number;
  readonly connected: boolean;
  /** Ms the connection was lost, or null while connected. */
  readonly lostAt: number | null;
  readonly away: boolean;
  readonly racing: boolean;
  /** The race state sent on hide (JSON), kept for the room's life only. */
  readonly awayState: string | null;
}

export interface RoomRace {
  readonly seed: number;
  readonly target: number | null;
  readonly day: number | null;
  /** Ms of the race's tick 0 (the countdown's end). */
  readonly startAt: number;
}

export interface Room {
  readonly code: string;
  readonly phase: Phase;
  readonly host: number | null;
  readonly seats: readonly Seat[];
  readonly nextOrder: number;
  readonly race: RoomRace | null;
}

export function isRoomCode(code: string): boolean {
  if (code.length !== CODE_LENGTH) return false;
  for (const letter of code) if (!CODE_LETTERS.includes(letter)) return false;
  return true;
}

export function createRoom(code: string): Room {
  return { code, phase: 'lobby', host: null, seats: [], nextOrder: 0, race: null };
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

export type JoinError = 'no-room' | 'full' | 'taken';

export type JoinResult =
  | { readonly ok: true; readonly room: Room; readonly number: number; readonly replaced: boolean }
  | { readonly ok: false; readonly error: JoinError };

/**
 * A page joins: a known seat key takes its seat back (`replaced` when that seat was connected);
 * otherwise the lowest free number. `create` asks for a new room (refused when the room has seats);
 * without it a room with no seat does not exist.
 */
export function join(
  room: Room,
  request: { readonly seat: string; readonly nickname: string; readonly create: boolean },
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
  let number = 1;
  while (room.seats.some((seat) => seat.number === number)) number += 1;
  const seat: Seat = {
    number,
    nickname: request.nickname,
    seat: request.seat,
    order: room.nextOrder,
    connected: true,
    lostAt: null,
    away: false,
    racing: false,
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

/** Seat `number` leaves the room; the host passes on at once. */
export function leave(room: Room, number: number): Room {
  return withHost({ ...room, seats: room.seats.filter((seat) => seat.number !== number) });
}

/** Releases every lost seat whose hold has run out at `now`. */
export function expire(room: Room, now: number): Room {
  const kept = room.seats.filter(
    (seat) =>
      seat.lostAt === null || now - seat.lostAt < (seat.racing ? RACE_HOLD_MS : LOBBY_HOLD_MS),
  );
  return kept.length === room.seats.length ? room : withHost({ ...room, seats: kept });
}

/** A room with no seat has ended. */
export function hasEnded(room: Room): boolean {
  return room.seats.length === 0;
}

export function anyoneRacing(room: Room): boolean {
  return room.seats.some((seat) => seat.racing);
}

/** Start is offered to the host only, in the lobby, with 2 or more players and nobody racing. */
export function canStart(room: Room, number: number): boolean {
  return (
    room.phase === 'lobby' && room.host === number && room.seats.length >= 2 && !anyoneRacing(room)
  );
}

/** The host starts the countdown at `now`: every connected player races; tick 0 is 3 s later. */
export function start(
  room: Room,
  number: number,
  params: { readonly seed: number; readonly target: number | null; readonly day: number | null },
  now: number,
): Room | null {
  if (!canStart(room, number)) return null;
  return {
    ...room,
    phase: 'countdown',
    race: { ...params, startAt: now + COUNTDOWN_MS },
    seats: room.seats.map((seat) => ({
      ...seat,
      racing: seat.connected,
      away: false,
      awayState: null,
    })),
  };
}

/** The countdown becomes the race at tick 0; a race with nobody racing goes back to the lobby. */
export function advance(room: Room, now: number): Room {
  if (room.phase === 'countdown' && room.race !== null && now >= room.race.startAt) {
    return { ...room, phase: 'race' };
  }
  if (room.phase !== 'lobby' && !anyoneRacing(room)) {
    return { ...room, phase: 'lobby', race: null };
  }
  return room;
}

/** Seat `number` is hidden with its race state (JSON), or back (`null`). */
export function setAway(room: Room, number: number, state: string | null): Room {
  const seat = room.seats.find((s) => s.number === number);
  if (!seat || !seat.racing) return room;
  return update(room, number, { away: state !== null, awayState: state });
}

/** Seat `number`'s race has ended (by the rules, told by a page). */
export function endRace(room: Room, number: number): Room {
  return update(room, number, { racing: false, away: false, awayState: null });
}

/** Ms since the race's tick 0 at `now`, or null when no race runs. */
export function elapsedOf(room: Room, now: number): number | null {
  return room.race === null ? null : now - room.race.startAt;
}
