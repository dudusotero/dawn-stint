import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { stepAwayCar } from '../../src/net/ghost';
import { encodeClient, parseClient } from '../../src/net/protocol';
import { NEUTRAL } from '../../src/net/session';
import {
  compareEnds,
  dayOut,
  daysOf,
  endFor,
  keep,
  lastRacing,
  onlineEarned,
  ownMove,
  raceOutcome,
  rematchView,
  rowOrder,
  stateAt,
  winnerOf,
  type End,
  type Entry,
  type Kept,
  KEPT_RECENT,
} from '../../src/net/standings';

const out = (day: number, distance = 0, own = true): End => ({
  kind: 'out',
  tick: day * DAY_TICKS,
  distance,
  overtakes: 0,
  own,
});
const won = (tick: number): End => ({ kind: 'won', tick, distance: 5, overtakes: 3, own: true });
const released = (tick: number, distance = 0): End => ({
  kind: 'released',
  tick,
  distance,
  overtakes: null,
  own: false,
});
const table = (...ends: (End | null)[]): Entry[] =>
  ends.map((end, i) => ({ n: i + 1, nick: `P${i + 1}`, end }));

const BASE = createRace(7);
const state = (tick: number, distance = tick / 2): RaceState => ({
  ...BASE,
  tick,
  car: { ...BASE.car, distance },
});
/** The state of a car that missed the target at the end of `day`. */
const missed = (day: number, distance = 100.004): RaceState => ({
  ...state(day * DAY_TICKS, distance),
  result: { days: day - 1, distance, overtakes: 2, endTick: day * DAY_TICKS, reason: 'sunrise' },
});
const keptOf = (...states: RaceState[]): Kept =>
  states.reduce<Kept | null>((kept, s) => keep(kept, s), null) as Kept;

describe('days and order (spec 014 FR-005)', () => {
  it('counts the days completed and the day out, also from day 6', () => {
    expect(daysOf(out(1))).toBe(0);
    expect(daysOf(out(6))).toBe(5);
    expect(dayOut(out(6))).toBe(6);
    expect(daysOf(won(6 * DAY_TICKS))).toBe(6);
    expect(dayOut(released(DAY_TICKS + 5))).toBe(2);
  });

  it('is open with two racing, closing with one, at the latest of the others’ ends', () => {
    expect(raceOutcome(table(null, null, out(1)))).toEqual({ phase: 'open' });
    expect(raceOutcome(table(out(1), null, out(2)))).toEqual({
      phase: 'closing',
      last: 2,
      tick: 2 * DAY_TICKS,
    });
  });

  it('orders the winner first, then the later day, the distance and the lower number (US3-3)', () => {
    const entries = table(out(1, 10), out(2, 50), won(DAY_TICKS * 2), out(2, 70), out(1, 10));
    expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [3, 4, 2, 1, 5] });
  });

  it('gives the greatest distance the win when everyone goes out at one sunrise (US3-2)', () => {
    expect(raceOutcome(table(out(1, 10), out(1, 30), out(1, 20)))).toEqual({
      phase: 'finished',
      order: [2, 3, 1],
    });
  });

  it('puts a last player whose seat was released first: they went out on the latest day', () => {
    const entries = table(out(1, 900), released(DAY_TICKS + 400, 5));
    expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [2, 1] });
    expect(compareEnds(entries[0]!, entries[1]!)).toBeGreaterThan(0);
  });

  it('lists the racing players by distance, then the ended ones', () => {
    const entries = table(out(1, 10), null, null, out(2, 5), null);
    const distances = new Map([
      [2, 100],
      [3, 300],
      [5, 100],
    ]);
    expect(rowOrder(entries, distances)).toEqual([3, 2, 5, 4, 1]);
  });
});

