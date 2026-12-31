/**
 * The relay's messages (spec 013 FR-004, FR-008; contracts/relay-protocol.md): exact parse and
 * encode of every message between a page and the relay. Anything that is not exactly one of the
 * shapes, or longer than its limit, parses to null and is dropped.
 */
import { carOr, type CarId } from '../assets/cars';
import { NITRO_SPEED } from '../core/car';
import { hasControl } from '../core/crash';
import { IDLE_OUT_TICKS, isDriven } from '../core/idle';
import { DAY_TICKS } from '../core/day-clock';
import { CLOSE_PER_NITRO } from '../core/close-passes';
import { CANISTERS_PER_DAY, NITRO_MAX, NITRO_TICKS } from '../core/nitro';
import { FINE, MAX_OUT_OF_RACE, PURSUIT_TICKS, TRAP_REWARD, speedShown } from '../core/police';
import type { RaceState } from '../core/race';
import { isValidNickname } from './nickname';
import type { QuickId } from './quick';
import { MAX_PLAYERS, isRoomCode, type Phase } from './room';
import type { End, EndKind, Entry, Report } from './standings';

/** The longest status message, in bytes (UTF-8; statuses are ASCII). */
export const STATUS_LIMIT = 100;
/** The longest away message (a race state as JSON). */
export const AWAY_LIMIT = 8192;
/** The highest tick an away state may hold: 100 race days, far past any race a player can drive. */
export const MAX_AWAY_TICK = 100 * DAY_TICKS;
/** Metres a car may be past a car kept at nitro speed from the start (contacts push by a few). */
export const AWAY_DISTANCE_SLACK = 100;
/** Bounds no honest car comes near: its speed stays within 56 m/s, its place within 7 m, its heading within 0.3 rad. */
const MAX_AWAY_SPEED = 60;
const MAX_AWAY_OFFSET = 20;
const MAX_AWAY_HEADING = 1.5;
/** Every other message. */
export const MESSAGE_LIMIT = 200;
/** A page sending more than this many statuses, or other messages, in a second has the rest dropped. */
export const RATE_LIMIT = 30;
/** The same for the switch, the signs of life and the quick messages (spec 015 research R7). */
export const SMALL_RATE_LIMIT = 5;
/** Statuses a second while a race runs. */
export const STATUS_PER_SECOND = 10;

/** The most overtakes an end may tell: far past any race within `MAX_AWAY_TICK`. */
export const MAX_OVERTAKES = 100_000;
/** The earliest a race's `elapsed` can be: its tick 0, the host's press (spec 049 removed the countdown). */
const MIN_ELAPSED_MS = 0;
const MAX_ELAPSED_MS = (MAX_AWAY_TICK / 60) * 1000;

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
  /** The race's total overtakes (spec 005's count; spec 047 research R3). */
  readonly overtakes: number;
  /** Idle ticks in a row (spec 047): 0 to 1 800, the last only on the ending tick. */
  readonly idle: number;
  /** Someone drives the car: a command since the start and in the last 600 ticks. */
  readonly driven: boolean;
  /** The mark's day and metres (spec 047 FR-002). */
  readonly markDay: number;
  readonly markDistance: number;
}

/**
 * The protocol's version (spec 047 research R11): a page sends it in `hello`, and the relay refuses
 * a page of another version (opened before a release), which a reload brings up to date. 48 since
 * spec 048: the car's rules changed, and a page steps the others' away cars with its own rules. 49
 * since spec 049: the race starts at the press (no countdown, no `in`), rolling under its own count. 50 since spec 051: the room view and the table carry each player's shown name (`name`). 51 since
 * spec 051's second slice: anyone's rematch, the room view carrying the rematch count (`rematch`). 52
 * since spec 052: the away state's close passes carry the chain (`chain`, `ended`).
 */
export const PROTOCOL_VERSION = 52;

export interface RaceParams {
  readonly seed: number;
  readonly target: number | null;
  readonly day: number | null;
}

