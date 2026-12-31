/**
 * Spec 036 SC-001, SC-002: the controlled stretch of every trap, one fine at most at its line, read
 * from the stretch's highest speedometer reading, and the clean pass's nitro. Seeded races driven
 * through `stepRace` with scripted commands; the addresses come from `tests/core/trap-seeds.ts`.
 */
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { startDay } from '../../src/core/days';
import {
  FINE,
  STRETCH_LENGTH,
  TRAP_REWARD,
  speedShown,
  trapOf,
  type Trap,
} from '../../src/core/police';
import { canistersBetween } from '../../src/core/nitro';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { ROAD_LAYOUT, laneCentre } from '../../src/core/road';
import { placedRace } from './race-helpers';
import { runTrap } from './trap-seeds';

const SEED = 5;
const TRAP = trapOf(SEED, 2) as Trap;
const START = TRAP.place - STRETCH_LENGTH;

interface Placing {
  readonly left?: number;
  readonly met?: boolean;
  readonly nitro?: number;
}

/** Day 2 of `SEED` on `tick` with the car `before` metres before the trap's place at `offset`. */
function placedAt(
  tick: number,
  offset: number,
  speed: number,
  before: number,
  options: Placing,
): { race: RaceState; path: RoadPath } {
  const { race, path } = placedRace(SEED, tick, { distance: TRAP.place - before, offset, speed });
  const left = options.left ?? 40;
  const day = { ...startDay(2, 60), left, met: options.met ?? false };
  const nitro = { ...race.nitro!, count: options.nitro ?? 1 };
  return { race: { ...race, day, nitro }, path };
}

/**
 * The first drive of road day 2, from its sunrise on in steps of 1 s and over the three lanes, that
 * meets no vehicle from its start to its line: the stretch's rule alone, with no traffic in the way.
 */
function calm(
  speed: number,
  before: number,
  command: () => (race: RaceState) => InputCommand,
  options: Placing = {},
): Drive & { path: RoadPath; tick: number; offset: number } {
  for (let tick = DAY_TICKS; tick < 2 * DAY_TICKS; tick += 60) {
    for (const lane of [1, 2, 0]) {
      const offset = laneCentre(ROAD_LAYOUT, lane);
      const start = placedAt(tick, offset, speed, before, options);
      const run = drive(start, command());
      if (run.race.crash.last === null && run.race.police.lastPass !== null) {
        return { ...run, path: start.path, tick, offset };
      }
    }
  }
  throw new Error('no calm drive');
}

/** A race placed just before the line on a calm tick, for single-tick cases. */
function placed(speed: number, before: number, options: Placing = {}) {
  const found = calm(speed, before, () => NO_KEY, options);
  return placedAt(found.tick, found.offset, speed, before, options);
}

interface Drive {
  readonly race: RaceState;
  /** Every state from the first to the line tick. */
  readonly states: readonly RaceState[];
}

/** Steps `race` with `command(state)` until its line is passed or the race ends. */
function drive(
  start: { race: RaceState; path: RoadPath },
  command: (race: RaceState) => InputCommand,
): Drive {
  let race = start.race;
  const states: RaceState[] = [];
  for (let i = 0; i < 2000 && race.result === null; i++) {
    const before = race;
    race = stepRace(race, command(race), start.path);
    states.push(race);
    if (race.police.lastPass !== before.police.lastPass) break;
  }
  return { race, states };
}

/** Brakes over `high` km/h shown and releases at `low` or under. */
function holdUnder(high: number, low: number) {
  let braking = false;
  return (race: RaceState): InputCommand => {
    const shown = speedShown(race.car.speed);
    braking = braking ? shown > low : shown > high;
    return { steer: 0, brake: braking };
  };
}

const NO_KEY = (): InputCommand => ({ steer: 0, brake: false });

/** The readings of the stretch's ticks: the centre at or beyond its start, through the line tick. */
const readings = (states: readonly RaceState[]): number[] =>
  states.filter((s) => s.car.distance >= START).map((s) => speedShown(s.car.speed));

