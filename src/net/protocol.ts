/**
 * The relay's messages (spec 013 FR-004, FR-008; contracts/relay-protocol.md): exact parse and
 * encode of every message between a page and the relay. Anything that is not exactly one of the
 * shapes, or longer than its limit, parses to null and is dropped.
 */
import { TOP_SPEED } from '../core/car';
import { DAY_TICKS } from '../core/day-clock';
import type { RaceState } from '../core/race';
import { isValidNickname } from './nickname';
import { isRoomCode, type Phase } from './room';

/** The longest status message, in bytes (UTF-8; statuses are ASCII). */
export const STATUS_LIMIT = 100;
/** The longest away message (a race state as JSON). */
export const AWAY_LIMIT = 8192;
/** The highest tick an away state may hold: 100 race days, far past any race a player can drive. */
export const MAX_AWAY_TICK = 100 * DAY_TICKS;
/** Metres an away car may be past a car kept at top speed from the start (contacts push by a few). */
const AWAY_DISTANCE_SLACK = 100;
/** Bounds no honest car comes near: its speed stays within 40 m/s, its place within 7 m, its heading within 0.3 rad. */
const MAX_AWAY_SPEED = 60;
const MAX_AWAY_OFFSET = 20;
const MAX_AWAY_HEADING = 1.5;
/** Every other message. */
export const MESSAGE_LIMIT = 200;
/** A page sending more than this many messages in a second has the rest dropped. */
export const RATE_LIMIT = 30;
/** Statuses a second while a race runs. */
export const STATUS_PER_SECOND = 10;

/** A racing player's status (data-model.md Player status). */
export interface Status {
  readonly tick: number;
  readonly distance: number;
  readonly offset: number;
  readonly speed: number;
  readonly heading: number;
  /** The day's overtakes left. */
  readonly left: number;
  /** A crash takes control away. */
  readonly crash: boolean;
}

export interface RaceParams {
  readonly seed: number;
  readonly target: number | null;
  readonly day: number | null;
}

export type ClientMessage =
  | { readonly t: 'hello'; readonly create: boolean; readonly nick: string; readonly seat: string }
  | ({ readonly t: 'start' } & RaceParams)
  | { readonly t: 's'; readonly status: Status }
  | { readonly t: 'away'; readonly state: unknown }
  | { readonly t: 'back' }
  | { readonly t: 'ended'; readonly n: number }
  | { readonly t: 'leave' };

export interface RoomPlayer {
  readonly n: number;
  readonly nick: string;
  readonly connected: boolean;
  readonly away: boolean;
  readonly racing: boolean;
}

export interface RoomView {
  readonly code: string;
  readonly phase: Phase;
  readonly host: number | null;
  readonly seed: number | null;
  readonly players: readonly RoomPlayer[];
}

export type ServerMessage =
  | {
      readonly t: 'welcome';
      readonly you: number;
      readonly room: RoomView;
      readonly elapsed: number | null;
      readonly race: RaceParams | null;
      readonly away: Readonly<Record<string, unknown>>;
    }
  | { readonly t: 'room'; readonly room: RoomView }
  | ({ readonly t: 'start'; readonly in: number } & RaceParams)
  | { readonly t: 's'; readonly n: number; readonly status: Status }
  | { readonly t: 'away'; readonly n: number; readonly state: unknown }
  | { readonly t: 'back'; readonly n: number }
  | { readonly t: 'error'; readonly code: JoinErrorCode };

export type JoinErrorCode = 'no-room' | 'full' | 'taken' | 'nickname';

/** Close codes (contracts/relay-protocol.md). */
export const CLOSE_PROTOCOL = 4000;
export const CLOSE_REPLACED = 4001;
export const CLOSE_LEFT = 4002;