export type ClientMessage =
  | {
      readonly t: 'hello';
      readonly create: boolean;
      readonly nick: string;
      readonly seat: string;
      /** The player's car (spec 022), told once, here. */
      readonly car: CarId;
      /** The page's protocol version (`PROTOCOL_VERSION`); 0 for a page that says none. */
      readonly v: number;
    }
  | ({ readonly t: 'start' } & RaceParams)
  | { readonly t: 's'; readonly status: Status }
  | { readonly t: 'away'; readonly state: unknown }
  | { readonly t: 'back' }
  /** Player `n`'s race ended: the page's own number, or an away car it steps (spec 014). */
  | { readonly t: 'e'; readonly n: number; readonly end: Report }
  /** The host's switch "Open to everyone" (spec 015). */
  | { readonly t: 'o'; readonly open: boolean }
  /** The answer to the relay's `p`: this page is alive. */
  | { readonly t: 'p' }
  /** A quick message, by its number only. */
  | { readonly t: 'm'; readonly id: QuickId }
  | { readonly t: 'leave' };

export interface RoomPlayer {
  readonly n: number;
  /** The nickname as typed. */
  readonly nick: string;
  /** The name every page shows, "Ana 2" for a repeated nickname (spec 051 FR-007). */
  readonly name: string;
  readonly connected: boolean;
  readonly away: boolean;
  readonly racing: boolean;
  /** Took part in the room's current or last race. */
  readonly raced: boolean;
  readonly car: CarId;
}

/** The race table as the pages read it: who raced and how each one's race ended (spec 014 R1). */
export interface RaceTable {
  /** The room's race number, from 1: a rematch on the same seed is another race. */
  readonly id: number;
  readonly entries: readonly Entry[];
}

/** The room's race as a page starts or resumes it. */
export interface RaceStart extends RaceParams {
  readonly id: number;
}

export interface RoomView {
  readonly code: string;
  readonly phase: Phase;
  readonly host: number | null;
  readonly seed: number | null;
  readonly players: readonly RoomPlayer[];
  /** The current or last race; null before the first. */
  readonly race: RaceTable | null;
  /** Open to everyone (spec 015). */
  readonly open: boolean;
  /** The rematch count under way, or null (spec 051 FR-005). */
  readonly rematch: RematchView | null;
}

/**
 * The rematch count as the pages see it (spec 051 FR-005): the ready players in the order of their
 * presses (the first is who the line names) and the ms left when the relay sent it.
 */
export interface RematchView {
  readonly ready: readonly number[];
  readonly ms: number;
}

/** The rematch count's length, `room.ts`'s `REMATCH_MS` (kept here so the parse needs no room rule). */
const MAX_REMATCH_MS = 15_000;

export type ServerMessage =
  | {
      readonly t: 'welcome';
      readonly you: number;
      readonly room: RoomView;
      readonly elapsed: number | null;
      readonly race: RaceStart | null;
      readonly away: Readonly<Record<string, unknown>>;
      /**
       * The seat's own last status in the race, or null (spec 047 FR-004): a page reloaded with no
       * away state starts its idle count and mark from it, sent as a status's fields.
       */
      readonly last: Status | null;
    }
  /** `elapsed`: ms since the race's tick 0 by the relay's clock, null in the lobby. */
  | { readonly t: 'room'; readonly room: RoomView; readonly elapsed: number | null }
  /** The race starts: its tick 0 is the message's arrival (spec 049). */
  | ({ readonly t: 'start' } & RaceStart)
  | { readonly t: 's'; readonly n: number; readonly status: Status }
  | { readonly t: 'away'; readonly n: number; readonly state: unknown }
  | { readonly t: 'back'; readonly n: number }
  /** Is anyone there? Sent while the room is open; a page answers at once (spec 015 R2). */
  | { readonly t: 'p' }
  /** Player `n` said the quick message `id`; sent to every seated page, theirs too. */
  | { readonly t: 'm'; readonly n: number; readonly id: QuickId }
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
const MAX_RACE_ID = 0x7fffffff;
const SEAT_KEY = /^[A-Za-z0-9_-]{16,64}$/;

const isTick = (value: unknown): value is number => isInt(value, -1, MAX_AWAY_TICK);
const isCount = (value: unknown): value is number => isInt(value, 0, 0x7fffffff);

/**
 * The greatest distance a car can have at `tick`: at the nitro's speed since the start, plus the
 * slack (spec 033 FR-007). The pages and the relay share it, as does `report`'s clamp.
 */
