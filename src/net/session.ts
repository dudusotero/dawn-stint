/**
 * The page's online session (spec 013; research R5 to R8): the one WebSocket to the room's relay,
 * the seat key kept in the tab's history, the room as last received, the room's race clock, the
 * statuses sent 10 times a second, the away state sent on hide, and every other player's ghost: their
 * latest status, or their away car stepped here with no input (`stepRace`, the same rules every page
 * runs). It decides no rule of the race; it only feeds the drive and the drawing.
 */
import { DAY_TICKS } from '../core/day-clock';
import { hasControl } from '../core/crash';
import type { InputCommand, RaceState } from '../core/race';
import type { RoadPath } from '../core/road-path';
import { CODE_LENGTH, CODE_LETTERS } from './room';
import {
  CLOSE_LEFT,
  CLOSE_REPLACED,
  STATUS_PER_SECOND,
  byteLength,
  encodeClient,
  parseServer,
  type ClientMessage,
  type JoinErrorCode,
  type RaceParams,
  type RoomView,
  type ServerMessage,
  type Status,
} from './protocol';
import {
  NO_CORRECTION,
  STALE_MS,
  awayRace,
  corrected,
  ghostPlace,
  isStale,
  newCorrection,
  stepAwayCar,
  type Correction,
  type Place,
} from './ghost';

export const NEUTRAL: InputCommand = Object.freeze({ steer: 0, brake: false });
const TICK_MS = 1000 / 60;
const STATUS_MS = 1000 / STATUS_PER_SECOND;
const RECONNECT_MS = [1000, 2000, 4000, 5000] as const;
/**
 * The drive has caught up with the clock when it is this close: the state read on a frame is the
 * previous frame's, a few ticks behind on a slow device.
 */
const CAUGHT_UP_TICKS = 6;

export type Connection = 'idle' | 'connecting' | 'open' | 'closed' | 'replaced';

export interface GhostState {
  readonly number: number;
  status: Status | null;
  /** `performance.now()` of the status's arrival. */
  arrivedAt: number;
  correction: Correction;
  /** The place drawn last, for the next correction. */
  drawn: Place | null;
  /** The player's car stepped here while they are away, or null. */
  away: RaceState | null;
  /** The end of the away car was told to the room. */
  endSent: boolean;
}

export interface SessionHooks {
  /** The room, the connection or the view changed. */
  changed(): void;
  /** The host started: the countdown runs from now for `inMs`. */
  started(params: RaceParams, inMs: number): void;
  /**
   * Seated in a room whose race this player is still racing (a reload or a new connection):
   * `elapsedMs` since tick 0, and the player's own away state if the relay kept one.
   */
  resumed(params: RaceParams, elapsedMs: number, own: RaceState | null): void;
  /** Join refused, or the seat taken by another page. */
  refused(reason: JoinErrorCode | 'replaced'): void;
}

interface SavedSeat {
  readonly dawnRoom: string;
  readonly dawnSeat: string;
}

function randomKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A random room code (research R10). */
export function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join('');
}

/** The seat key for `code` in this tab's history, made and stored when missing (research R8). */
function seatKeyFor(code: string): string {
  const saved = history.state as Partial<SavedSeat> | null;
  if (saved && saved.dawnRoom === code && typeof saved.dawnSeat === 'string') return saved.dawnSeat;
  const key = randomKey();
  try {
    history.replaceState({ ...(saved ?? {}), dawnRoom: code, dawnSeat: key }, '');
  } catch {
    // Without history the seat lasts for the connection only.
  }
  return key;
}

