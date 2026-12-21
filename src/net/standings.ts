/**
 * A race's ends and what follows from them (spec 014; research R1 to R4): the race table's types,
 * shared by the relay and the pages, and the pure rules only pages import. The relay keeps the
 * table and knows no rule; every page gets the winner and the order from `raceOutcome`.
 */
import type { AchievementId } from '../core/achievements';
import { DAY_TICKS } from '../core/day-clock';
import type { RaceState } from '../core/race';
import { AWAY_DISTANCE_SLACK, MAX_OVERTAKES, reachAt } from './protocol';

/**
 * Out at a missed sunrise, busted by the police in the middle of a day (spec 026), the last one
 * racing, or a seat released by the room.
 */
export type EndKind = 'out' | 'busted' | 'won' | 'released';

/** True for the ends the rules give a player's car: out at a sunrise, or busted (spec 026). */
export function isOut(kind: EndKind): kind is 'out' | 'busted' {
  return kind === 'out' || kind === 'busted';
}

/** How a player's race ended (data-model.md End). */
export interface End {
  readonly kind: EndKind;
  /** The race tick of the end; a sunrise for `'out'`. */
  readonly tick: number;
  /** Metres, rounded to 0.01. */
  readonly distance: number;
  /** The race's total overtakes; null only for `'released'`. */
  readonly overtakes: number | null;
  /** Told by the player's own page; false for a proxy's report or a release. */
  readonly own: boolean;
}

/** A player of the race, racing while `end` is null. */
export interface Entry {
  readonly n: number;
  /** The nickname at the start. */
  readonly nick: string;
  readonly end: End | null;
}

/** An end as a page reports it: the relay knows who told it. */
export type Report = Omit<End, 'own'>;

/**
 * The days completed: an end at a missed sunrise does not complete the day that ends there, and a
 * bust never completes the day under way, also on a sunrise tick (spec 026 research R9).
 */
export function daysOf(end: Pick<End, 'kind' | 'tick'>): number {
  if (end.kind === 'busted') return Math.floor(Math.max(0, end.tick - 1) / DAY_TICKS);
  const days = Math.floor(end.tick / DAY_TICKS);
  return end.kind === 'out' ? days - 1 : days;
}

/** The day a player went out. */
export function dayOut(end: Pick<End, 'kind' | 'tick'>): number {
  return daysOf(end) + 1;
}

/** The order of two ended entries: the later day, then the greater distance, then the lower number. */
export function compareEnds(a: Entry, b: Entry): number {
  if (a.end === null || b.end === null) return a.n - b.n;
  return dayOut(b.end) - dayOut(a.end) || b.end.distance - a.end.distance || a.n - b.n;
}

export type Outcome =
  /** Two or more players race. */
  | { readonly phase: 'open' }
  /** One is left, `last`; `tick` is the greatest end tick of the others. */
  | { readonly phase: 'closing'; readonly last: number; readonly tick: number }
  /** Every player's race has ended; `order[0]` is the winner. */
  | { readonly phase: 'finished'; readonly order: readonly number[] };

/**
 * With every race ended, the player who was the last one racing although no page told their win:
 * their end, out or busted, is strictly later than every other end, so they raced alone from the
 * latest of the others' ends and won there (spec 026 FR-004, design FR-088). It happens when a
 * player's own end reaches the relay before they learn of another player's bust (two busts within
 * about a second). Null otherwise.
 */
export function lastRacing(entries: readonly Entry[]): number | null {
  if (entries.some((entry) => entry.end === null || entry.end.kind === 'won')) return null;
  let last: Entry | null = null;
  let others = -1;
  for (const entry of entries) {
    const tick = entry.end!.tick;
    if (last === null || tick > last.end!.tick) {
      if (last) others = Math.max(others, last.end!.tick);
      last = entry;
    } else {
      others = Math.max(others, tick);
    }
  }
  if (last === null || !isOut(last.end!.kind) || last.end!.tick <= others) return null;
  return last.n;
}

