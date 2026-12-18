/**
 * The relay's Durable Object (spec 013 FR-008; research R1): one per room code, holding the room in
 * memory for its life and nothing in storage or logs. It applies the pure room rules of
 * `src/net/room.ts`, forwards each racing player's status and away state to the others, and drops
 * malformed, oversized and too-frequent messages. It holds no game rule.
 */
import { normalizeNickname, isValidNickname } from '../src/net/nickname';
import {
  CLOSE_LEFT,
  CLOSE_PROTOCOL,
  CLOSE_REPLACED,
  NO_MESSAGES,
  admit,
  encodeServer,
  isAwayState,
  statusOf,
  parseClient,
  type ClientMessage,
  type Rate,
  type RoomView,
  type ServerMessage,
} from '../src/net/protocol';
import {
  COUNTDOWN_MS,
  advance,
  comeBack,
  createRoom,
  elapsedOf,
  expire,
  isTimely,
  join,
  leave,
  lose,
  noteStatus,
  reportEnd,
  setAway,
  start,
  type Room as RoomState,
} from '../src/net/room';

interface Session {
  readonly socket: WorkerWebSocket;
  number: number | null;
  rate: Rate;
  /** Closes the socket if no valid hello arrives in time; cleared at the hello. */
  helloTimer: ReturnType<typeof setTimeout> | null;
}

/** A socket that sends no valid hello within this long is closed. */
export const HELLO_TIMEOUT_MS = 10_000;
/** Open sockets a room accepts (8 seats plus pages reconnecting or being replaced). */
export const MAX_SOCKETS = 16;

export class Room {
  private room: RoomState | null = null;
  private readonly sessions = new Set<Session>();
  private timer: ReturnType<typeof setInterval> | null = null;

