import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import {
  encodeServer,
  type RoomPlayer,
  type RoomView,
  type ServerMessage,
  type Status,
} from '../../src/net/protocol';
import { NEUTRAL, createSession, type Session } from '../../src/net/session';
import type { End, Entry } from '../../src/net/standings';

/** The page's WebSocket as the test drives it: `open`, `drop` and `receive` play the relay. */
class FakeSocket {
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  static get last(): FakeSocket {
    return FakeSocket.all[FakeSocket.all.length - 1] as FakeSocket;
  }
  readyState = 0;
  readonly sent: string[] = [];
  private readonly listeners = new Map<string, ((event: unknown) => void)[]>();
  constructor() {
    FakeSocket.all.push(this);
  }
  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  private emit(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
  send(text: string): void {
    this.sent.push(text);
  }
  close(): void {
    this.readyState = 3;
  }
  open(): void {
    this.readyState = 1;
    this.emit('open', {});
  }
  drop(): void {
    this.readyState = 3;
    this.emit('close', { code: 1006 });
  }
  receive(message: ServerMessage): void {
    this.emit('message', { data: encodeServer(message) });
  }
  /** The messages sent on this socket, without the hello and the statuses. */
  told(): Record<string, unknown>[] {
    return this.sent
      .filter((text) => !text.startsWith('['))
      .map((text) => JSON.parse(text) as Record<string, unknown>)
      .filter((message) => message.t !== 'hello');
  }
}

const SEED = 7;
const RACE = { id: 1, seed: SEED, target: null, day: null };
const FRAME = 100;

const player = (n: number, away = false): RoomPlayer => ({
  n,
  nick: n === 1 ? 'Ana' : 'Bia',
  name: n === 1 ? 'Ana' : 'Bia',
  car: 'earlyRiser',
  connected: true,
  away,
  racing: true,
  raced: true,
});
const RACING: Entry[] = [
  { n: 1, nick: 'Ana', name: 'Ana', end: null },
  { n: 2, nick: 'Bia', name: 'Bia', end: null },
];

/** A page in seat 2 of a room of two, its race started; `frame` is one animation frame. */
function page() {
  const path = createRoadPath(SEED);
  let own: RaceState = createRace(SEED, { idle: true });
  const startedAt = performance.now();
  const calls: string[] = [];
  const session: Session = createSession(
    {
      changed() {},
      started: () => calls.push('started'),
      resumed: () => calls.push('resumed'),
      ended: (end) => calls.push(`ended ${end.kind} ${end.tick}`),
      finished: () => calls.push('finished'),
      watching: () => calls.push('watching'),
      dropped: () => calls.push('dropped'),
      refused() {},
    },
    'http://127.0.0.1/',
  );
  session.connect('ABCD', false, 'Bia', 'earlyRiser');
  const roomTick = () => Math.max(0, Math.floor(session.raceClock(performance.now()) ?? 0));
  const roomOf = (entries: Entry[], away: Record<string, unknown> = {}, id = 1): RoomView => {
    const over = entries.every((e) => e.end !== null);
    const racing = (n: number) => entries.some((e) => e.n === n && e.end === null);
    return {
      code: 'ABCD',
      phase: over ? 'lobby' : 'race',
      host: 1,
      seed: SEED,
      players: [player(1, '1' in away), player(2, '2' in away)].map((p) => ({
        ...p,
        racing: racing(p.n),
        raced: entries.some((e) => e.n === p.n),
      })),
      race: { id, entries },
      open: false,
      rematch: null,
    };
  };
  /** The relay sends the room with this table. */
  const tell = (entries: Entry[], away: Record<string, unknown> = {}): void => {
    const room = roomOf(entries, away);
    const elapsed = room.phase === 'lobby' ? null : performance.now() - startedAt;
    FakeSocket.last.receive({ t: 'room', room, elapsed });
  };
  /** The page is seated again, with this table. */
  const seatedWith = (entries: Entry[], away: Record<string, unknown> = {}, id = 1): void => {
    FakeSocket.last.open();
    const room = roomOf(entries, away, id);
    const elapsed = room.phase === 'lobby' ? null : performance.now() - startedAt;
    FakeSocket.last.receive({
      t: 'welcome',
      you: 2,
      room,
      elapsed,
      race: { ...RACE, id },
      away,
      last: null,
    });
  };
  const welcome = (
    you: RoomPlayer,
    away: Record<string, unknown> = {},
    last: Status | null = null,
  ): void => {
    FakeSocket.last.open();
    FakeSocket.last.receive({
      t: 'welcome',
      you: 2,
      room: {
        code: 'ABCD',
        phase: 'race',
        host: 1,
        seed: SEED,
        players: [player(1, '1' in away), you],
        race: { id: 1, entries: RACING },
        open: false,
        rematch: null,
      },
      elapsed: performance.now() - startedAt,
      race: RACE,
      away,
      last,
    });
  };
  // Seated in the lobby, then the host starts.
  FakeSocket.last.open();
  FakeSocket.last.receive({
    t: 'welcome',
    you: 2,
    room: { ...roomOf([]), race: null },
    elapsed: null,
    race: null,
    away: {},
    last: null,
  });
  FakeSocket.last.receive({ t: 'start', ...RACE });
  session.setPath(path);
  session.noteOwn(own);
  return {
    session,
    path,
    calls,
    welcome,
    tell,
    seatedWith,
    own: () => own,
    /** Time passes with no frame drawn (a hidden page). */
    wait: (ms: number) => vi.advanceTimersByTime(ms),
    /** The session sees the last frame's car, then the loop steps it to the clock. */
    frame() {
      vi.advanceTimersByTime(FRAME);
      session.frame(performance.now(), own);
      while (own.result === null && own.tick < roomTick()) {
        own = stepRace(own, NEUTRAL, path);
        session.noteOwn(own);
      }
    },
    /** The own car jumps to `tick` (a day whose target is met), as if it had raced there. */
    jump(tick: number, met = true): void {
      const day = { ...own.day!, left: met ? 0 : 5, met };
      const number = Math.floor(tick / DAY_TICKS) + 1;
      // Driven there: the mark follows the car (spec 047).
      const idle = { count: 0, ever: true, mark: { day: number, distance: own.car.distance } };
      own = { ...own, tick, day: { ...day, number }, idle };
      session.noteOwn(own);
      vi.advanceTimersByTime(startedAt + (tick * 1000) / 60 - performance.now());
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  FakeSocket.all = [];
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('history', { state: null, replaceState() {} });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const RACING_ROOM: RoomView = {
  code: 'ABCD',
  phase: 'race',
  host: 1,
  seed: SEED,
  players: [player(1), player(2)],
  race: { id: 1, entries: RACING },
  open: false,
  rematch: null,
};

describe('a connection back in the running race (spec 013 FR-006)', () => {
  it('sends `back` again when it was lost, once the page had caught up', () => {
    const p = page();
    p.frame();
    p.session.setHidden(true, p.own());
    expect(FakeSocket.last.told().map((m) => m.t)).toEqual(['away']);
    const away = p.own();
    FakeSocket.last.drop();
    p.wait(500);
    p.session.setHidden(false, p.own());
    p.frame();
    p.frame();
    expect(p.session.isAway()).toBe(false);
    p.wait(1000);
    expect(FakeSocket.all.length).toBe(2);
    p.welcome(player(2, true), { 2: away });
    expect(FakeSocket.last.told()).toEqual([{ t: 'back' }]);
    p.frame();
    expect(FakeSocket.last.sent.some((text) => text.startsWith('["s"'))).toBe(true);
  });

  it('waits with `back` while the shown page still catches up', () => {
    const p = page();
    p.frame();
    p.session.setHidden(true, p.own());
    const away = p.own();
    FakeSocket.last.drop();
    p.wait(5000);
    p.session.setHidden(false, p.own());
    p.welcome(player(2, true), { 2: away });
    expect(FakeSocket.last.told()).toEqual([]);
    p.frame();
    expect(FakeSocket.last.told()).toEqual([]);
    p.frame();
    expect(FakeSocket.last.told()).toEqual([{ t: 'back' }]);
  });

  it('sends `away` with its car when it was lost, also when the room holds an earlier one', () => {
    const p = page();
    p.frame();
    const earlier = p.own();
    FakeSocket.last.drop();
    p.frame();
    p.session.setHidden(true, p.own());
    p.wait(1000);
    p.welcome(player(2));
    expect(FakeSocket.last.told()).toEqual([
      { t: 'away', state: JSON.parse(JSON.stringify(p.own())) },
    ]);
    FakeSocket.last.drop();
    p.wait(1000);
    p.welcome(player(2, true), { 2: earlier });
    expect(FakeSocket.last.told()).toMatchObject([{ t: 'away', state: { tick: p.own().tick } }]);
  });

  it('says nothing when the room already has it right', () => {
    const p = page();
    p.frame();
    FakeSocket.last.drop();
    p.wait(1000);
    p.welcome(player(2));
    expect(FakeSocket.last.told()).toEqual([]);
  });

  it('stops stepping the away car of a player who came back meanwhile', () => {
    const p = page();
    p.frame();
    const other = p.own();
    FakeSocket.last.receive({ t: 'away', n: 1, state: other });
    expect(p.session.ghosts().get(1)?.kept).not.toBeNull();
    FakeSocket.last.drop();
    p.wait(1000);
    p.welcome(player(2), { 1: other });
    expect(p.session.ghosts().get(1)?.kept).not.toBeNull();
    FakeSocket.last.drop();
    p.wait(1000);
    p.welcome(player(2));
    expect(p.session.ghosts().get(1)).toMatchObject({ kept: null, status: null, drawn: null });
    const status = {
      tick: 60,
      distance: 50,
      offset: 0,
      speed: 30,
      heading: 0,
      left: 60,
      crash: false,
      overtakes: 0,
      idle: 0,
      driven: true,
      markDay: 1,
      markDistance: 50,
    };
    FakeSocket.last.receive({ t: 's', n: 1, status });
    expect(p.session.ghosts().get(1)?.status).toEqual(status);
  });
});

const out = (day: number, own: boolean, distance = 10): End => ({
  kind: 'out',
  tick: day * DAY_TICKS,
  day,
  distance,
  overtakes: 0,
  own,
});
const THIRD: Entry = { n: 3, nick: 'Caio', name: 'Caio', end: null };
const withEnds = (ana: End | null, bia: End | null, ...more: Entry[]): Entry[] => [
  { n: 1, nick: 'Ana', name: 'Ana', end: ana },
  { n: 2, nick: 'Bia', name: 'Bia', end: bia },
  ...more,
];
const ends = () =>
  FakeSocket.last.sent
    .filter((text) => text.startsWith('["e"'))
    .map((text) => JSON.parse(text) as unknown[]);

describe('the ends of a race (spec 014 research R2, R3, R7 to R9)', () => {
  it('sends its own end once, and again after a lost connection', () => {
    const p = page();
    p.tell(RACING);
    p.jump(DAY_TICKS - 3, false);
    p.frame();
    p.frame();
    p.frame();
    expect(ends()).toMatchObject([
      ['e', 2, 0, DAY_TICKS, expect.any(Number), expect.any(Number), 0],
    ]);
    expect(p.calls).toEqual(['started', `ended out ${DAY_TICKS}`]);
    FakeSocket.last.drop();
    p.wait(1000);
    p.seatedWith(RACING);
    p.frame();
    expect(ends()).toHaveLength(1);
    expect(p.calls).toHaveLength(2);
  });

  it('wins at once when the others are out, and shows the standings once all have an end', () => {
    const p = page();
    p.tell(RACING);
    p.jump(DAY_TICKS - 3);
    p.frame();
    p.frame();
    p.tell(withEnds(out(1, true), null));
    expect(ends()).toMatchObject([
      ['e', 2, 1, DAY_TICKS, expect.any(Number), expect.any(Number), 0],
    ]);
    expect(p.calls).toEqual(['started', `ended won ${DAY_TICKS}`]);
    const won: End = { kind: 'won', tick: DAY_TICKS, day: 2, distance: 1, overtakes: 0, own: true };
    p.tell(withEnds(out(1, true), won));
    p.tell(withEnds(out(1, true), won));
    p.frame();
    expect(p.calls.slice(2)).toEqual(['finished']);
  });

  it('sends the end of an away car it steps, and nothing for an ended one', () => {
    const p = page();
    p.tell(RACING);
    p.jump(DAY_TICKS - 3);
    const car = { ...p.own(), day: { ...p.own().day!, number: 1, left: 5, met: false } };
    FakeSocket.last.receive({ t: 'away', n: 1, state: car });
    p.frame();
    p.frame();
    expect(ends().filter((e) => e[1] === 1)).toMatchObject([
      ['e', 1, 0, DAY_TICKS, expect.any(Number), expect.any(Number), 0],
    ]);
    p.tell([...withEnds(out(1, false), null), THIRD]);
    expect(p.session.ghosts().has(1)).toBe(false);
    FakeSocket.last.receive({ t: 'away', n: 1, state: car });
    expect(p.session.ghosts().has(1)).toBe(false);
  });

  it('takes back a proxy’s end while the race is open', () => {
    const p = page();
    p.tell([...RACING, THIRD]);
    p.jump(DAY_TICKS + 20);
    p.tell([...withEnds(null, out(1, false)), THIRD]);
    p.frame();
    expect(FakeSocket.last.told()).toEqual([{ t: 'back' }]);
    expect(p.calls).toEqual(['started']);
  });

  it('takes the table’s end once the race is decided', () => {
    const p = page();
    p.tell(RACING);
    p.jump(DAY_TICKS + 20);
    p.tell(withEnds(null, out(1, false)));
    expect(FakeSocket.last.told()).toEqual([]);
    expect(p.calls).toEqual(['started', `ended out ${DAY_TICKS}`]);
  });

  it('shows the standings of a race that ended while it was disconnected, and after a reload', () => {
    const over = withEnds(out(2, true), out(1, true));
    const p = page();
    p.tell(RACING);
    FakeSocket.last.drop();
    p.wait(1000);
    p.seatedWith(over);
    expect(p.calls).toEqual(['started', `ended out ${DAY_TICKS}`, 'finished']);
    // A reloaded page meets the race for the first time.
    p.session.connect('ABCD', false, 'Bia', 'earlyRiser');
    p.seatedWith(over);
    expect(p.calls.slice(3)).toEqual(['finished']);
    p.session.connect('ABCD', false, 'Bia', 'earlyRiser');
    p.seatedWith([...withEnds(null, out(1, true)), THIRD]);
    expect(p.calls.slice(4)).toEqual(['watching']);
  });

  it('sends `away` after a start received while hidden, also in a second race', () => {
    const p = page();
    for (const id of [1, 2]) {
      FakeSocket.last.receive({ t: 'start', ...RACE, id });
      expect(p.session.isAway()).toBe(false);
      p.session.setHidden(true, createRace(SEED, { idle: true }));
      expect(p.session.isAway()).toBe(true);
    }
    expect(FakeSocket.last.told().map((m) => m.t)).toEqual(['away', 'away']);
  });

  it('takes a rematch on the same seed for another race', () => {
    const p = page();
    p.tell(withEnds(out(2, true), out(1, true)));
    expect(p.calls.slice(1)).toEqual([`ended out ${DAY_TICKS}`, 'finished']);
    FakeSocket.last.receive({ t: 'start', ...RACE, id: 2 });
    expect(p.session.entries()).toBeNull();
    p.frame();
    expect(p.calls.slice(3)).toEqual(['started']);
  });

  it('starts the race’s clock when `start` arrives: tick 0 there, no countdown (spec 049)', () => {
    const p = page();
    p.tell(withEnds(out(2, true), out(1, true)));
    const at = performance.now();
    FakeSocket.last.receive({ t: 'start', ...RACE, id: 2 });
    expect(p.session.raceClock(at)).toBe(0);
    expect(p.session.raceClock(at + 1000)).toBeCloseTo(60);
    expect('countdown' in p.session).toBe(false);
  });

  it('corrects the race’s clock by the earliest sample only', () => {
    const p = page();
    const at = performance.now() + 5000;
    const sample = (elapsed: number): number => {
      const room = { ...RACING_ROOM };
      FakeSocket.last.receive({ t: 'room', room, elapsed });
      return p.session.raceClock(at) ?? 0;
    };
    expect(sample(0)).toBeCloseTo(300);
    expect(sample(500)).toBeCloseTo(330);
    expect(sample(200)).toBeCloseTo(330);
  });

  it('leaves its race when the room’s is another one without this player', () => {
    const p = page();
    p.tell(RACING);
    FakeSocket.last.drop();
    p.wait(1000);
    p.seatedWith([{ n: 1, nick: 'Ana', name: 'Ana', end: null }, THIRD], {}, 2);
    expect(p.calls).toEqual(['started', 'dropped']);
  });

  it('connects again at once when shown with a lost connection', () => {
    const p = page();
    FakeSocket.last.drop();
    p.session.setHidden(false, null);
    expect(FakeSocket.all).toHaveLength(2);
    p.wait(2000);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('places an away car between two ticks for a watching page, one tick at most (research R12)', () => {
    const p = page();
    p.frame();
    const car = { ...p.own().car, speed: 30, distance: 50 };
    FakeSocket.last.receive({ t: 'away', n: 1, state: { ...p.own(), car } });
    const ghost = p.session.ghosts().get(1)!;
    const at = ghost.kept!.latest.tick;
    const distance = (tick: number) =>
      p.session.placeOf(ghost, tick, performance.now())?.distance ?? Number.NaN;
    expect(distance(at)).toBe(50);
    expect(distance(at - 0.5)).toBeCloseTo(49.75, 9);
    expect(distance(at - 1)).toBeCloseTo(49.5, 9);
    expect(distance(at + 40)).toBeCloseTo(50.5, 9);
  });
});

describe('an open room (spec 015 research R2)', () => {
  it('answers the sign of life at once, also while hidden, and sends the switch', () => {
    const p = page();
    p.session.setHidden(true, p.own());
    const before = FakeSocket.last.sent.length;
    FakeSocket.last.receive({ t: 'p' });
    p.session.setOpen(true);
    expect(FakeSocket.last.sent.slice(before)).toEqual(['["p"]', '["o",1]']);
  });
});

describe('quick messages (spec 015 FR-005, FR-006)', () => {
  const now = () => performance.now();
  /** A page drawing for long enough to count as awake. */
  function drawing() {
    const p = page();
    const frames = (count: number) => {
      for (let i = 0; i < count; i++) {
        p.wait(FRAME);
        p.session.noteAwake(Date.now());
      }
    };
    frames(12);
    return { ...p, frames };
  }
  const quickSent = () => FakeSocket.last.sent.filter((text) => text.startsWith('["m"'));

  it('are sent at most once a second and shown only when the relay passes them on', () => {
    const p = drawing();
    p.tell(RACING);
    expect(p.session.say(5, now())).toBe(true);
    expect(p.session.quick(2, now())).toBeNull();
    FakeSocket.last.receive({ t: 'm', n: 2, id: 5 });
    expect(p.session.quick(2, now())?.id).toBe(5);
    p.frames(9);
    expect(p.session.say(6, now())).toBe(false);
    p.frames(1);
    expect(p.session.say(6, now())).toBe(true);
    expect(quickSent()).toEqual(['["m",5]', '["m",6]']);
  });

  it('are not sent without a connection, and that press costs nothing', () => {
    const p = drawing();
    FakeSocket.last.drop();
    expect(p.session.say(1, now())).toBe(false);
    p.session.setHidden(false, null);
    p.seatedWith(RACING);
    expect(p.session.say(1, now())).toBe(true);
  });

  it('that waited for a frozen page are not shown', () => {
    const p = drawing();
    p.tell(RACING);
    p.wait(20_000);
    FakeSocket.last.receive({ t: 'm', n: 1, id: 1 });
    p.session.noteAwake(Date.now());
    FakeSocket.last.receive({ t: 'm', n: 1, id: 2 });
    expect(p.session.quick(1, now())).toBeNull();
    p.frames(10);
    FakeSocket.last.receive({ t: 'm', n: 1, id: 3 });
    expect(p.session.quick(1, now())?.id).toBe(3);
  });
});