describe('the controlled stretch (spec 036 FR-001, SC-001)', () => {
  it('(1) a clean stretch: no fine, +1 nitro, "Radar: OK" by its top', () => {
    const run = calm(22, 150, () => holdUnder(116, 112));
    const seen = readings(run.states);
    expect(Math.max(...seen)).toBeLessThanOrEqual(120);
    expect(run.race.crash.last).toBeNull();
    expect(run.race.police.fines).toBe(0);
    expect(run.race.day?.left).toBe(40);
    expect(run.race.nitro?.count).toBe(2);
    expect(run.race.police.lastPass).toMatchObject({
      roadDay: 2,
      top: Math.max(...seen),
      reward: 1,
    });
    expect(run.race.police.stretch).toBeNull();
  });

  it('(2) over only at the start (130, braked to 110 within 40 m): fined at the line, once, with the start’s reading', () => {
    const run = calm(26, STRETCH_LENGTH + 0.2, () => holdUnder(106, 102));
    const seen = readings(run.states);
    expect(seen[0]).toBeGreaterThan(120);
    const at40 = run.states.find((s) => s.car.distance >= START + 40)!;
    expect(speedShown(at40.car.speed)).toBeLessThanOrEqual(110);
    expect(seen.slice(1).every((r) => r < seen[0]!)).toBe(true);
    expect(run.race.police.fines).toBe(1);
    expect(run.race.police.lastFine).toMatchObject({
      tick: run.race.tick,
      shown: seen[0],
      added: FINE,
    });
    expect(run.race.nitro?.count).toBe(1);
    // Nothing is applied before the line.
    expect(run.states.slice(0, -1).every((s) => s.police.fines === 0)).toBe(true);
  });

  it('(3) clean until the line tick, 121 on it: fined', () => {
    const { race, path } = placed(24.1, 0.05);
    const inside = { ...race, police: { ...race.police, stretch: { roadDay: 2, top: 118 } } };
    const after = stepRace(inside, NO_KEY(), path);
    expect(speedShown(after.car.speed)).toBe(121);
    expect(after.police.fines).toBe(1);
    expect(after.police.lastPass).toMatchObject({ shown: 121, top: 121, reward: 0 });
  });

  it('(4) braking from 200 km/h only in the last 60 m (the old dodge): fined, top 200', () => {
    const run = calm(40, 150, () => (r) => ({
      steer: 0,
      brake: r.car.distance >= TRAP.place - 60 && speedShown(r.car.speed) > 100,
    }));
    expect(run.race.police.lastPass?.shown).toBeLessThanOrEqual(120);
    expect(run.race.police.lastPass?.top).toBe(200);
    expect(run.race.police.fines).toBe(1);
    expect(run.race.police.lastFine?.shown).toBe(200);
  });

  it('(5) a crash inside the stretch at 120 or less keeps it clean and rewarded (day 2 seed 33, brake script; spec 048 moved it from seed 41)', () => {
    const run = runTrap(33, 'brake');
    const trap = run.trap;
    const crash = run.race.crash.last!;
    expect(crash.tick).toBe(15_053);
    expect(run.race.police.lastPass).toEqual({
      tick: 15_184,
      roadDay: 2,
      shown: 110,
      top: 111,
      reward: 1,
    });
    expect(run.race.police.fines).toBe(0);
    expect(trap.place - STRETCH_LENGTH).toBeLessThan(trap.place);
  });

  it('(5) carried above 120 from behind inside the stretch: fined (day 2 seed 84, brake script; spec 048 moved it from seed 1)', () => {
    const run = runTrap(84, 'brake');
    expect(run.race.police.lastPass).toMatchObject({ tick: 12_463, shown: 115, top: 164 });
    expect(run.race.police.lastFine?.shown).toBe(164);
  });

  it('(8) a met day: an over stretch is never fined, a clean one still rewards', () => {
    const over = calm(40, 150, () => NO_KEY, { left: 0, met: true });
    expect(over.race.police.lastPass).toMatchObject({ top: 200, reward: 0 });
    expect(over.race.police.fines).toBe(0);
    expect(over.race.day?.left).toBe(0);
    const clean = calm(22, 150, () => holdUnder(116, 112), { left: 0, met: true });
    expect(clean.race.police.lastPass?.reward).toBe(TRAP_REWARD);
    expect(clean.race.nitro?.count).toBe(2);
  });

  it('(9) a stretch over for more than 100 ticks fines exactly once, on the line tick', () => {
    const run = calm(25, 150, () => NO_KEY);
    const over = run.states.filter((s) => s.police.stretch !== null && s.police.stretch.top > 120);
    expect(over.length).toBeGreaterThan(100);
    expect(
      run.states.filter((s, i) => i > 0 && s.police.fines > run.states[i - 1]!.police.fines),
    ).toHaveLength(1);
    expect(run.race.police.fines).toBe(1);
    expect(run.race.police.lastFine?.tick).toBe(run.race.tick);
    // On past the line, nothing more.
    let race = run.race;
    for (let i = 0; i < 300; i++) race = stepRace(race, NO_KEY(), run.path);
    expect(race.police.fines).toBe(1);
  });

  it('opens on the first tick whose centre is at or beyond the start, and reads every tick to the line', () => {
    const run = calm(30, 130, () => NO_KEY);
    const first = run.states.findIndex((s) => s.police.stretch !== null);
    expect(run.states[first]!.car.distance).toBeGreaterThanOrEqual(START);
    expect(run.states[first - 1]!.car.distance).toBeLessThan(START);
    for (const s of run.states.slice(first, -1)) {
      expect(s.police.stretch?.top).toBe(
        Math.max(...readings(run.states.slice(0, run.states.indexOf(s) + 1))),
      );
    }
  });

  it('a bust inside the stretch records nothing: seed 5 from day 2 meets its officer at 12 999 (spec 048 moved it from 13 040)', () => {
    const run = runTrap(5, 'none');
    expect(run.race.result?.reason).toBe('busted');
    expect(run.race.tick).toBe(12_999);
    expect(run.race.police.stretch?.roadDay).toBe(2);
    expect(run.race.police.lastPass).toBeNull();
    expect(run.race.police.fines).toBe(0);
  });

  it('day 1 has no stretch: none on any tick of seed 3’s first 2 000 ticks', () => {
    const path = createRoadPath(3);
    let race = createRace(3);
    for (let i = 0; i < 2000; i++) {
      race = stepRace(race, NO_KEY(), path);
      expect(race.police.stretch).toBeNull();
    }
  });
});

