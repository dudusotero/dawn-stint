/**
 * The page's online session (spec 013; research R5 to R8): the one WebSocket to the room's relay,
 * the seat key kept in the tab's history, the room as last received, the room's race clock, the
 * statuses sent 10 times a second, the away state sent on hide, and every other player's ghost: their
 * latest status, or their away car stepped here with no input (`stepRace`, the same rules every page
 * runs). It tells the room how this page's race and the away cars' ended and takes the race's table
 * as the relay sends it (spec 014): the rules of both are in `standings.ts`. It sends the quick
 * messages and keeps each player's latest for its 4 s (spec 015, `quick.ts`). It decides no rule of
 * the race; it only feeds the drive and the drawing.
 */
import type { CarId } from '../assets/cars';
import { DAY_TICKS } from '../core/day-clock';
import type { InputCommand, RaceState } from '../core/race';
import type { RoadPath } from '../core/road-path';
import { CODE_LENGTH, CODE_LETTERS, isRoomCode } from './room';
import { nextTry, type Attempt } from './rejoin';
import {
  NEVER_AWAKE,
  hear,
  isAwake,
  keepPresent,
  mayPass,
  noteFrame,
  saidNow,
  type Awake,
  type QuickId,
  type Said,
  type SaidByNumber,
} from './quick';
import {
  CLOSE_LEFT,
  CLOSE_REPLACED,
  PROTOCOL_VERSION,
  STATUS_PER_SECOND,
  byteLength,
  encodeClient,
  parseServer,
  statusOf,
  type ClientMessage,
  type JoinErrorCode,
  type RaceParams,
  type RaceStart,
  type RoomView,
  type ServerMessage,
  type Status,
} from './protocol';
import { isDriven } from '../core/idle';
import type { CarIdle } from './closing';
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
import {
  endFor,
  keep,
  ownMove,
  raceOutcome,
  type End,
  type Entry,
  type Kept,
  type Report,
} from './standings';

export const NEUTRAL: InputCommand = Object.freeze({ steer: 0, brake: false });
const TICK_MS = 1000 / 60;
const STATUS_MS = 1000 / STATUS_PER_SECOND;
const RECONNECT_MS = [1000, 2000, 4000, 5000] as const;
/**
 * The drive has caught up with the clock when it is this close: the state read on a frame is the
 * previous frame's, a few ticks behind on a slow device.
 */
const CAUGHT_UP_TICKS = 6;

/** A new connection with no word from the relay for this long is given up and tried again. */
const CONNECT_LIMIT_MS = 5000;

export type Connection = 'idle' | 'connecting' | 'open' | 'closed' | 'replaced';

export interface GhostState {
  readonly number: number;
  status: Status | null;
  /** `performance.now()` of the status's arrival. */
  arrivedAt: number;
  correction: Correction;
  /** The place drawn last, for the next correction. */
  drawn: Place | null;
  /** The player's car stepped here while they are away, its sunrises kept, or null. */
  kept: Kept | null;
}

export interface SessionHooks {
  /** The room, the connection or the view changed. */
  changed(): void;
  /** The host started: the race's tick 0 is now, its count its own first ticks (spec 049). */
  started(params: RaceParams): void;
  /**
   * Seated in a room whose race this player is still racing (a reload or a new connection):
   * `elapsedMs` since tick 0, the player's own away state if the relay kept one, and the seat's
   * last status the relay heard (spec 047 FR-004).
   */
  resumed(params: RaceParams, elapsedMs: number, own: RaceState | null, last: Status | null): void;
  /**
   * This page's own race is over, by its own report (also while the socket is closed) or by the
   * room's table; once per race. After a `'won'` end only the standings are to come.
   */
  ended(end: End): void;
  /** Every player's race has ended and this page took part: the standings; once per race. */
  finished(): void;
  /** Seated in a race under way that this player is already out of, with no race here (a reload). */
  watching(): void;
  /** The room's race is not this page's: it raced an earlier one, or its number was given away. */
  dropped(): void;
  /** Join refused, or the seat taken by another page. */
  refused(reason: JoinErrorCode | 'replaced'): void;
  /** Seated in the room (every welcome): a nickname nobody typed is saved now (spec 051 FR-004). */
  seated?(): void;
}

