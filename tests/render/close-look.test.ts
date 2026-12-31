/** Spec 039 FR-004, FR-006, plan D10, D11: the word's and the streak's timelines. */
import { describe, expect, it } from 'vitest';
import { createClose, type CloseState } from '../../src/core/close-passes';
import {
  STREAK_TICKS,
  WORD_FADE_TICKS,
  WORD_TICKS,
  closeStreakLook,
  closeWordLook,
  createCloseStreakLook,
  createCloseWordLook,
} from '../../src/render/close-look';

const passed = (tick: number, side: 'left' | 'right' = 'right', vehicleId = 3): CloseState => ({
  ...createClose(),
  passes: 1,
  last: { tick, vehicleId, side, lit: 1 },
});

const word = (close: CloseState | null, tick: number, reduced = false, ended = false) => ({
  ...closeWordLook(createCloseWordLook(), close, tick, reduced, ended),
});

describe('the word (FR-004)', () => {
  it('shows whole for 42 race ticks on the passed side, fading over its last 18', () => {
    const close = passed(100, 'left');
    expect(word(close, 99).shown).toBe(false);
    expect(word(close, 100)).toEqual({
      shown: true,
      chain: 1,
      px: 20,
      side: 'left',
      ticksLeft: 42,
      opacity: 1,
    });
    expect(word(close, 100 + WORD_TICKS - WORD_FADE_TICKS).opacity).toBe(1);
    expect(word(close, 100 + WORD_TICKS - 9).opacity).toBeCloseTo(0.5, 9);
    expect(word(close, 100 + WORD_TICKS).shown).toBe(false);
  });

  it('restarts on a new close pass, on the new vehicle’s side', () => {
    expect(word(passed(130, 'right'), 135)).toMatchObject({ side: 'right', ticksLeft: 37 });
  });

  it('is gone at once on an ended race, and does not fade with Reduce effects', () => {
    expect(word(passed(100), 110, false, true).shown).toBe(false);
    expect(word(passed(100), 100 + WORD_TICKS - 1, true).opacity).toBe(1);
  });
});

describe('the streak (FR-004)', () => {
  const car = { distance: 500, offset: 1.5 };
  const streak = (close: CloseState | null, tick: number, ended = false) => ({
    ...closeStreakLook(createCloseStreakLook(), close, car, tick, ended),
  });

  it('runs beside the car on the passed side, whatever the passed vehicle does, for 18 ticks', () => {
    const left = streak(passed(600, 'left'), 600);
    expect(left).toMatchObject({ shown: true, opacity: 1, since: 0, place: 500, toward: 1 });
    expect(left.edge).toBeGreaterThan(car.offset);
    const right = streak(passed(600, 'right'), 609);
    expect(right).toMatchObject({ shown: true, since: 9, toward: -1 });
    expect(right.opacity).toBeCloseTo(0.5, 9);
    expect(right.edge - car.offset).toBeCloseTo(car.offset - left.edge, 9);
    expect(streak(passed(600), 600 + STREAK_TICKS).shown).toBe(false);
  });

  it('is gone before the pass, with none, and at once on an ended race', () => {
    expect(streak(passed(600), 599).shown).toBe(false);
    expect(streak(null, 600).shown).toBe(false);
    expect(streak(passed(600), 600, true)).toMatchObject({ shown: false, opacity: 0, since: 0 });
  });
});
