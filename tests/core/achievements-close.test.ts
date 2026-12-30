/**
 * The close passes' three achievements (spec 039 FR-007, SC-002): each at its limit and one short,
 * read from states whose close-pass counts, nitros and crashes are set tick by tick.
 */
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  NERVES_NEEDED,
  WEAVE_TICKS,
  trackRace,
  trackTick,
  type AchievementId,
  type Tracking,
} from '../../src/core/achievements';
import { createClose, type CloseState } from '../../src/core/close-passes';
import type { CrashRecord } from '../../src/core/crash';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, type RaceState } from '../../src/core/race';

/** The race at `tick` with the given close passes counted, and a crash on `crashTick`. */
function at(
  base: RaceState,
  tick: number,
  close: Partial<CloseState>,
  crashTick: number | null,
): RaceState {
  const crash =
    crashTick === null
      ? base.crash
      : {
          ...base.crash,
          last: { ...(base.crash.last ?? fakeCrash()), tick: crashTick },
        };
  return { ...base, tick, close: { ...(base.close ?? createClose()), ...close }, crash };
}

function fakeCrash(): CrashRecord {
  return {
    tick: 0,
    speedBefore: 40,
    speedAfter: 12,
    vehicleId: 1,
    controlUntil: 30,
    protectedUntil: 60,
  };
}

interface Event {
  readonly tick: number;
  /** Close passes made on the tick. */
  readonly passes?: number;
  /** Nitros they added on the tick. */
  readonly nitros?: number;
  readonly crash?: boolean;
}

/** Steps tick by tick from `start` to the last event's tick and lists what was earned when. */
function run(events: readonly Event[], start = 100): { id: AchievementId; tick: number }[] {
  const base = createRace(1);
  let state = at(base, start, {}, null);
  let tracking: Tracking = trackRace(state);
  let passes = 0;
  let nitros = 0;
  let crashTick: number | null = null;
  const byTick = new Map(events.map((e) => [e.tick, e]));
  const end = Math.max(...events.map((e) => e.tick));
  const earned: { id: AchievementId; tick: number }[] = [];
  for (let tick = start + 1; tick <= end; tick += 1) {
    const event = byTick.get(tick);
    passes += event?.passes ?? 0;
    nitros += event?.nitros ?? 0;
    if (event?.crash) crashTick = tick;
    const next = at(base, tick, { passes, nitros }, crashTick);
    const step = trackTick(tracking, state, next);
    tracking = step.tracking;
    for (const id of step.earned) earned.push({ id, tick });
    state = next;
  }
  return earned;
}

const ticksOf = (list: { id: AchievementId; tick: number }[], id: AchievementId): number[] =>
  list.filter((e) => e.id === id).map((e) => e.tick);

describe('the list', () => {
  it('has spec 039’s three after goodDeal, then spec 041’s two and spec 042’s two', () => {
    expect(ACHIEVEMENTS).toHaveLength(27);
    expect(ACHIEVEMENTS.indexOf('paintSaver')).toBe(ACHIEVEMENTS.indexOf('goodDeal') + 1);
    expect(ACHIEVEMENTS.slice(20, 23)).toEqual(['paintSaver', 'weavingThrough', 'nervesOfSteel']);
  });
});

describe('Paint saver', () => {
  it('is earned on the 5th close pass that adds a nitro, not on the 4th', () => {
    const earned = run([
      { tick: 200, passes: 1 },
      { tick: 1000, passes: 1 },
      { tick: 2000, passes: 1 },
      { tick: 3000, passes: 1 },
      { tick: 4000, passes: 1, nitros: 1 },
    ]);
    expect(ticksOf(earned, 'paintSaver')).toEqual([4000]);
  });

  it('is not earned by close passes with the tanks full', () => {
    const earned = run([1, 2, 3, 4, 5, 6].map((i) => ({ tick: 100 + i * 1000, passes: 1 })));
    expect(ticksOf(earned, 'paintSaver')).toEqual([]);
  });
});

describe('Weaving through', () => {
  it('is earned on the 4th close pass within 360 ticks (t, +100, +200, +360)', () => {
    const t = 500;
    const earned = run([
      { tick: t, passes: 1 },
      { tick: t + 100, passes: 1 },
      { tick: t + 200, passes: 1 },
      { tick: t + WEAVE_TICKS, passes: 1 },
    ]);
    expect(ticksOf(earned, 'weavingThrough')).toEqual([t + WEAVE_TICKS]);
  });

  it('is not earned when the 4th comes at t + 361', () => {
    const t = 500;
    const earned = run([
      { tick: t, passes: 1 },
      { tick: t + 100, passes: 1 },
      { tick: t + 200, passes: 1 },
      { tick: t + WEAVE_TICKS + 1, passes: 1 },
    ]);
    expect(ticksOf(earned, 'weavingThrough')).toEqual([]);
  });

  it('counts several close passes on one tick', () => {
    const earned = run([
      { tick: 300, passes: 2 },
      { tick: 400, passes: 2 },
    ]);
    expect(ticksOf(earned, 'weavingThrough')).toEqual([400]);
  });
});

describe('Nerves of steel', () => {
  const passes = (n: number, from: number): Event[] =>
    Array.from({ length: n }, (_, i) => ({ tick: from + i * 300, passes: 1 }));

  it('is earned on the 20th close pass of a day with no crash', () => {
    const list = passes(NERVES_NEEDED, 200);
    const earned = run(list);
    expect(ticksOf(earned, 'nervesOfSteel')).toEqual([list[NERVES_NEEDED - 1]!.tick]);
  });

  it('is not earned with 19', () => {
    expect(ticksOf(run(passes(NERVES_NEEDED - 1, 200)), 'nervesOfSteel')).toEqual([]);
  });

  it('is not earned with a crash after the 10th', () => {
    const list = passes(NERVES_NEEDED, 200);
    const crashAt = list[9]!.tick + 50;
    const earned = run([...list, { tick: crashAt, crash: true }]);
    expect(ticksOf(earned, 'nervesOfSteel')).toEqual([]);
  });

  it('is not earned by 20 after a crash earlier that day', () => {
    const earned = run([{ tick: 150, crash: true }, ...passes(NERVES_NEEDED, 200)]);
    expect(ticksOf(earned, 'nervesOfSteel')).toEqual([]);
  });

  it('starts again at the sunrise: 10 before it and 10 after do not earn it, 20 after do', () => {
    const sunrise = DAY_TICKS;
    const split = run([...passes(10, sunrise - 3500), ...passes(10, sunrise + 100)]);
    expect(ticksOf(split, 'nervesOfSteel')).toEqual([]);
    // A crash on day 1 does not spoil day 2.
    const list = passes(NERVES_NEEDED, sunrise + 100);
    const next = run([{ tick: sunrise - 500, crash: true }, ...list]);
    expect(ticksOf(next, 'nervesOfSteel')).toEqual([list[NERVES_NEEDED - 1]!.tick]);
  });
});
