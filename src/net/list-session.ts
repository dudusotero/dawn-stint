/**
 * The page's connection to the list of open rooms (spec 015 FR-003; research R5): one WebSocket to
 * `relay/list`, there only while the list is on screen and the page is shown. A lost connection says
 * so at once, shows no room (they may be gone) and is tried again by itself.
 */
import { parseList, type ListState, type OpenRoom } from './open-rooms';

const RETRY_MS = [1000, 2000, 4000, 5000] as const;

export interface ListSession {
  /** The list is on screen. */
  open(): void;
  /** It is not. */
  close(): void;
  /** No connection while the page is hidden. */
  setHidden(hidden: boolean): void;
  /** `failed` stays until an answer comes. */
  state(): ListState;
  /** As last received on this connection, else []. */
  rooms(): readonly OpenRoom[];
}

/** `network` is where the browser's `offline` and `online` events come (the window). */
export function createListSession(
  base: string = document.baseURI,
  network: Pick<EventTarget, 'addEventListener'> = window,
): ListSession {
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let wanted = false;
  let hidden = false;
  let state: ListState = 'closed';
  let rooms: readonly OpenRoom[] = [];

  /** Drops the connection and any try to come. */
  function drop(): void {
    if (retry !== null) clearTimeout(retry);
    retry = null;
    const old = socket;
    socket = null;
    old?.close();
    rooms = [];
  }

  function connect(): void {
    drop();
    const url = new URL('relay/list', base);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url.toString());
    socket = ws;
    ws.addEventListener('message', (event) => {
      if (socket !== ws || typeof event.data !== 'string') return;
      const list = parseList(event.data);
      if (list === null) return;
      attempt = 0;
      state = 'open';
      rooms = list;
    });
    ws.addEventListener('close', () => {
      if (socket === ws) fail();
    });
  }

  function fail(): void {
    drop();
    state = 'failed';
    retry = setTimeout(connect, RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]);
    attempt += 1;
  }

  /** Connected exactly while the list is on screen on a page that is shown. */
  function update(): void {
    const on = wanted && !hidden;
    if (on === (state !== 'closed')) return;
    attempt = 0;
    state = on ? 'connecting' : 'closed';
    if (on) connect();
    else drop();
  }

  // A socket over a dead network may stay open for minutes: the browser knows sooner.
  network.addEventListener('offline', () => {
    if (state !== 'closed') fail();
  });
  network.addEventListener('online', () => {
    if (state === 'failed') connect();
  });

  return {
    open() {
      wanted = true;
      update();
    },
    close() {
      wanted = false;
      update();
    },
    setHidden(next) {
      hidden = next;
      update();
    },
    state: () => state,
    rooms: () => rooms,
  };
}
