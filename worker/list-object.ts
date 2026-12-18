/**
 * The list of open rooms (spec 015 FR-002; research R1): one Durable Object for the whole game,
 * holding the rooms in memory only. Rooms tell it their number of players (`GET
 * /report?code=…&players=…`, from inside the Worker only), and every page with the list on screen is
 * a WebSocket that gets the whole list on connecting and at each change. The rules are in
 * `src/net/open-rooms.ts`.
 */
import {
  SWEEP_MS,
  encodeList,
  listed,
  report,
  sweep,
  type ListEntries,
} from '../src/net/open-rooms';
import { CLOSE_PROTOCOL } from '../src/net/protocol';
import { MAX_PLAYERS, isRoomCode } from '../src/net/room';

/** The one list's stub. */
export function listStub(list: DurableObjectNamespace): DurableObjectStub {
  return list.get(list.idFromName('list'));
}

export class RoomList {
  private readonly state: DurableObjectState;
  private entries: ListEntries = [];
  /** The list as the pages have it. An object that slept had none, and so do its pages. */
  private sent = encodeList([]);
  /** Runs while there are entries: it also keeps the object awake, or it would forget them. */
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  // No `await` before a report is applied: reports count in the order they arrive.
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      pair[1].send(this.sent);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code') ?? '';
    const players = Number(searchParams.get('players') ?? Number.NaN);
    if (!isRoomCode(code) || !Number.isInteger(players) || players < 0 || players > MAX_PLAYERS) {
      return new Response('Bad report', { status: 400 });
    }
    this.set(report(this.entries, code, players, Date.now()));
    return new Response(null, { status: 204 });
  }

  private set(next: ListEntries): void {
    this.entries = next;
    if (next.length > 0 && this.timer === null) {
      this.timer = setInterval(() => this.set(sweep(this.entries, Date.now())), SWEEP_MS);
    } else if (next.length === 0 && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const text = encodeList(listed(next));
    if (text === this.sent) return;
    this.sent = text;
    for (const socket of this.state.getWebSockets()) {
      try {
        socket.send(text);
      } catch {
        // A socket closing under us.
      }
    }
  }

  /** A page has nothing to say to the list. */
  webSocketMessage(socket: WorkerWebSocket): void {
    socket.close(CLOSE_PROTOCOL);
  }

  webSocketClose(socket: WorkerWebSocket): void {
    try {
      socket.close();
    } catch {
      // Already closed.
    }
  }

  webSocketError(): void {
    // The runtime drops the socket.
  }
}
