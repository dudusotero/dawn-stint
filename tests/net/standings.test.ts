import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { stepAwayCar } from '../../src/net/ghost';
import { encodeClient, parseClient } from '../../src/net/protocol';
import { NEUTRAL } from '../../src/net/session';
import {
  dayOut,
  daysOf,
  endFor,
  keep,
  compareMarks,
  markOf,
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

const dayAt = (tick: number): number => Math.floor(tick / DAY_TICKS) + 1;
const out = (day: number, distance = 0, own = true): End => ({
  kind: 'out',
  tick: day * DAY_TICKS,
  day,
  distance,
  overtakes: 0,
  own,
});
const won = (tick: number, distance = 5): End => ({
  kind: 'won',
  tick,
  day: dayAt(tick),
  distance,
  overtakes: 3,
  own: true,
});
const released = (tick: number, distance = 0): End => ({
  kind: 'released',
  tick,
  day: dayAt(tick),
  distance,
  overtakes: 0,
  own: false,
});
const busted = (tick: number, distance = 0, own = true): End => ({
  kind: 'busted',
  tick,
  day: dayAt(tick),
  distance,
  overtakes: 0,
  own,
});
const stopped = (tick: number, distance = 0, day = dayAt(tick)): End => ({
  kind: 'stopped',
  tick,
  day,
  distance,
  overtakes: 0,
  own: true,
});
const table = (...ends: (End | null)[]): Entry[] =>
  ends.map((end, i) => ({ n: i + 1, nick: `P${i + 1}`, name: `P${i + 1}`, end }));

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
/** An online car's state at `tick` whose mark is `day` and `distance` (spec 047). */
const marked = (tick: number, distance: number, day = 1): RaceState => ({
  ...state(tick, distance + 50),
  idle: { count: 0, ever: true, mark: { day, distance } },
});
const keptOf = (...states: RaceState[]): Kept =>
  states.reduce<Kept | null>((kept, s) => keep(kept, s), null) as Kept;

describe('days and order (spec 047 FR-001)', () => {
  it('counts the days completed and the day out from the mark’s day', () => {
    expect(daysOf(out(1))).toBe(0);
    expect(daysOf(out(6))).toBe(5);
    expect(dayOut(out(6))).toBe(6);
    expect(daysOf(won(6 * DAY_TICKS))).toBe(6);
    expect(dayOut(released(DAY_TICKS + 5))).toBe(2);
    expect(daysOf(busted(3 * DAY_TICKS - 1))).toBe(2);
    expect(daysOf(stopped(5000, 0, 1))).toBe(0);
  });

  it('compares marks by day, then distance, then the lower number', () => {
    expect(
      compareMarks({ n: 2, day: 2, distance: 0 }, { n: 1, day: 1, distance: 9000 }),
    ).toBeLessThan(0);
    expect(
      compareMarks({ n: 2, day: 1, distance: 501 }, { n: 1, day: 1, distance: 500 }),
    ).toBeLessThan(0);
    expect(
      compareMarks({ n: 2, day: 1, distance: 500 }, { n: 1, day: 1, distance: 500 }),
    ).toBeGreaterThan(0);
  });

  it('is open with two racing, closing with one, at the latest of the others’ ends with the best mark', () => {
    expect(raceOutcome(table(null, null, out(1)))).toEqual({ phase: 'open' });
    expect(raceOutcome(table(out(1, 30), null, out(2, 10)))).toEqual({
      phase: 'closing',
      last: 2,
      tick: 2 * DAY_TICKS,
      best: { n: 3, day: 2, distance: 10 },
    });
  });

  it('orders a won end first (its mark passed every other), then the marks (US1-7)', () => {
    const entries = table(out(1, 10), out(2, 50), won(DAY_TICKS * 2), out(2, 70), out(1, 10));
    expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [3, 4, 2, 1, 5] });
  });

  it('gives the greatest distance the win when everyone goes out at one sunrise', () => {
    expect(raceOutcome(table(out(1, 10), out(1, 30), out(1, 20)))).toEqual({
      phase: 'finished',
      order: [2, 3, 1],
    });
  });

  it('puts a player who left below everyone who raced, whatever their mark (US1-6)', () => {
    const entries = table(out(1, 900), released(DAY_TICKS + 400, 5));
    expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [1, 2] });
  });

  it('lists everyone by marks, racing or not, those who left last (spec 047 FR-006)', () => {
    const entries = table(released(900, 9000), null, null, out(2, 5), null, out(1, 10));
    const marks = new Map([
      [2, { day: 2, distance: 100 }],
      [3, { day: 2, distance: 300 }],
      [5, { day: 2, distance: 100 }],
    ]);
    expect(rowOrder(entries, marks)).toEqual([3, 2, 5, 4, 6, 1]);
    // A racing player behind an ended one's mark stands under them; one not heard from has 0 m.
    const behind = new Map([[2, { day: 2, distance: 3 }]]);
    expect(rowOrder(entries, behind)).toEqual([4, 2, 6, 3, 5, 1]);
  });

  it('puts a busted player ahead by mark above the one still racing: who would win now (issue #208)', () => {
    // Ana was busted on day 1 at 500 m; Bia still races on day 1 with 400 m driven.
    const entries: Entry[] = [
      { n: 1, nick: 'Bia', name: 'Bia', end: null },
      { n: 2, nick: 'Ana', name: 'Ana', end: busted(1004, 500) },
    ];
    const marks = new Map([[1, { day: 1, distance: 400 }]]);
    expect(rowOrder(entries, marks)).toEqual([2, 1]);
    // The same table's closing phase: Bia has yet to pass Ana's mark.
    expect(raceOutcome(entries)).toMatchObject({ phase: 'closing', last: 1 });
    // Once Bia's mark passes Ana's, Bia is first.
    expect(rowOrder(entries, new Map([[1, { day: 1, distance: 501 }]]))).toEqual([1, 2]);
  });

  it('reads a state’s mark from its idle state, else from its car', () => {
    expect(markOf(marked(500, 120, 1))).toEqual({ day: 1, distance: 120 });
    expect(markOf(state(500, 250))).toEqual({ day: 1, distance: 250 });
  });
});

