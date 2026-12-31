import { describe, expect, it } from 'vitest';
import {
  AWAY_HOLD_MS,
  LOBBY_HOLD_MS,
  LOST_SEAT_END,
  SHOWN_HOLD_MS,
  SILENT_HOLD_MS,
  acceptsHello,
  advance,
  canStart,
  comeBack,
  countEnd,
  earliestStop,
  elapsedOf,
  createRoom,
  expire,
  expireSilent,
  hasEnded,
  isRoomCode,
  join,
  leave,
  lose,
  noteStatus,
  reportEnd,
  setAway,
  setOpen,
  start,
  startTickOf,
  type Room,
} from '../../src/net/room';
import type { CarId } from '../../src/assets/cars';
import { DAY_TICKS } from '../../src/core/day-clock';
import type { Report } from '../../src/net/standings';

const key = (i: number) => `seat-key-${String(i).padStart(8, '0')}`;

function seated(count: number): Room {
  let room = createRoom('ABCD');
  for (let i = 1; i <= count; i++) {
    const result = join(room, {
      seat: key(i),
      nickname: `P${i}`,
      car: 'earlyRiser',
      create: i === 1,
    });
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
    room = leave(room, 2, 0);
    const back = join(room, { seat: key(9), nickname: 'New', car: 'earlyRiser', create: false });
    expect(back.ok && back.number).toBe(2);
    const full = seated(8);
    expect(join(full, { seat: key(10), nickname: 'X', car: 'earlyRiser', create: false })).toEqual({
      ok: false,
      error: 'full',
    });
  });

  it('a code with no room, and creating over a live room, are refused', () => {
    expect(
      join(createRoom('ABCD'), { seat: key(1), nickname: 'A', car: 'earlyRiser', create: false }),
    ).toEqual({
      ok: false,
      error: 'no-room',
    });
    expect(
      join(seated(1), { seat: key(5), nickname: 'A', car: 'earlyRiser', create: true }),
    ).toEqual({
      ok: false,
      error: 'taken',
    });
  });

  it('the host passes to the player present longest; the room ends with its last player', () => {
    let room = seated(3);
    room = leave(room, 1, 0);
    expect(room.host).toBe(2);
    room = leave(leave(room, 2, 0), 3, 0);
    expect(hasEnded(room)).toBe(true);
  });

  it('Start is offered to the host only, with 2 or more present and nobody racing', () => {
    expect(canStart(seated(1), 1)).toBe(false);
    const two = seated(2);
    expect(canStart(two, 2)).toBe(false);
    expect(canStart(two, 1)).toBe(true);
    // Spec 049: straight from the lobby to the race, its tick 0 at the press.
    const started = start(two, 1, PARAMS, 1000)!;
    expect(started.phase).toBe('race');
    expect(started.race?.startAt).toBe(1000);
    expect(elapsedOf(started, 1000)).toBe(0);
    expect(started.seats.every((s) => s.racing)).toBe(true);
    expect(advance(started)).toBe(started);
  });

  it('a late joiner waits: not racing, and Start stays closed while anyone races', () => {
    const racing = start(seated(2), 1, PARAMS, 0)!;
    const late = join(racing, { seat: key(3), nickname: 'Late', car: 'earlyRiser', create: false });
    if (!late.ok) throw new Error();
    expect(late.room.seats.find((s) => s.number === 3)?.racing).toBe(false);
    expect(canStart(late.room, 1)).toBe(false);
  });

  it('holds a lost seat 360 s in a race and 15 s in the lobby, and gives it back', () => {
    const lobby = lose(seated(2), 2, 0);
    expect(expire(lobby, LOBBY_HOLD_MS - 1).seats).toHaveLength(2);
    expect(expire(lobby, LOBBY_HOLD_MS).seats).toHaveLength(1);
    const racing = lose(start(seated(2), 1, PARAMS, 3000)!, 2, 10_000);
    expect(expire(racing, 10_000 + SHOWN_HOLD_MS - 1).seats).toHaveLength(2);
    expect(expire(racing, 10_000 + SHOWN_HOLD_MS).seats).toHaveLength(1);
    const back = join(racing, { seat: key(2), nickname: 'P2', car: 'earlyRiser', create: false });
    expect(back.ok && back.number).toBe(2);
    expect(back.ok && back.replaced).toBe(false);
    expect(back.ok && back.room.seats[1]?.connected).toBe(true);
  });

  it('a second page with a connected seat key replaces the first', () => {
    const again = join(seated(2), {
      seat: key(2),
      nickname: 'P2',
      car: 'earlyRiser',
      create: false,
    });
    expect(again.ok && again.replaced).toBe(true);
  });

  it('back to the lobby when nobody races, the race’s table kept until the next start', () => {
    let room = racing(2);
    room = setAway(room, 2, '{"tick":5}');
    expect(room.seats[1]?.away).toBe(true);
    expect(room.seats[1]?.awayState).toBe('{"tick":5}');
    room = reportEnd(room, 1, 1, OUT, SUNRISE);
    expect(advance(room).phase).toBe('race');
    room = advance(reportEnd(room, 1, 2, WON, SUNRISE));
    expect(room.phase).toBe('lobby');
    expect(room.race?.entries.map((e) => e.end?.kind)).toEqual(['out', 'won']);
    expect(elapsedOf(room, SUNRISE)).toBeNull();
    expect(room.seats[1]?.awayState).toBeNull();
    expect(canStart(room, 1)).toBe(true);
  });
});

