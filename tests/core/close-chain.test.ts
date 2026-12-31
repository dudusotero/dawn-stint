/**
 * The close-pass chain (spec 052 FR-001, SC-001): the step on built states, and seeded races.
 */
import { describe, expect, test } from 'vitest';
import {
  CHAIN_STEPS,
  CHAIN_TICKS,
  NEEDLE_NEEDED,
  chainStep,
  chainStepOf,
} from '../../src/core/close-chain';
import { chargeClose, createClose, type CloseState } from '../../src/core/close-passes';
import { createNitro } from '../../src/core/nitro';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { awayRace } from '../../src/net/ghost';
import { NONE } from './race-helpers';

const pass = (vehicleId: number) => ({ vehicleId, side: 'left' as const });

/** The close state after `chargeClose` and `chainStep`, as `stepRace` runs them. */
function link(close: CloseState, tick: number, count = 1, crashed = false): CloseState {
  const found = Array.from({ length: count }, (_, i) => pass(i + 1));
  const charged = count > 0 ? chargeClose(close, createNitro(), found, tick).close : close;
  return chainStep(charged, found, tick, crashed);
}

describe('the step (FR-001)', () => {
  test('the constants', () => {
    expect(CHAIN_TICKS).toBe(240);
    expect(CHAIN_STEPS).toEqual([0, 2, 4, 7, 9]);
    expect(NEEDLE_NEEDED).toBe(6);
  });

  test('a link 240 ticks after the last extends the chain; at 241 it ends by time and starts at 1', () => {
    let close = link(createClose(), 100);
    expect(close.chain).toEqual({ length: 1, last: 100 });
    close = link(close, 340);
    expect(close.chain).toEqual({ length: 2, last: 340 });
    expect(close.ended).toBeNull();
    close = link(close, 581);
    expect(close.chain).toEqual({ length: 1, last: 581 });
    expect(close.ended).toEqual({ length: 2, tick: 581, by: 'time' });
  });

  test('with no close pass the chain ends by time on the 241st tick', () => {
    let close = link(link(link(createClose(), 10), 20), 30);
    expect(chainStep(close, [], 270, false)).toBe(close);
    close = chainStep(close, [], 271, false);
    expect(close.chain).toEqual({ length: 0, last: null });
    expect(close.ended).toEqual({ length: 3, tick: 271, by: 'time' });
    // Nothing more changes after that.
    expect(chainStep(close, [], 900, false)).toBe(close);
  });

  test('two close passes on one tick add 2', () => {
    const close = link(link(createClose(), 50), 60, 2);
    expect(close.chain).toEqual({ length: 3, last: 60 });
  });

  test('a crash in a chain of 4 leaves 0, recorded as ended by the crash, after the tick’s links', () => {
    let close = createClose();
    for (const tick of [10, 20, 30, 40]) close = link(close, tick);
    const crashed = chainStep(close, [], 50, true);
    expect(crashed.chain).toEqual({ length: 0, last: null });
    expect(crashed.ended).toEqual({ length: 4, tick: 50, by: 'crash' });
    // A close pass on the crash's tick counts first.
    const both = link(close, 50, 1, true);
    expect(both.ended).toEqual({ length: 5, tick: 50, by: 'crash' });
    expect(both.passes).toBe(5);
    // A crash with no chain changes nothing.
    expect(chainStep(createClose(), [], 50, true)).toEqual(createClose());
  });

  test.each([5, 6, 12])('a chain of %i reaches that length', (n) => {
    let close = createClose();
    for (let i = 0; i < n; i++) close = link(close, 100 + i * 200);
    expect(close.chain.length).toBe(n);
    expect(close.passes).toBe(n);
  });

  test('close passes with both tanks full (no mark lit) are links like any other', () => {
    const full = { ...createNitro(), count: 2 };
    let close = createClose();
    for (const tick of [10, 30]) {
      const charged = chargeClose(close, full, [pass(1)], tick).close;
      expect(charged.last?.lit).toBe(0);
      close = chainStep(charged, [pass(1)], tick, false);
    }
    expect(close.chain.length).toBe(2);
    expect(close.marks).toBe(0);
  });

  test('the step of each link: 0, 2, 4, 7, 9, then 9', () => {
    expect(Array.from({ length: 12 }, (_, i) => chainStepOf(i + 1))).toEqual([
      0, 2, 4, 7, 9, 9, 9, 9, 9, 9, 9, 9,
    ]);
    expect(chainStepOf(0)).toBe(0);
  });

  test('the chain gives nothing: five close passes in a chain or spread out give the same marks and nitros', () => {
    let chained = createClose();
    let spread = createClose();
    let nitroA = createNitro();
    let nitroB = createNitro();
    for (let i = 0; i < 5; i++) {
      const a = chargeClose(chained, nitroA, [pass(i)], 100 + i * 10);
      chained = chainStep(a.close, [pass(i)], 100 + i * 10, false);
      nitroA = a.nitro;
      const b = chargeClose(spread, nitroB, [pass(i)], 100 + i * 1000);
      spread = chainStep(b.close, [pass(i)], 100 + i * 1000, false);
      nitroB = b.nitro;
    }
    expect(chained.chain.length).toBe(5);
    expect(spread.chain.length).toBe(1);
    expect([chained.marks, chained.nitros, nitroA.count]).toEqual([
      spread.marks,
      spread.nitros,
      nitroB.count,
    ]);
    expect(chained.nitros).toBe(1);
  });
});

