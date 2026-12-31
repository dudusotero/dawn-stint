/**
 * The relay's Durable Object (spec 013 FR-008; research R1): one per room code, holding the room in
 * memory for its life and nothing in storage or logs. It applies the pure room rules of
 * `src/net/room.ts`, forwards each racing player's status and away state to the others, and drops
 * malformed, oversized and too-frequent messages. While its switch is on it asks its pages for a sign
 * of life and tells the list of open rooms that it is there (spec 015 research R1, R2). It passes a
 * quick message's number on, at most one a second per player, and keeps none. It holds no game rule.
 */
import { BEAT_MS, isListed } from '../src/net/open-rooms';
import { normalizeNickname, isValidNickname } from '../src/net/nickname';
import { mayPass } from '../src/net/quick';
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
  acceptsHello,
  advance,
  ask,
  comeBack,
  createRoom,
  elapsedOf,
  expire,
  expireSilent,
  isTimely,
  join,
  leave,
  lose,
  noteStatus,
  rematchLeft,
  reportEnd,
  setAway,
  setOpen,
  settleRematch,
  type Room as RoomState,
} from '../src/net/room';
import { listStub } from './list-object';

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
  private readonly lists: DurableObjectNamespace;
  /** One stub, so that the list gets the reports in order; dropped when a call fails. */
  private list: DurableObjectStub | null = null;
  /** The players last told to the list: 0 for "not on it", null when unknown. */
  private told: number | null = 0;
  /** Ms of the last message of any seated page. */
  private heardAt = 0;
  /** Ms of the last message of each seated page, by player number. */
  private readonly heard = new Map<number, number>();
  private beat: ReturnType<typeof setInterval> | null = null;
  /** Fires at the rematch count's end while one runs (spec 051 FR-005). */
  private rematchTimer: ReturnType<typeof setTimeout> | null = null;
  /** Ms of the last quick message passed on for each player number, whatever their connection. */
  private readonly lastQuick = new Map<number, number>();

  constructor(_state: DurableObjectState, env: { readonly LIST: DurableObjectNamespace }) {
    this.lists = env.LIST;
  }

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

  private view(room: RoomState, now = Date.now()): RoomView {
    return {
      code: room.code,
      phase: room.phase,
      host: room.host,
      seed: room.race?.seed ?? null,
      players: room.seats.map((s) => ({
        n: s.number,
        nick: s.nickname,
        name: s.name,
        connected: s.connected,
        away: s.away,
        racing: s.racing,
        raced: s.raced,
        car: s.car,
      })),
      // Seat keys and last statuses stay here.
      race: room.race && {
        id: room.race.id,
        entries: room.race.entries.map(({ n, nick, name, end }) => ({ n, nick, name, end })),
      },
      open: room.open,
      rematch: room.rematch && { ready: room.rematch.ready, ms: rematchLeft(room, now) ?? 0 },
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

  /**
   * Applies a change to the room; tells every page when it changed. A race that starts here (the
   * host's press, or a rematch count that everybody is ready for or that ran out, spec 051 FR-005)
   * is announced with `start` before the room's new view.
   */
  private set(next: RoomState): void {
    const now = Date.now();
    const previous = this.room;
    const settled = settleRematch(advance(expireSilent(expire(next, now), this.heard, now)), now);
    const changed = settled !== previous;
    this.room = settled;
    const race = settled.race;
    if (race !== null && settled.phase === 'race' && race.id !== previous?.race?.id) {
      this.broadcast({
        t: 'start',
        id: race.id,
        seed: race.seed,
        target: race.target,
        day: race.day,
      });
    }
    if (changed) {
      this.broadcast({
        t: 'room',
        room: this.view(settled, now),
        elapsed: elapsedOf(settled, now),
      });
    }
    this.schedule();
    this.tellList();
  }

  /** Tells the list this room's players when they changed, or anyway at a beat while on it. */
  private tellList(beat = false): void {
    const room = this.room;
    if (room === null) return;
    const players = isListed(room, this.heardAt, Date.now()) ? room.seats.length : 0;
    if (players === this.told && !(beat && players > 0)) return;
    this.told = players;
    const list = (this.list ??= listStub(this.lists));
    list.fetch(`https://list/report?code=${room.code}&players=${players}`).catch(() => {
      // Told again at the next beat or change.
      if (this.list === list) this.list = null;
      this.told = null;
    });
  }

  /**
   * A 1 s timer while something waits on time: a lost seat's hold (spec 049 removed the
   * countdown); a timeout at the end of a rematch count (spec 051); and the beat of an open room, which asks every page for a sign of life.
   */
  private schedule(): void {
    const room = this.room;
    const waiting = room !== null && room.seats.some((seat) => seat.lostAt !== null || seat.racing);
    if (waiting && this.timer === null) {
      this.timer = setInterval(() => {
        if (this.room) this.set(this.room);
      }, 1000);
    } else if (!waiting && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const left = room === null ? null : rematchLeft(room, Date.now());
    if (left !== null && this.rematchTimer === null) {
      this.rematchTimer = setTimeout(() => {
        this.rematchTimer = null;
        if (this.room) this.set(this.room);
      }, left + 1);
    } else if (left === null && this.rematchTimer !== null) {
      clearTimeout(this.rematchTimer);
      this.rematchTimer = null;
    }
    const beats = room !== null && room.open && room.seats.length > 0;
    if (beats && this.beat === null) {
      this.beat = setInterval(() => {
        this.broadcast({ t: 'p' });
        this.tellList(true);
      }, BEAT_MS);
    } else if (!beats && this.beat !== null) {
      clearInterval(this.beat);
      this.beat = null;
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
    this.heardAt = now;
    this.heard.set(session.number, now);
    this.onSeated(session, session.number, message, now);
  }

  private onHello(session: Session, hello: Extract<ClientMessage, { t: 'hello' }>): void {
    // A page of another protocol version (a tab opened before a release) gets "no room" and stops
    // trying; a reload brings the new version (spec 047 research R11).
    if (!acceptsHello(hello)) {
      this.send(session, { t: 'error', code: 'no-room' });
      this.close(session, CLOSE_PROTOCOL);
      return;
    }
    if (this.room === null) return;
    // Holds that ran out go first, so a seat that has left takes no name (spec 051 FR-007).
    const current = expire(this.room, Date.now());
    // A room whose last player left has ended: a new one starts fresh under the same code.
    const room = current.seats.length === 0 ? createRoom(current.code) : current;
    const nickname = normalizeNickname(hello.nick);
    if (!isValidNickname(nickname)) {
      this.send(session, { t: 'error', code: 'nickname' });
      this.close(session, CLOSE_PROTOCOL);
      return;
    }
    const { seat, car, create } = hello;
    const joined = join(room, { seat, nickname, car, create });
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
    this.heardAt = now;
    this.heard.set(joined.number, now);
    const next = advance(expire(joined.room, now));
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
      room: this.view(next, now),
      elapsed: elapsedOf(next, now),
      race,
      away,
      last: next.race?.entries.find((e) => e.n === joined.number)?.last ?? null,
    });
    // Where the others are, also one whose page is silent now (its connection dropped).
    for (const entry of next.race?.entries ?? []) {
      const seat = next.seats.find((s) => s.number === entry.n);
      if (entry.last === null || entry.n === joined.number || !seat?.racing || seat.away) continue;
      this.send(session, { t: 's', n: entry.n, status: entry.last });
    }
    this.broadcast(
      { t: 'room', room: this.view(next, now), elapsed: elapsedOf(next, now) },
      session,
    );
    this.schedule();
    this.tellList();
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
        // The host's press starts the race; a guest's asks for the rematch (spec 051 FR-005).
        const next = ask(room, number, message, now);
        if (next !== null) this.set(next);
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
      case 'o':
        this.set(setOpen(room, number, message.open));
        return;
      case 'p':
        // A room that had gone silent is back on the list.
        this.tellList();
        return;
      case 'm':
        if (!mayPass(this.lastQuick.get(number) ?? null, now)) return;
        this.lastQuick.set(number, now);
        this.broadcast({ t: 'm', n: number, id: message.id });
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
