import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRace, type RaceState } from '../src/core/race';
import { createRoadPath } from '../src/core/road-path';
import { TICK_MS } from '../src/core/ticks';
import { createLoop, type Drive } from '../src/loop';
import type { CarPose } from '../src/render/stage';

// The loop with a fake stage and fake frame times: `frame(t)` runs the animation frame at time t.
let pending: FrameRequestCallback | undefined;
function frame(now: number): void {
  const callback = pending;
  pending = undefined;
  callback?.(now);
}

const stage = { draw: () => undefined, redraw: () => undefined, isReady: () => true };

function countingDrive(): Drive {
  const path = createRoadPath(1);
  return {
    state: createRace(1),
    path,
    step: (state: RaceState) => ({ ...state, tick: state.tick + 1 }),
  };
}

describe('the game loop', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      pending = callback;
      return 1;
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    pending = undefined;
  });

  it('starts the race at tick 0 when released from onFrame after a hidden tab', () => {
    let release = false;
    const loop = createLoop({
      stage,
      onFrame: () => {
        if (release) loop.hold(false);
      },
    });
    loop.start();
    loop.setDrive(countingDrive());
    loop.hold(true);
    frame(0);
    frame(16);
    // The tab was hidden for 5 s during the camera move; its first frame back releases the hold.
    release = true;
    frame(5016);
    release = false;
    expect(loop.state()?.tick).toBe(0);
    frame(5016 + 3 * TICK_MS + 1);
    expect(loop.state()?.tick).toBe(3);
  });

  it('catches up nothing after a resume that comes before any frame', () => {
    const loop = createLoop({ stage, drive: countingDrive() });
    loop.start();
    frame(0);
    loop.pause();
    frame(16);
    loop.resume();
    // The next frame comes after a hidden tab.
    frame(5016);
    expect(loop.state()?.tick).toBe(0);
    frame(5016 + 2 * TICK_MS + 1);
    expect(loop.state()?.tick).toBe(2);
  });

  it('keeps the pause across a new drive, steps exactly and never while held', () => {
    const loop = createLoop({ stage, drive: countingDrive() });
    loop.start();
    loop.pause();
    loop.setDrive(countingDrive());
    loop.hold(true);
    loop.step(5);
    expect(loop.state()?.tick).toBe(0);
    loop.hold(false);
    frame(0);
    frame(1000);
    expect(loop.isPaused()).toBe(true);
    expect(loop.state()?.tick).toBe(0);
    loop.step(300);
    expect(loop.state()?.tick).toBe(300);
  });

  it('draws the tick between the last two ticks, and the current tick exactly once paused or stepped', () => {
    const drawn: CarPose[] = [];
    const recording = { ...stage, draw: (pose: CarPose) => void drawn.push({ ...pose }) };
    const loop = createLoop({ stage: recording, drive: countingDrive() });
    loop.start();
    frame(0);
    frame(2.5 * TICK_MS);
    const between = drawn[drawn.length - 1] as CarPose;
    const tick = loop.state()?.tick ?? 0;
    expect(tick).toBe(2);
    expect(between.tick).toBeGreaterThan(tick - 1);
    expect(between.tick).toBeLessThan(tick);
    loop.pause();
    expect(drawn[drawn.length - 1]?.tick).toBe(2);
    loop.step(7);
    expect(drawn[drawn.length - 1]?.tick).toBe(9);
    expect(loop.state()?.tick).toBe(9);
  });

  it('gives the pose the ticks since a crash while control is off, else −1', () => {
    const drawn: CarPose[] = [];
    const recording = { ...stage, draw: (pose: CarPose) => void drawn.push({ ...pose }) };
    const crashAt = 3;
    const drive: Drive = {
      ...countingDrive(),
      step: (state: RaceState) => {
        const tick = state.tick + 1;
        if (tick !== crashAt) return { ...state, tick };
        const last = {
          tick,
          speedBefore: 40,
          speedAfter: 12,
          vehicleId: 4,
          controlUntil: tick + 30,
          protectedUntil: tick + 60,
        };
        return {
          ...state,
          tick,
          crash: { controlUntil: tick + 30, protectedUntil: tick + 60, last },
        };
      },
    };
    const loop = createLoop({ stage: recording, drive });
    loop.start();
    frame(0);
    loop.pause();
    loop.step(2);
    expect(drawn[drawn.length - 1]?.shake).toBe(-1);
    loop.step(1);
    expect(drawn[drawn.length - 1]?.shake).toBe(-1);
    loop.step(10);
    expect(drawn[drawn.length - 1]?.shake).toBe(10);
    loop.step(20);
    expect(drawn[drawn.length - 1]?.shake).toBe(30);
    loop.step(1);
    expect(drawn[drawn.length - 1]?.shake).toBe(-1);
  });
  it('lights the brake lights on a tick whose command brakes with control, never without control (spec 008 FR-005)', () => {
    const drawn: CarPose[] = [];
    const recording = { ...stage, draw: (pose: CarPose) => void drawn.push({ ...pose }) };
    // Every tick brakes but the 8th; tick 3 crashes and takes control away until tick 6.
    const drive: Drive = {
      ...countingDrive(),
      step: (state: RaceState) => {
        const tick = state.tick + 1;
        const lastCommand = { steer: 0, brake: tick !== 8 };
        if (tick !== 3) return { ...state, tick, lastCommand };
        const last = {
          tick,
          speedBefore: 40,
          speedAfter: 12,
          vehicleId: 4,
          controlUntil: tick + 3,
          protectedUntil: tick + 6,
        };
        return {
          ...state,
          tick,
          lastCommand,
          crash: { controlUntil: tick + 3, protectedUntil: tick + 6, last },
        };
      },
    };
    const loop = createLoop({ stage: recording, drive });
    loop.start();
    frame(0);
    loop.pause();
    const lights: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      loop.step(1);
      lights.push(drawn[drawn.length - 1]?.brakeLights ?? false);
    }
    // The crash tick itself still has control (`hasControl`); ticks 4 to 6 do not.
    expect(lights).toEqual([true, true, true, false, false, false, true, false]);
  });

  it('steps an online race to the room clock, also paused, and catches up after a hidden page (spec 013 FR-006)', () => {
    let clock: number | null = null;
    const loop = createLoop({ stage });
    loop.start();
    loop.setDrive({ ...countingDrive(), clock: () => clock });
    frame(0);
    expect(loop.state()?.tick).toBe(0);
    clock = 2.5;
    loop.pause();
    frame(16);
    expect(loop.state()?.tick).toBe(2);
    // A page hidden for a minute: no frames, then one frame catches up.
    clock = 3602.2;
    frame(60_016);
    expect(loop.state()?.tick).toBe(3602);
  });

  it('draws a watched race between the clock’s last two whole ticks and steps nothing (spec 014 FR-003)', () => {
    const drawn: CarPose[] = [];
    const recording = { ...stage, draw: (pose: CarPose) => void drawn.push({ ...pose }) };
    const asked: number[] = [];
    let steps = 0;
    const base = countingDrive();
    const at = (tick: number): RaceState => {
      asked.push(tick);
      return { ...base.state, tick, car: { ...base.state.car, distance: tick * 2 } };
    };
    const step = (state: RaceState) => {
      steps += 1;
      return state;
    };
    let clock = 500.25;
    const loop = createLoop({ stage: recording, drive: { ...base, step, at, clock: () => clock } });
    loop.start();
    frame(0);
    expect(asked).toEqual([499, 500]);
    expect(drawn[drawn.length - 1]).toMatchObject({ tick: 499.25, distance: 998.5 });
    expect(loop.state()?.tick).toBe(500);
    // A page shown again after a minute asks for two ticks, as on every frame.
    clock = 4100.5;
    frame(60_000);
    expect(asked.slice(2)).toEqual([4099, 4100]);
    expect(drawn[drawn.length - 1]?.tick).toBe(4099.5);
    expect(steps).toBe(0);
  });
});
