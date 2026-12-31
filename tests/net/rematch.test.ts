import { describe, expect, it } from 'vitest';
import { PROTOCOL_VERSION, encodeServer, parseServer, type RoomView } from '../../src/net/protocol';
import {
  REMATCH_MS,
  acceptsHello,
  ask,
  canAsk,
  createRoom,
  join,
  leave,
  lose,
  rematchLeft,
  settleRematch,
  start,
  type Room,
} from '../../src/net/room';
import { countSeconds, lobbyStart, rematchButton } from '../../src/ui/room-line';

const key = (i: number) => `seat-key-${String(i).padStart(8, '0')}`;
const HOST = { seed: 9, target: null, day: null };
const GUEST = { seed: 77, target: 3, day: null };
const T0 = 100_000;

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

/** A room of `count` players whose first race has ended: the standings. */
function standings(count: number): Room {
  const raced = start(seated(count), 1, HOST, 0);
  if (raced === null) throw new Error('no start');
  return { ...raced, phase: 'lobby', seats: raced.seats.map((s) => ({ ...s, racing: false })) };
}

const racingNumbers = (room: Room) => room.seats.filter((s) => s.racing).map((s) => s.number);

describe.each([2, 3])('anyone’s rematch with %i players (spec 051 FR-005, SC-003)', (count) => {
  it('is offered to every player with 2 or more connected (T031)', () => {
    const room = standings(count);
    for (let n = 1; n <= count; n++) {
      expect(
        rematchButton(
          room.seats.map((s) => ({ n: s.number, connected: s.connected })),
          n,
          [],
        ),
      ).toBe('offered');
    }
    const alone = lose(room, 2, T0);
    const players = alone.seats.map((s) => ({ n: s.number, connected: s.connected }));
    if (count === 2) expect(rematchButton(players, 1, [])).toBe('alone');
  });

  it('a guest’s press starts a 15 000 ms count shown 15 to 1, a second press does not restart it (T032)', () => {
    const asked = ask(standings(count), 2, GUEST, T0);
    // The host is not ready: the race waits.
    expect(asked?.phase).toBe('lobby');
    expect(asked?.rematch).toEqual({ startAt: T0, ready: [2], params: GUEST });
    expect(rematchLeft(asked!, T0)).toBe(REMATCH_MS);
    expect(REMATCH_MS).toBe(15_000);
    expect(countSeconds(rematchLeft(asked!, T0)!)).toBe(15);
    expect(countSeconds(rematchLeft(asked!, T0 + 999)!)).toBe(15);
    expect(countSeconds(rematchLeft(asked!, T0 + 1000)!)).toBe(14);
    expect(countSeconds(rematchLeft(asked!, T0 + 14_001)!)).toBe(1);
    expect(countSeconds(rematchLeft(asked!, T0 + 14_999)!)).toBe(1);
    // A second press by the same guest does nothing.
    expect(canAsk(asked!, 2)).toBe(false);
    expect(ask(asked!, 2, HOST, T0 + 5000)).toBeNull();
    // Nothing changes while the count runs: the same room.
    expect(settleRematch(asked!, T0 + 5000)).toBe(asked);
  });

  it('the host’s press starts the race at once, also during a count (T033)', () => {
    const now = start(standings(count), 1, HOST, T0);
    expect(now?.phase).toBe('race');
    const asked = ask(standings(count), 2, GUEST, T0)!;
    const started = ask(asked, 1, HOST, T0 + 3000)!;
    expect(started.phase).toBe('race');
    expect(started.rematch).toBeNull();
    expect(started.race).toMatchObject({ id: 2, seed: HOST.seed, startAt: T0 + 3000 });
    expect(racingNumbers(started)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
  });

  it('everybody ready starts the race before the count ends, with the asker’s settings (T033)', () => {
    let room = ask(standings(count), 2, GUEST, T0)!;
    if (count === 3) {
      expect(room.phase).toBe('lobby');
      room = ask(room, 3, HOST, T0 + 2000)!;
      expect(room.rematch?.ready).toEqual([2, 3]);
      expect(room.phase).toBe('lobby');
    }
    // Every connected player ready (a host's mark stands in here for the last one): it starts.
    expect(room.phase).toBe('lobby');
    const all = { ...room, rematch: { ...room.rematch!, ready: [...room.rematch!.ready, 1] } };
    const started = settleRematch(all, T0 + 4000);
    expect(started.phase).toBe('race');
    expect(started.race).toMatchObject({ seed: GUEST.seed, target: GUEST.target });
    expect(started.rematch).toBeNull();
  });

  it('the count ending with the host away starts it with every connected player racing (T034)', () => {
    const room = ask(standings(count), 2, GUEST, T0)!;
    expect(settleRematch(room, T0 + REMATCH_MS - 1).phase).toBe('lobby');
    const started = settleRematch(room, T0 + REMATCH_MS);
    expect(started.phase).toBe('race');
    expect(started.race).toMatchObject({ seed: GUEST.seed, startAt: T0 + REMATCH_MS });
    expect(racingNumbers(started)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
  });
});

describe('everybody ready, the host’s page gone (spec 051 FR-005, T033)', () => {
  it('starts the race on the last guest’s press, a held seat neither holding it nor racing', () => {
    let room = lose(standings(3), 1, T0);
    room = ask(room, 2, GUEST, T0 + 100)!;
    expect(room.phase).toBe('lobby');
    room = ask(room, 3, HOST, T0 + 200)!;
    expect(room.phase).toBe('race');
    expect(room.race).toMatchObject({ seed: GUEST.seed, startAt: T0 + 200 });
    expect(racingNumbers(room)).toEqual([2, 3]);
  });
});

describe('the one who asked leaves (spec 051 FR-005, T035)', () => {
  it('with another ready player the count goes on under their name; with none it goes', () => {
    let room = ask(standings(3), 2, GUEST, T0)!;
    room = ask(room, 3, HOST, T0 + 1000)!;
    const after = settleRematch(leave(room, 2, T0 + 2000), T0 + 2000);
    expect(after.rematch).toEqual({ startAt: T0, ready: [3], params: GUEST });
    const none = settleRematch(leave(after, 3, T0 + 3000), T0 + 3000);
    expect(none.rematch).toBeNull();
    expect(none.phase).toBe('lobby');
  });

  it('a lost connection takes the mark; the only mark lost removes the count', () => {
    const room = ask(standings(3), 2, GUEST, T0)!;
    expect(settleRematch(lose(room, 2, T0 + 1000), T0 + 1000).rematch).toBeNull();
  });

  it('fewer than 2 connected removes it', () => {
    const room = ask(standings(2), 2, GUEST, T0)!;
    const gone = settleRematch(lose(room, 1, T0 + 1000), T0 + 1000);
    expect(gone.rematch).toBeNull();
    expect(gone.phase).toBe('lobby');
  });

  it('a count begins only after a race; the host’s first Start stays theirs', () => {
    const lobby = seated(3);
    expect(canAsk(lobby, 2)).toBe(false);
    expect(ask(lobby, 2, GUEST, T0)).toBeNull();
    expect(ask(lobby, 1, HOST, T0)?.phase).toBe('race');
  });

  it('a guest in the lobby gets Rematch only while a count runs, the host Start', () => {
    const players = (room: Room) =>
      room.seats.map((s) => ({ n: s.number, connected: s.connected, racing: s.racing }));
    const room = standings(3);
    const view = (r: Room) => ({ host: r.host, players: players(r), rematch: r.rematch });
    expect(lobbyStart(view(room), 3)).toBeNull();
    expect(lobbyStart(view(room), 1)).toBe('start');
    const asked = ask(room, 2, GUEST, T0)!;
    expect(lobbyStart(view(asked), 3)).toBe('rematch');
    expect(lobbyStart(view(asked), 2)).toBe('ready');
  });

  it('a ready guest who becomes the host gets a live Rematch that starts at once', () => {
    const asked = ask(standings(3), 2, GUEST, T0)!;
    const left = settleRematch(leave(asked, 1, T0 + 1000), T0 + 1000);
    expect(left.host).toBe(2);
    expect(left.rematch?.ready).toContain(2);
    const players = left.seats.map((s) => ({ n: s.number, connected: s.connected }));
    expect(rematchButton(players, 2, left.rematch!.ready, left.host)).toBe('offered');
    expect(rematchButton(players, 3, left.rematch!.ready, left.host)).toBe('offered');
    expect(rematchButton(players, 3, [3], left.host)).toBe('ready');
    const started = ask(left, 2, HOST, T0 + 2000);
    expect(started?.phase).toBe('race');
    expect(started?.rematch).toBeNull();
  });
});

describe('the rematch in the room view and the protocol (spec 051 R12, T036)', () => {
  const VIEW: RoomView = {
    code: 'ABCD',
    phase: 'lobby',
    host: 1,
    seed: 9,
    players: [],
    race: null,
    open: false,
    rematch: { ready: [2, 3], ms: 12_345 },
  };

  it('parses the count exactly', () => {
    const text = encodeServer({ t: 'room', room: VIEW, elapsed: null });
    expect(parseServer(text)).toEqual({ t: 'room', room: VIEW, elapsed: null });
    const bad = (rematch: unknown) =>
      parseServer(JSON.stringify({ t: 'room', room: { ...VIEW, rematch }, elapsed: null }));
    expect(bad(null)).toMatchObject({ room: { rematch: null } });
    expect(bad({ ready: [], ms: 1 })).toBeNull();
    expect(bad({ ready: [2, 2], ms: 1 })).toBeNull();
    expect(bad({ ready: [9], ms: 1 })).toBeNull();
    expect(bad({ ready: [2], ms: 15_001 })).toBeNull();
    expect(bad({ ready: [2], ms: 1, extra: 1 })).toBeNull();
    expect(bad(undefined)).toBeNull();
  });

  it('a page of an older protocol is refused by this relay (52 since spec 052)', () => {
    expect(PROTOCOL_VERSION).toBe(52);
    expect(acceptsHello({ v: 50 })).toBe(false);
    expect(acceptsHello({ v: 51 })).toBe(false);
    expect(acceptsHello({ v: 52 })).toBe(true);
  });
});
