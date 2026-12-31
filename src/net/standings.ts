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
 * Out at a missed sunrise, busted by the police in the middle of a day (spec 026), stopped driving
 * (30 s with no command, or a seat the room released after its connection was lost, spec 047), the
 * winner, or a player who left (Leave race).
 */
export type EndKind = 'out' | 'busted' | 'stopped' | 'won' | 'released';

/** The ends a player's own page may take back from a proxy's report: out at a sunrise, or busted. */
export function isOut(kind: EndKind): kind is 'out' | 'busted' {
  return kind === 'out' || kind === 'busted';
}

/** How a player's race ended (data-model.md End). */
export interface End {
  readonly kind: EndKind;
  /** The race tick of the end; a sunrise for `'out'`. */
  readonly tick: number;
  /** The mark's day (spec 047): the day under way on the last tick the car was driven. */
  readonly day: number;
  /** The mark's metres, rounded to 0.01. */
  readonly distance: number;
  /** The race's total overtakes (a released or dropped seat: its last status's). */
  readonly overtakes: number;
  /** Told by the player's own page; false for a proxy's report or a release. */
  readonly own: boolean;
}

/** A player of the race, racing while `end` is null. */
export interface Entry {
  readonly n: number;
  /** The nickname at the start. */
  readonly nick: string;
  /** The shown name at the start (spec 051 FR-007). */
  readonly name: string;
  readonly end: End | null;
}

/** An end as a page reports it: the relay knows who told it. */
export type Report = Omit<End, 'own'>;

/** The days completed: the mark's day minus 1 (spec 047). */
export function daysOf(end: Pick<End, 'day'>): number {
  return end.day - 1;
}

/** The day a player went out: the mark's day. */
export function dayOut(end: Pick<End, 'day'>): number {
  return end.day;
}

/** A mark with its player, for the order. */
export interface RankedMark {
  readonly n: number;
  readonly day: number;
  readonly distance: number;
}

/**
 * The order of two marks (spec 047 FR-001): the later day first, then the greater distance, then the
 * lower player number. Negative when `a` comes first.
 */
export function compareMarks(a: RankedMark, b: RankedMark): number {
  return b.day - a.day || b.distance - a.distance || a.n - b.n;
}

/** True when `mark` comes ahead of `best` in that order. */
export function passes(mark: RankedMark, best: RankedMark): boolean {
  return compareMarks(mark, best) < 0;
}

function rankOf(entry: Entry): RankedMark {
  const end = entry.end;
  return { n: entry.n, day: end?.day ?? 0, distance: end?.distance ?? 0 };
}

/** The order of two ended entries by their marks. */
export function compareEnds(a: Entry, b: Entry): number {
  return compareMarks(rankOf(a), rankOf(b));
}

/** The ended entries in the final order: the players who raced by their marks, then those who left. */
function finishedOrder(ended: readonly Entry[]): Entry[] {
  const raced = ended.filter((e) => e.end?.kind !== 'released').sort(compareEnds);
  const left = ended.filter((e) => e.end?.kind === 'released').sort(compareEnds);
  return [...raced, ...left];
}

export type Outcome =
  /** Two or more players race. */
  | { readonly phase: 'open' }
  /**
   * One is left, `last`; `tick` is the greatest end tick of the others; `best` the first mark of the
   * others who raced to their own end, or null when every other player left.
   */
  | {
      readonly phase: 'closing';
      readonly last: number;
      readonly tick: number;
      readonly best: RankedMark | null;
    }
  /** Every player's race has ended; `order[0]` is the winner. */
  | { readonly phase: 'finished'; readonly order: readonly number[] };

/**
 * The state of the race and, once it is over, its order: the only place the winner and the order
 * are decided (spec 047 FR-001, FR-003). The players who raced to their own end by their marks
 * (day, distance, lower number), whatever ended their race, then the players who left.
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
    const raced = entries.filter((e) => e.end !== null && e.end.kind !== 'released');
    const first = raced.sort(compareEnds)[0];
    return { phase: 'closing', last: last.n, tick, best: first ? rankOf(first) : null };
  }
  return { phase: 'finished', order: finishedOrder(entries).map((entry) => entry.n) };
}

/** The winner once the race is over: the first of the order, busted or not. Null while a player races. */
export function winnerOf(entries: readonly Entry[]): number | null {
  const outcome = raceOutcome(entries);
  if (outcome.phase !== 'finished') return null;
  return outcome.order[0] ?? null;
}

/**
 * The achievements player `n` has from the race's table (spec 021 FR-001, spec 047 FR-008): the
 * winner, busted or not, has both; a player out at a sunrise has the first; a player who stopped
 * driving or left, and a busted player who is not the winner, have none.
 */
