import { describe, expect, it } from 'vitest';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { canistersBetween, type NitroState } from '../../src/core/nitro';
import { trapOf, type Trap, type TrapPass } from '../../src/core/police';
import {
  BLINK_TICKS,
  REWARD_FILL_TICKS,
  createTanksView,
  fullPass,
  rewardFillTick,
  tanksView,
  type TanksView,
} from '../../src/ui/nitro-tanks';

const kept = (count: number): NitroState => ({ count, start: null, end: null, lastTaken: null });
const drawn = (view: TanksView) => view.fills.slice(0, view.tanks);
const at = (nitro: NitroState, tick: number, lastPass: number | null = null, reduced = false) =>
  tanksView(createTanksView(), nitro, tick, lastPass, reduced);

describe('the nitro tanks (spec 035 US1)', () => {
  it('US1-1: a race just started shows one full tank and one empty outline, not full', () => {
    const view = at(kept(1), 0);
    expect(drawn(view)).toEqual([1, 0]);
    expect(view).toMatchObject({ count: 1, inUse: false, full: false, tanks: 2 });
  });

  it('US1-2: a nitro used with 1 kept drains the first tank over its 180 ticks', () => {
    const used = { count: 0, start: 100, end: 280, lastTaken: null };
    expect(drawn(at(used, 100))).toEqual([1, 0]);
    expect(drawn(at(used, 190))).toEqual([0.5, 0]);
    expect(at(used, 190)).toMatchObject({ inUse: true, share: 0.5, secondsLeft: 1.5 });
    expect(drawn(at(used, 280))).toEqual([0, 0]);
  });

  it('US1-3: 2 kept shows both tanks full, and full', () => {
    const view = at(kept(2), 50);
    expect(drawn(view)).toEqual([1, 1]);
    expect(view.full).toBe(true);
  });

  it('US1-4: a canister taken while one drains shows two full tanks and a third draining', () => {
    const view = at({ count: 2, start: 100, end: 280, lastTaken: 9 }, 235);
    expect(view.tanks).toBe(3);
    expect(drawn(view)).toEqual([1, 1, 0.25]);
    expect(view.full).toBe(true);
  });

  it('US1-5: a nitro ended early by a crash or the brake is empty from that tick', () => {
    const ended = { count: 0, start: 100, end: 150, lastTaken: null };
    expect(drawn(at(ended, 149))[0]).toBeGreaterThan(0);
    expect(drawn(at(ended, 150))).toEqual([0, 0]);
    const endedFull = { count: 2, start: 100, end: 150, lastTaken: 9 };
    expect(at(endedFull, 150).tanks).toBe(2);
  });
});

/** Seed 20 with no key passes its first canister (157 m, middle lane) at tick 286 (plan D11; spec 049 moved it from 367). */
function passes(count: number): { ticks: number[]; last: RaceState } {
  const path = createRoadPath(20);
  const race = createRace(20);
  let state: RaceState = { ...race, nitro: { ...race.nitro!, count } };
  const ticks: number[] = [];
  for (let i = 0; i < 600; i++) {
    const next = stepRace(state, { steer: 0, brake: false }, path);
    if (fullPass(state, next)) ticks.push(next.tick);
    state = next;
  }
  return { ticks, last: state };
}

describe('a canister passed over with both tanks full (spec 035 US3)', () => {
  it('US3-1: counts once over a touch of several ticks, leaves the count at 2, and blinks 3 times over 54 ticks', () => {
    const { ticks, last } = passes(2);
    expect(ticks).toEqual([286]);
    expect(last.nitro?.count).toBe(2);
    expect(last.nitro?.lastTaken).toBeNull();
    const off: number[] = [];
    for (let t = 286; t < 286 + 60; t++) {
      const view = at(kept(2), t, 286);
      expect(view.highlight).toBe(t < 286 + BLINK_TICKS ? 'blinking' : 'none');
      if (view.blinkOff && !at(kept(2), t - 1, 286).blinkOff) off.push(t);
    }
    expect(off).toHaveLength(3);
  });

  it('is no pass with 1 kept, nor for the pickup that fills the tanks', () => {
    const { ticks, last } = passes(1);
    expect(ticks).toEqual([]);
    expect(last.nitro?.count).toBe(2);
  });

  it('US3-2: with Reduce effects the pass gives a still highlight for 54 ticks and no blink', () => {
    for (let t = 286; t < 286 + 60; t++) {
      const view = at(kept(2), t, 286, true);
      expect(view.highlight).toBe(t < 286 + BLINK_TICKS ? 'still' : 'none');
      expect(view.blinkOff).toBe(false);
    }
  });
});

describe('a nitro from a radar’s line (spec 036 FR-002)', () => {
  const fill = (nitro: NitroState, tick: number, rewardTick: number | null, reduced = false) =>
    drawn(tanksView(createTanksView(), nitro, tick, null, reduced, rewardTick));

  it('fills its tank over 30 ticks from the line tick', () => {
    expect(REWARD_FILL_TICKS).toBe(30);
    expect(fill(kept(1), 500, 500)).toEqual([1 / 30, 0]);
    expect(fill(kept(1), 514, 500)).toEqual([0.5, 0]);
    expect(fill(kept(1), 529, 500)).toEqual([1, 0]);
    expect(fill(kept(2), 510, 500)).toEqual([1, 11 / 30]);
    expect(fill(kept(2), 530, 500)).toEqual([1, 1]);
  });

  it('fills at once with Reduce effects, and leaves the tanks alone with no reward', () => {
    expect(fill(kept(1), 500, 500, true)).toEqual([1, 0]);
    expect(fill(kept(2), 505, null)).toEqual([1, 1]);
  });
});

describe('the reward fill’s tick (spec 036 FR-002, the self-review)', () => {
  const trap = trapOf(9, 3) as Trap;
  const pass = (reward: number): TrapPass => ({
    tick: 500,
    roadDay: 3,
    shown: 111,
    top: 111,
    reward,
  });
  const before = canistersBetween(9, 0, trap.place).at(-1);
  const after = canistersBetween(9, trap.place, trap.place + 7200)[0];

  it('is the line tick of a pass that added a nitro', () => {
    expect(rewardFillTick(9, pass(1), kept(1))).toBe(500);
    expect(rewardFillTick(9, pass(0), kept(2))).toBeNull();
    expect(rewardFillTick(9, null, kept(1))).toBeNull();
    expect(rewardFillTick(9, pass(1), { ...kept(1), lastTaken: before?.id ?? null })).toBe(500);
  });

  it('stops once a nitro is pressed or a canister is taken after the line', () => {
    expect(rewardFillTick(9, pass(1), { count: 1, start: 400, end: 580, lastTaken: null })).toBe(
      500,
    );
    expect(rewardFillTick(9, pass(1), { count: 1, start: 505, end: 685, lastTaken: null })).toBe(
      null,
    );
    expect(after).toBeDefined();
    expect(rewardFillTick(9, pass(1), { ...kept(2), lastTaken: after?.id ?? null })).toBeNull();
  });
});