/** How a page asks to be in a room (spec 051 research R5). */
export interface ConnectOptions {
  /** A `no-room` answer makes the room again under the same code: a link's Join, a reload. */
  readonly remake?: boolean;
}

/** The last check after the page was shown again (spec 051 FR-003, research R6). */
export interface RenewCheck {
  readonly hiddenMs: number;
  /** Whether the old connection looked open. */
  readonly looked: 'open' | 'closed';
  readonly renewed: boolean;
  /** Ms from the page being shown to the welcome, or null before it. */
  msToRoom: number | null;
  /** `performance.now()` of the page being shown. */
  readonly at: number;
}

/** A page hidden this long and shown again in the lobby or on the standings renews its connection. */
export const RENEW_AFTER_MS = 5000;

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

/** The room this tab was in when it was reloaded, or null: `leave` forgets it. */
export function savedRoom(): string | null {
  const code = (history.state as Partial<SavedSeat> | null)?.dawnRoom;
  return typeof code === 'string' && isRoomCode(code) ? code : null;
}

export interface Session {
  readonly connection: () => Connection;
  readonly room: () => RoomView | null;
  /**
   * The ms left at `now` (`performance.now()`) of the room's rematch count, from the view's `ms` and
   * its arrival (spec 051 FR-005), or null with no count.
   */
  readonly rematchMsLeft: (now: number) => number | null;
  readonly you: () => number | null;
  readonly code: () => string | null;
  /** Failed tries since the last connect or welcome: above 0, the room cannot be reached yet. */
  readonly failures: () => number;
  readonly race: () => RaceStart | null;
  readonly ghosts: () => ReadonlyMap<number, GhostState>;
  /** The table of the room's current or last race as last received, or null. */
  readonly entries: () => readonly Entry[] | null;
  /** This page is hidden in its race (its car runs with no input). */
  readonly isAway: () => boolean;
  /**
   * What this page knows of player `n`'s idle count and mark (spec 047 research R7): its own car's
   * state, an away car's latest state, else the latest status; null with no word of them.
   */
  carIdle(n: number): CarIdle | null;
  /**
   * Opens the room `code` (`create` for a new one, under a code the page picked) with `nickname` and
   * the player's car. A `taken` create draws a new code; `remake` makes a gone room again.
   */
  connect(
    code: string,
    create: boolean,
    nickname: string,
    car: CarId,
    options?: ConnectOptions,
  ): void;
  /** The nickname the page joined with. */
  readonly nickname: () => string;
  /** How many times this page made its room again since it entered it (spec 051 FR-003). */
  readonly again: () => number;
  /**
   * The page was shown again after `hiddenMs` hidden, in the lobby or on the standings: a quiet new
   * connection with the seat key, so a dead socket never keeps it out of its room (research R6).
   */
  renew(hiddenMs: number): void;
  /** The last check after the page was shown again, or null. */
  readonly check: () => RenewCheck | null;
  /** Leaves the room for good. */
  leave(): void;
  start(params: RaceParams): void;
  /** The host's switch: the room on the list of open rooms, or private (spec 015). */
  setOpen(open: boolean): void;
  /** Sends a quick message; false when not connected or within a second of the last one sent. */
  say(id: QuickId, now: number): boolean;
  /** What player `number` is saying now, the own player's too once the relay passed it on, or null. */
  quick(number: number, now: number): Said | null;
  /** Called on every frame with `Date.now()`: a message counts only while the page draws. */
  noteAwake(now: number): void;
  /** The room's race tick now (fractional), or null before tick 0 or with no race. */
  raceClock(now: number): number | null;
  /**
   * Called on every frame: statuses, the away cars, coming back, the ends. `own` is this page's own
   * race while it runs, null once it has ended.
   */
  frame(now: number, own: RaceState | null): void;
  /** A state of this page's own race: its first one, then each tick's. */
  noteOwn(state: RaceState): void;
  /** The road of the room's race, for stepping the away cars. */
  setPath(path: RoadPath | null): void;
  /** The page was hidden or shown; `own` as in `frame`. */
  setHidden(hidden: boolean, own: RaceState | null): void;
  /** A ghost's place at the viewer's tick (fractional while watching), blended; records it as drawn. */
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
  let car: CarId | null = null;
  let seat = '';
  /** The room's current or last race. */
  let race: RaceStart | null = null;
  /** `performance.now()` of tick 0 of the room's race; null for a race met after its end. */
  let startAt: number | null = null;
  let path: RoadPath | null = null;
  let away = false;
  let comingBack = false;
  /** This page's own car in the room's race: its first state, its sunrises and its last one. */
  let kept: Kept | null = null;
  /** This page shows the room's race: racing in it, out of it or on its standings. */
  let tookPart = false;
  /** The hooks `ended` and `finished` ran for the race. */
  let endTold = false;
  let finishTold = false;
  /** Ends and `back` sent on this connection, so that each is sent once (`sendOnce`). */
  const told = new Set<string>();
  let left = false;
  let attempt = 0;
  /** What this connection asks and what a refusal leads to (spec 051 research R5). */
  let tries: Attempt = { create: false, remake: false, fresh: false, freshTries: 0 };
  let remakes = 0;
  /** A quiet renewal is under way: the screen keeps the room as it is (research R6). */
  let quiet = false;
  /** The socket a renewal replaces, closed at the new welcome. */
  let stale: WebSocket | null = null;
  let lastCheck: RenewCheck | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let limit: ReturnType<typeof setTimeout> | null = null;
  let openedAt = 0;
  let nextStatus = 0;
  const ghosts = new Map<number, GhostState>();
  let sent = 0;
  let received = 0;
  let maxStatusBytes = 0;
  const statusTimes: number[] = [];
  let said: SaidByNumber = new Map();
  /** `performance.now()` of this page's last quick message. */
  let saidAt: number | null = null;
  let awake: Awake = NEVER_AWAKE;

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
        kept: null,
      };
      ghosts.set(number, ghost);
    }
    return ghost;
  }

  /** The table of the page's race, or null before the room has sent it. */
  function table(): readonly Entry[] | null {
    return room?.race && room.race.id === race?.id ? room.race.entries : null;
  }

  const mine = () => room?.players.find((p) => p.n === you);

  const hasEnd = (number: number): boolean =>
    (table()?.find((entry) => entry.n === number)?.end ?? null) !== null;

  /** Forgets the race before: the car, the ghosts and everything told (research R7). */
  function setRace(next: RaceStart | null, tickZero: number | null): void {
    race = next;
    startAt = tickZero;
    kept = null;
    tookPart = false;
    endTold = false;
    finishTold = false;
    away = false;
    comingBack = false;
    told.clear();
    ghosts.clear();
  }

  /** `performance.now()` of the last room view's arrival (spec 051: the rematch count's ms). */
  let roomAt = 0;

  /** A sample of the race's clock: it can only come late, so the earliest one holds (research R5). */
  function correctClock(now: number, elapsed: number | null): void {
    if (elapsed !== null && startAt !== null) startAt = Math.min(startAt, now - elapsed);
  }

  /** A new table: an end taken back may be told again, and an ended player has no ghost. */
  function setRoom(next: RoomView): void {
    const before = table();
    room = next;
    roomAt = performance.now();
    said = keepPresent(
      said,
      next.players.map((p) => p.n),
    );
    for (const entry of table() ?? []) {
      if (entry.end !== null) ghosts.delete(entry.n);
      else if (before?.find((e) => e.n === entry.n)?.end) {
        told.delete(`e${entry.n}`);
        if (entry.n === you) told.delete('back');
      }
    }
  }

  function setAwayCar(number: number, state: unknown): void {
    if (number === you || race === null || hasEnd(number)) return;
    const car = awayRace(state, race);
    if (car === null) return;
    ghostOf(number).kept = keep(null, car);
    told.delete(`e${number}`);
  }

  /** The player of `ghost` drives again: their statuses place it from the next one on. */
  function dropAwayCar(ghost: GhostState): void {
    ghost.kept = null;
    ghost.status = null;
    ghost.drawn = null;
  }

  function sendOnce(key: string, message: ClientMessage): void {
    if (told.has(key) || socket === null || socket.readyState !== WebSocket.OPEN) return;
    told.add(key);
    send(message);
  }

  const sendEnd = (n: number, end: Report): void => sendOnce(`e${n}`, { t: 'e', n, end });

  /** This page's own race is over: `end` as it told it, or as the table has it. */
  function ownEnd(end: End): void {
    away = false;
    comingBack = false;
    if (endTold) return;
    endTold = true;
    hooks.ended(end);
  }

  /**
   * Compares the table with the cars this page runs (research R2, R3): tells the ends it knows and
   * the room does not, takes back a proxy's end for a car that still races, and stops its own race
   * when the table has settled it.
   */
  function settle(): void {
    const entries = table();
    if (you !== null && kept !== null) {
      const move = ownMove(entries ?? [], you, kept, away);
      if (move.do === 'report') {
        sendEnd(you, move.end);
        ownEnd({ ...move.end, own: true });
      } else if (move.do === 'reclaim') {
        sendOnce('back', { t: 'back' });
      } else if (move.do === 'stop') {
        ownEnd(move.end);
      }
    }
    if (entries === null) return;
    for (const ghost of ghosts.values()) {
      const end = ghost.kept && endFor(entries, ghost.number, ghost.kept);
      if (end) sendEnd(ghost.number, end);
    }
    if (finishTold || !mine()?.raced || raceOutcome(entries).phase !== 'finished') return;
    finishTold = true;
    tookPart = true;
    hooks.finished();
  }

  /**
   * Seated again in the race this page is already running (FR-006): what this page said while the
   * connection was down was lost, so it says again where it stands when the room has it otherwise.
   * A page shown but still catching up says nothing: `frame` sends its `back` once it has.
   */
  function tellAgain(markedAway: boolean): void {
    if (away && !comingBack) {
      // Also when marked away: the state the room keeps may be of an earlier time away.
      const state = kept?.latest;
      if (state && state.result === null) send({ t: 'away', state });
    } else if (!away && markedAway) {
      send({ t: 'back' });
    }
  }

  /** Seated: the room's race goes on here, starts here from the car the others stepped, or is not this page's. */
  function onWelcome(message: Extract<ServerMessage, { t: 'welcome' }>, now: number): void {
    const { elapsed } = message;
    const hadRace = tookPart;
    const fresh = message.race !== null && message.race.id !== race?.id;
    if (fresh) setRace(message.race, elapsed === null ? null : now - elapsed);
    attempt = 0;
    // Seated: from now on a gone room is made again under this code (spec 051 FR-003).
    tries = { create: false, remake: true, fresh: false, freshTries: 0 };
    if (quiet) {
      quiet = false;
      stale?.close(CLOSE_LEFT);
      stale = null;
    }
    if (lastCheck !== null && lastCheck.msToRoom === null)
      lastCheck.msToRoom = performance.now() - lastCheck.at;
    you = message.you;
    connection = 'open';
    setRoom(message.room);
    correctClock(now, elapsed);
    const seated = mine();
    if (message.race === null || !seated?.raced) {
      if (hadRace) {
        setRace(race, startAt);
        hooks.dropped();
      }
    }
    // Whoever came back while this page was disconnected is no longer stepped here.
    for (const ghost of ghosts.values()) {
      if (ghost.kept !== null && !(String(ghost.number) in message.away)) dropAwayCar(ghost);
    }
    if (message.race === null || elapsed === null) return;
    for (const [n, state] of Object.entries(message.away)) setAwayCar(Number(n), state);
    if (!seated?.raced) return;
    if (tookPart) {
      if (seated.racing) tellAgain(seated.away);
      return;
    }
    tookPart = true;
    if (!seated.racing) {
      hooks.watching();
      return;
    }
    const state = awayRace(message.away[String(message.you)], message.race);
    // Back on the car the others have been stepping: catch up with no input, then drive.
    away = state !== null;
    comingBack = away;
    hooks.resumed(message.race, elapsed, state, message.last);
  }

  function onMessage(message: ServerMessage): void {
    const now = performance.now();
    switch (message.t) {
      case 'welcome':
        onWelcome(message, now);
        hooks.seated?.();
        settle();
        hooks.changed();
        return;
      case 'room':
        setRoom(message.room);
        if (message.room.race?.id === race?.id) correctClock(now, message.elapsed);
        for (const player of message.room.players) {
          if (!player.racing) ghosts.delete(player.n);
        }
        settle();
        hooks.changed();
        return;
      case 'start': {
        const { id, seed, target, day } = message;
        // Tick 0 at the message's arrival (spec 049: no countdown).
        setRace({ id, seed, target, day }, now);
        nextStatus = now;
        tookPart = true;
        hooks.started({ seed, target, day });
        hooks.changed();
        return;
      }
      case 's': {
        if (message.n === you || hasEnd(message.n)) return;
        const ghost = ghostOf(message.n);
        if (ghost.kept !== null) return;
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
      case 'p':
        // Answered here and not on a timer, which a browser slows in a hidden tab (spec 015 R2).
        send({ t: 'p' });
        return;
      case 'm':
        if (isAwake(awake, Date.now())) said = hear(said, message.n, message.id, now);
        return;
      case 'error': {
        const next = nextTry(tries, message.code);
        // The relay closes this socket: the next try, if any, takes a new one at once.
        if (next.do === 'retry') {
          tries = next.attempt;
          if (next.again) remakes += 1;
          open(tries.create);
        } else if (next.do === 'newCode') {
          tries = next.attempt;
          code = randomCode();
          seat = seatKeyFor(code);
          open(true);
        } else {
          left = true;
          quiet = false;
          // A renewal refused: the old socket goes too (PR #230's review).
          stale?.close(CLOSE_LEFT);
          stale = null;
          connection = 'closed';
          hooks.refused(message.code);
        }
        hooks.changed();
        return;
      }
    }
  }

  function open(create: boolean): void {
    if (code === null || car === null) return;
    const hello = { t: 'hello', create, nick: nickname, seat, car, v: PROTOCOL_VERSION } as const;
    if (!quiet) connection = 'connecting';
    const url = new URL(`relay/rooms/${code}`, base);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url.toString());
    socket = ws;
    openedAt = performance.now();
    // A phone's network can leave a new connection with no answer and no close event for minutes.
    if (limit !== null) clearTimeout(limit);
    limit = setTimeout(() => {
      if (socket === ws) dropped(ws);
    }, CONNECT_LIMIT_MS);
    ws.addEventListener('open', () => {
      if (socket !== ws) return;
      told.clear();
      send(hello);
    });
    ws.addEventListener('message', (event) => {
      if (socket !== ws || typeof event.data !== 'string') return;
      if (limit !== null) clearTimeout(limit);
      limit = null;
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
        hooks.changed();
      } else again();
    });
  }

  /** The connection is gone: it comes back by itself to the same seat (FR-006); a create that never
   * got its welcome asks again for the room (spec 051 FR-003). */
  function again(): void {
    quiet = false;
    connection = 'closed';
    if (!left) {
      const delay = RECONNECT_MS[Math.min(attempt, RECONNECT_MS.length - 1)] ?? 5000;
      attempt += 1;
      retry = setTimeout(() => {
        retry = null;
        if (!left) open(tries.create);
      }, delay);
    }
    hooks.changed();
  }

  /** A connection with no answer is given up, as if it had closed. */
  function dropped(ws: WebSocket): void {
    socket = null;
    ws.close();
    again();
  }

  function raceClock(now: number): number | null {
    if (race === null || startAt === null || now < startAt) return null;
    const startTick = race.day === null ? 0 : (race.day - 1) * DAY_TICKS;
    return startTick + (now - startAt) / TICK_MS;
  }

  function placeOf(ghost: GhostState, tick: number, now: number): Place | null {
    let place: Place | null = null;
    if (ghost.kept !== null) {
      // Stepped at whole ticks: moved by its speed for the part of a tick a watching page draws at.
      const { car, tick: at } = ghost.kept.latest;
      const part = Math.min(1, Math.max(-1, tick - at));
      place = {
        distance: car.distance + (car.speed * part * TICK_MS) / 1000,
        offset: car.offset,
        heading: car.heading,
      };
    } else if (ghost.status !== null) {
      // A stale status is not moved on past its 0.5 s.
      const base = ghostPlace(ghost.status, tick);
      place = corrected(base, ghost.correction, now);
    }
    ghost.drawn = place;
    return place;
  }

  function noteOwn(state: RaceState): void {
    kept = keep(kept, state);
  }

  return {
    connection: () => connection,
    room: () => room,
    rematchMsLeft: (now) =>
      room?.rematch ? Math.max(0, room.rematch.ms - Math.max(0, now - roomAt)) : null,
    you: () => you,
    code: () => code,
    failures: () => attempt,
    race: () => race,
    ghosts: () => ghosts,
    entries: table,
    isAway: () => away,
    carIdle(n) {
      if (n === you && kept !== null) return idleOfState(kept.latest);
      const ghost = ghosts.get(n);
      if (ghost?.kept) return idleOfState(ghost.kept.latest);
      const status = ghost?.status;
      if (!status) return null;
      return {
        mark: { day: status.markDay, distance: status.markDistance },
        idle: status.idle,
        driven: status.driven,
      };
    },
    connect(next, create, name, chosen, options = {}) {
      if (retry !== null) clearTimeout(retry);
      retry = null;
      if (limit !== null) clearTimeout(limit);
      limit = null;
      socket?.close(CLOSE_LEFT);
      socket = null;
      stale?.close(CLOSE_LEFT);
      stale = null;
      quiet = false;
      left = false;
      attempt = 0;
      remakes = 0;
      tries = { create, remake: options.remake ?? false, fresh: create, freshTries: 0 };
      code = next;
      nickname = name;
      car = chosen;
      seat = seatKeyFor(next);
      room = null;
      you = null;
      said = new Map();
      setRace(null, null);
      open(create);
      hooks.changed();
    },
    nickname: () => nickname,
    again: () => remakes,
    check: () => lastCheck,
    renew(hiddenMs) {
      if (code === null || left || hiddenMs < RENEW_AFTER_MS) return;
      const looked = connection === 'open' && socket?.readyState === WebSocket.OPEN;
      lastCheck = {
        hiddenMs,
        looked: looked ? 'open' : 'closed',
        renewed: true,
        msToRoom: null,
        at: performance.now(),
      };
      if (retry !== null) {
        // Already reconnecting: `setHidden` asked at once.
        return;
      }
      if (!looked) {
        if (connection !== 'connecting') open(tries.create);
        else if (performance.now() - openedAt > 2000) {
          socket?.close();
          open(tries.create);
        }
        return;
      }
      // The old socket may be dead with no close event: a new one with the seat key replaces it.
      quiet = true;
      stale = socket;
      open(false);
    },
    leave() {
      left = true;
      quiet = false;
      stale?.close(CLOSE_LEFT);
      stale = null;
      if (retry !== null) clearTimeout(retry);
      retry = null;
      if (limit !== null) clearTimeout(limit);
      limit = null;
      send({ t: 'leave' });
      socket?.close(CLOSE_LEFT);
      socket = null;
      connection = 'idle';
      room = null;
      you = null;
      code = null;
      said = new Map();
      setRace(null, null);
      try {
        // The room goes from the address too, or a reload would join it again.
        const url = new URL(location.href);
        url.searchParams.delete('room');
        history.replaceState(null, '', url);
      } catch {
        // Nothing kept.
      }
      hooks.changed();
    },
    start(params) {
      send({ t: 'start', ...params });
    },
    setOpen(open) {
      send({ t: 'o', open });
    },
    say(id, now) {
      if (connection !== 'open' || socket?.readyState !== WebSocket.OPEN) return false;
      if (!mayPass(saidAt, now)) return false;
      saidAt = now;
      send({ t: 'm', id });
      return true;
    },
    quick: (number, now) => saidNow(said, number, now),
    noteAwake(now) {
      awake = noteFrame(awake, now);
    },
    raceClock,
    frame(now, own) {
      if (own !== null) noteOwn(own);
      const clock = raceClock(now);
      if (clock === null) {
        settle();
        return;
      }
      const tick = Math.floor(clock);
      // The others' away cars, stepped with no input to the room's tick (research R5, R6).
      for (const ghost of path === null ? [] : ghosts.values()) {
        if (ghost.kept === null || path === null) continue;
        // Capped per frame, and dropped if the rules throw on it (FR-007).
        ghost.kept = stepAwayCar(ghost.kept, tick, path);
        if (ghost.kept === null) ghosts.delete(ghost.number);
      }
      settle();
      if (own === null || endTold) return;
      // Coming back: once the drive has caught up with the clock, the player drives again.
      if (comingBack && tick - own.tick <= CAUGHT_UP_TICKS) {
        comingBack = false;
        away = false;
        told.add('back');
        send({ t: 'back' });
        nextStatus = now;
      }
      // Statuses, 10 a second, only while this page's race runs and it is shown.
      if (own.result === null && !away && now >= nextStatus) {
        send({ t: 's', status: statusOf(own) });
        nextStatus = now - nextStatus > 3 * STATUS_MS ? now + STATUS_MS : nextStatus + STATUS_MS;
      }
    },
    noteOwn,
    setPath(next) {
      path = next;
    },
    setHidden(hidden, own) {
      if (!hidden) {
        if (away) comingBack = true;
        // Shown again with the connection lost: no waiting for the next try (research R3).
        if (retry !== null) {
          clearTimeout(retry);
          retry = null;
          // A create still without its welcome asks to create again, never a plain join.
          open(tries.create);
        }
        return;
      }
      if (own === null || own.result !== null || endTold) return;
      noteOwn(own);
      // Hidden again before it caught up: the others still step the same car.
      comingBack = false;
      if (away) return;
      away = true;
      told.delete('back');
      send({ t: 'away', state: own });
    },
    placeOf,
    stats() {
      const now = performance.now();
      const recent = statusTimes.filter((t) => now - t <= 2000);
      return { sent, received, statusRate: recent.length / 2, maxStatusBytes };
    },
  };
}

/** A state's idle count, mark and place as the missing line reads them (the car's own with none). */
function idleOfState(state: RaceState): CarIdle {
  const { idle } = state;
  if (!idle) {
    return {
      mark: { day: state.day?.number ?? 1, distance: state.car.distance },
      idle: 0,
      driven: true,
    };
  }
  const place = { day: state.day?.number ?? idle.mark.day, distance: state.car.distance };
  return { mark: idle.mark, idle: idle.count, driven: isDriven(idle), place };
}

/** Whether `ghost` is dimmed: not away and no status for 0.5 s. */
export function ghostStale(ghost: GhostState, now: number): boolean {
  return ghost.kept === null && ghost.status !== null && isStale(ghost.arrivedAt, now);
}

export { STALE_MS };
