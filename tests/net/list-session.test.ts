import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createListSession } from '../../src/net/list-session';

/** The list's WebSocket as the test drives it: `drop` and `receive` play the relay. */
class FakeSocket {
  static all: FakeSocket[] = [];
  static get last(): FakeSocket {
    return FakeSocket.all[FakeSocket.all.length - 1] as FakeSocket;
  }
  closed = false;
  readonly url: string;
  private readonly listeners = new Map<string, (event: unknown) => void>();
  constructor(url: string) {
    this.url = url;
    FakeSocket.all.push(this);
  }
  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(type, listener);
  }
  close(): void {
    this.closed = true;
  }
  drop(): void {
    this.closed = true;
    this.listeners.get('close')?.({ code: 1006 });
  }
  receive(rooms: unknown): void {
    this.listeners.get('message')?.({ data: JSON.stringify({ t: 'list', rooms }) });
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  FakeSocket.all = [];
  vi.stubGlobal('WebSocket', FakeSocket);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const live = () => FakeSocket.all.filter((socket) => !socket.closed).length;

describe('the page’s connection to the list (spec 015 research R5)', () => {
  it('connects while on screen, keeps up to date and leaves nothing open', () => {
    const list = createListSession('http://127.0.0.1/', new EventTarget());
    expect([list.state(), live()]).toEqual(['closed', 0]);
    list.open();
    expect([list.state(), FakeSocket.last.url]).toEqual([
      'connecting',
      'ws://127.0.0.1/relay/list',
    ]);
    FakeSocket.last.receive([['ABCD', 3]]);
    FakeSocket.last.receive([['ABCD', 9]]); // Malformed: dropped whole.
    expect([list.state(), list.rooms()]).toEqual(['open', [{ code: 'ABCD', players: 3 }]]);
    list.setHidden(true);
    expect([live(), list.rooms()]).toEqual([0, []]);
    list.setHidden(false);
    expect([live(), list.state()]).toEqual([1, 'connecting']);
    list.close();
    vi.advanceTimersByTime(60_000);
    expect([list.state(), live()]).toEqual(['closed', 0]);
  });

  it('a lost connection says so at once, shows no room and is tried again', () => {
    const network = new EventTarget();
    const list = createListSession('http://127.0.0.1/', network);
    list.open();
    FakeSocket.last.receive([['ABCD', 3]]);
    FakeSocket.last.drop();
    expect([list.state(), list.rooms(), live()]).toEqual(['failed', [], 0]);
    vi.advanceTimersByTime(1000);
    expect([list.state(), live()]).toEqual(['failed', 1]);
    FakeSocket.last.receive([]);
    expect(list.state()).toBe('open');
    network.dispatchEvent(new Event('offline'));
    expect([list.state(), live()]).toEqual(['failed', 0]);
    network.dispatchEvent(new Event('online'));
    expect(live()).toBe(1);
    FakeSocket.last.receive([['ABCD', 1]]);
    expect(list.state()).toBe('open');
  });
});

describe('a list connection that hangs (issue #212, the owner’s point of 2026-12-31)', () => {
  it('is given up after 5 s with no answer and tried again', () => {
    const list = createListSession('http://127.0.0.1/', new EventTarget());
    list.open();
    const first = FakeSocket.last;
    vi.advanceTimersByTime(4999);
    expect([list.state(), first.closed]).toEqual(['connecting', false]);
    vi.advanceTimersByTime(1);
    expect([list.state(), first.closed]).toEqual(['failed', true]);
    vi.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.last.receive([['ABCD', 2]]);
    expect(list.state()).toBe('open');
  });

  it('keeps a connection that answered within the limit', () => {
    const list = createListSession('http://127.0.0.1/', new EventTarget());
    list.open();
    vi.advanceTimersByTime(4000);
    FakeSocket.last.receive([['ABCD', 2]]);
    vi.advanceTimersByTime(60_000);
    expect([list.state(), FakeSocket.all.length]).toEqual(['open', 1]);
  });
});
