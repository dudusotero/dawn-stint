/** Spec 039 FR-004, FR-006, plan D10, D11: the word's and the streak's timelines. */
import { describe, expect, it } from 'vitest';
import { createClose, type CloseState } from '../../src/core/close-passes';
import { createRace } from '../../src/core/race';
import {
  STREAK_TICKS,
  WORD_FADE_TICKS,
  WORD_TICKS,
  closeStreakLook,
  closeWordLook,
  createCloseStreakLook,
  createCloseWordLook,
} from '../../src/render/close-look';
import { trafficBetween } from '../../src/core/traffic';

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
    expect(word(close, 100)).toEqual({ shown: true, side: 'left', ticksLeft: 42, opacity: 1 });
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
  it('runs from the car’s rear corner to the passed vehicle’s nose, fading over 18 ticks', () => {
    const race = createRace(21);
    const plan = race.traffic!;
    const tick = 600;
    const vehicle = trafficBetween(plan, tick, 0, 10_000)[0]!;
    const car = { distance: vehicle.place + vehicle.length / 2 + 4, offset: vehicle.offset + 3 };
    const close = passed(tick, 'right', vehicle.id);
    const look = { ...closeStreakLook(createCloseStreakLook(), close, plan, car, tick, false) };
    expect(look.shown).toBe(true);
    expect(look.opacity).toBe(1);
    expect(look.toPlace).toBeCloseTo(vehicle.place + vehicle.length / 2, 9);
    expect(look.fromPlace).toBeLessThan(car.distance);
    expect(look.fromOffset).toBeLessThan(car.offset);
    expect(look.toOffset).toBeGreaterThan(vehicle.offset);
    const later = closeStreakLook(createCloseStreakLook(), close, plan, car, tick + 9, false);
    expect(later.opacity).toBeCloseTo(0.5, 9);
    expect(
      closeStreakLook(createCloseStreakLook(), close, plan, car, tick + STREAK_TICKS, false).shown,
    ).toBe(false);
    expect(closeStreakLook(createCloseStreakLook(), close, plan, car, tick, true).shown).toBe(
      false,
    );
  });
});