/** UTF-8 length of `text`. */
export function byteLength(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

const round = (value: number, places: number): number => {
  const scale = places === 2 ? 100 : 10000;
  return Math.round(value * scale) / scale;
};

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isWithin = (value: unknown, low: number, high: number): value is number =>
  isNumber(value) && value >= low && value <= high;
const isInt = (value: unknown, low: number, high: number): value is number =>
  isWithin(value, low, high) && Number.isInteger(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const keysAre = (value: Record<string, unknown>, keys: readonly string[]): boolean => {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => own.includes(key));
};
const MAX_TICK = 0x7fffffff;
const SEAT_KEY = /^[A-Za-z0-9_-]{16,64}$/;

const isTick = (value: unknown): value is number => isInt(value, -1, MAX_AWAY_TICK);
const isCount = (value: unknown): value is number => isInt(value, 0, 0x7fffffff);

/**
 * The car at `tick`, its numbers bounded: the distance by a car at top speed since the start (a
 * later start day starts on that same line, spec 011), so nobody's road grows without end.
 */
function isCar(value: unknown, tick: number): boolean {
  if (!isRecord(value)) return false;
  const { distance, offset, speed, heading, surface, slideTo } = value;
  const reach = (TOP_SPEED * tick) / 60 + AWAY_DISTANCE_SLACK;
  if (!isWithin(distance, -AWAY_DISTANCE_SLACK, reach)) return false;
  if (!isWithin(offset, -MAX_AWAY_OFFSET, MAX_AWAY_OFFSET)) return false;
  if (!isWithin(speed, 0, MAX_AWAY_SPEED)) return false;
  if (!isWithin(heading, -MAX_AWAY_HEADING, MAX_AWAY_HEADING)) return false;
  if (surface !== 'road' && surface !== 'shoulder' && surface !== 'barrier') return false;
  return slideTo === null || isWithin(slideTo, -MAX_AWAY_HEADING, MAX_AWAY_HEADING);
}

function isCrash(value: unknown): boolean {
  if (!isRecord(value) || !isTick(value.controlUntil) || !isTick(value.protectedUntil))
    return false;
  const last = value.last;
  if (last === null) return true;
  if (!isRecord(last)) return false;
  return (
    isTick(last.tick) &&
    isNumber(last.speedBefore) &&
    isNumber(last.speedAfter) &&
    isInt(last.vehicleId, -0x7fffffff, 0x7fffffff) &&
    isTick(last.controlUntil) &&
    isTick(last.protectedUntil)
  );
}

const isTriple = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 3 && value.every(isNumber);

function isOvertakes(value: unknown): boolean {
  if (!isRecord(value) || !isCount(value.count) || !isCount(value.passes)) return false;
  if (!isCount(value.passedBy) || !Array.isArray(value.sides) || value.sides.length > 256)
    return false;
  return value.sides.every(
    (entry: unknown) =>
      Array.isArray(entry) &&
      entry.length === 2 &&
      isInt(entry[0], -0x7fffffff, 0x7fffffff) &&
      (entry[1] === 'ahead' || entry[1] === 'behind'),
  );
}

/** An online race always has a day. A debug start day can set day 1's target back below 0. */
function isDay(value: unknown): boolean {
  if (!isRecord(value) || !isInt(value.number, 1, 1000) || typeof value.met !== 'boolean')
    return false;
  return (
    isInt(value.target, 0, 1000) &&
    isInt(value.left, 0, 1000) &&
    isInt(value.firstTarget, -1000, 1000)
  );
}

/**
 * Whether `value` is the state of a race still running that a page may be sent (FR-007): every
 * field `stepRace` reads, the car's numbers within what the rules can reach, an integer tick from 0
 * to `MAX_AWAY_TICK`, and the room's race seed when `seed` is given. Anything else is dropped. The
 * page steps it only through `awayRace` (`ghost.ts`), which takes the traffic, the weather and the
 * day's target from the room's race and never from the message.
 */
export function isAwayState(value: unknown, seed: number | null = null): value is RaceState {
  if (!isRecord(value)) return false;
  const v = value;
  if (!isInt(v.tick, 0, MAX_AWAY_TICK) || !isInt(v.seed, 0, 0xffffffff)) return false;
  if (seed !== null && v.seed !== seed) return false;
  if (!isCar(v.car, v.tick) || !isCrash(v.crash) || !isOvertakes(v.overtakes)) return false;
  if (!isRecord(v.lastCommand) || !isInt(v.lastCommand.steer, -1000, 1000)) return false;
  if (typeof v.lastCommand.brake !== 'boolean') return false;
  const traffic = v.traffic;
  if (!isRecord(traffic) || traffic.seed !== v.seed) return false;
  if (!isTriple(traffic.laneSpeeds) || !isTriple(traffic.lanePhases)) return false;
  const weather = v.weather;
  if (!isRecord(weather) || weather.seed !== v.seed) return false;
  return isDay(v.day) && v.result === null;
}

/** The status as its message's fields, rounded (≤ 100 bytes). */
function statusFields(status: Status): (number | string)[] {
  return [
    status.tick,
    round(status.distance, 2),
    round(status.offset, 2),
    round(status.speed, 2),
    round(status.heading, 4),
    status.left,
    status.crash ? 1 : 0,
  ];
}

function statusFrom(values: readonly unknown[]): Status | null {
  const [tick, distance, offset, speed, heading, left, crash] = values;
  if (!isInt(tick, 0, MAX_TICK)) return null;
  if (!isNumber(distance) || !isNumber(offset) || !isNumber(speed) || !isNumber(heading))
    return null;
  if (!isInt(left, 0, 150) || (crash !== 0 && crash !== 1)) return null;
  return { tick, distance, offset, speed, heading, left, crash: crash === 1 };
}

function raceParams(value: Record<string, unknown>): RaceParams | null {
  const { seed, target, day } = value;
  if (!isInt(seed, 0, 0xffffffff)) return null;
  if (target !== null && !isInt(target, 1, 150)) return null;
  if (day !== null && !isInt(day, 1, 20)) return null;
  return { seed, target: target as number | null, day: day as number | null };
}

export function encodeClient(message: ClientMessage): string {
  if (message.t === 's') return JSON.stringify(['s', ...statusFields(message.status)]);
  return JSON.stringify(message);
}

function limitOf(text: string): number {
  if (text.startsWith('[')) return STATUS_LIMIT;
  if (text.startsWith('{"t":"away"')) return AWAY_LIMIT;
  return MESSAGE_LIMIT;
}

/** A page's message as the relay reads it, or null. */
export function parseClient(text: string): ClientMessage | null {
  if (text.length > AWAY_LIMIT || byteLength(text) > limitOf(text)) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(data)) {
    if (data.length !== 8 || data[0] !== 's') return null;
    const status = statusFrom(data.slice(1));
    return status && { t: 's', status };
  }
  if (!isRecord(data)) return null;
  switch (data.t) {
    case 'hello': {
      if (!keysAre(data, ['t', 'create', 'nick', 'seat'])) return null;
      const { create, nick, seat } = data;
      if (typeof create !== 'boolean' || typeof nick !== 'string' || typeof seat !== 'string')
        return null;
      if (!SEAT_KEY.test(seat)) return null;
      return { t: 'hello', create, nick, seat };
    }
    case 'start': {
      if (!keysAre(data, ['t', 'seed', 'target', 'day'])) return null;
      const params = raceParams(data);
      return params && { t: 'start', ...params };
    }
    case 'away':
      if (!keysAre(data, ['t', 'state']) || !isAwayState(data.state)) return null;
      return { t: 'away', state: data.state };
    case 'back':
    case 'leave':
      return keysAre(data, ['t']) ? { t: data.t } : null;
    case 'ended':
      if (!keysAre(data, ['t', 'n']) || !isInt(data.n, 1, 8)) return null;
      return { t: 'ended', n: data.n };
    default:
      return null;
  }
}