export function onlineEarned(entries: readonly Entry[], n: number | null): AchievementId[] {
  const end = entries.find((entry) => entry.n === n)?.end;
  if (!end || end.kind === 'released' || end.kind === 'stopped') return [];
  if (winnerOf(entries) === n) return ['onlineFinish', 'onlineWin'];
  return end.kind === 'out' ? ['onlineFinish'] : [];
}

/** Sunrise states kept: a report can come at most 360 s (two sunrises) after its tick. */
const KEPT_SUNRISES = 3;
/**
 * Recent states kept, one per tick (spec 026, spec 047): another player's race ends in the middle of
 * a day, and the page learns it within 1 s, so the last one racing can still read its car from that
 * tick on and win on the first tick its mark passes the best mark.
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
 * every number cut to what the relay accepts, so an away state at the edge of its own bounds can
 * never give an end that is refused and a race that waits for it.
 */
function report(
  kind: 'out' | 'busted' | 'stopped' | 'won',
  tick: number,
  day: number,
  metres: number,
  overtakes: number,
): Report {
  const distance = Math.min(reachAt(tick), Math.max(-AWAY_DISTANCE_SLACK, metres));
  return {
    kind,
    tick,
    day: Math.min(Math.floor(tick / DAY_TICKS) + 1, Math.max(1, day)),
    distance: Math.round(distance * 100) / 100,
    overtakes: Math.min(MAX_OVERTAKES, overtakes),
  };
}

/** The mark of a state: its idle mark in an online race, else the car's day and distance. */
export function markOf(state: RaceState): { day: number; distance: number } {
  return state.idle?.mark ?? { day: state.day?.number ?? 1, distance: state.car.distance };
}

function outOf(state: RaceState): Report | null {
  const { result } = state;
  if (result === null) return null;
  const kind =
    result.reason === 'busted' ? 'busted' : result.reason === 'stopped' ? 'stopped' : 'out';
  const mark = markOf(state);
  return report(kind, result.endTick, mark.day, mark.distance, result.overtakes);
}

/** The won report of a state, or null when its mark, rounded as reported, does not pass `best`. */
function wonAt(state: RaceState, n: number, best: RankedMark | null): Report | null {
  const mark = markOf(state);
  const told = report('won', state.tick, mark.day, mark.distance, state.overtakes.count);
  return best === null || passes({ n, day: told.day, distance: told.distance }, best) ? told : null;
}

/**
 * What to report for player `n`, whose car's states are `kept`, or null while there is nothing to
 * (spec 047 FR-003, research R6): the last one racing wins on the first kept tick at or after the
 * others' last end whose mark passes the best mark (at once with no best), unless their race ends
 * first; anyone else is out where their race ended by the rules.
 */
export function endFor(entries: readonly Entry[], n: number, kept: Kept): Report | null {
  const entry = entries.find((e) => e.n === n);
  if (!entry || entry.end !== null) return null;
  const outcome = raceOutcome(entries);
  if (outcome.phase === 'closing' && kept.latest.tick >= outcome.tick) {
    for (const state of statesFrom(kept, outcome.tick)) {
      const told = outOf(state) ?? wonAt(state, n, outcome.best);
      if (told) return told;
    }
    return null;
  }
  return outOf(kept.latest);
}

/** The kept states at or after `tick`, in tick order, each once. */
function statesFrom(kept: Kept, tick: number): RaceState[] {
  const found = new Map<number, RaceState>();
  for (const state of [kept.first, ...kept.sunrises, ...kept.recent]) {
    if (state.tick >= tick) found.set(state.tick, state);
  }
  return [...found.values()].sort((a, b) => a.tick - b.tick);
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

/** A player's mark as the race list reads it: the day and the metres (spec 047). */
export interface Mark {
  readonly day: number;
  readonly distance: number;
}

/**
 * The scoreboard's order (spec 014 FR-004, spec 047 FR-006): every player who raced by their mark,
 * the standings' order (the day, the metres, the lower number), racing or not, then those who left
 * by theirs; the first row is who would win now. `marks` holds the racing players' marks, 0 m on
 * day 1 for one not heard from yet; an ended player's is their end's.
 */
export function rowOrder(entries: readonly Entry[], marks: ReadonlyMap<number, Mark>): number[] {
  const rank = (entry: Entry): RankedMark => {
    const mark = entry.end ?? marks.get(entry.n) ?? { day: 1, distance: 0 };
    return { n: entry.n, day: mark.day, distance: mark.distance };
  };
  const byMark = (a: Entry, b: Entry): number => compareMarks(rank(a), rank(b));
  const raced = entries.filter((e) => e.end?.kind !== 'released').sort(byMark);
  const left = entries.filter((e) => e.end?.kind === 'released').sort(byMark);
  return [...raced, ...left].map((entry) => entry.n);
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
