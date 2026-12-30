/**
 * Spec 041 SC-002: "Head start" and "On a roll", read at the sunrise tick from the race's states.
 */
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  HEAD_START_NEEDED,
  ROLL_NEEDED,
  trackRace,
  trackTick,
  type AchievementId,
  type Tracking,
} from '../../src/core/achievements';
import { DAY_TICKS } from '../../src/core/day-clock';
import { startDay } from '../../src/core/days';
import { createRace, type RaceState } from '../../src/core/race';
import { ACHIEVEMENT_TEXT } from '../../src/ui/text';

const base = createRace(1, { target: 1, weather: false });

/** The state at `tick` on day `number`, met (with a surplus) or just started with `carried`. */
function at(tick: number, number: number, extra: { met?: boolean; carried?: number }): RaceState {
  const day = startDay(number, 1);
  return {
    ...base,
    tick,
    day: extra.met
      ? { ...day, left: 0, met: true, surplus: extra.carried ?? 0 }
      : { ...day, carried: extra.carried ?? 0 },
  };
}

/** The tracking and what was earned over sunrises carrying `carries` in turn, from day 1's end. */
function sunrises(carries: readonly number[]): { earned: AchievementId[][]; tracking: Tracking } {
  let tracking = trackRace(at(DAY_TICKS - 1, 1, {}));
  const earned: AchievementId[][] = [];
  carries.forEach((carried, i) => {
    const sunrise = (i + 1) * DAY_TICKS;
    const before = at(sunrise - 1, i + 1, { met: true, carried });
    const after = at(sunrise, i + 2, { carried });
    const step = trackTick(tracking, before, after);
    tracking = step.tracking;
    earned.push([...step.earned]);
  });
  return { earned, tracking };
}

describe('Head start (FR-006)', () => {
  it(`is earned on the sunrise tick of a day carrying ${HEAD_START_NEEDED}, not 19`, () => {
    expect(sunrises([HEAD_START_NEEDED]).earned[0]).toContain('headStart');
    expect(sunrises([HEAD_START_NEEDED - 1]).earned[0]).not.toContain('headStart');
  });
});

describe('On a roll (FR-006)', () => {
  it('is earned at the third sunrise in a row that carries, not at the second', () => {
    const { earned, tracking } = sunrises([1, 2, 1]);
    expect(earned[1]).not.toContain('onARoll');
    expect(earned[2]).toContain('onARoll');
    expect(tracking.roll).toBe(ROLL_NEEDED);
  });

  it('is not earned when the third carries 0, and the run starts again', () => {
    const { earned, tracking } = sunrises([1, 1, 0, 1, 1]);
    expect(earned.flat()).not.toContain('onARoll');
    expect(tracking.roll).toBe(2);
    expect(sunrises([1, 1, 0, 1, 1, 1]).earned[5]).toContain('onARoll');
  });
});

describe('the list (SC-002)', () => {
  it('has spec 041’s two after nervesOfSteel, named in both languages', () => {
    expect(ACHIEVEMENTS).toHaveLength(29);
    expect(ACHIEVEMENTS.slice(23, 25)).toEqual(['headStart', 'onARoll']);
    expect(ACHIEVEMENT_TEXT.en.headStart.name).toBe('Head start');
    expect(ACHIEVEMENT_TEXT.pt.onARoll.name).toBe('No embalo');
  });
});