describe('busted by the police (spec 026 FR-004, SC-006)', () => {
  const busted = (tick: number, distance = 0, own = true): End => ({
    kind: 'busted',
    tick,
    distance,
    overtakes: 0,
    own,
  });

  it('counts the days before the day under way, also on a sunrise tick, and the day out', () => {
    expect(daysOf(busted(1004))).toBe(0);
    expect(dayOut(busted(1004))).toBe(1);
    expect(daysOf(busted(2 * DAY_TICKS + 500))).toBe(2);
    expect(dayOut(busted(2 * DAY_TICKS + 500))).toBe(3);
    // A bust on the sunrise tick comes before the turn: that day is not completed.
    expect(daysOf(busted(3 * DAY_TICKS))).toBe(2);
    expect(dayOut(busted(3 * DAY_TICKS))).toBe(3);
    expect(daysOf(out(3))).toBe(2);
  });

  it('orders a bust by its day out, then the distance, like the other ends', () => {
    const entries = table(
      out(2, 90),
      busted(2 * DAY_TICKS + 500, 10),
      out(3, 5),
      busted(500, 99),
      won(3 * DAY_TICKS),
    );
    expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [5, 2, 3, 1, 4] });
  });

  it('lets the one still racing at the first of two busts win, though its own bust came first', () => {
    // Bia is busted at 1004; Ana, still racing, is busted at 1030 before she learns of it, and her
    // own end reaches the table before her win could: Ana raced alone from 1004, so she wins.
    const entries = table(busted(1030, 300), busted(1004, 400));
    expect(lastRacing(entries)).toBe(1);
    expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [1, 2] });
    expect(winnerOf(entries)).toBe(1);
    // In the other order of numbers, and with a third seat released earlier, the same.
    const three = table(busted(1004, 400), released(500, 0), busted(1030, 300));
    expect(raceOutcome(three)).toEqual({ phase: 'finished', order: [3, 1, 2] });
    expect(winnerOf(three)).toBe(3);
    // Ana's page has nothing more to report: her own end stands.
    const kept = keptOf(state(0), state(1004), state(1030, 300));
    expect(ownMove(entries, 1, kept, false)).toMatchObject({ do: 'stop', end: { kind: 'busted' } });
  });

  it('marks no busted player the winner when two are busted on one tick', () => {
    const entries = table(busted(1004, 300), busted(1004, 400));
    expect(lastRacing(entries)).toBeNull();
    expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [2, 1] });
    expect(winnerOf(entries)).toBeNull();
  });

  it('keeps the winner of a won end, and of a sunrise everyone missed', () => {
    expect(winnerOf(table(won(1004), busted(1004)))).toBe(1);
    expect(winnerOf(table(out(1, 10), out(1, 30)))).toBe(2);
    expect(winnerOf(table(null, busted(1004)))).toBeNull();
  });

  it('lets the last one racing win on the bust’s tick, with no achievement for the busted player', () => {
    expect(raceOutcome(table(null, busted(1004)))).toEqual({
      phase: 'closing',
      last: 1,
      tick: 1004,
    });
    const kept = keptOf(state(0), state(1004, 400), state(1100));
    expect(endFor(table(null, busted(1004)), 1, kept)).toMatchObject({ kind: 'won', tick: 1004 });
    const entries = table(won(1004), busted(1004));
    expect(onlineEarned(entries, 1)).toEqual(['onlineFinish', 'onlineWin']);
    expect(onlineEarned(entries, 2)).toEqual([]);
  });

  it('reports a page’s own bust, and its own word over a proxy’s bust while the race is open', () => {
    const path = createRoadPath(121);
    let race = createRace(121, { path });
    while (race.result === null) race = stepRace(race, NEUTRAL, path);
    expect(race.tick).toBe(1438);
    const caught = keptOf(createRace(121), race);
    const report = ownMove(table(null, null), 1, caught, false);
    expect(report).toMatchObject({
      do: 'report',
      end: { kind: 'busted', tick: 1438, overtakes: race.overtakes.count },
    });
    const end = report.do === 'report' ? report.end : null;
    expect(parseClient(encodeClient({ t: 'e', n: 1, end: end! }))).toEqual({ t: 'e', n: 1, end });
    const proxys = busted(1004, 397, false);
    const racing = keptOf(state(0), state(1004), state(1010));
    expect(ownMove(table(proxys, null, null), 1, racing, false)).toEqual({ do: 'reclaim' });
    expect(ownMove(table(proxys, null), 1, racing, false)).toEqual({ do: 'stop', end: proxys });
  });

  it('reports a bust by a trap’s officer as busted, and the others race on (spec 031 FR-008, US2-5)', () => {
    const path = createRoadPath(5);
    let race = createRace(5, { path, startDay: 2 });
    while (race.result === null) race = stepRace(race, NEUTRAL, path);
    expect([race.tick, race.police.officerHit, race.result.reason]).toEqual([13_040, 2, 'busted']);
    const caught = keptOf(createRace(5, { path, startDay: 2 }), race);
    const report = ownMove(table(null, null, null), 1, caught, false);
    expect(report).toMatchObject({ do: 'report', end: { kind: 'busted', tick: 13_040 } });
    const end: End | null = report.do === 'report' ? { ...report.end, own: true } : null;
    // Two others still race: nothing is decided yet.
    expect(raceOutcome(table(end, null, null))).toEqual({ phase: 'open' });
    expect(dayOut(end!)).toBe(2);
  });

  it('gives a car carried with no input the same bust on two pages', () => {
    const path = createRoadPath(25);
    const start = createRace(25, { target: 3, startDay: 6, path });
    let direct: RaceState = start;
    while (direct.result === null) direct = stepRace(direct, NEUTRAL, path);
    let proxy: Kept | null = keep(null, start);
    for (let tick = start.tick; proxy && proxy.latest.result === null; tick += 600) {
      proxy = stepAwayCar(proxy, tick, path);
    }
    const end = endFor(table(null, null), 2, proxy as Kept);
    expect(end).toMatchObject({ kind: 'busted', tick: direct.tick });
    expect(direct.tick % DAY_TICKS).not.toBe(0);
    expect(endFor(table(null, null), 2, keptOf(start, direct))).toEqual(end);
  });
});