export function reachAt(tick: number): number {
  return (NITRO_SPEED * tick) / 60 + AWAY_DISTANCE_SLACK;
}

/** The highest speedometer reading a trap can record: the nitro's 280 km/h (spec 033 FR-007). */
const MAX_SHOWN = speedShown(NITRO_SPEED);

/**
 * Whether a car can be at `distance` at `tick`: bounded by a car at top speed since the start (a
 * later start day starts on that same line, spec 011), so nobody's road grows without end.
 */
export function isReachable(distance: unknown, tick: number): distance is number {
  return isWithin(distance, -AWAY_DISTANCE_SLACK, reachAt(tick));
}

/** The car at `tick`, its numbers bounded. */
function isCar(value: unknown, tick: number): boolean {
  if (!isRecord(value)) return false;
  const { distance, offset, speed, heading, surface, slideTo } = value;
  if (!isReachable(distance, tick)) return false;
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

/** The highest surplus or amount carried an away state may hold (spec 041 FR-007). */
export const MAX_SURPLUS = 10_000;
const DAY_KEYS = ['number', 'target', 'left', 'met', 'firstTarget', 'surplus', 'carried'];

/**
 * The day (spec 007, spec 041): exactly its fields, a surplus only on a met day. An online race always
 * has a day; a debug start day can set day 1's target back below 0.
 */
function isDay(value: unknown): boolean {
  if (!isRecord(value) || !keysAre(value, DAY_KEYS)) return false;
  if (!isInt(value.number, 1, 1000) || typeof value.met !== 'boolean') return false;
  return (
    isInt(value.target, 0, 1000) &&
    isInt(value.left, 0, 1000) &&
    isInt(value.firstTarget, -1000, 1000) &&
    isInt(value.surplus, 0, MAX_SURPLUS) &&
    isInt(value.carried, 0, MAX_SURPLUS) &&
    (value.met || value.surplus === 0)
  );
}

/**
 * A trap's pass (spec 031 FR-005, spec 036 FR-004): its tick, road day, the line's reading, the
 * stretch's highest reading and the nitros the line added.
 */
function isTrapPass(value: unknown): boolean {
  if (!isRecord(value) || !keysAre(value, ['tick', 'roadDay', 'shown', 'top', 'reward'])) {
    return false;
  }
  return (
    isTick(value.tick) &&
    isInt(value.roadDay, 2, 1000) &&
    isInt(value.shown, 0, MAX_SHOWN) &&
    isInt(value.top, 0, MAX_SHOWN) &&
    isInt(value.reward, 0, TRAP_REWARD)
  );
}

/** The controlled stretch under way (spec 036 FR-004): its road day and its highest reading. */
function isTrapStretch(value: unknown): boolean {
  if (!isRecord(value) || !keysAre(value, ['roadDay', 'top'])) return false;
  return isInt(value.roadDay, 2, 1000) && isInt(value.top, 0, MAX_SHOWN);
}

/** The police part of a race (spec 026): exactly its fields, a pursuit 900 ticks long. */
function isPoliceState(value: unknown): boolean {
  const keys = ['pursuit', 'fines', 'lastFine', 'outOfRace', 'lastPass', 'officerHit', 'stretch'];
  if (!isRecord(value) || !keysAre(value, keys)) return false;
  if (!isCount(value.fines)) return false;
  const { pursuit, lastFine, outOfRace, lastPass, officerHit, stretch } = value;
  if (stretch !== null && !isTrapStretch(stretch)) return false;
  // Spec 031: the latest trap passed and the officer who busted the car (null in a running race).
  if (lastPass !== null && !isTrapPass(lastPass)) return false;
  if (officerHit !== null && !isInt(officerHit, 2, 1000)) return false;
  // The ids out of the race (spec 028 research R2): at most 256 distinct integers, the pursuit's
  // own last.
  if (!Array.isArray(outOfRace) || outOfRace.length > MAX_OUT_OF_RACE) return false;
  if (!outOfRace.every((id) => isInt(id, -0x7fffffff, 0x7fffffff))) return false;
  if (new Set(outOfRace).size !== outOfRace.length) return false;
  if (pursuit !== null) {
    if (!isRecord(pursuit) || !keysAre(pursuit, ['vehicleId', 'start', 'end'])) return false;
    if (!isInt(pursuit.vehicleId, -0x7fffffff, 0x7fffffff) || !isTick(pursuit.start)) return false;
    if (pursuit.end !== pursuit.start + PURSUIT_TICKS) return false;
    if (outOfRace[outOfRace.length - 1] !== pursuit.vehicleId) return false;
  }
  if (lastFine === null) return true;
  if (!isRecord(lastFine) || !keysAre(lastFine, ['tick', 'roadDay', 'added', 'shown'])) {
    return false;
  }
  return (
    isTick(lastFine.tick) &&
    isInt(lastFine.roadDay, 2, 1000) &&
    isInt(lastFine.added, 0, FINE) &&
    isInt(lastFine.shown, 0, MAX_SHOWN)
  );
}

/** The nitro part of a race (spec 033): exactly its fields, a nitro at most 180 ticks long. */
function isNitroState(value: unknown): boolean {
  if (!isRecord(value) || !keysAre(value, ['count', 'start', 'end', 'lastTaken'])) return false;
  const { count, start, end, lastTaken } = value;
  if (!isInt(count, 0, NITRO_MAX)) return false;
  if (lastTaken !== null && !isInt(lastTaken, CANISTERS_PER_DAY, 0x7fffffff)) return false;
  if (start === null || end === null) return start === null && end === null;
  return isTick(start) && isTick(end) && end >= start && end - start <= NITRO_TICKS;
}

/** Open side-by-side stretches a state may carry: far more than the vehicles beside one car. */
const MAX_CLOSE_OPEN = 64;
/** A stretch's gap across is within the road's width either way. */
const MAX_CLOSE_GAP = 20;
const isVehicleId = (value: unknown): value is number => isInt(value, -0x7fffffff, 0x7fffffff);

/** A tick a close pass was made on: never before the race's first tick. */
const isPassTick = (value: unknown): value is number => isInt(value, 0, MAX_AWAY_TICK);

/** The close-pass chain running now (spec 052): exactly `length` and `last`, `last` null iff 0. */
function isChainNow(value: unknown, passes: number): boolean {
  if (!isRecord(value) || !keysAre(value, ['length', 'last'])) return false;
  if (!isInt(value.length, 0, passes)) return false;
  return value.length === 0 ? value.last === null : isPassTick(value.last);
}

/** The last chain that ended (spec 052): null or exactly `length`, `tick` and `by`. */
function isEndedChain(value: unknown, passes: number): boolean {
  if (value === null) return true;
  if (!isRecord(value) || !keysAre(value, ['length', 'tick', 'by'])) return false;
  return (
    isInt(value.length, 1, passes) &&
    isPassTick(value.tick) &&
    (value.by === 'time' || value.by === 'crash')
  );
}

/** The close passes part of a race (spec 039 FR-008): exactly its fields, the stretches sorted by id. */
function isCloseState(value: unknown): boolean {
  const keys = ['marks', 'open', 'last', 'passes', 'nitros', 'chain', 'ended'];
  if (!isRecord(value) || !keysAre(value, keys)) return false;
  const { marks, open, last, passes, nitros } = value;
  if (!isInt(marks, 0, CLOSE_PER_NITRO - 1) || !isCount(passes) || !isCount(nitros)) return false;
  if (nitros > passes) return false;
  if (!isChainNow(value.chain, passes) || !isEndedChain(value.ended, passes)) return false;
  if (!Array.isArray(open) || open.length > MAX_CLOSE_OPEN) return false;
  let previous = -Infinity;
  for (const entry of open as unknown[]) {
    if (!isRecord(entry) || !keysAre(entry, ['id', 'gap', 'touched'])) return false;
    if (!isVehicleId(entry.id) || entry.id <= previous) return false;
    if (!isWithin(entry.gap, -MAX_CLOSE_GAP, MAX_CLOSE_GAP)) return false;
    if (typeof entry.touched !== 'boolean') return false;
    previous = entry.id;
  }
  if (last === null) return true;
  if (!isRecord(last) || !keysAre(last, ['tick', 'vehicleId', 'side', 'lit'])) return false;
  return (
    isTick(last.tick) &&
    isVehicleId(last.vehicleId) &&
    (last.side === 'left' || last.side === 'right') &&
    isInt(last.lit, 0, CLOSE_PER_NITRO)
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
  if (v.lastCommand.nitro !== undefined && typeof v.lastCommand.nitro !== 'boolean') return false;
  if (!isNitroState(v.nitro) || !isCloseState(v.close)) return false;
  const traffic = v.traffic;
  if (!isRecord(traffic) || traffic.seed !== v.seed) return false;
  if (!isTriple(traffic.laneSpeeds) || !isTriple(traffic.lanePhases)) return false;
  const weather = v.weather;
  if (!isRecord(weather) || weather.seed !== v.seed) return false;
  if ('idle' in v && !isIdleState(v.idle, v.tick)) return false;
  return isDay(v.day) && v.result === null && isPoliceState(v.police);
}

/** The day a mark may have at `tick`: from 1 to the day under way at a top-speed start's pace. */
const isMarkDay = (value: unknown, tick: number): value is number =>
  isInt(value, 1, Math.floor(tick / DAY_TICKS) + 1);

/** An online race's idle count and mark (spec 047): exactly its fields, a running race's count. */
function isIdleState(value: unknown, tick: number): boolean {
  if (!isRecord(value) || !keysAre(value, ['count', 'ever', 'mark'])) return false;
  const { count, ever, mark } = value;
  if (!isInt(count, 0, IDLE_OUT_TICKS - 1) || typeof ever !== 'boolean') return false;
  if (!isRecord(mark) || !keysAre(mark, ['day', 'distance'])) return false;
  if (!isMarkDay(mark.day, tick) || !isReachable(mark.distance, tick)) return false;
  return ever || mark.distance === 0;
}

/** The status of a car in `state`. */
export function statusOf(state: RaceState): Status {
  const { car, tick } = state;
  return {
    tick,
    distance: car.distance,
    offset: car.offset,
    speed: car.speed,
    heading: car.heading,
    left: state.day?.left ?? 0,
    crash: !hasControl(state.crash, tick),
    overtakes: Math.min(MAX_OVERTAKES, state.overtakes.count),
    idle: state.idle?.count ?? 0,
    driven: state.idle ? isDriven(state.idle) : true,
    markDay: state.idle?.mark.day ?? state.day?.number ?? 1,
    markDistance: state.idle?.mark.distance ?? car.distance,
  };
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
    status.overtakes,
    status.idle,
    status.driven ? 1 : 0,
    status.markDay,
    round(status.markDistance, 2),
  ];
}

/** The fields of a status message after its `"s"` (and the relay's `n`). */
const STATUS_FIELDS = 12;

function statusFrom(values: readonly unknown[]): Status | null {
  if (values.length !== STATUS_FIELDS) return null;
  const [tick, distance, offset, speed, heading, left, crash] = values;
  const [overtakes, idle, driven, markDay, markDistance] = values.slice(7);
  if (!isInt(tick, 0, MAX_AWAY_TICK) || !isReachable(distance, tick)) return null;
  if (!isWithin(offset, -MAX_AWAY_OFFSET, MAX_AWAY_OFFSET)) return null;
  if (!isWithin(speed, 0, MAX_AWAY_SPEED)) return null;
  if (!isWithin(heading, -MAX_AWAY_HEADING, MAX_AWAY_HEADING)) return null;
  if (!isInt(left, 0, 150) || (crash !== 0 && crash !== 1)) return null;
  if (!isInt(overtakes, 0, MAX_OVERTAKES) || !isInt(idle, 0, IDLE_OUT_TICKS)) return null;
  if ((driven !== 0 && driven !== 1) || !isMarkDay(markDay, tick)) return null;
  if (!isReachable(markDistance, tick)) return null;
  return {
    tick,
    distance,
    offset,
    speed,
    heading,
    left,
    crash: crash === 1,
    overtakes,
    idle,
    driven: driven === 1,
    markDay,
    markDistance,
  };
}

/**
 * An end with every field checked (research R11, spec 047 research R4), for the message `e` and for
 * the table alike: a tick of a race, a sunrise after the first for `'out'`, a tick after the first
 * for `'busted'` (spec 026) and `'stopped'`, the mark's day from 1 to the day under way at that
 * tick's pace, a distance reachable by it, and the overtakes.
 */
function endFrom(
  kind: EndKind,
  tick: unknown,
  day: unknown,
  distance: unknown,
  overtakes: unknown,
): Report | null {
  if (!isInt(tick, 0, MAX_AWAY_TICK) || !isReachable(distance, tick)) return null;
  if (!isMarkDay(day, tick) || !isInt(overtakes, 0, MAX_OVERTAKES)) return null;
  if (kind === 'out' && (tick === 0 || tick % DAY_TICKS !== 0)) return null;
  if ((kind === 'busted' || kind === 'stopped') && tick === 0) return null;
  return { kind, tick, day, distance, overtakes };
}

function raceParams(value: Record<string, unknown>): RaceParams | null {
  const { seed, target, day } = value;
  if (!isInt(seed, 0, 0xffffffff)) return null;
  if (target !== null && !isInt(target, 1, 150)) return null;
  if (day !== null && !isInt(day, 1, 20)) return null;
  return { seed, target: target as number | null, day: day as number | null };
}

/** The small messages of spec 015, read only in exactly this text (research R7). */
const SIGN = '["p"]';
const SWITCH_ON = '["o",1]';
const SWITCH_OFF = '["o",0]';
const QUICK = /^\["m",([1-8])\]$/;
const QUICK_FROM = /^\["m",([1-8]),([1-8])\]$/;

export function encodeClient(message: ClientMessage): string {
  if (message.t === 'p') return SIGN;
  if (message.t === 'o') return message.open ? SWITCH_ON : SWITCH_OFF;
  if (message.t === 'm') return `["m",${message.id}]`;
  if (message.t === 's') return JSON.stringify(['s', ...statusFields(message.status)]);
  if (message.t === 'e') {
    const { kind, tick, day, distance, overtakes } = message.end;
    return JSON.stringify([
      'e',
      message.n,
      endKindNumber(kind),
      tick,
      day,
      round(distance, 2),
      overtakes,
    ]);
  }
  return JSON.stringify(message);
}

/** The `e` message's kind field: 0 out, 1 won, 2 busted (spec 026), 3 stopped (spec 047). */
export const END_KIND_NUMBERS = [
  'out',
  'won',
  'busted',
  'stopped',
] as const satisfies readonly EndKind[];

/** An end kind's number; a released seat, which no page reports, is sent as 0 as before spec 026. */
export function endKindNumber(kind: EndKind): number {
  const index = (END_KIND_NUMBERS as readonly EndKind[]).indexOf(kind);
  return index < 0 ? 0 : index;
}

function limitOf(text: string): number {
  if (text.startsWith('[')) return STATUS_LIMIT;
  if (text.startsWith('{"t":"away"')) return AWAY_LIMIT;
  return MESSAGE_LIMIT;
}

/** A page's message as the relay reads it, or null. */
export function parseClient(text: string): ClientMessage | null {
  if (text.length > AWAY_LIMIT || byteLength(text) > limitOf(text)) return null;
  if (text === SIGN) return { t: 'p' };
  if (text === SWITCH_ON || text === SWITCH_OFF) return { t: 'o', open: text === SWITCH_ON };
  const quick = QUICK.exec(text);
  if (quick) return { t: 'm', id: Number(quick[1]) as QuickId };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(data)) {
    if (data[0] === 'e') {
      const [, n, kind, tick, day, distance, overtakes] = data as unknown[];
      if (data.length !== 7 || !isInt(n, 1, MAX_PLAYERS)) return null;
      if (!isInt(kind, 0, END_KIND_NUMBERS.length - 1)) return null;
      const end = endFrom(END_KIND_NUMBERS[kind]!, tick, day, distance, overtakes);
      return end && { t: 'e', n, end };
    }
    if (data.length !== STATUS_FIELDS + 1 || data[0] !== 's') return null;
    const status = statusFrom(data.slice(1));
    return status && { t: 's', status };
  }
  if (!isRecord(data)) return null;
  switch (data.t) {
    case 'hello': {
      // A page from before spec 022 says no car: it joins, drawn as the first one. A page from
      // before spec 047 says no version: it reads as 0, which the relay refuses.
      const keys = ['t', 'create', 'nick', 'seat'];
      if ('car' in data) keys.push('car');
      if ('v' in data) keys.push('v');
      if (!keysAre(data, keys)) return null;
      const { create, nick, seat } = data;
      if (typeof create !== 'boolean' || typeof nick !== 'string' || typeof seat !== 'string')
        return null;
      if (!SEAT_KEY.test(seat)) return null;
      const v = 'v' in data ? data.v : 0;
      if (!isInt(v, 0, 0x7fffffff)) return null;
      return { t: 'hello', create, nick, seat, car: carOr(data.car), v };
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
    default:
      return null;
  }
}

export function encodeServer(message: ServerMessage): string {
  if (message.t === 'p') return SIGN;
  if (message.t === 'm') return `["m",${message.n},${message.id}]`;
  if (message.t === 's') return JSON.stringify(['s', message.n, ...statusFields(message.status)]);
  if (message.t === 'welcome') {
    return JSON.stringify({ ...message, last: message.last && statusFields(message.last) });
  }
  return JSON.stringify(message);
}

const END_KINDS: readonly unknown[] = ['out', 'busted', 'stopped', 'won', 'released'];

/**
 * The race table, or null when anything in it is out of shape: the page then drops the whole
 * message, since a table cut short would give it other standings than the others'.
 */
function tableFrom(value: unknown): RaceTable | null {
  if (!isRecord(value) || !isInt(value.id, 1, MAX_RACE_ID)) return null;
  if (!Array.isArray(value.entries) || value.entries.length > MAX_PLAYERS) return null;
  const entries: Entry[] = [];
  for (const entry of value.entries as unknown[]) {
    if (!isRecord(entry) || !isInt(entry.n, 1, MAX_PLAYERS)) return null;
    const { n, nick, name } = entry;
    if (entries.some((other) => other.n === n)) return null;
    if (typeof nick !== 'string' || !isValidNickname(nick)) return null;
    if (typeof name !== 'string' || !isValidNickname(name)) return null;
    let end: End | null = null;
    if (entry.end !== null) {
      if (!isRecord(entry.end)) return null;
      const { kind, tick, day, distance, overtakes, own } = entry.end;
      if (!END_KINDS.includes(kind as EndKind)) return null;
      const told = endFrom(kind as EndKind, tick, day, distance, overtakes);
      if (told === null || typeof own !== 'boolean') return null;
      end = { ...told, own };
    }
    entries.push({ n, nick, name, end });
  }
  return { id: value.id, entries };
}

/** `elapsed` as a page may use it: null in the lobby, else bounded; undefined when malformed. */
function elapsedFrom(value: unknown): number | null | undefined {
  if (value === null) return null;
  return isWithin(value, MIN_ELAPSED_MS, MAX_ELAPSED_MS) ? value : undefined;
}

function raceStart(value: Record<string, unknown>): RaceStart | null {
  const params = raceParams(value);
  return params && isInt(value.id, 1, MAX_RACE_ID) ? { id: value.id, ...params } : null;
}

function roomFrom(value: unknown): RoomView | null {
  if (!isRecord(value)) return null;
  const { code, phase, host, seed, players, open } = value;
  if (typeof code !== 'string' || !isRoomCode(code)) return null;
  if (phase !== 'lobby' && phase !== 'race') return null;
  if (host !== null && !isInt(host, 1, 8)) return null;
  if (seed !== null && !isInt(seed, 0, 0xffffffff)) return null;
  if (!Array.isArray(players) || players.length > 8) return null;
  const list: RoomPlayer[] = [];
  for (const p of players) {
    if (!isRecord(p) || !isInt(p.n, 1, 8) || typeof p.nick !== 'string') return null;
    if (!isValidNickname(p.nick)) return null;
    if (typeof p.name !== 'string' || !isValidNickname(p.name)) return null;
    if (typeof p.connected !== 'boolean' || typeof p.away !== 'boolean') return null;
    if (typeof p.racing !== 'boolean' || typeof p.raced !== 'boolean') return null;
    const { n, nick, name, connected, away, racing, raced } = p;
    list.push({ n, nick, name, connected, away, racing, raced, car: carOr(p.car) });
  }
  const race = value.race === null ? null : tableFrom(value.race);
  if (race === null && value.race !== null) return null;
  if (typeof open !== 'boolean') return null;
  const rematch = value.rematch === null ? null : rematchFrom(value.rematch);
  if (rematch === null && value.rematch !== null) return null;
  return {
    code,
    phase,
    host: host as number | null,
    seed: seed as number | null,
    players: list,
    race,
    open,
    rematch,
  };
}

/** The rematch count, or null when anything in it is out of shape: its exact keys, distinct numbers. */
function rematchFrom(value: unknown): RematchView | null {
  if (!isRecord(value) || !keysAre(value, ['ready', 'ms'])) return null;
  const { ready, ms } = value;
  if (!Array.isArray(ready) || ready.length < 1 || ready.length > 8) return null;
  if (!ready.every((n) => isInt(n, 1, 8)) || new Set(ready).size !== ready.length) return null;
  if (!isInt(ms, 0, MAX_REMATCH_MS)) return null;
  return { ready: ready as number[], ms };
}

/** A relay's message as the page reads it, or null. */
export function parseServer(text: string): ServerMessage | null {
  if (text === SIGN) return { t: 'p' };
  const quick = QUICK_FROM.exec(text);
  if (quick) return { t: 'm', n: Number(quick[1]), id: Number(quick[2]) as QuickId };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(data)) {
    if (data.length !== STATUS_FIELDS + 2 || data[0] !== 's' || !isInt(data[1], 1, 8)) return null;
    const status = statusFrom(data.slice(2));
    return status && { t: 's', n: data[1], status };
  }
  if (!isRecord(data)) return null;
  switch (data.t) {
    case 'welcome': {
      const room = roomFrom(data.room);
      if (!room || !isInt(data.you, 1, 8) || !isRecord(data.away)) return null;
      const elapsed = elapsedFrom(data.elapsed);
      if (elapsed === undefined) return null;
      const race = isRecord(data.race) ? raceStart(data.race) : null;
      if (data.race !== null && race === null) return null;
      const last = Array.isArray(data.last) ? statusFrom(data.last) : null;
      if (data.last !== null && last === null) return null;
      return { t: 'welcome', you: data.you, room, elapsed, race, away: data.away, last };
    }
    case 'room': {
      const room = roomFrom(data.room);
      const elapsed = elapsedFrom(data.elapsed);
      return room && elapsed !== undefined ? { t: 'room', room, elapsed } : null;
    }
    case 'start': {
      // Exactly these keys: a `start` with the countdown's `in` is of an older relay (spec 049).
      if (!keysAre(data, ['t', 'id', 'seed', 'target', 'day'])) return null;
      const params = raceStart(data);
      return params && { t: 'start', ...params };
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

/** The times of a page's messages kept in the last second, each kind apart. */
export interface Rate {
  readonly statuses: readonly number[];
  readonly others: readonly number[];
  readonly switches: readonly number[];
  readonly signs: readonly number[];
  readonly quick: readonly number[];
}

export const NO_MESSAGES: Rate = { statuses: [], others: [], switches: [], signs: [], quick: [] };

const LIMITS: Readonly<Record<keyof Rate, number>> = {
  statuses: RATE_LIMIT,
  others: RATE_LIMIT,
  switches: SMALL_RATE_LIMIT,
  signs: SMALL_RATE_LIMIT,
  quick: SMALL_RATE_LIMIT,
};

function kindOf(text: string): keyof Rate {
  if (text.startsWith('["s",')) return 'statuses';
  if (text === SIGN) return 'signs';
  if (QUICK.test(text)) return 'quick';
  return text === SWITCH_ON || text === SWITCH_OFF ? 'switches' : 'others';
}

/**
 * The caps a second (FR-008): whether one more message `text` at `now` is allowed, read before it is
 * parsed. Each kind has a count of its own: after a network stall statuses or signs of life arrive
 * all at once, and must not push out the `e`, `away`, `back` or `o` behind them, sent only once.
 */
export function admit(rate: Rate, text: string, now: number): { ok: boolean; rate: Rate } {
  const kind = kindOf(text);
  const recent = rate[kind].filter((t) => now - t < 1000);
  const ok = recent.length < LIMITS[kind];
  return { ok, rate: { ...rate, [kind]: ok ? [...recent, now] : recent } };
}
