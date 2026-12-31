/**
 * Spec 049 SC-001 and acceptance scenarios US1-1 to US1-3: the rolling start. A race from tick 0
 * with a target starts at 150 km/h shown and keeps it on the road through the count (the steps to
 * ticks 1 to 180), drops a nitro press then, and nothing can be hit during it; a `?day` start and
 * the title drive are unchanged (values captured on `main` at `bf1436c`).
 */
import { describe, expect, it } from 'vitest';
import { trackRace, trackTick } from '../../src/core/achievements';
import { COUNT_TICKS, ROLL_SPEED, inCount } from '../../src/core/count';
import { speedShown } from '../../src/core/police';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { NONE } from './race-helpers';

const BRAKE: InputCommand = { steer: 0, brake: true };

function run(seed: number, commandAt: (tick: number) => InputCommand, ticks: number): RaceState[] {
  const path = createRoadPath(seed);
  let race = createRace(seed);
  const states = [race];
  for (let i = 1; i <= ticks; i++) {
    race = stepRace(race, commandAt(i), path);
    states.push(race);
  }
  return states;
}

describe('the count in the rules (spec 049 FR-001)', () => {
  it('is the steps to ticks 1 to 180 of a race with a day', () => {
    expect(COUNT_TICKS).toBe(180);
    expect(ROLL_SPEED).toBe(30);
    const day = createRace(1).day;
    expect(inCount(day, 1)).toBe(true);
    expect(inCount(day, 180)).toBe(true);
    expect(inCount(day, 181)).toBe(false);
    expect(inCount(null, 1)).toBe(false);
  });

  it('shows 150 km/h on ticks 0 to 180 with no key, then accelerates to 200 km/h shown at tick 247 (US1-1)', () => {
    for (const seed of [1, 2, 3]) {
      const states = run(seed, () => NONE, 260);
      for (let t = 0; t <= 180; t++)
        expect(states[t]!.car.speed, `seed ${seed} tick ${t}`).toBe(30);
      expect(states[181]!.car.speed).toBeGreaterThan(30);
      const first200 = states.findIndex((s) => speedShown(s.car.speed) >= 200);
      expect(first200, `seed ${seed}`).toBe(247);
    }
  });

  it('brakes as always during the count and never goes above 30 m/s before tick 181 (US1-2)', () => {
    const states = run(1, (t) => (t <= 60 ? BRAKE : NONE), 200);
    expect(states[60]!.car.speed).toBeLessThan(15);
    for (let t = 0; t <= 180; t++) expect(states[t]!.car.speed).toBeLessThanOrEqual(30);
    // Back up to 30 m/s at the normal rate, and no higher, while the count lasts.
    expect(states[180]!.car.speed).toBe(30);
    expect(states[182]!.car.speed).toBeGreaterThan(30);
  });

  it('drops a nitro press on ticks 1, 90 and 180 and keeps the tank; a press on tick 181 starts one (US1-2)', () => {
    for (const press of [1, 90, 180]) {
      const states = run(1, (t) => (t === press ? { ...NONE, nitro: true } : NONE), 200);
      expect(states[200]!.nitro).toMatchObject({ count: 1, start: null });
    }
    const states = run(1, (t) => (t === 181 ? { ...NONE, nitro: true } : NONE), 200);
    expect(states[200]!.nitro).toMatchObject({ count: 0, start: 181 });
  });

  it('earns and spoils nothing for a press dropped during the count', () => {
    const states = run(1, (t) => (t === 90 ? { ...NONE, nitro: true } : NONE), 120);
    let tracking = trackRace(states[0]!);
    for (let t = 1; t <= 120; t++) {
      const step = trackTick(tracking, states[t - 1]!, states[t]!);
      expect(step.earned).toEqual([]);
      tracking = step.tracking;
    }
    expect(tracking.pureOpen).toBe(true);
  });

  it('touches no vehicle on ticks 1 to 180 on seeds 1 to 100, with no key and with the brake held (US1-3)', () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const command of [NONE, BRAKE]) {
        const states = run(seed, () => command, COUNT_TICKS);
        expect(states[COUNT_TICKS]!.crash.last, `seed ${seed} brake ${command.brake}`).toBeNull();
      }
    }
  });

  it('leaves a ?day start and the title drive as they were on main', () => {
    // [speed, distance, offset] of a ?day=2 race, then of a drive with no traffic and no target,
    // after 300 ticks of the same commands, captured on `main`.
    const MAIN: Record<number, number[]> = {
      1: [37.59999999999984, 7380.553870105494, 5.071963404563973],
      7: [20.533333333333378, 7301.199700607814, -2.9924908201481557],
      42: [38.16296296296296, 7332.6735443545895, -4.912677668872625],
    };
    const TITLE = [28.68148148148161, 77.28317936944907, -1.3920908065033784];
    for (const seed of [1, 7, 42]) {
      const path = createRoadPath(seed);
      let a = createRace(seed, { startDay: 2, path });
      let b = createRace(seed, { traffic: false, target: false });
      expect(b.car.speed).toBe(0);
      for (let i = 0; i < 300; i++) {
        const c = { steer: i % 90 < 20 ? 9 : 0, brake: i % 120 > 100 };
        a = stepRace(a, c, path);
        b = stepRace(b, c, path);
      }
      expect([a.car.speed, a.car.distance, a.car.offset]).toEqual(MAIN[seed]);
      expect([b.car.speed, b.car.distance, b.car.offset]).toEqual(TITLE);
    }
  });
});