/**
 * The state of the race and, once it is over, its order: the only place the winner and the order
 * are decided (FR-005). The last one racing is first, whoever told their end, also when their own
 * end came before they learned they were alone (`lastRacing`); with no such end (everyone out at
 * one sunrise, or the last one released) the first by `compareEnds` is.
 */
export function raceOutcome(entries: readonly Entry[]): Outcome {
  const racing = entries.filter((entry) => entry.end === null);
  if (racing.length > 1) return { phase: 'open' };
  const last = racing[0];
  if (last) {
    const tick = entries.reduce(
      (latest, { end }) => (end ? Math.max(latest, end.tick) : latest),
      0,
    );
    return { phase: 'closing', last: last.n, tick };
  }
  const alone = lastRacing(entries);
  const won = (entry: Entry): number => (entry.end?.kind === 'won' || entry.n === alone ? 0 : 1);
  const order = [...entries].sort((a, b) => won(a) - won(b) || compareEnds(a, b));
  return { phase: 'finished', order: order.map((entry) => entry.n) };
}

/**
 * The player marked as the winner once the race is over: the first of the order, unless that
 * player was busted by the police without being the last one racing (two busts on one tick, say),
 * since a busted row is never marked as the winner otherwise. Null while a player races.
 */
export function winnerOf(entries: readonly Entry[]): number | null {
  const outcome = raceOutcome(entries);
  if (outcome.phase !== 'finished') return null;
  const first = outcome.order[0];
  const end = entries.find((entry) => entry.n === first)?.end;
  if (first === undefined || (end?.kind === 'busted' && first !== lastRacing(entries))) return null;
  return first;
}

/**
 * The achievements player `n` has from the race's table (spec 021 FR-001): one for a race that ended
 * at a sunrise or by winning, one more for its winner. A seat the room released, and a player busted
 * by the police (spec 026), has neither.
 */
export function onlineEarned(entries: readonly Entry[], n: number | null): AchievementId[] {
  const end = entries.find((entry) => entry.n === n)?.end;
  if (!end || end.kind === 'released' || end.kind === 'busted') return [];
  const outcome = raceOutcome(entries);
  const won = outcome.phase === 'finished' && outcome.order[0] === n;
  return won ? ['onlineFinish', 'onlineWin'] : ['onlineFinish'];
}

/** Sunrise states kept: a report can come at most 360 s (two sunrises) after its tick. */
const KEPT_SUNRISES = 3;
/**
 * Recent states kept, one per tick (spec 026): a bust ends another player's race in the middle of a
 * day, and the page learns it within 1 s, so the last one racing can still read its car at the
 * bust's tick and win there (FR-004).
 */
export const KEPT_RECENT = 180;

/** The states of a car a page keeps, to read it at the tick that decides the race (research R4). */
export interface Kept {
  /** The state the car started from. */
  readonly first: RaceState;
  /** The last 3 states at a sunrise, oldest first. */
  readonly sunrises: readonly RaceState[];
  /** The states of the last `KEPT_RECENT` ticks kept, oldest first (the latest among them). */
  readonly recent: readonly RaceState[];
  readonly latest: RaceState;
}

/** `kept` with `state` as its newest; a state not after the latest one changes nothing. */
export function keep(kept: Kept | null, state: RaceState): Kept {
  const atSunrise = state.tick % DAY_TICKS === 0;
  if (kept === null) {
    return { first: state, sunrises: atSunrise ? [state] : [], recent: [state], latest: state };
  }
  if (state.tick <= kept.latest.tick) return kept;
  const since = state.tick - KEPT_RECENT;
  let from = 0;
  while (from < kept.recent.length && kept.recent[from]!.tick <= since) from++;
  const recent = [...kept.recent.slice(from), state];
  return {
    first: kept.first,
    sunrises: atSunrise ? [...kept.sunrises, state].slice(-KEPT_SUNRISES) : kept.sunrises,
    recent,
    latest: state,
  };
}

