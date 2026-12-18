import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { encodeServer, type RoomPlayer, type ServerMessage } from '../../src/net/protocol';
import { NEUTRAL, createSession, type Session } from '../../src/net/session';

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
const RACE = { seed: SEED, target: null, day: null };
const FRAME = 100;

const player = (n: number, away = false): RoomPlayer => ({
  n,
  nick: n === 1 ? 'Ana' : 'Bia',
  connected: true,
  away,
  racing: true,
});

/** A page in seat 2 of a room of two, its race started; `frame` is one animation frame. */
function page() {
  const path = createRoadPath(SEED);
  let own: RaceState = createRace(SEED);
  const startedAt = performance.now();
  const session: Session = createSession(
    { changed() {}, started() {}, resumed() {}, refused() {} },
    'http://127.0.0.1/',
  );
  session.connect('ABCD', false, 'Bia');
  const roomTick = () => Math.max(0, Math.floor(session.raceClock(performance.now()) ?? 0));
  const welcome = (you: RoomPlayer, away: Record<string, unknown> = {}): void => {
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
      },
      elapsed: performance.now() - startedAt,
      race: RACE,
      away,
    });
  };
  FakeSocket.last.open();
  FakeSocket.last.receive({ t: 'start', in: 0, ...RACE });
  session.setPath(path);
  return {
    session,
    path,
    welcome,
    own: () => own,
    /** Time passes with no frame drawn (a hidden page). */
    wait: (ms: number) => vi.advanceTimersByTime(ms),
    /** The session sees the last frame's car, then the loop steps it to the clock. */
    frame(racing = true) {
      vi.advanceTimersByTime(FRAME);
      session.frame(performance.now(), own, racing);
      while (own.result === null && own.tick < roomTick()) own = stepRace(own, NEUTRAL, path);
    },
    end(): void {
      own = { ...own, result: { days: 0, distance: 1, overtakes: 0, endTick: own.tick } };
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

  it('sends `ended` again when it was lost', () => {
    const p = page();
    p.frame();
    FakeSocket.last.drop();
    p.end();
    p.session.ended();
    p.frame(false);
    p.wait(1000);
    p.welcome(player(2));
    expect(FakeSocket.last.told()).toEqual([{ t: 'ended', n: 2 }]);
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
    expect(p.session.ghosts().get(1)?.away).not.toBeNull();
    FakeSocket.last.drop();
    p.wait(1000);
    p.welcome(player(2), { 1: other });
    expect(p.session.ghosts().get(1)?.away).not.toBeNull();
    FakeSocket.last.drop();
    p.wait(1000);
    p.welcome(player(2));
    expect(p.session.ghosts().get(1)).toMatchObject({ away: null, status: null, drawn: null });
    const status = {
      tick: 60,
      distance: 50,
      offset: 0,
      speed: 30,
      heading: 0,
      left: 60,
      crash: false,
    };
    FakeSocket.last.receive({ t: 's', n: 1, status });
    expect(p.session.ghosts().get(1)?.status).toEqual(status);
  });
});
