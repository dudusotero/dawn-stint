/** Spec 039 FR-005, SC-001: a close pass swells the wind, heard over the engine at top speed. */
import { describe, expect, it } from 'vitest';
import { SWELL_LEVEL, SWELL_TICKS, raceMix, raceEvents, swellOf } from '../../src/audio/race-mix';
import { createClose } from '../../src/core/close-passes';
import type { RaceState } from '../../src/core/race';
import { dB, raceAt, record, rms } from './recording';

const PASS_TICK = 120;

/** At top speed, with a close pass on `PASS_TICK` when `pass` is true. */
function stateAt(k: number, pass: boolean): RaceState {
  const close = createClose();
  return {
    ...raceAt(k, 40),
    close:
      pass && k >= PASS_TICK
        ? {
            ...close,
            passes: 1,
            last: { tick: PASS_TICK, vehicleId: 7, side: 'right', lit: 1 },
          }
        : close,
  };
}

function peak(x: Float32Array): number {
  let most = 0;
  for (const v of x) most = Math.max(most, Math.abs(v));
  return most;
}

describe('the swell (FR-005)', () => {
  it('adds 0.5 on the pass tick, falling evenly to 0 over 18 ticks', () => {
    expect(SWELL_LEVEL).toBe(0.5);
    expect(SWELL_TICKS).toBe(18);
    expect(swellOf(stateAt(PASS_TICK - 1, true))).toBe(0);
    expect(swellOf(stateAt(PASS_TICK, true))).toBe(0.5);
    expect(swellOf(stateAt(PASS_TICK + 9, true))).toBeCloseTo(0.25, 9);
    expect(swellOf(stateAt(PASS_TICK + SWELL_TICKS, true))).toBe(0);
    const base = raceMix(stateAt(PASS_TICK, false), 0).wind;
    expect(raceMix(stateAt(PASS_TICK, true), 0).wind).toBeCloseTo(base + 0.5, 9);
  });

  it('is silent while watching and on an ended race', () => {
    const state = stateAt(PASS_TICK, true);
    expect(raceMix(state, 0, true).swell).toBe(0);
    const ended = {
      ...state,
      result: {
        days: 0,
        distance: 1,
        overtakes: 0,
        endTick: PASS_TICK,
        reason: 'sunrise' as const,
      },
    };
    expect(raceMix(ended, 0).swell).toBe(0);
  });

  it('reports a close pass, and a fifth that added a nitro, as events', () => {
    const before = stateAt(PASS_TICK - 1, true);
    const after = stateAt(PASS_TICK, true);
    expect(raceEvents(before, after)).toMatchObject({ closePass: true, closeNitro: false });
    const fifth = { ...after, close: { ...after.close!, nitros: 1 } };
    expect(raceEvents(before, fifth)).toMatchObject({ closePass: true, closeNitro: true });
  });
});

describe('the swell as heard (SC-001)', () => {
  it('makes the race at top speed at least 1.5 dB louder over its first 9 ticks, with no clipping', () => {
    const ticks = PASS_TICK + 60;
    const plain = record(Array.from({ length: ticks }, (_, k) => stateAt(k, false))).all;
    const swelled = record(Array.from({ length: ticks }, (_, k) => stateAt(k, true))).all;
    // The pass tick's levels are written on its frame; the 9 ticks after it.
    const from = (PASS_TICK + 1) / 60;
    const to = (PASS_TICK + 10) / 60;
    const rise = dB(rms(swelled, from, to) / rms(plain, from, to));
    expect(rise).toBeGreaterThanOrEqual(1.5);
    expect(peak(swelled)).toBeLessThan(1);
  });
});