describe('the clean pass’s nitro (spec 036 FR-002, FR-003, SC-001)', () => {
  it('(6) a nitro pressed early in the stretch lifts it over 120: fined, no nitro given', () => {
    const run = calm(22, STRETCH_LENGTH + 0.5, () => {
      let pressed = false;
      return (r) => {
        const press = !pressed && r.car.distance >= START;
        if (press) pressed = true;
        return { steer: 0, brake: false, nitro: press };
      };
    });
    expect(run.race.police.lastPass?.top).toBeGreaterThan(120);
    expect(run.race.police.lastPass?.reward).toBe(0);
    expect(run.race.police.fines).toBe(1);
    expect(run.race.nitro?.count).toBe(0);
  });

  it('(7) start counts 0, 1, 2 give 1, 2, 2 after a clean stretch, rewards 1, 1, 0', () => {
    const outcome = [0, 1, 2].map((count) => {
      const run = calm(22, 150, () => holdUnder(116, 112), { nitro: count });
      return [run.race.nitro?.count, run.race.police.lastPass?.reward];
    });
    expect(outcome).toEqual([
      [1, 1],
      [2, 1],
      [2, 0],
    ]);
  });

  it('the quick addresses (spec "Notes for the plan"), pinned', () => {
    const at = (seed: number, script: 'none' | 'brake', day: number) => {
      const run = runTrap(seed, script, 0, day);
      const p = run.race.police.lastPass!;
      return [p.tick, p.top, run.race.police.lastFine?.tick === p.tick];
    };
    // Re-pinned by spec 048 (was seed 9 at 15 130 top 200; seed 9 day 3 brake at 26 314; seed 17 at
    // 13 797 and 13 980; seed 19 day 3 in fog at 30 594; seed 23 at 29 492 top 87).
    expect(at(9, 'none', 2)).toEqual([14_926, 153, true]);
    expect(at(17, 'brake', 3)).toEqual([23_378, 111, false]);
    expect(at(17, 'none', 2)[0]).toBe(13_512);
    expect(at(17, 'none', 2)[2]).toBe(true);
    expect(at(17, 'brake', 2)).toEqual([13_539, expect.any(Number), false]);
    expect(at(45, 'none', 3)[0]).toBe(31_049);
    expect(at(45, 'none', 3)[2]).toBe(true);
    expect(at(23, 'brake', 3)).toEqual([28_041, 111, false]);
  });
});