export function encodeServer(message: ServerMessage): string {
  if (message.t === 's') return JSON.stringify(['s', message.n, ...statusFields(message.status)]);
  return JSON.stringify(message);
}

function roomFrom(value: unknown): RoomView | null {
  if (!isRecord(value)) return null;
  const { code, phase, host, seed, players } = value;
  if (typeof code !== 'string' || !isRoomCode(code)) return null;
  if (phase !== 'lobby' && phase !== 'countdown' && phase !== 'race') return null;
  if (host !== null && !isInt(host, 1, 8)) return null;
  if (seed !== null && !isInt(seed, 0, 0xffffffff)) return null;
  if (!Array.isArray(players) || players.length > 8) return null;
  const list: RoomPlayer[] = [];
  for (const p of players) {
    if (!isRecord(p) || !isInt(p.n, 1, 8) || typeof p.nick !== 'string') return null;
    if (!isValidNickname(p.nick)) return null;
    if (typeof p.connected !== 'boolean' || typeof p.away !== 'boolean') return null;
    if (typeof p.racing !== 'boolean') return null;
    list.push({ n: p.n, nick: p.nick, connected: p.connected, away: p.away, racing: p.racing });
  }
  return { code, phase, host: host as number | null, seed: seed as number | null, players: list };
}

/** A relay's message as the page reads it, or null. */
export function parseServer(text: string): ServerMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(data)) {
    if (data.length !== 9 || data[0] !== 's' || !isInt(data[1], 1, 8)) return null;
    const status = statusFrom(data.slice(2));
    return status && { t: 's', n: data[1], status };
  }
  if (!isRecord(data)) return null;
  switch (data.t) {
    case 'welcome': {
      const room = roomFrom(data.room);
      if (!room || !isInt(data.you, 1, 8) || !isRecord(data.away)) return null;
      const elapsed = data.elapsed === null ? null : isNumber(data.elapsed) ? data.elapsed : NaN;
      if (Number.isNaN(elapsed)) return null;
      const race = data.race === null ? null : isRecord(data.race) ? raceParams(data.race) : null;
      if (data.race !== null && race === null) return null;
      return { t: 'welcome', you: data.you, room, elapsed, race, away: data.away };
    }
    case 'room': {
      const room = roomFrom(data.room);
      return room && { t: 'room', room };
    }
    case 'start': {
      const params = raceParams(data);
      if (!params || !isInt(data.in, 0, 10_000)) return null;
      return { t: 'start', in: data.in, ...params };
    }
    case 'away':
      if (!isInt(data.n, 1, 8) || !isAwayState(data.state)) return null;
      return { t: 'away', n: data.n, state: data.state };
    case 'back':
      return isInt(data.n, 1, 8) ? { t: 'back', n: data.n } : null;
    case 'error':
      if (
        data.code !== 'no-room' &&
        data.code !== 'full' &&
        data.code !== 'taken' &&
        data.code !== 'nickname'
      )
        return null;
      return { t: 'error', code: data.code };
    default:
      return null;
  }
}

/** Whether a request from `origin` may open a socket on `requestUrl` (same origin only). */
export function originAllowed(origin: string | null, requestUrl: string): boolean {
  if (origin === null) return false;
  try {
    return new URL(requestUrl).origin === origin;
  } catch {
    return false;
  }
}

/**
 * The 30-a-second cap (FR-008): the times of the messages kept in the last second, and whether
 * one more at `now` is allowed.
 */
export function admit(times: readonly number[], now: number): { ok: boolean; times: number[] } {
  const recent = times.filter((t) => now - t < 1000);
  if (recent.length >= RATE_LIMIT) return { ok: false, times: recent };
  recent.push(now);
  return { ok: true, times: recent };
}
