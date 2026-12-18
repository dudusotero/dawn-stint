import { describe, expect, it } from 'vitest';
import {
  LOBBY_HOLD_MS,
  RACE_HOLD_MS,
  advance,
  canStart,
  createRoom,
  endRace,
  expire,
  hasEnded,
  isRoomCode,
  join,
  leave,
  lose,
  setAway,
  start,
  type Room,
} from '../../src/net/room';

const key = (i: number) => `seat-key-${String(i).padStart(8, '0')}`;

function seated(count: number): Room {
  let room = createRoom('ABCD');
  for (let i = 1; i <= count; i++) {
    const result = join(room, { seat: key(i), nickname: `P${i}`, create: i === 1 });
    if (!result.ok) throw new Error(result.error);
    room = result.room;
  }
  return room;
}

const PARAMS = { seed: 9, target: null, day: null };

describe('room rules (spec 013 FR-002, FR-003, SC-001)', () => {
  it('codes are 4 letters without I and O', () => {
    expect(isRoomCode('ABCD')).toBe(true);
    expect(isRoomCode('ABCI')).toBe(false);
    expect(isRoomCode('ABC')).toBe(false);
    expect(isRoomCode('abcd')).toBe(false);
  });

  it('a creator hosts; joiners take the lowest free number; a ninth is refused', () => {
    let room = seated(3);
    expect(room.host).toBe(1);
    room = leave(room, 2);
    const back = join(room, { seat: key(9), nickname: 'New', create: false });
    expect(back.ok && back.number).toBe(2);
    const full = seated(8);
    expect(join(full, { seat: key(10), nickname: 'X', create: false })).toEqual({
      ok: false,
      error: 'full',
    });
  });

  it('a code with no room, and creating over a live room, are refused', () => {
    expect(join(createRoom('ABCD'), { seat: key(1), nickname: 'A', create: false })).toEqual({
      ok: false,
      error: 'no-room',
    });
    expect(join(seated(1), { seat: key(5), nickname: 'A', create: true })).toEqual({
      ok: false,
      error: 'taken',
    });
  });

  it('the host passes to the player present longest; the room ends with its last player', () => {
    let room = seated(3);
    room = leave(room, 1);
    expect(room.host).toBe(2);
    room = leave(leave(room, 2), 3);
    expect(hasEnded(room)).toBe(true);
  });

  it('Start is offered to the host only, with 2 or more present and nobody racing', () => {
    expect(canStart(seated(1), 1)).toBe(false);
    const two = seated(2);
    expect(canStart(two, 2)).toBe(false);
    expect(canStart(two, 1)).toBe(true);
    const started = start(two, 1, PARAMS, 1000)!;
    expect(started.phase).toBe('countdown');
    expect(started.race?.startAt).toBe(4000);
    expect(started.seats.every((s) => s.racing)).toBe(true);
    expect(advance(started, 3999).phase).toBe('countdown');
    expect(advance(started, 4000).phase).toBe('race');
  });

  it('a late joiner waits: not racing, and Start stays closed while anyone races', () => {
    const racing = advance(start(seated(2), 1, PARAMS, 0)!, 5000);
    const late = join(racing, { seat: key(3), nickname: 'Late', create: false });
    if (!late.ok) throw new Error();
    expect(late.room.seats.find((s) => s.number === 3)?.racing).toBe(false);
    expect(canStart(late.room, 1)).toBe(false);
  });

  it('holds a lost seat 360 s in a race and 15 s in the lobby, and gives it back', () => {
    const lobby = lose(seated(2), 2, 0);
    expect(expire(lobby, LOBBY_HOLD_MS - 1).seats).toHaveLength(2);
    expect(expire(lobby, LOBBY_HOLD_MS).seats).toHaveLength(1);
    const racing = lose(advance(start(seated(2), 1, PARAMS, 0)!, 3000), 2, 10_000);
    expect(expire(racing, 10_000 + RACE_HOLD_MS - 1).seats).toHaveLength(2);
    expect(expire(racing, 10_000 + RACE_HOLD_MS).seats).toHaveLength(1);
    const back = join(racing, { seat: key(2), nickname: 'P2', create: false });
    expect(back.ok && back.number).toBe(2);
    expect(back.ok && back.replaced).toBe(false);
    expect(back.ok && back.room.seats[1]?.connected).toBe(true);
  });

  it('a second page with a connected seat key replaces the first', () => {
    const again = join(seated(2), { seat: key(2), nickname: 'P2', create: false });
    expect(again.ok && again.replaced).toBe(true);
  });

  it('back to the lobby when nobody races; away states kept per player until the end', () => {
    let room = advance(start(seated(2), 1, PARAMS, 0)!, 3000);
    room = setAway(room, 2, '{"tick":5}');
    expect(room.seats[1]?.away).toBe(true);
    expect(room.seats[1]?.awayState).toBe('{"tick":5}');
    room = endRace(room, 1);
    expect(advance(room, 9000).phase).toBe('race');
    room = advance(endRace(room, 2), 9000);
    expect(room.phase).toBe('lobby');
    expect(room.race).toBeNull();
    expect(room.seats[1]?.awayState).toBeNull();
    expect(canStart(room, 1)).toBe(true);
  });
});