describe('whoever went furthest wins (spec 047 SC-001)', () => {
  /** Every viewer reads the same outcome and winner from the same table. */
  const sameForAll = (entries: Entry[]): void => {
    const outcome = raceOutcome(entries);
    for (const { n } of entries) {
      expect(raceOutcome(entries.map((e) => ({ ...e, own: e.n === n })))).toEqual(outcome);
    }
  };
  const run = (from: number, to: number, mark: (tick: number) => number): RaceState[] =>
    Array.from({ length: to - from + 1 }, (_, i) => marked(from + i, mark(from + i)));

  it('the last one behind the best mark wins on the first tick it passes it', () => {
    const entries = table(busted(1000, 500), null);
    expect(raceOutcome(entries)).toMatchObject({ best: { n: 1, day: 1, distance: 500 } });
    const behind = keptOf(state(0), ...run(1000, 1100, (t) => 400 + (t - 1000)));
    expect(endFor(entries, 2, behind)).toBeNull();
    const passing = keptOf(state(0), ...run(1000, 1150, (t) => 400 + (t - 1000)));
    expect(endFor(entries, 2, passing)).toEqual({
      kind: 'won',
      tick: 1101,
      day: 1,
      distance: 501,
      overtakes: 0,
    });
    const finished = table(busted(1000, 500), won(1101, 501));
    sameForAll(finished);
    expect(raceOutcome(finished)).toEqual({ phase: 'finished', order: [2, 1] });
  });

  it('level with the best mark: the lower number first, so a higher one must go strictly beyond', () => {
    const level = keptOf(state(0), ...run(1000, 1010, () => 500.004));
    expect(endFor(table(busted(1000, 500), null), 2, level)).toBeNull();
    expect(endFor(table(null, busted(1000, 500)), 1, level)).toMatchObject({
      kind: 'won',
      tick: 1000,
      distance: 500,
    });
    const beyond = keptOf(state(0), ...run(1000, 1010, () => 500.01));
    expect(endFor(table(busted(1000, 500), null), 2, beyond)).toMatchObject({ tick: 1000 });
  });

  it('ahead of the best mark when the race comes down to them: wins at once (US1-4)', () => {
    const ahead = keptOf(state(0), ...run(990, 1010, () => 800));
    expect(endFor(table(busted(1000, 500), null), 2, ahead)).toMatchObject({
      kind: 'won',
      tick: 1000,
      distance: 800,
    });
  });

  it('passes a mark of day d at a met sunrise, on day d + 1 (US1-5)', () => {
    const entries = table(out(1, 7000), null);
    const kept = keptOf(state(0), marked(DAY_TICKS - 1, 6950, 1), {
      ...marked(DAY_TICKS, 6951, 2),
    });
    expect(endFor(entries, 2, kept)).toMatchObject({ kind: 'won', tick: DAY_TICKS, day: 2 });
  });

  it('a last one whose race ends first is out, and the best mark wins (US1-3)', () => {
    const ending = (reason: 'busted' | 'stopped' | 'sunrise', tick: number): RaceState => ({
      ...marked(tick, 450),
      result: { days: 0, distance: 450, overtakes: 1, endTick: tick, reason },
    });
    const entries = table(busted(1000, 500), null);
    for (const [reason, kind] of [
      ['busted', 'busted'],
      ['stopped', 'stopped'],
    ] as const) {
      const kept = keptOf(state(0), ...run(1000, 1100, () => 450), ending(reason, 1101));
      const told = endFor(entries, 2, kept);
      expect(told).toMatchObject({ kind, tick: 1101, distance: 450 });
      const finished = table(busted(1000, 500), { ...told!, own: true });
      sameForAll(finished);
      expect(winnerOf(finished)).toBe(1);
    }
    const sunrise = keptOf(
      state(0),
      ...run(DAY_TICKS - 5, DAY_TICKS - 1, () => 450),
      ending('sunrise', DAY_TICKS),
    );
    expect(endFor(entries, 2, sunrise)).toMatchObject({ kind: 'out', tick: DAY_TICKS });
    expect(winnerOf(table(busted(1000, 500), released(1100, 450)))).toBe(1);
  });

  it('two busts on one tick: the first by marks is the winner, busted', () => {
    const entries = table(busted(1004, 300), busted(1004, 400));
    sameForAll(entries);
    expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [2, 1] });
    expect(winnerOf(entries)).toBe(2);
    expect(onlineEarned(entries, 2)).toEqual(['onlineFinish', 'onlineWin']);
    expect(onlineEarned(entries, 1)).toEqual([]);
  });

  it('three players out in all 6 orders give the same order by marks', () => {
    const marks = [
      { day: 2, distance: 8000 },
      { day: 1, distance: 6000 },
      { day: 1, distance: 3000 },
    ];
    const orders = [
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ];
    for (const order of orders) {
      const ends = marks.map((mark, i): End => {
        const tick = 12000 + 100 * order.indexOf(i);
        const kind = i === 0 ? 'busted' : i === 1 ? 'stopped' : 'busted';
        return { kind, tick, ...mark, overtakes: 0, own: true };
      });
      const entries = table(...ends);
      sameForAll(entries);
      expect(raceOutcome(entries)).toEqual({ phase: 'finished', order: [1, 2, 3] });
      expect(winnerOf(entries)).toBe(1);
    }
  });

  it('a player who leaves while ahead goes below everyone who raced; the others race on', () => {
    expect(raceOutcome(table(released(500, 9000), null, null))).toEqual({ phase: 'open' });
    expect(raceOutcome(table(released(500, 9000), busted(1000, 100), null))).toMatchObject({
      phase: 'closing',
      best: { n: 2, distance: 100 },
    });
    expect(raceOutcome(table(released(500, 9000), busted(1000, 100), stopped(2000, 50)))).toEqual({
      phase: 'finished',
      order: [2, 3, 1],
    });
  });

  it('every other player left: the one who stays wins at once', () => {
    const entries = table(null, released(300, 900));
    expect(raceOutcome(entries)).toMatchObject({ phase: 'closing', best: null });
    expect(endFor(entries, 1, keptOf(marked(0, 0), marked(300, 2)))).toMatchObject({
      kind: 'won',
      tick: 300,
    });
  });

  it('a car with no command since the start never wins against a player who drove (seed 450; spec 049 moved it from seed 10, seed 26 before spec 048)', () => {
    const seed = 450;
    const path = createRoadPath(seed);
    // A: no key until its police hit at 289, then the brake held: busted at 735 with 172 m (seed 10
    // hit at 1 235 and busted at 1 295 with 467 m before spec 049).
    let a = createRace(seed, { idle: true, path });
    while (a.result === null)
      a = stepRace(a, a.tick >= 289 ? { steer: 0, brake: true } : NEUTRAL, path);
    expect(a.result).toMatchObject({ reason: 'busted', endTick: 735 });
    expect(markOf(a).distance).toBeCloseTo(172, 0);
    const aEnd = ownMove(table(null, null), 1, keptOf(createRace(seed, { idle: true }), a), false);
    expect(aEnd).toMatchObject({ do: 'report', end: { kind: 'busted', tick: 735, day: 1 } });
    const entries = table(aEnd.do === 'report' ? { ...aEnd.end, own: true } : null, null);
    // B: untouched, still racing at 1 980 (1 800 ticks after the rolling start's count, which
    // counts no idle tick, spec 049), goes out there with no mark.
    let b: Kept = keep(null, createRace(seed, { idle: true, path: createRoadPath(seed) }));
    const bPath = createRoadPath(seed);
    let told = null;
    while (b.latest.result === null) {
      b = keep(b, stepRace(b.latest, NEUTRAL, bPath));
      if (b.latest.tick >= 735) told ??= endFor(entries, 2, b);
    }
    expect(told).toEqual({
      kind: 'stopped',
      tick: 1980,
      day: 1,
      distance: 0,
      overtakes: b.latest.overtakes.count,
    });
    const finished = table(entries[0]!.end, { ...told!, own: true });
    sameForAll(finished);
    expect(winnerOf(finished)).toBe(1);
    expect(onlineEarned(finished, 1)).toEqual(['onlineFinish', 'onlineWin']);
    expect(onlineEarned(finished, 2)).toEqual([]);
  });
});

