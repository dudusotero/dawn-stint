import { describe, expect, it } from 'vitest';
import { MAX_CATCH_UP_MS, TICK_MS, advanceClock, createTickClock } from '../../src/core/ticks';

/** Runs `frames` frames of `frameMs` each and returns the ticks and the largest carry seen. */
function run(frames: number, frameMs: number): { ticks: number; maxCarry: number } {
  let clock = createTickClock();
  let ticks = 0;
  let maxCarry = 0;
  for (let i = 0; i < frames; i++) {
    const result = advanceClock(clock, frameMs);
    clock = result.clock;
    ticks += result.ticks;
    maxCarry = Math.max(maxCarry, clock.carryMs);
  }
  return { ticks, maxCarry };
}

describe('tick clock', () => {
  it('advances a 5000 ms gap by at most 45 ticks', () => {
    expect(MAX_CATCH_UP_MS).toBe(750);
    expect(advanceClock(createTickClock(), 5000).ticks).toBeLessThanOrEqual(45);
  });

  it('gives 300 ± 1 ticks over 5 s at 60 and at 30 frames per second, without drift', () => {
    for (const [frames, frameMs] of [
      [300, 16.7],
      [150, 33.3],
    ] as const) {
      const { ticks, maxCarry } = run(frames, frameMs);
      expect(Math.abs(ticks - 300)).toBeLessThanOrEqual(1);
      expect(maxCarry).toBeLessThan(TICK_MS);
    }
  });

  it('gives no tick for a 0 ms frame', () => {
    expect(advanceClock(createTickClock(), 0).ticks).toBe(0);
  });
});