  async fetch(request: Request): Promise<Response> {
    const code = new URL(request.url).pathname.split('/').pop() ?? '';
    this.room ??= createRoom(code);
    if (this.sessions.size >= MAX_SOCKETS) return new Response('Room busy', { status: 503 });
    const pair = new WebSocketPair();
    const socket = pair[1];
    socket.accept();
    const session: Session = { socket, number: null, rate: NO_MESSAGES, helloTimer: null };
    session.helloTimer = setTimeout(() => {
      session.helloTimer = null;
      if (session.number === null) this.close(session, CLOSE_PROTOCOL);
    }, HELLO_TIMEOUT_MS);
    this.sessions.add(session);
    socket.addEventListener('message', (event) => this.onMessage(session, event.data));
    socket.addEventListener('close', () => this.onClose(session));
    socket.addEventListener('error', () => this.onClose(session));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  private view(room: RoomState): RoomView {
    return {
      code: room.code,
      phase: room.phase,
      host: room.host,
      seed: room.race?.seed ?? null,
      players: room.seats.map((s) => ({
        n: s.number,
        nick: s.nickname,
        connected: s.connected,
        away: s.away,
        racing: s.racing,
        raced: s.raced,
      })),
      // Seat keys and last statuses stay here.
      race: room.race && {
        id: room.race.id,
        entries: room.race.entries.map(({ n, nick, end }) => ({ n, nick, end })),
      },
    };
  }

  private send(session: Session, message: ServerMessage): void {
    try {
      session.socket.send(encodeServer(message));
    } catch {
      // A socket closing under us: its close event cleans up.
    }
  }

  private broadcast(message: ServerMessage, except: Session | null = null): void {
    const text = encodeServer(message);
    for (const s of this.sessions) {
      if (s === except || s.number === null) continue;
      try {
        s.socket.send(text);
      } catch {
        // See `send`.
      }
    }
  }

  /** Applies a change to the room; tells every page when it changed. */
  private set(next: RoomState): void {
    const now = Date.now();
    const settled = advance(expire(next, now), now);
    const changed = settled !== this.room;
    this.room = settled;
    if (changed) {
      this.broadcast({ t: 'room', room: this.view(settled), elapsed: elapsedOf(settled, now) });
    }
    this.schedule();
  }

  /** A 1 s timer while something waits on time: a countdown, or a lost seat's hold. */
  private schedule(): void {
    const room = this.room;
    const waiting =
      room !== null &&
      (room.phase === 'countdown' || room.seats.some((seat) => seat.lostAt !== null));
    if (waiting && this.timer === null) {
      this.timer = setInterval(() => {
        if (this.room) this.set(this.room);
      }, 1000);
    } else if (!waiting && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private clearHello(session: Session): void {
    if (session.helloTimer !== null) clearTimeout(session.helloTimer);
    session.helloTimer = null;
  }

  private close(session: Session, code: number): void {
    this.clearHello(session);
    this.sessions.delete(session);
    session.number = null;
    try {
      session.socket.close(code);
    } catch {
      // Already closed.
    }
  }

  private onMessage(session: Session, data: unknown): void {
    if (typeof data !== 'string') return;
    const now = Date.now();
    const { ok, rate } = admit(session.rate, data, now);
    session.rate = rate;
    if (!ok) return;
    const message = parseClient(data);
    if (message === null) return;
    if (session.number === null) {
      if (message.t !== 'hello') this.close(session, CLOSE_PROTOCOL);
      else this.onHello(session, message);
      return;
    }
    this.onSeated(session, session.number, message, now);
  }

  private onHello(session: Session, hello: Extract<ClientMessage, { t: 'hello' }>): void {
    // A room whose last player left has ended: a new one starts fresh under the same code.
    const room = this.room === null || this.room.seats.length === 0 ? null : this.room;
    if (room === null && this.room !== null) this.room = createRoom(this.room.code);
    if (this.room === null) return;
    const nickname = normalizeNickname(hello.nick);
    if (!isValidNickname(nickname)) {
      this.send(session, { t: 'error', code: 'nickname' });
      this.close(session, CLOSE_PROTOCOL);
      return;
    }
    const joined = join(room ?? this.room, { seat: hello.seat, nickname, create: hello.create });
    if (!joined.ok) {
      this.send(session, { t: 'error', code: joined.error });
      this.close(session, CLOSE_PROTOCOL);
      return;
    }
    if (joined.replaced) {
      for (const other of this.sessions) {
        if (other !== session && other.number === joined.number) this.close(other, CLOSE_REPLACED);
      }
    }
    session.number = joined.number;
    this.clearHello(session);
    const now = Date.now();
    const next = advance(expire(joined.room, now), now);
    this.room = next;
    const away: Record<string, unknown> = {};
    for (const seat of next.seats) {
      if (seat.awayState !== null) away[String(seat.number)] = JSON.parse(seat.awayState);
    }
    const race = next.race && {
      id: next.race.id,
      seed: next.race.seed,
      target: next.race.target,
      day: next.race.day,
    };
    this.send(session, {
      t: 'welcome',
      you: joined.number,
      room: this.view(next),
      elapsed: elapsedOf(next, now),
      race,
      away,
    });
    // Where the others are, also one whose page is silent now (its connection dropped).
    for (const entry of next.race?.entries ?? []) {
      const seat = next.seats.find((s) => s.number === entry.n);
      if (entry.last === null || entry.n === joined.number || !seat?.racing || seat.away) continue;
      this.send(session, { t: 's', n: entry.n, status: entry.last });
    }
    this.broadcast({ t: 'room', room: this.view(next), elapsed: elapsedOf(next, now) }, session);
    this.schedule();
  }

  private onSeated(session: Session, number: number, message: ClientMessage, now: number): void {
    const room = this.room;
    if (room === null) return;
    const seat = room.seats.find((s) => s.number === number);
    if (!seat) {
      this.close(session, CLOSE_LEFT);
      return;
    }
    switch (message.t) {
      case 's':
        if (!seat.racing || room.phase !== 'race' || room.race === null) return;
        if (!isTimely(room.race, message.status.tick, now)) return;
        // Kept without telling the pages: nothing they show changes.
        this.room = noteStatus(room, number, message.status);
        this.broadcast({ t: 's', n: number, status: message.status }, session);
        return;
      case 'start': {
        const started = start(room, number, message, now);
        if (started === null || started.race === null) return;
        this.broadcast({
          t: 'start',
          in: COUNTDOWN_MS,
          id: started.race.id,
          seed: message.seed,
          target: message.target,
          day: message.day,
        });
        this.set(started);
        return;
      }
      case 'away': {
        // Only a state of this room's race goes on to the others (FR-007).
        if (!seat.racing || room.race === null) return;
        const state = message.state;
        if (!isAwayState(state, room.race.seed) || !isTimely(room.race, state.tick, now)) return;
        this.broadcast({ t: 'away', n: number, state }, session);
        this.set(setAway(room, number, JSON.stringify(state), statusOf(state)));
        return;
      }
      case 'back': {
        const back = comeBack(room, number);
        if (back === null) return;
        this.broadcast({ t: 'back', n: number }, session);
        this.set(back);
        return;
      }
      case 'e':
        this.set(reportEnd(room, number, message.n, message.end, now));
        return;
      case 'leave':
        this.close(session, CLOSE_LEFT);
        this.set(leave(room, number, now));
        return;
      case 'hello':
        return;
    }
  }

  private onClose(session: Session): void {
    this.clearHello(session);
    if (!this.sessions.has(session)) return;
    this.sessions.delete(session);
    const number = session.number;
    session.number = null;
    if (number === null || this.room === null) return;
    // Another page may hold this seat now (a replaced page closes after its successor joined).
    for (const other of this.sessions) if (other.number === number) return;
    this.set(lose(this.room, number, Date.now()));
  }
}
