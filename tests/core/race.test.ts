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
