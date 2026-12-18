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
  admit,
  encodeServer,
  isAwayState,
  parseClient,
  type ClientMessage,
  type RoomView,
  type ServerMessage,
} from '../src/net/protocol';
import {
  COUNTDOWN_MS,
  advance,
  createRoom,
  elapsedOf,
  endRace,
  expire,
  join,
  leave,
  lose,
  setAway,
  start,
  type Room as RoomState,
} from '../src/net/room';

interface Session {
  readonly socket: WorkerWebSocket;
  number: number | null;
  times: number[];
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
    const session: Session = { socket, number: null, times: [], helloTimer: null };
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
      })),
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
    if (changed) this.broadcast({ t: 'room', room: this.view(settled) });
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
    const now = Date.now();
    const rate = admit(session.times, now);
    session.times = rate.times;
    if (!rate.ok || typeof data !== 'string') return;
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
      seed: next.race.seed,
      target: next.race.target,
      day: next.race.day,
    };
    this.send(session, {
      t: 'welcome',
      you: joined.number,
      room: this.view(next),
      elapsed: next.phase === 'lobby' ? null : elapsedOf(next, now),
      race,
      away,
    });
    this.broadcast({ t: 'room', room: this.view(next) }, session);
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
        if (seat.racing && room.phase === 'race') {
          this.broadcast({ t: 's', n: number, status: message.status }, session);
        }
        return;
      case 'start': {
        const started = start(room, number, message, now);
        if (started === null) return;
        this.broadcast({
          t: 'start',
          in: COUNTDOWN_MS,
          seed: message.seed,
          target: message.target,
          day: message.day,
        });
        this.set(started);
        return;
      }
      case 'away':
        // Only a state of this room's race goes on to the others (FR-007).
        if (!seat.racing || room.race === null) return;
        if (!isAwayState(message.state, room.race.seed)) return;
        this.broadcast({ t: 'away', n: number, state: message.state }, session);
        this.set(setAway(room, number, JSON.stringify(message.state)));
        return;
      case 'back':
        if (!seat.away) return;
        this.broadcast({ t: 'back', n: number }, session);
        this.set(setAway(room, number, null));
        return;
      case 'ended': {
        const ended = room.seats.find((s) => s.number === message.n);
        if (!ended || !ended.racing) return;
        // A page tells its own end, or that of an away car it steps (research R6).
        if (message.n !== number && !ended.away) return;
        this.set(endRace(room, message.n));
        return;
      }
      case 'leave':
        this.close(session, CLOSE_LEFT);
        this.set(leave(room, number));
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