/** Ms of the first sunrise of a race started at 0. */
const SUNRISE = 3000 + (DAY_TICKS * 1000) / 60;
const OUT: Report = { kind: 'out', tick: DAY_TICKS, day: 1, distance: 100, overtakes: 0 };
const WON: Report = { kind: 'won', tick: DAY_TICKS, day: 2, distance: 100, overtakes: 5 };
const status = (tick: number, distance: number, markDistance = distance, overtakes = 0) => ({
  tick,
  distance,
  offset: 0,
  speed: 30,
  heading: 0,
  left: 60,
  crash: false,
  overtakes,
  idle: 0,
  driven: true,
  markDay: Math.floor(tick / DAY_TICKS) + 1,
  markDistance,
});
/** A race of `count` players under way, its tick 0 at 3000 ms (the host's press, spec 049). */
function racing(count: number): Room {
  return start(seated(count), 1, PARAMS, 3000)!;
}
const endOf = (room: Room, n: number) => room.race?.entries.find((e) => e.n === n)?.end;
const away = (room: Room, n: number): Room => setAway(room, n, '{}');

describe('the race’s table (spec 014 research R3, R8 to R11)', () => {
  it('a player’s own page beats a proxy while two or more race', () => {
    const proxy = reportEnd(away(racing(3), 2), 1, 2, OUT, SUNRISE);
    expect(endOf(proxy, 2)).toEqual({ ...OUT, own: false });
    expect(proxy.seats[1]).toMatchObject({ racing: false, away: false, raced: true });
    const own = reportEnd(proxy, 2, 2, { ...OUT, distance: 140 }, SUNRISE);
    expect(endOf(own, 2)).toMatchObject({ distance: 140, own: true });
    // Their own end stays: neither another report nor `back` changes it.
    expect(reportEnd(own, 2, 2, OUT, SUNRISE)).toBe(own);
    expect(comeBack(own, 2)).toBeNull();
  });

  it('`back` takes a proxy’s end away while two or more race', () => {
    const proxy = reportEnd(away(racing(3), 2), 1, 2, OUT, SUNRISE);
    const back = comeBack(proxy, 2)!;
    expect(endOf(back, 2)).toBeNull();
    expect(back.seats[1]?.racing).toBe(true);
    expect(comeBack(away(racing(2), 2), 2)?.seats[1]?.away).toBe(false);
    expect(comeBack(racing(2), 2)).toBeNull();
  });

  it('a decided race is final', () => {
    const closed = reportEnd(away(racing(2), 2), 1, 2, OUT, SUNRISE);
    expect(comeBack(closed, 2)).toBeNull();
    expect(reportEnd(closed, 2, 2, { ...OUT, distance: 140 }, SUNRISE)).toBe(closed);
    // The last one's end is the first accepted: also their proxy's, also after the others' ends.
    const done = reportEnd(closed, 1, 1, WON, SUNRISE);
    expect(endOf(done, 1)).toEqual({ ...WON, own: true });
    expect(reportEnd(done, 1, 1, OUT, SUNRISE)).toBe(done);
  });

  it('takes a bust by the police as an out end, its proxy’s report overturned by the player’s own page (spec 026)', () => {
    const BUSTED: Report = { kind: 'busted', tick: 1004, day: 1, distance: 397, overtakes: 0 };
    const at = 3000 + (1004 * 1000) / 60;
    const proxy = reportEnd(away(racing(3), 2), 1, 2, BUSTED, at);
    expect(endOf(proxy, 2)).toEqual({ ...BUSTED, own: false });
    expect(proxy.seats[1]).toMatchObject({ racing: false, away: false, raced: true });
    // The player's own page says otherwise while two or more race: its word wins.
    const own = reportEnd(proxy, 2, 2, { ...OUT, distance: 140 }, SUNRISE);
    expect(endOf(own, 2)).toMatchObject({ kind: 'out', distance: 140, own: true });
    // `back` takes a proxy's bust away too.
    expect(endOf(comeBack(proxy, 2)!, 2)).toBeNull();
    // A bust leaving one player racing decides the race: that player wins on the bust's tick.
    const two = reportEnd(racing(2), 2, 2, BUSTED, at);
    expect(endOf(two, 2)).toEqual({ ...BUSTED, own: true });
    const done = reportEnd(two, 1, 1, { ...WON, tick: 1004, day: 1 }, at);
    expect(endOf(done, 1)).toMatchObject({ kind: 'won', tick: 1004 });
    // A bust at the race's first tick or before it is refused, like an out end.
    expect(reportEnd(racing(2), 2, 2, { ...BUSTED, tick: 0 }, at)).toEqual(racing(2));
  });

  it('refuses a made-up report', () => {
    const room = racing(3);
    const refused = (from: number, n: number, end: Report, now = SUNRISE, on = room): void =>
      expect(reportEnd(on, from, n, end, now)).toBe(on);
    refused(1, 2, OUT); // not away
    refused(1, 7, OUT); // not in the race
    refused(1, 1, WON); // others race
    refused(1, 1, OUT, SUNRISE - 2000); // a sunrise still to come
    refused(1, 1, { ...OUT, tick: 0 }); // before any day ended
    refused(1, 1, { kind: 'released', tick: 5, day: 1, distance: 0, overtakes: 0 });
    const late = join(room, { seat: key(9), nickname: 'New', car: 'earlyRiser', create: false });
    if (!late.ok) throw new Error();
    refused(4, 4, OUT, SUNRISE, late.room); // waits in the lobby
  });

  it('refuses a proxy’s end at a tick the player’s own page was past and still racing', () => {
    const later = SUNRISE + 60_000;
    const driven = away(noteStatus(racing(3), 2, status(DAY_TICKS + 20, 6000)), 2);
    expect(reportEnd(driven, 1, 2, OUT, later)).toBe(driven);
    const before = away(noteStatus(racing(3), 2, status(DAY_TICKS - 20, 6000)), 2);
    expect(endOf(reportEnd(before, 1, 2, OUT, later), 2)).toMatchObject({ tick: DAY_TICKS });
  });

  it('releases a seat at the room’s tick with the last status’s mark and overtakes', () => {
    const room = noteStatus(racing(3), 2, status(100, 60, 45.678, 4));
    const end = { kind: 'released', day: 1, distance: 45.67, overtakes: 4, own: false };
    expect(endOf(leave(room, 2, 13_000), 2)).toEqual({ ...end, tick: 600 });
    // A seat lost while shown (spec 047 FR-004, the owner's decision): out "stopped driving" with
    // that mark 30 s after the loss.
    const lost = expire(lose(room, 2, 13_000), 13_000 + SHOWN_HOLD_MS);
    expect(endOf(lost, 2)).toEqual({ ...end, kind: 'stopped', tick: 600 + 1800 });
    // A distance the pages would refuse is not passed on.
    const far = noteStatus(racing(3), 2, status(100, 10, 1e9));
    expect(endOf(leave(far, 2, 13_000), 2)).toMatchObject({ distance: 0 });
    // Nor one just under the bound (166.6667 m at tick 100) rounded past it.
    const near = noteStatus(racing(3), 2, status(100, 10, 166.6666));
    const atTick100 = 3000 + 1670;
    expect(endOf(leave(near, 2, atTick100), 2)).toMatchObject({ tick: 100, distance: 166.66 });
  });

  it('a race left to one player at its press is won at its first tick', () => {
    const room = leave(start(seated(2), 1, { ...PARAMS, day: 6 }, 0)!, 2, 0);
    const tick = startTickOf({ day: 6 });
    expect(endOf(room, 2)).toMatchObject({ kind: 'released', tick, distance: 0 });
    expect(endOf(reportEnd(room, 1, 1, { ...WON, tick }, 0), 1)).toMatchObject({ kind: 'won' });
  });

  it('holds a lost racing seat 30 s while shown, 40 s while away, then ends it stopped (spec 047 SC-002)', () => {
    expect(LOST_SEAT_END).toBe('stopped');
    const room = noteStatus(racing(3), 2, status(600, 300, 280, 2));
    const shown = lose(room, 2, 20_000);
    expect(endOf(expire(shown, 20_000 + SHOWN_HOLD_MS - 1), 2)).toBeNull();
    const out = expire(shown, 20_000 + SHOWN_HOLD_MS);
    expect(endOf(out, 2)).toEqual({
      kind: 'stopped',
      tick: 1020 + 1800,
      day: 1,
      distance: 280,
      overtakes: 2,
      own: false,
    });
    expect(out.seats.map((seat) => seat.number)).toEqual([1, 3]);
    const hidden = lose(away(room, 2), 2, 20_000);
    expect(endOf(expire(hidden, 20_000 + SHOWN_HOLD_MS), 2)).toBeNull();
    expect(endOf(expire(hidden, 20_000 + AWAY_HOLD_MS - 1), 2)).toBeNull();
    expect(endOf(expire(hidden, 20_000 + AWAY_HOLD_MS), 2)).toMatchObject({ kind: 'stopped' });
    // A page carrying the away car reports its end first: the release keeps it.
    const told = reportEnd(
      hidden,
      1,
      2,
      { kind: 'stopped', tick: 2400, day: 1, distance: 280, overtakes: 2 },
      45_000,
    );
    expect(endOf(told, 2)).toMatchObject({ kind: 'stopped', tick: 2400, own: false });
    expect(endOf(expire(told, 20_000 + AWAY_HOLD_MS), 2)).toMatchObject({ tick: 2400 });
    // With no status yet: the start day, 0 m and 0.
    expect(endOf(expire(lose(racing(3), 3, 5000), 5000 + SHOWN_HOLD_MS), 3)).toMatchObject({
      kind: 'stopped',
      day: 1,
      distance: 0,
      overtakes: 0,
    });
  });

  it('holds a silent connected seat for 35 s (spec 051 FR-009)', () => {
    expect(SILENT_HOLD_MS).toBe(35_000);
  });

  it('puts out a connected racing seat that says nothing: a phone frozen when the race began', () => {
    const room = noteStatus(racing(3), 3, status(600, 300, 280, 2));
    const startAt = room.race!.startAt;
    const heard = new Map([
      [1, startAt + SILENT_HOLD_MS - 100],
      [3, startAt + 10_000],
    ]);
    // Player 2 was last heard in the lobby: the race's start counts.
    heard.set(2, startAt - 60_000);
    expect(expireSilent(room, heard, startAt + SILENT_HOLD_MS - 1)).toBe(room);
    const out = expireSilent(room, heard, startAt + SILENT_HOLD_MS);
    expect(endOf(out, 2)).toMatchObject({ kind: 'stopped', day: 1, distance: 0, own: false });
    expect(out.seats.map((seat) => [seat.number, seat.connected, seat.racing])).toEqual([
      [1, true, true],
      [2, true, false],
      [3, true, true],
    ]);
    // Silent later: 35 s after the last message, with the last status's mark.
    expect(endOf(expireSilent(out, heard, startAt + 10_000 + SILENT_HOLD_MS), 3)).toMatchObject({
      kind: 'stopped',
      distance: 280,
      overtakes: 2,
    });
    // An away seat has its proxies and a lost one its hold; the page that wakes cannot undo it.
    const hidden = away(room, 2);
    expect(endOf(expireSilent(hidden, new Map(), startAt + 60_000), 2)).toBeNull();
    const lost = lose(room, 2, startAt + 20_000);
    expect(endOf(expireSilent(lost, new Map(), startAt + 40_000), 2)).toBeNull();
    expect(comeBack(out, 2)).toBeNull();
  });

  it('takes stopped from the own page and from a proxy of an away seat, never taken back (spec 047 R5)', () => {
    // The count's 180 ticks and the 1 800 idle ones (spec 049 R5).
    const STOPPED: Report = { kind: 'stopped', tick: 1980, day: 1, distance: 0, overtakes: 0 };
    const at = 3000 + 33_000;
    const own = reportEnd(racing(3), 2, 2, STOPPED, at);
    expect(endOf(own, 2)).toEqual({ ...STOPPED, own: true });
    const proxy = reportEnd(away(racing(3), 2), 1, 2, STOPPED, at);
    expect(endOf(proxy, 2)).toEqual({ ...STOPPED, own: false });
    expect(comeBack(proxy, 2)).toBeNull();
    expect(reportEnd(proxy, 2, 2, { ...STOPPED, tick: 2100 }, at + 2000)).toBe(proxy);
    expect(reportEnd(racing(3), 2, 2, { ...STOPPED, tick: 0 }, at)).toEqual(racing(3));
  });

  it('refuses a proxy’s stopped before the last status’s idle count allows it (spec 047)', () => {
    const at = 3000 + 60_000;
    const STOPPED: Report = { kind: 'stopped', tick: 0, day: 1, distance: 280, overtakes: 2 };
    // Status at tick 600 with 200 idle ticks: no stop before 600 + 1800 − 200 = 2200.
    const room = away(noteStatus(racing(3), 2, { ...status(600, 300, 280, 2), idle: 200 }), 2);
    expect(reportEnd(room, 1, 2, { ...STOPPED, tick: 2199 }, at)).toBe(room);
    expect(endOf(reportEnd(room, 1, 2, { ...STOPPED, tick: 2200 }, at), 2)).toMatchObject({
      kind: 'stopped',
      tick: 2200,
      own: false,
    });
    // Other ends keep their own bounds; the player's own page is not held to it.
    expect(endOf(reportEnd(room, 1, 2, OUT, SUNRISE), 2)).toMatchObject({ kind: 'out' });
    const own = reportEnd(racing(3), 2, 2, { ...STOPPED, tick: 1800 }, at);
    expect(endOf(own, 2)).toMatchObject({ kind: 'stopped', own: true });
    // With no status heard, not before the count's end and 1 800 ticks (spec 049 R5): 1 980.
    const silent = away(racing(3), 2);
    expect(reportEnd(silent, 1, 2, { ...STOPPED, tick: 1979 }, at)).toBe(silent);
    expect(endOf(reportEnd(silent, 1, 2, { ...STOPPED, tick: 1980 }, at), 2)).toMatchObject({
      tick: 1980,
    });
  });

  it('counts no idle tick in the count: the earliest stop from the count’s end (spec 049 R5)', () => {
    const race = racing(3).race!;
    expect(countEnd(race)).toBe(180);
    expect(earliestStop(race, null)).toBe(1980);
    // A status sent in the count holds idle 0: still not before 1 980 (not 100 + 1 800).
    expect(earliestStop(race, status(100, 50))).toBe(1980);
    const at = 3000 + 60_000;
    const STOPPED: Report = { kind: 'stopped', tick: 0, day: 1, distance: 50, overtakes: 0 };
    const early = away(noteStatus(racing(3), 2, status(100, 50)), 2);
    expect(reportEnd(early, 1, 2, { ...STOPPED, tick: 1900 }, at)).toBe(early);
    expect(reportEnd(early, 1, 2, { ...STOPPED, tick: 1979 }, at)).toBe(early);
    expect(endOf(reportEnd(early, 1, 2, { ...STOPPED, tick: 1980 }, at), 2)).toMatchObject({
      tick: 1980,
    });
    // After the count nothing changes: tick 600 with 300 idle gives 2 100.
    expect(earliestStop(race, { ...status(600, 300), idle: 300 })).toBe(2100);
    // A host `?day=2` room has no count: its start tick and 1 800.
    const later = start(seated(2), 1, { ...PARAMS, day: 2 }, 0)!.race!;
    expect(countEnd(later)).toBe(DAY_TICKS);
    expect(earliestStop(later, null)).toBe(DAY_TICKS + 1800);
  });

  it('Leave race ends a racing seat "Left" with the last status’s mark and overtakes (US1-6)', () => {
    const room = noteStatus(racing(2), 2, status(900, 500, 450, 7));
    expect(endOf(leave(room, 2, 3000 + 16_000), 2)).toEqual({
      kind: 'released',
      tick: 960,
      day: 1,
      distance: 450,
      overtakes: 7,
      own: false,
    });
  });

  it('takes a hello only from a page of this protocol version (spec 047 R11, spec 049)', () => {
    expect(acceptsHello({ v: 52 })).toBe(true);
    expect(acceptsHello({ v: 51 })).toBe(false);
    expect(acceptsHello({ v: 49 })).toBe(false);
    expect(acceptsHello({ v: 0 })).toBe(false);
    expect(acceptsHello({ v: 47 })).toBe(false);
    expect(acceptsHello({ v: 46 })).toBe(false);
  });

  it('a player who leaves after their end keeps it (US4-3)', () => {
    const room = reportEnd(racing(3), 2, 2, OUT, SUNRISE);
    expect(endOf(leave(room, 2, SUNRISE + 5000), 2)).toEqual({ ...OUT, own: true });
  });

  it('gives a player of the race their number back after their seat’s release, when free', () => {
    const gone = leave(reportEnd(racing(3), 2, 2, OUT, SUNRISE), 2, SUNRISE);
    const again = { seat: key(2), nickname: 'P2', car: 'earlyRiser', create: false } as const;
    const back = join(gone, again);
    expect(back.ok && back.number).toBe(2);
    expect(back.ok && back.room.seats[1]).toMatchObject({ raced: true, racing: false });
    const taken = join(gone, { seat: key(9), nickname: 'New', car: 'earlyRiser', create: false });
    if (!taken.ok) throw new Error();
    expect(taken.number).toBe(2);
    expect(taken.room.seats[1]?.raced).toBe(false);
    const late = join(taken.room, again);
    expect(late.ok && late.number).toBe(4);
    expect(late.ok && late.room.seats[3]?.raced).toBe(false);
  });

  it('Start and Rematch count connected players only', () => {
    const room = lose(seated(2), 2, 0);
    expect(canStart(room, 1)).toBe(false);
    expect(start(room, 1, PARAMS, 0)).toBeNull();
  });

  it('a rematch races the connected players, who waited in the lobby included (US4-1)', () => {
    const late = join(racing(3), {
      seat: key(9),
      nickname: 'New',
      car: 'earlyRiser',
      create: false,
    });
    if (!late.ok) throw new Error();
    let room = reportEnd(reportEnd(late.room, 2, 2, OUT, SUNRISE), 3, 3, OUT, SUNRISE);
    room = advance(reportEnd(room, 1, 1, WON, SUNRISE));
    room = lose(room, 3, SUNRISE);
    const again = start(room, 1, PARAMS, SUNRISE)!;
    expect(again.race?.id).toBe(2);
    expect(again.race?.entries.map((e) => [e.n, e.nick, e.end])).toEqual([
      [1, 'P1', null],
      [2, 'P2', null],
      [4, 'New', null],
    ]);
    expect(again.seats.map((s) => s.raced)).toEqual([true, true, false, true]);
    expect(elapsedOf(again, SUNRISE)).toBe(0);
  });
});

