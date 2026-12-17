import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRace, type RaceState } from '../src/core/race';
import { createRoadPath } from '../src/core/road-path';
import { TICK_MS } from '../src/core/ticks';
import { createLoop, type Drive } from '../src/loop';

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
});