describe('the end, a sunrise and a canister around the line (spec 036 FR-003, the self-review)', () => {
  /** Day 2 of `SEED` placed `before` metres before the line on `tick`, the first lane whose step meets nobody. */
  function stepFrom(tick: number, speed: number, before: number, options: Placing, top: number) {
    for (const lane of [1, 2, 0]) {
      const { race, path } = placedAt(tick, laneCentre(ROAD_LAYOUT, lane), speed, before, options);
      const inside = { ...race, police: { ...race.police, stretch: { roadDay: 2, top } } };
      const after = stepRace(inside, NO_KEY(), path);
      if (after.crash.last === null) return after;
    }
    throw new Error('no calm lane');
  }

  it('a missed sunrise inside the stretch, before its line tick, ends the race and records nothing', () => {
    const after = stepFrom(2 * DAY_TICKS - 1, 22, 50, {}, 110);
    expect(after.tick).toBe(2 * DAY_TICKS);
    expect(after.car.distance).toBeLessThan(TRAP.place);
    expect(after.result?.reason).toBe('sunrise');
    expect(after.police.lastPass).toBeNull();
    expect(after.police.fines).toBe(0);
    expect(after.nitro?.count).toBe(1);
  });

  it('a met sunrise inside the stretch lets it go on to its line', () => {
    const after = stepFrom(2 * DAY_TICKS - 1, 22, 50, { left: 0, met: true }, 110);
    expect(after.result).toBeNull();
    expect(after.day?.number).toBe(3);
    expect(after.police.stretch?.roadDay).toBe(2);
    expect(after.police.lastPass).toBeNull();
  });

  it('a missed sunrise on the line tick passes the line first, as the spec’s Assumption says', () => {
    const after = stepFrom(2 * DAY_TICKS - 1, 22, 0.05, {}, 110);
    expect(after.car.distance).toBeGreaterThanOrEqual(TRAP.place);
    expect(after.result?.reason).toBe('sunrise');
    expect(after.police.lastPass).toMatchObject({ tick: 2 * DAY_TICKS, reward: 1 });
    expect(after.police.lastPass?.top).toBeLessThanOrEqual(120);
    expect(after.police.fines).toBe(0);
    expect(after.police.stretch).toBeNull();
  });

  it('a canister taken on the line tick comes first: the line rewards only into a free place', () => {
    // The first seed whose road day 2 has a canister within the car's footprint of its trap's place.
    let found: { seed: number; trap: Trap; offset: number } | null = null;
    for (let seed = 1; seed < 5000 && found === null; seed++) {
      const trap = trapOf(seed, 2) as Trap;
      const near = canistersBetween(seed, trap.place - 1, trap.place + 1)[0];
      if (near !== undefined) found = { seed, trap, offset: near.offset };
    }
    expect(found).not.toBeNull();
    const { seed, trap, offset } = found!;
    const outcome = [0, 1].map((count) => {
      for (let tick = DAY_TICKS; tick < 2 * DAY_TICKS; tick += 60) {
        const { race, path } = placedRace(seed, tick, {
          distance: trap.place - 0.05,
          offset,
          speed: 22,
        });
        const day = { ...startDay(2, 60), left: 40 };
        const nitro = { ...race.nitro!, count };
        const inside = {
          ...race,
          day,
          nitro,
          police: { ...race.police, stretch: { roadDay: 2, top: 110 } },
        };
        const after = stepRace(inside, NO_KEY(), path);
        if (after.crash.last !== null) continue;
        expect(after.nitro?.lastTaken).not.toBeNull();
        return [after.nitro?.count, after.police.lastPass?.reward];
      }
      throw new Error('no calm tick');
    });
    expect(outcome).toEqual([
      [2, 1],
      [2, 0],
    ]);
  });
});

describe('determinism (spec 036 SC-002)', () => {
  it('gives the same state on every tick in two runs through a fined and a rewarded stretch', () => {
    const run = () => {
      const fined = calm(40, 150, () => NO_KEY).states.map((s) => JSON.stringify(s));
      const clean = calm(22, 150, () => holdUnder(116, 112), { nitro: 0 }).states.map((s) =>
        JSON.stringify(s),
      );
      return [...fined, ...clean];
    };
    const a = run();
    const b = run();
    expect(a.length).toBeGreaterThan(100);
    expect(b).toEqual(a);
  });
});