export interface Session {
  readonly connection: () => Connection;
  readonly room: () => RoomView | null;
  readonly you: () => number | null;
  readonly code: () => string | null;
  readonly race: () => RaceParams | null;
  readonly ghosts: () => ReadonlyMap<number, GhostState>;
  /** This page is hidden in its race (its car runs with no input). */
  readonly isAway: () => boolean;
  /** Opens the room `code` (`create` for a new one) with `nickname`. */
  connect(code: string, create: boolean, nickname: string): void;
  /** Leaves the room for good. */
  leave(): void;
  start(params: RaceParams): void;
  /** The room's race tick now (fractional), or null before tick 0 or with no race. */
  raceClock(now: number): number | null;
  /** Seconds left in the countdown (3, 2, 1), or null. */
  countdown(now: number): number | null;
  /** Called on every frame: statuses, the away cars, coming back. */
  frame(now: number, own: RaceState | null, ownRacing: boolean): void;
  /** The road of the room's race, for stepping the away cars. */
  setPath(path: RoadPath | null): void;
  /** The page was hidden or shown during its race. */
  setHidden(hidden: boolean, own: RaceState | null): void;
  /** This page's own race ended. */
  ended(): void;
  /** A ghost's place at the viewer's tick, blended; records it as drawn. */
  placeOf(ghost: GhostState, tick: number, now: number): Place | null;
  stats(): { sent: number; received: number; statusRate: number; maxStatusBytes: number };
}