describe('the online achievements (spec 021 FR-001, SC-001)', () => {
  const both = ['onlineFinish', 'onlineWin'];

  it('one for going out at a sunrise, at once, also told by another page', () => {
    expect(onlineEarned(table(out(1), null, null), 1)).toEqual(['onlineFinish']);
    expect(onlineEarned(table(out(1, 0, false), null, null), 1)).toEqual(['onlineFinish']);
    expect(onlineEarned(table(out(1), null, null), 2)).toEqual([]);
  });

  it('both for the winner, alone or first of those out at one sunrise', () => {
    expect(onlineEarned(table(out(1), won(DAY_TICKS)), 2)).toEqual(both);
    expect(onlineEarned(table(out(1), won(DAY_TICKS)), 1)).toEqual(['onlineFinish']);
    // The same sunrise: the greater distance, then the lower number.
    expect(onlineEarned(table(out(1, 5), out(1, 9)), 2)).toEqual(both);
    expect(onlineEarned(table(out(1, 5), out(1, 9)), 1)).toEqual(['onlineFinish']);
    expect(onlineEarned(table(out(1, 9), out(1, 9)), 1)).toEqual(both);
  });

  it('neither for a released seat, first or not, nor for who is not in the table', () => {
    const entries = table(released(3 * DAY_TICKS, 50), out(1));
    expect(raceOutcome(entries)).toMatchObject({ phase: 'finished', order: [1, 2] });
    expect(onlineEarned(entries, 1)).toEqual([]);
    expect(onlineEarned(entries, 2)).toEqual(['onlineFinish']);
    expect(onlineEarned(entries, 3)).toEqual([]);
    expect(onlineEarned([], null)).toEqual([]);
  });
});

describe('kept states (research R4)', () => {
  it('keeps the first state, the last 3 sunrises and the latest', () => {
    const kept = keptOf(
      state(5),
      ...[1, 2, 3, 4].map((d) => state(d * DAY_TICKS)),
      state(4 * DAY_TICKS + 9),
      state(8),
    );
    expect(kept.first.tick).toBe(5);
    expect(kept.sunrises.map((s) => s.tick / DAY_TICKS)).toEqual([2, 3, 4]);
    expect(kept.latest.tick).toBe(4 * DAY_TICKS + 9);
  });

  it('keeps every state of the last 180 ticks (spec 026: a bust in the middle of a day)', () => {
    const ticks = Array.from({ length: 400 }, (_, i) => DAY_TICKS + i);
    const kept = keptOf(state(0), ...ticks.map((t) => state(t)));
    expect(kept.recent.map((s) => s.tick)).toEqual(ticks.slice(-KEPT_RECENT));
    expect(stateAt(kept, DAY_TICKS + 300).tick).toBe(DAY_TICKS + 300);
    expect(stateAt(kept, DAY_TICKS + 100).tick).toBe(DAY_TICKS + 220);
    expect(stateAt(kept, DAY_TICKS).tick).toBe(DAY_TICKS);
  });

  it('reads the lowest kept tick at or after the one asked for', () => {
    const kept = keptOf(state(5), state(DAY_TICKS), state(DAY_TICKS + 70));
    expect(stateAt(kept, 0).tick).toBe(5);
    expect(stateAt(kept, DAY_TICKS).tick).toBe(DAY_TICKS);
    expect(stateAt(kept, DAY_TICKS + 1).tick).toBe(DAY_TICKS + 70);
  });
});