describe('the car of a seat (spec 022 FR-007)', () => {
  it('is the one its player joined with, also after a return with another and a rematch (US3-3)', () => {
    const joined = (room: Room, i: number, car: CarId) => {
      const result = join(room, { seat: key(i), nickname: `P${i}`, car, create: i === 1 });
      if (!result.ok) throw new Error(result.error);
      return result.room;
    };
    const cars = (room: Room) => room.seats.map((s) => s.car);
    const two = joined(joined(createRoom('ABCD'), 1, 'heavyweight'), 2, 'violetHour');
    expect(cars(two)).toEqual(['heavyweight', 'violetHour']);
    let room = start(two, 1, PARAMS, 3000)!;
    room = joined(lose(room, 2, 10_000), 2, 'earlyRiser');
    expect(cars(room)).toEqual(['heavyweight', 'violetHour']);
    room = reportEnd(reportEnd(room, 1, 1, OUT, SUNRISE), 2, 2, OUT, SUNRISE);
    const again = start(advance(room), 1, PARAMS, SUNRISE)!;
    expect(again.race?.id).toBe(2);
    expect(cars(again)).toEqual(['heavyweight', 'violetHour']);
  });
});

describe('the switch (spec 015 FR-001)', () => {
  it('a new room is private and only its host opens it (US1-1)', () => {
    const room = seated(2);
    expect(room.open).toBe(false);
    expect(setOpen(room, 2, true)).toBe(room);
    const open = setOpen(room, 1, true);
    expect(open.open).toBe(true);
    expect(setOpen(open, 1, true)).toBe(open);
  });

  it('stays through a race, a rematch and a host who leaves (US1-4)', () => {
    const racing = start(setOpen(seated(3), 1, true), 1, PARAMS, 0)!;
    expect(racing.open).toBe(true);
    const left = [1, 2, 3].reduce(
      (room, n) =>
        reportEnd(
          room,
          n,
          n,
          { kind: 'out', tick: DAY_TICKS, day: 1, distance: 1, overtakes: 0 },
          200_000,
        ),
      advance(racing),
    );
    const lobby = advance(left);
    expect([lobby.phase, lobby.open]).toEqual(['lobby', true]);
    expect(start(lobby, 1, PARAMS, 200_000)?.open).toBe(true);
    const passed = leave(lobby, 1, 200_000);
    expect([passed.host, passed.open]).toEqual([2, true]);
    expect(setOpen(passed, 1, false)).toBe(passed);
    expect(setOpen(passed, 2, false).open).toBe(false);
  });
});