describe('busted by the police (spec 026)', () => {
  it('reports a page’s own bust, and its own word over a proxy’s bust while the race is open', () => {
    // Seed 55 with no key, busted at 999 (seed 3 at 2 072 before spec 049, seed 121 at 1 438 before
    // spec 048).
    const path = createRoadPath(55);
    let race = createRace(55, { path });
    while (race.result === null) race = stepRace(race, NEUTRAL, path);
    expect(race.tick).toBe(999);
    const caught = keptOf(createRace(55), race);
    const report = ownMove(table(null, null), 1, caught, false);
    expect(report).toMatchObject({
      do: 'report',
      end: { kind: 'busted', tick: 999, day: 1, overtakes: race.overtakes.count },
    });
    const end = report.do === 'report' ? report.end : null;
    expect(parseClient(encodeClient({ t: 'e', n: 1, end: end! }))).toEqual({ t: 'e', n: 1, end });
    const proxys = busted(1004, 397, false);
    const racing = keptOf(state(0), state(1004), state(1010));
    expect(ownMove(table(proxys, null, null), 1, racing, false)).toEqual({ do: 'reclaim' });
    expect(ownMove(table(proxys, null), 1, racing, false)).toEqual({ do: 'stop', end: proxys });
  });

  it('never takes back a proxy’s stopped end (spec 047 research R5)', () => {
    const proxys: End = { ...stopped(1800, 0), own: false };
    const racing = keptOf(state(0), state(1800), state(1810));
    expect(ownMove(table(proxys, null, null), 1, racing, false)).toEqual({
      do: 'stop',
      end: proxys,
    });
  });

  it('reports a bust by a trap’s officer as busted, and the others race on (spec 031 FR-008, US2-5)', () => {
    const path = createRoadPath(5);
    let race = createRace(5, { path, startDay: 2 });
    while (race.result === null) race = stepRace(race, NEUTRAL, path);
    // Spec 048 moved the bust from 13 040.
    expect([race.tick, race.police.officerHit, race.result.reason]).toEqual([12_999, 2, 'busted']);
    const caught = keptOf(createRace(5, { path, startDay: 2 }), race);
    const report = ownMove(table(null, null, null), 1, caught, false);
    expect(report).toMatchObject({ do: 'report', end: { kind: 'busted', tick: 12_999 } });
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

describe('the online achievements (spec 021 FR-001, spec 047 FR-008)', () => {
  const both = ['onlineFinish', 'onlineWin'];

  it('one for going out at a sunrise, at once, also told by another page', () => {
    expect(onlineEarned(table(out(1), null, null), 1)).toEqual(['onlineFinish']);
    expect(onlineEarned(table(out(1, 0, false), null, null), 1)).toEqual(['onlineFinish']);
    expect(onlineEarned(table(out(1), null, null), 2)).toEqual([]);
  });

  it('both for the winner, alone or first of those out at one sunrise, busted too', () => {
    expect(onlineEarned(table(out(1), won(DAY_TICKS)), 2)).toEqual(both);
    expect(onlineEarned(table(out(1), won(DAY_TICKS)), 1)).toEqual(['onlineFinish']);
    // The same sunrise: the greater distance, then the lower number.
    expect(onlineEarned(table(out(1, 5), out(1, 9)), 2)).toEqual(both);
    expect(onlineEarned(table(out(1, 5), out(1, 9)), 1)).toEqual(['onlineFinish']);
    expect(onlineEarned(table(out(1, 9), out(1, 9)), 1)).toEqual(both);
    expect(onlineEarned(table(busted(1155, 390), stopped(1800, 0)), 1)).toEqual(both);
  });

  it('none for a player who stopped driving or left, also as winner, nor a busted one who did not win', () => {
    const entries = table(released(3 * DAY_TICKS, 50), out(1));
    expect(raceOutcome(entries)).toMatchObject({ phase: 'finished', order: [2, 1] });
    expect(onlineEarned(entries, 1)).toEqual([]);
    expect(onlineEarned(entries, 2)).toEqual(both);
    expect(onlineEarned(entries, 3)).toEqual([]);
    expect(onlineEarned([], null)).toEqual([]);
    const stoppedWinner = table(stopped(5000, 900), busted(4000, 300));
    expect(winnerOf(stoppedWinner)).toBe(1);
    expect(onlineEarned(stoppedWinner, 1)).toEqual([]);
    expect(onlineEarned(stoppedWinner, 2)).toEqual([]);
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
  it('the last one racing ahead wins at the tick the others went out', () => {
    const kept = keptOf(state(0), state(DAY_TICKS, 6000.126), state(DAY_TICKS + 30));
    expect(endFor(table(null, out(1)), 1, kept)).toEqual({
      kind: 'won',
      tick: DAY_TICKS,
      day: 1,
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
      day: 1,
      distance: 100,
      overtakes: 2,
    });
  });

  it('a car past the deciding sunrise uses the state kept there, also once out later', () => {
    const kept = keptOf(state(0), state(DAY_TICKS, 6000), missed(2));
    expect(endFor(table(null, out(1)), 1, kept)).toMatchObject({ kind: 'won', tick: DAY_TICKS });
  });

  it('a race decided at its press is won at its first tick', () => {
    expect(endFor(table(null, released(0)), 1, keptOf(state(0, 0)))).toEqual({
      kind: 'won',
      tick: 0,
      day: 1,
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