/** Steps `race` with no key to `until`, stopping (and failing) on a result. */
function stepTo(race: RaceState, until: number, path = createRoadPath(race.seed)): RaceState {
  let r = race;
  while (r.tick < until) {
    if (r.result !== null) throw new Error(`the race ended at ${r.tick}`);
    r = stepRace(r, NONE, path);
  }
  return r;
}

describe('seeded races (SC-001)', () => {
  // Seed 2 with no key passes close at 1534 and again at 1615: a chain of 2 (quick address).
  test('seed 2 with no key: a chain of 2 at 1615, ended by time at 1856', () => {
    const path = createRoadPath(2);
    let race = stepTo(createRace(2), 1615, path);
    expect(race.close?.chain).toEqual({ length: 2, last: 1615 });
    race = stepTo(race, 1855, path);
    expect(race.close?.chain.length).toBe(2);
    race = stepTo(race, 1856, path);
    expect(race.close?.chain).toEqual({ length: 0, last: null });
    expect(race.close?.ended).toEqual({ length: 2, tick: 1856, by: 'time' });
  });

  test('the same seed and commands give the same chain, also after a JSON round trip mid-chain', () => {
    const path = createRoadPath(2);
    const mid = stepTo(createRace(2), 1600, path);
    expect(mid.close?.chain.length).toBe(1);
    const copy = JSON.parse(JSON.stringify(mid)) as RaceState;
    const a = stepTo(mid, 1900, path);
    const b = stepTo(copy, 1900, path);
    expect(b).toEqual(a);
    expect(a.close?.ended?.length).toBe(2);
  });

  test('a chain goes on through a sunrise', () => {
    // Built on a state: a link 100 ticks before the sunrise and one 100 ticks after.
    const path = createRoadPath(2);
    const race = stepTo(createRace(2, { target: 1 }), 10_700, path);
    const close = race.close as CloseState;
    const before = chainStep(close, [pass(1)], 10_700, false);
    const after = chainStep(before, [pass(2)], 10_900, false);
    expect(after.chain.length).toBe(before.chain.length + 1);
    // And the race's own sunrise leaves the chain as it is.
    const turned = stepTo({ ...race, close: before }, 10_801, path);
    expect(turned.day?.number).toBe(2);
    expect(turned.close?.chain).toEqual(before.chain);
  });

  test('a chain carried through the away state (a reload online) goes on from its length', () => {
    const path = createRoadPath(2);
    const race = stepTo(createRace(2, { idle: true }), 1600, path);
    expect(race.close?.chain).toEqual({ length: 1, last: 1534 });
    const sent = JSON.parse(JSON.stringify(race)) as unknown;
    const back = awayRace(sent, { seed: 2, target: null, day: null });
    expect(back?.close).toEqual(race.close);
    const on = stepTo(back as RaceState, 1615, path);
    expect(on.close?.chain).toEqual({ length: 2, last: 1615 });
  });
});

describe('quick addresses, no key held (spec 052 plan D17)', () => {
  test.each([
    [104, 1, [1892, 2118, 2145]],
    [11, 2, [13010, 13056, 13105]],
    [547, 3, [23672, 23833, 23898]],
  ] as const)('seed %i from day %i: a chain of 3 at %j, then "3 in a row"', (seed, day, ticks) => {
    const path = createRoadPath(seed);
    let race = createRace(seed, { ...(day > 1 && { startDay: day, path }) });
    const last = ticks[ticks.length - 1]!;
    const seen: number[] = [];
    while (race.tick < last + 241) {
      if (race.result !== null) throw new Error(`the race ended at ${race.tick}`);
      const before = race.close!.passes;
      race = stepRace(race, NONE, path);
      if (race.close!.passes > before) seen.push(race.tick);
      if (race.tick === last) expect(race.close?.chain).toEqual({ length: 3, last });
    }
    expect(seen).toEqual(expect.arrayContaining([...ticks]));
    expect(race.close?.ended).toEqual({ length: 3, tick: last + 241, by: 'time' });
  });
});