export function createSession(hooks: SessionHooks, base: string = document.baseURI): Session {
  let socket: WebSocket | null = null;
  let connection: Connection = 'idle';
  let room: RoomView | null = null;
  let you: number | null = null;
  let code: string | null = null;
  let nickname = '';
  let seat = '';
  let race: RaceParams | null = null;
  /** `performance.now()` of tick 0 of the room's race. */
  let startAt = 0;
  let path: RoadPath | null = null;
  let away = false;
  let comingBack = false;
  /** This page's own car as last seen in the room's race, for an `away` sent after a reconnect. */
  let latest: RaceState | null = null;
  /** This page's own race has ended by the rules. */
  let ownEnded = false;
  let left = false;
  let attempt = 0;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let nextStatus = 0;
  const ghosts = new Map<number, GhostState>();
  let sent = 0;
  let received = 0;
  let maxStatusBytes = 0;
  const statusTimes: number[] = [];

  function send(message: ClientMessage): void {
    if (socket === null || socket.readyState !== WebSocket.OPEN) return;
    const text = encodeClient(message);
    socket.send(text);
    sent += 1;
    if (message.t === 's') {
      maxStatusBytes = Math.max(maxStatusBytes, byteLength(text));
      statusTimes.push(performance.now());
      while (statusTimes.length > 0 && performance.now() - (statusTimes[0] ?? 0) > 2000)
        statusTimes.shift();
    }
  }

  function ghostOf(number: number): GhostState {
    let ghost = ghosts.get(number);
    if (!ghost) {
      ghost = {
        number,
        status: null,
        arrivedAt: 0,
        correction: NO_CORRECTION,
        drawn: null,
        away: null,
        endSent: false,
      };
      ghosts.set(number, ghost);
    }
    return ghost;
  }

  function setAwayCar(number: number, state: unknown): void {
    if (number === you || race === null) return;
    const car = awayRace(state, race);
    if (car === null) return;
    const ghost = ghostOf(number);
    ghost.away = car;
    ghost.endSent = false;
  }

  /** The player of `ghost` drives again: their statuses place it from the next one on. */
  function dropAwayCar(ghost: GhostState): void {
    ghost.away = null;
    ghost.status = null;
    ghost.drawn = null;
  }

  /**
   * Seated again in the race this page is already running (FR-006): what this page said while the
   * connection was down was lost, so it says again where it stands when the room has it otherwise.
   * A page shown but still catching up says nothing: `frame` sends its `back` once it has.
   */
  function tellAgain(markedAway: boolean): void {
    if (ownEnded) {
      if (you !== null) send({ t: 'ended', n: you });
    } else if (away && !comingBack) {
      // Also when marked away: the state the room keeps may be of an earlier time away.
      if (latest !== null) send({ t: 'away', state: latest });
    } else if (!away && markedAway) {
      send({ t: 'back' });
    }
  }

  function onMessage(message: ServerMessage): void {
    const now = performance.now();
    switch (message.t) {
      case 'welcome': {
        attempt = 0;
        you = message.you;
        room = message.room;
        connection = 'open';
        const mine = message.room.players.find((p) => p.n === message.you);
        if (message.race !== null && message.elapsed !== null) {
          const fresh = race === null || race.seed !== message.race.seed;
          race = message.race;
          if (fresh) {
            ghosts.clear();
            startAt = now - message.elapsed;
            latest = null;
            ownEnded = false;
          }
          for (const [n, state] of Object.entries(message.away)) setAwayCar(Number(n), state);
          if (mine?.racing && fresh) {
            const state = awayRace(message.away[String(message.you)], message.race);
            // Back on the car the others have been stepping: catch up with no input, then drive.
            away = state !== null;
            comingBack = away;
            hooks.resumed(message.race, message.elapsed, state);
          } else if (mine?.racing) {
            tellAgain(mine.away);
          }
        }
        // Whoever came back while this page was disconnected is no longer stepped here.
        for (const ghost of ghosts.values()) {
          if (ghost.away !== null && !(String(ghost.number) in message.away)) dropAwayCar(ghost);
        }
        hooks.changed();
        return;
      }
      case 'room':
        room = message.room;
        if (room.phase === 'lobby') {
          ghosts.clear();
        }
        for (const player of room.players) {
          if (!player.racing) ghosts.delete(player.n);
        }
        hooks.changed();
        return;
      case 'start':
        race = { seed: message.seed, target: message.target, day: message.day };
        startAt = now + message.in;
        nextStatus = startAt;
        latest = null;
        ownEnded = false;
        ghosts.clear();
        hooks.started(race, message.in);
        hooks.changed();
        return;
      case 's': {
        if (message.n === you) return;
        const ghost = ghostOf(message.n);
        if (ghost.away !== null) return;
        const tick = message.status.tick;
        const next = ghostPlace(message.status, tick);
        const before = ghost.drawn && ghost.status ? placeOf(ghost, tick, now) : null;
        ghost.correction = before ? newCorrection(before, next, now) : NO_CORRECTION;
        ghost.status = message.status;
        ghost.arrivedAt = now;
        return;
      }
      case 'away':
        setAwayCar(message.n, message.state);
        hooks.changed();
        return;
      case 'back': {
        const ghost = ghosts.get(message.n);
        if (ghost) dropAwayCar(ghost);
        hooks.changed();
        return;
      }
      case 'error':
        left = true;
        connection = 'closed';
        hooks.refused(message.code);
        hooks.changed();
        return;
    }
  }

  function open(create: boolean): void {
    if (code === null) return;
    connection = 'connecting';
    const url = new URL(`relay/rooms/${code}`, base);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url.toString());
    socket = ws;
    ws.addEventListener('open', () => {
      if (socket !== ws) return;
      send({ t: 'hello', create, nick: nickname, seat });
    });
    ws.addEventListener('message', (event) => {
      if (socket !== ws || typeof event.data !== 'string') return;
      received += 1;
      const message = parseServer(event.data);
      if (message) onMessage(message);
    });
    ws.addEventListener('close', (event) => {
      if (socket !== ws) return;
      socket = null;
      if (event.code === CLOSE_REPLACED) {
        connection = 'replaced';
        left = true;
        hooks.refused('replaced');
      } else {
        connection = 'closed';
        // A dropped connection comes back by itself to the same seat (FR-006).
        if (!left) {
          const delay = RECONNECT_MS[Math.min(attempt, RECONNECT_MS.length - 1)] ?? 5000;
          attempt += 1;
          retry = setTimeout(() => {
            retry = null;
            if (!left) open(false);
          }, delay);
        }
      }
      hooks.changed();
    });
  }

  function raceClock(now: number): number | null {
    if (race === null || now < startAt) return null;
    const startTick = race.day === null ? 0 : (race.day - 1) * DAY_TICKS;
    return startTick + (now - startAt) / TICK_MS;
  }

  function placeOf(ghost: GhostState, tick: number, now: number): Place | null {
    let place: Place | null = null;
    if (ghost.away !== null) {
      const car = ghost.away.car;
      place = { distance: car.distance, offset: car.offset, heading: car.heading };
    } else if (ghost.status !== null) {
      // A stale status is not moved on past its 0.5 s.
      const base = ghostPlace(ghost.status, tick);
      place = corrected(base, ghost.correction, now);
    }
    ghost.drawn = place;
    return place;
  }

  return {
    connection: () => connection,
    room: () => room,
    you: () => you,
    code: () => code,
    race: () => race,
    ghosts: () => ghosts,
    isAway: () => away,
    connect(next, create, name) {
      if (retry !== null) clearTimeout(retry);
      retry = null;
      socket?.close(CLOSE_LEFT);
      socket = null;
      left = false;
      attempt = 0;
      code = next;
      nickname = name;
      seat = seatKeyFor(next);
      room = null;
      you = null;
      race = null;
      ghosts.clear();
      open(create);
      hooks.changed();
    },
    leave() {
      left = true;
      if (retry !== null) clearTimeout(retry);
      retry = null;
      send({ t: 'leave' });
      socket?.close(CLOSE_LEFT);
      socket = null;
      connection = 'idle';
      room = null;
      you = null;
      code = null;
      race = null;
      away = false;
      ghosts.clear();
      try {
        history.replaceState(null, '');
      } catch {
        // Nothing kept.
      }
      hooks.changed();
    },
    start(params) {
      send({ t: 'start', ...params });
    },
    raceClock,
    countdown(now) {
      if (race === null || now >= startAt) return null;
      return Math.ceil((startAt - now) / 1000);
    },
    frame(now, own, ownRacing) {
      if (own !== null) latest = own;
      const clock = raceClock(now);
      if (clock === null) return;
      const tick = Math.floor(clock);
      // Coming back: once the drive has caught up with the clock, the player drives again.
      if (comingBack && own !== null && tick - own.tick <= CAUGHT_UP_TICKS) {
        comingBack = false;
        away = false;
        send({ t: 'back' });
        nextStatus = now;
      }
      // Statuses, 10 a second, only while this page's race runs and it is shown.
      if (ownRacing && own !== null && own.result === null && !away && now >= nextStatus) {
        send({
          t: 's',
          status: {
            tick: own.tick,
            distance: own.car.distance,
            offset: own.car.offset,
            speed: own.car.speed,
            heading: own.car.heading,
            left: own.day?.left ?? 0,
            crash: !hasControl(own.crash, own.tick),
          },
        });
        nextStatus = now - nextStatus > 3 * STATUS_MS ? now + STATUS_MS : nextStatus + STATUS_MS;
      }
      // The others' away cars, stepped with no input to the room's tick (research R5, R6).
      if (path === null) return;
      for (const ghost of ghosts.values()) {
        if (ghost.away === null) continue;
        // Capped per frame, and dropped if the rules throw on it (FR-007).
        const car = stepAwayCar(ghost.away, tick, path);
        if (car === null) {
          ghosts.delete(ghost.number);
          continue;
        }
        ghost.away = car;
        if (car.result !== null && !ghost.endSent) {
          ghost.endSent = true;
          send({ t: 'ended', n: ghost.number });
        }
      }
    },
    setPath(next) {
      path = next;
    },
    setHidden(hidden, own) {
      if (hidden) {
        if (own === null || own.result !== null) return;
        latest = own;
        // Hidden again before it caught up: the others still step the same car.
        comingBack = false;
        if (away) return;
        away = true;
        send({ t: 'away', state: own });
      } else if (away) {
        comingBack = true;
      }
    },
    ended() {
      ownEnded = true;
      away = false;
      comingBack = false;
      if (you !== null) send({ t: 'ended', n: you });
    },
    placeOf,
    stats() {
      const now = performance.now();
      const recent = statusTimes.filter((t) => now - t <= 2000);
      return { sent, received, statusRate: recent.length / 2, maxStatusBytes };
    },
  };
}

/** Whether `ghost` is dimmed: not away and no status for 0.5 s. */
export function ghostStale(ghost: GhostState, now: number): boolean {
  return ghost.away === null && ghost.status !== null && isStale(ghost.arrivedAt, now);
}

export { STALE_MS };
