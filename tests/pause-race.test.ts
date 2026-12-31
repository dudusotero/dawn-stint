import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAY_TICKS } from '../src/core/day-clock';
import { hasControl } from '../src/core/crash';
import { createRace, type InputCommand, type RaceState } from '../src/core/race';
import { createRoadPath } from '../src/core/road-path';
import { TICK_MS } from '../src/core/ticks';
import { weatherAt } from '../src/core/weather';
import { createLoop, raceDrive } from '../src/loop';

/**
 * With these commands: loses control at tick 427, meets its target of 3 and races on into day 2
 * (snow from tick 3360, fog from 9240). Seed 6 since spec 049: seed 4's car is now busted by the
 * police at tick 5472, as seed 2's was since spec 048 and seed 41's before (spec 026).
 */
const SEED = 6;
const END = DAY_TICKS + 600;
/** A fixed list by tick: a touch to each side and a short brake, again and again. */
const commandAt = (tick: number): InputCommand => {
  const at = tick % 400;
  return { steer: at < 6 ? 3 : at >= 200 && at < 206 ? -3 : 0, brake: at >= 300 && at < 310 };
};

/** The race stepped by the game's loop, frame by frame, with a 10 s pause at each of `pauses`. */
function drive(pauses: readonly number[]): RaceState[] {
  let pending: FrameRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    pending = callback;
    return 1;
  });
  const stage = { draw: () => undefined, redraw: () => undefined, isReady: () => true };
  const path = createRoadPath(SEED);
  const start = createRace(SEED, { path, target: 3 });
  const states: RaceState[] = [start];
  let calls = 0;
  const loop = createLoop({
    stage,
    drive: raceDrive(start, path, { command: () => commandAt(calls++) }, (_before, after) => {
      states.push(after);
    }),
  });
  let now = 0;
  const frame = (ms: number): void => {
    now += ms;
    const callback = pending;
    pending = undefined;
    callback?.(now);
  };
  loop.start();
  frame(0);
  const left = [...pauses];
  while (states.length <= END) {
    const { tick, result } = states[states.length - 1]!;
    // An ended race takes no more ticks: stop and fail rather than wait for frames forever.
    if (result !== null) break;
    if (left[0] === tick) {
      left.shift();
      loop.hold(true);
      for (let i = 0; i < 100; i++) frame(100);
      loop.step(60);
      expect(loop.state()).toBe(states[states.length - 1]);
      loop.hold(false);
    }
    frame(TICK_MS);
  }
  expect(states[states.length - 1]!.result, 'the race must still be on at END').toBeNull();
  expect(left).toEqual([]);
  return states.slice(0, END + 1);
}

describe('a race paused and resumed (spec 017 FR-003, SC-001)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('US1-4: is the same race, tick for tick, as one never paused', () => {
    const whole = drive([]);
    const tickOf = (test: (state: RaceState) => boolean): number => whole.find(test)!.tick;
    const noControl = tickOf((s) => s.crash.last !== null && !hasControl(s.crash, s.tick));
    const snow = tickOf((s) => weatherAt(s.weather, s.tick) === 'snow') + 60;
    const fog = tickOf((s) => weatherAt(s.weather, s.tick) === 'fog') + 60;
    expect(noControl).toBe(427);
    expect(snow).toBe(3360 + 60);
    expect(fog).toBe(9240 + 60);
    expect(whole[DAY_TICKS - 1]!.day?.met).toBe(true);
    const pauses = [0, noControl, snow, fog, DAY_TICKS - 1].sort((a, b) => a - b);
    expect(new Set(pauses).size).toBe(5);
    const paused = drive(pauses);
    expect(paused.length).toBe(whole.length);
    const text = (state: RaceState): string => JSON.stringify(state);
    expect(paused.findIndex((state, i) => text(state) !== text(whole[i]!))).toBe(-1);
    expect(paused[END]).toEqual(whole[END]);
    expect(paused[END]!.day?.number).toBe(2);
  });
});
