import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeServer, type RoomView, type ServerMessage } from '../../src/net/protocol';
import { createSession, type Session } from '../../src/net/session';

/** The page's WebSocket as the test drives it. */
class FakeSocket {
  static all: FakeSocket[] = [];
  static get last(): FakeSocket {
    return FakeSocket.all[FakeSocket.all.length - 1] as FakeSocket;
  }
  static readonly OPEN = 1;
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
  hello(): { create: boolean; nick: string } {
    return JSON.parse(this.sent[0]!) as { create: boolean; nick: string };
  }
}

const LOBBY: RoomView = {
  code: 'NUSM',
  phase: 'lobby',
  host: 1,
  seed: null,
  players: [
    {
      n: 1,
      nick: 'Bia',
      name: 'Bia',
      car: 'earlyRiser',
      connected: true,
      away: false,
      racing: false,
      raced: false,
    },
  ],
  race: null,
  open: false,
  rematch: null,
};

function seat(socket: FakeSocket): void {
  socket.open();
  socket.receive({
    t: 'welcome',
    you: 1,
    room: LOBBY,
    elapsed: null,
    race: null,
    away: {},
    last: null,
  });
}

function page() {
  const refused: string[] = [];
  let seated = 0;
  const connections: string[] = [];
  const session: Session = createSession(
    {
      changed: () => connections.push(session.connection()),
      started() {},
      resumed() {},
      ended() {},
      finished() {},
      watching() {},
      dropped() {},
      refused: (reason) => refused.push(reason),
      seated: () => (seated += 1),
    },
    'http://127.0.0.1/',
  );
  return { session, refused, connections, seated: () => seated };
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

describe('a page shown again is back in its room (spec 051 FR-003, research R6, SC-003)', () => {
  it('renews a connection that looks open, quietly, and is seated on the new one', () => {
    const { session, connections, seated } = page();
    session.connect('NUSM', true, 'Bia', 'earlyRiser');
    seat(FakeSocket.last);
    const old = FakeSocket.last;
    connections.length = 0;
    session.renew(6000);
    // A dead socket gives no close event: a new one is opened anyway, with the seat key.
    expect(FakeSocket.all).toHaveLength(2);
    expect(session.connection()).toBe('open');
    FakeSocket.last.open();
    expect(FakeSocket.last.hello().create).toBe(false);
    vi.advanceTimersByTime(80);
    seat(FakeSocket.last);
    expect(old.readyState).toBe(3);
    expect(seated()).toBe(2);
    // Nothing on screen said the room was lost meanwhile.
    expect(connections.every((c) => c === 'open')).toBe(true);
    expect(session.check()).toMatchObject({ hiddenMs: 6000, looked: 'open', renewed: true });
    expect(session.check()!.msToRoom).toBeLessThan(3000);
  });

  it('does nothing after less than 5 s hidden', () => {
    const { session } = page();
    session.connect('NUSM', true, 'Bia', 'earlyRiser');
    seat(FakeSocket.last);
    session.renew(4999);
    expect(FakeSocket.all).toHaveLength(1);
    expect(session.check()).toBeNull();
  });

  it('makes its room again when the renewed hello finds it gone', () => {
    const { session, refused } = page();
    session.connect('NUSM', true, 'Bia', 'earlyRiser');
    seat(FakeSocket.last);
    session.renew(20_000);
    FakeSocket.last.open();
    FakeSocket.last.receive({ t: 'error', code: 'no-room' });
    expect(FakeSocket.all).toHaveLength(3);
    FakeSocket.last.open();
    expect(FakeSocket.last.hello().create).toBe(true);
    seat(FakeSocket.last);
    expect([session.again(), refused]).toEqual([1, []]);
  });

  it('a renewal refused closes the old socket too (PR #230’s review)', () => {
    const { session, refused } = page();
    session.connect('NUSM', true, 'Bia', 'earlyRiser');
    seat(FakeSocket.last);
    const old = FakeSocket.last;
    session.renew(6000);
    expect(old.readyState).toBe(1);
    FakeSocket.last.open();
    FakeSocket.last.receive({ t: 'error', code: 'full' });
    expect([old.readyState, refused]).toEqual([3, ['full']]);
  });
});

describe('the tries of a page (spec 051 research R5)', () => {
  it('asks again for a room it is creating until the relay answers', () => {
    const { session } = page();
    session.connect('NUSM', true, 'Lead Foot', 'earlyRiser');
    FakeSocket.last.drop();
    vi.advanceTimersByTime(1000);
    FakeSocket.last.open();
    expect(FakeSocket.last.hello()).toMatchObject({ create: true, nick: 'Lead Foot' });
  });

  it('asks to create again when shown during a create with no welcome yet (review of PR #230)', () => {
    const { session, refused } = page();
    session.connect('NUSM', true, 'Lead Foot', 'earlyRiser');
    FakeSocket.last.drop();
    session.setHidden(true, null);
    session.setHidden(false, null);
    FakeSocket.last.open();
    expect(FakeSocket.last.hello()).toMatchObject({ create: true, nick: 'Lead Foot' });
    expect(refused).toEqual([]);
  });

  it('draws a new code for a taken invite, with the nickname it was given', () => {
    const { session } = page();
    session.connect('NUSM', true, 'Lead Foot', 'earlyRiser');
    FakeSocket.last.open();
    FakeSocket.last.receive({ t: 'error', code: 'taken' });
    FakeSocket.last.open();
    expect(FakeSocket.last.hello()).toMatchObject({ create: true, nick: 'Lead Foot' });
    expect(session.code()).not.toBe('NUSM');
  });

  it('a link’s Join makes a gone room again; a typed code is refused; a create’s no-room stops', () => {
    const link = page();
    link.session.connect('NUSM', false, 'Caio', 'earlyRiser', { remake: true });
    FakeSocket.last.open();
    FakeSocket.last.receive({ t: 'error', code: 'no-room' });
    FakeSocket.last.open();
    expect(FakeSocket.last.hello().create).toBe(true);
    FakeSocket.last.receive({ t: 'error', code: 'taken' });
    FakeSocket.last.open();
    expect(FakeSocket.last.hello().create).toBe(false);
    expect(link.refused).toEqual([]);

    const typed = page();
    typed.session.connect('NUSM', false, 'Dana', 'earlyRiser');
    FakeSocket.last.open();
    FakeSocket.last.receive({ t: 'error', code: 'no-room' });
    expect(typed.refused).toEqual(['no-room']);

    const old = page();
    old.session.connect('NUSM', true, 'Eva', 'earlyRiser');
    FakeSocket.last.open();
    FakeSocket.last.receive({ t: 'error', code: 'no-room' });
    expect(old.refused).toEqual(['no-room']);
  });
});

describe('a connection that hangs is given up after 5 s (issue #212, the owner’s point of 2026-12-31)', () => {
  it('a create with no answer: the next try asks for the room again and seats the page', () => {
    const { session } = page();
    session.connect('NUSM', true, 'Bia', 'earlyRiser');
    const first = FakeSocket.last;
    first.open();
    vi.advanceTimersByTime(4999);
    expect([session.connection(), session.failures()]).toEqual(['connecting', 0]);
    vi.advanceTimersByTime(1);
    expect(first.readyState).toBe(3);
    expect(session.connection()).toBe('closed');
    // "Cannot reach the room, trying again…" reads the failures.
    expect(session.failures()).toBeGreaterThan(0);
    vi.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.last.open();
    expect(FakeSocket.last.hello().create).toBe(true);
    seat(FakeSocket.last);
    expect([session.connection(), session.failures()]).toEqual(['open', 0]);
  });

  it('a join with no answer: tried again the same way', () => {
    const { session } = page();
    session.connect('NUSM', false, 'Caio', 'earlyRiser');
    vi.advanceTimersByTime(5000);
    expect(session.failures()).toBeGreaterThan(0);
    vi.advanceTimersByTime(1000);
    FakeSocket.last.open();
    expect(FakeSocket.last.hello().create).toBe(false);
    seat(FakeSocket.last);
    expect(session.connection()).toBe('open');
  });

  it('a quiet renewal with no answer says the room is lost, then the next try is back in it', () => {
    const { session, seated } = page();
    session.connect('NUSM', true, 'Bia', 'earlyRiser');
    seat(FakeSocket.last);
    session.renew(6000);
    expect(FakeSocket.all).toHaveLength(2);
    vi.advanceTimersByTime(5000);
    expect(session.connection()).toBe('closed');
    vi.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(3);
    seat(FakeSocket.last);
    expect([session.connection(), seated()]).toEqual(['open', 2]);
  });

  it('a page shown again drops at once a connection still trying after 2 s', () => {
    const { session } = page();
    session.connect('NUSM', true, 'Bia', 'earlyRiser');
    const first = FakeSocket.last;
    vi.advanceTimersByTime(2500);
    session.renew(6000);
    expect(first.readyState).toBe(3);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.last.open();
    expect(FakeSocket.last.hello().create).toBe(true);
  });

  it('keeps a connection the relay answered within the limit', () => {
    const { session } = page();
    session.connect('NUSM', true, 'Bia', 'earlyRiser');
    vi.advanceTimersByTime(4000);
    seat(FakeSocket.last);
    vi.advanceTimersByTime(60_000);
    expect([session.connection(), FakeSocket.all.length]).toEqual(['open', 1]);
  });
});