describe('what a page reports (research R2)', () => {
  it('the last one racing wins at the tick the others went out (US3-1)', () => {
    const kept = keptOf(state(0), state(DAY_TICKS, 6000.126), state(DAY_TICKS + 30));
    expect(endFor(table(null, out(1)), 1, kept)).toEqual({
      kind: 'won',
      tick: DAY_TICKS,
      distance: 6000.13,
      overtakes: 0,
    });
    // Not before its own clock reaches that tick, nor with another still racing.
    expect(endFor(table(null, out(1)), 1, keptOf(state(0), state(DAY_TICKS - 1)))).toBeNull();
    expect(endFor(table(null, out(1), null), 1, kept)).toBeNull();
  });

  it('a last one who misses the target on that very tick is out', () => {
    expect(endFor(table(null, out(1)), 1, keptOf(state(0), missed(1)))).toEqual({
      kind: 'out',
      tick: DAY_TICKS,
      distance: 100,
      overtakes: 2,
    });
  });

  it('a car past the deciding sunrise uses the state kept there, also once out later', () => {
    const kept = keptOf(state(0), state(DAY_TICKS, 6000), missed(2));
    expect(endFor(table(null, out(1)), 1, kept)).toMatchObject({ kind: 'won', tick: DAY_TICKS });
  });

  it('a race decided in the countdown is won at its first tick', () => {
    expect(endFor(table(null, released(0)), 1, keptOf(state(0, 0)))).toEqual({
      kind: 'won',
      tick: 0,
      distance: 0,
      overtakes: 0,
    });
  });

  it('is never past the bounds the relay accepts', () => {
    const base = state(DAY_TICKS, 1e6);
    const wild = { ...base, overtakes: { ...base.overtakes, count: 0x7fffffff } };
    const end = endFor(table(null, out(1)), 1, keptOf(wild));
    expect(end).toMatchObject({ distance: 10180, overtakes: 100_000 });
    expect(parseClient(encodeClient({ t: 'e', n: 1, end: end! }))).not.toBeNull();
  });

  it('nothing for an ended or unknown entry', () => {
    expect(endFor(table(out(1), null), 1, keptOf(missed(1)))).toBeNull();
    expect(endFor(table(null, null), 5, keptOf(missed(1)))).toBeNull();
  });

  it('a car carried with no input gives the same end on two pages (US1-5)', () => {
    // Seed 22: seed 25's car is busted on day 7 (spec 026), the case below.
    const path = createRoadPath(22);
    const start = createRace(22, { target: 3, startDay: 6, path });
    const entries = table(null, null);
    // One page steps it every few ticks, the other catches up in large steps.
    let direct: RaceState = start;
    while (direct.result === null) direct = stepRace(direct, NEUTRAL, path);
    let proxy: Kept | null = keep(null, start);
    for (let tick = start.tick; proxy && proxy.latest.result === null; tick += 600) {
      proxy = stepAwayCar(proxy, tick, path);
    }
    const end = endFor(entries, 2, proxy as Kept);
    // Day 6's target is met with the lane changes of spec 025; day 7's is not.
    expect(end).toMatchObject({ kind: 'out', tick: 7 * DAY_TICKS });
    expect(endFor(entries, 2, keptOf(start, direct))).toEqual(end);
  });
});

describe('what a page does about its own car (research R3)', () => {
  const racing = keptOf(state(0), state(DAY_TICKS), state(DAY_TICKS + 10));
  const early = keptOf(state(0), state(DAY_TICKS - 10));
  const ended = keptOf(state(0), missed(1));
  const proxys = out(1, 50, false);

  it('with no end in the table: races, or reports its own', () => {
    expect(ownMove(table(null, null), 1, racing, false)).toEqual({ do: 'race' });
    expect(ownMove(table(null, null), 1, ended, false)).toMatchObject({
      do: 'report',
      end: { kind: 'out', tick: DAY_TICKS },
    });
    expect(ownMove([], 1, ended, false)).toMatchObject({ do: 'report' });
  });

  it('over a proxy’s end while the race is open: its own word', () => {
    const open = table(proxys, null, null);
    expect(ownMove(open, 1, early, false)).toEqual({ do: 'race' });
    expect(ownMove(open, 1, ended, false)).toMatchObject({ do: 'report', end: { distance: 100 } });
    expect(ownMove(open, 1, racing, true)).toEqual({ do: 'race' });
    expect(ownMove(open, 1, racing, false)).toEqual({ do: 'reclaim' });
  });

  it('once the race is decided: the table’s end', () => {
    expect(ownMove(table(proxys, null), 1, racing, false)).toEqual({ do: 'stop', end: proxys });
    expect(ownMove(table(proxys, won(DAY_TICKS)), 1, ended, false)).toEqual({
      do: 'stop',
      end: proxys,
    });
  });

  it('its own or a release’s end: stops', () => {
    expect(ownMove(table(out(1), null, null), 1, ended, false)).toMatchObject({ do: 'stop' });
    expect(ownMove(table(released(9), null, null), 1, racing, false)).toMatchObject({ do: 'stop' });
  });
});

describe('who may start the next race (FR-007, US4-2)', () => {
  it('the host, with another player connected; a held seat does not count', () => {
    const players = (...connected: boolean[]) =>
      connected.map((on, i) => ({ n: i + 1, connected: on }));
    expect(rematchView(players(true, true), 1, 1)).toBe('offered');
    expect(rematchView(players(true, true), 1, 2)).toBe('wait');
    expect(rematchView(players(true, false), 1, 1)).toBe('alone');
    expect(rematchView(players(true), 1, 1)).toBe('alone');
  });
});
