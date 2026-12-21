import { describe, expect, it } from 'vitest';
import {
  STEER_MAX,
  advanceRace,
  createRace,
  stepRace,
  type InputCommand,
  type RaceState,
} from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { autopilotCommand } from '../../src/core/autopilot';
import { trafficBetween, trafficPlan, type TrafficPlan } from '../../src/core/traffic';

const SEED = 7;
const TICKS = 10000;

/** None, right, brake with left, left, none in turn, 150 ticks each. */
function commands(): InputCommand[] {
  const phases: InputCommand[] = [
    { steer: 0, brake: false },
    { steer: STEER_MAX, brake: false },
    { steer: -STEER_MAX, brake: true },
    { steer: -STEER_MAX, brake: false },
    { steer: 0, brake: false },
  ];
  return Array.from(
    { length: TICKS },
    (_, i) => phases[Math.floor(i / 150) % phases.length] as InputCommand,
  );
}

function runOneByOne(): RaceState[] {
  const path = createRoadPath(SEED);
  const states: RaceState[] = [];
  let state = createRace(SEED);
  for (const command of commands()) {
    state = stepRace(state, command, path);
    states.push(state);
  }
  return states;
}

describe('race', () => {
  it('gives deep-equal states at every tick for one seed and one command sequence', () => {
    const a = runOneByOne();
    const b = runOneByOne();
    expect(a).toHaveLength(TICKS);
    expect(b).toEqual(a);
    expect((a[TICKS - 1] as RaceState).tick).toBe(TICKS);
  });

  it('gives the same states whether ticks are advanced one at a time or in groups', () => {
    const single = runOneByOne();
    const all = commands();
    for (const group of [1, 7, 100]) {
      const path = createRoadPath(SEED);
      let state = createRace(SEED);
      for (let i = 0; i < TICKS; i += group) {
        state = advanceRace(state, all.slice(i, i + group), path);
        expect(state).toEqual(single[Math.min(i + group, TICKS) - 1]);
      }
    }
  });

  it('survives a JSON round trip', () => {
    const states = runOneByOne();
    for (const state of [createRace(SEED), states[TICKS / 2], states[TICKS - 1]]) {
      expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    }
  });

  it('clamps the steering to an integer within ±15', () => {
    const path = createRoadPath(SEED);
    const start = createRace(SEED);
    expect(stepRace(start, { steer: 40, brake: false }, path).lastCommand.steer).toBe(STEER_MAX);
    expect(stepRace(start, { steer: -40, brake: false }, path).lastCommand.steer).toBe(-STEER_MAX);
    const half = stepRace(start, { steer: 2.5, brake: false }, path).lastCommand.steer;
    expect(Number.isInteger(half)).toBe(true);
    expect(Math.abs(half)).toBeLessThanOrEqual(STEER_MAX);
  });
});

describe('race with traffic (SC-001)', () => {
  /** Full speed holding the middle lane, crashing into what is ahead. */
  function fullSpeed(state: RaceState, path: ReturnType<typeof createRoadPath>): InputCommand {
    return autopilotCommand(state.car, path);
  }

  /** Braking and steering from barrier to barrier. */
  function weaving(state: RaceState): InputCommand {
    const phase = Math.floor(state.tick / 240) % 4;
    return { steer: phase < 2 ? STEER_MAX : -STEER_MAX, brake: phase % 2 === 1 };
  }

  function run(seed: number, script: 'full' | 'weave', ticks: number): RaceState[] {
    const path = createRoadPath(seed);
    let state = createRace(seed);
    const kept: RaceState[] = [];
    for (let i = 0; i < ticks; i++) {
      const command = script === 'full' ? fullSpeed(state, path) : weaving(state);
      state = stepRace(state, command, path);
      if (CHECKS.includes(state.tick)) kept.push(state);
    }
    return kept;
  }

  const CHECKS = [600, 3600, 10800];

  it('has the same traffic at ticks 600, 3 600 and 10 800 whatever the player did', () => {
    // Seed 2: on seed 3 both drives are busted by the police (spec 026) before the sunrise.
    const full = run(2, 'full', 10800);
    const weave = run(2, 'weave', 10800);
    const again = run(2, 'full', 10800);
    expect(again).toEqual(full);
    expect(full.some((s) => s.crash.last !== null)).toBe(true);
    for (let i = 0; i < CHECKS.length; i++) {
      const a = full[i] as RaceState;
      const b = weave[i] as RaceState;
      expect(a.tick).toBe(b.tick);
      expect(a.car).not.toEqual(b.car);
      const window = (s: RaceState) => trafficBetween(s.traffic as TrafficPlan, s.tick, 0, 8000);
      expect(window(a)).toEqual(window(b));
      expect(window(a).length).toBeGreaterThan(200);
    }
  });

  it('starts with the traffic plan, no crash and a count of 0; the title drive has no traffic', () => {
    const race = createRace(SEED);
    expect(race.traffic).toEqual(trafficPlan(SEED));
    expect(race.crash).toEqual({ controlUntil: -1, protectedUntil: 0, last: null });
    expect(race.overtakes.count).toBe(0);
    const empty = createRace(SEED, { traffic: false });
    expect(empty.traffic).toBeNull();
    const path = createRoadPath(SEED);
    let state = empty;
    for (let i = 0; i < 2000; i++) state = stepRace(state, { steer: 0, brake: false }, path);
    expect(state.crash.last).toBeNull();
    expect(state.overtakes).toEqual(empty.overtakes);
  });
});