/** The kept state with the lowest tick at or after `tick`; the latest one when all are before it. */
export function stateAt(kept: Kept, tick: number): RaceState {
  let found = kept.latest;
  for (const state of [kept.first, ...kept.sunrises, ...kept.recent]) {
    if (state.tick >= tick && state.tick < found.tick) found = state;
  }
  return found;
}

/**
 * An end as it is sent: the distance rounded to 0.01 m, so every page orders the same numbers, and
 * both numbers cut to what the relay accepts, so an away state at the edge of its own bounds can
 * never give an end that is refused and a race that waits for it.
 */
function report(
  kind: 'out' | 'busted' | 'won',
  tick: number,
  metres: number,
  overtakes: number,
): Report {
  const distance = Math.min(reachAt(tick), Math.max(-AWAY_DISTANCE_SLACK, metres));
  return {
    kind,
    tick,
    distance: Math.round(distance * 100) / 100,
    overtakes: Math.min(MAX_OVERTAKES, overtakes),
  };
}

function outOf(state: RaceState): Report | null {
  const { result } = state;
  const kind = result?.reason === 'busted' ? 'busted' : 'out';
  return result && report(kind, result.endTick, result.distance, result.overtakes);
}

/**
 * What to report for player `n`, whose car's states are `kept`, or null while there is nothing to
 * (research R2): the last one racing wins at the tick the others went out, unless they miss the
 * target on that very tick; anyone else is out where their race ended by the rules.
 */
export function endFor(entries: readonly Entry[], n: number, kept: Kept): Report | null {
  const entry = entries.find((e) => e.n === n);
  if (!entry || entry.end !== null) return null;
  const outcome = raceOutcome(entries);
  if (outcome.phase === 'closing' && kept.latest.tick >= outcome.tick) {
    const state = stateAt(kept, outcome.tick);
    return outOf(state) ?? report('won', state.tick, state.car.distance, state.overtakes.count);
  }
  return outOf(kept.latest);
}

export type OwnMove =
  | { readonly do: 'race' | 'reclaim' }
  | { readonly do: 'report'; readonly end: Report }
  | { readonly do: 'stop'; readonly end: End };

/**
 * What a page does about its own car given the table (research R3): its own word beats a proxy's
 * while two or more race; once the race is decided, the table is final. `away` while the page is
 * hidden or still catching up.
 */
export function ownMove(entries: readonly Entry[], n: number, kept: Kept, away: boolean): OwnMove {
  const out = outOf(kept.latest);
  const end = entries.find((e) => e.n === n)?.end ?? null;
  if (end === null) {
    // With no table yet (its message was lost) the car's own result still ends this page's race.
    const told = endFor(entries, n, kept) ?? out;
    return told ? { do: 'report', end: told } : { do: 'race' };
  }
  if (end.own || !isOut(end.kind) || raceOutcome(entries).phase !== 'open') {
    return { do: 'stop', end };
  }
  if (out) return { do: 'report', end: out };
  if (kept.latest.tick < end.tick || away) return { do: 'race' };
  return { do: 'reclaim' };
}

/** The scoreboard's order: the racing players by `distances`, then the ended ones (FR-004). */
export function rowOrder(
  entries: readonly Entry[],
  distances: ReadonlyMap<number, number>,
): number[] {
  const distance = (entry: Entry): number => distances.get(entry.n) ?? 0;
  const racing = entries.filter((e) => e.end === null);
  const ended = entries.filter((e) => e.end !== null);
  racing.sort((a, b) => distance(b) - distance(a) || a.n - b.n);
  return [...racing, ...ended.sort(compareEnds)].map((entry) => entry.n);
}

/** Who may start the room's next race: the host, with 2 or more players connected (FR-007). */
export type RematchView = 'offered' | 'alone' | 'wait';

/** What Start and Rematch show to player `you`: the button, or what they wait for. */
export function rematchView(
  players: readonly { readonly n: number; readonly connected: boolean }[],
  host: number | null,
  you: number | null,
): RematchView {
  if (host === null || host !== you) return 'wait';
  return players.filter((player) => player.connected).length >= 2 ? 'offered' : 'alone';
}
