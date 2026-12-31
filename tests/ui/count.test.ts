/** Spec 049 FR-002 and acceptance scenario US1-1: the count and the goal on screen, by the drawn tick. */
import { describe, expect, it } from 'vitest';
import { countLook, goalLook, goalText, markText } from '../../src/ui/count';

describe('the count on screen (spec 049 FR-002)', () => {
  it('shows 3 on ticks 0 to 59, 2 on 60 to 119, 1 on 120 to 179, Go! on 180 to 239, then nothing', () => {
    const marks = [0, 59, 60, 119, 120, 179, 180, 239, 240, 5000].map(
      (tick) => countLook(tick, false).mark,
    );
    expect(marks).toEqual(['3', '3', '2', '2', '1', '1', 'go', 'go', null, null]);
    expect(countLook(0, false).ticksLeft).toBe(240);
    expect(countLook(300, false).ticksLeft).toBe(0);
  });

  it('fades each mark in over its first 9 ticks and out over its last 9', () => {
    for (const start of [0, 60, 120, 180]) {
      expect(countLook(start, false).opacity).toBe(0);
      expect(countLook(start + 4.5, false).opacity).toBeCloseTo(0.5);
      expect(countLook(start + 9, false).opacity).toBe(1);
      expect(countLook(start + 30, false).opacity).toBe(1);
      expect(countLook(start + 51, false).opacity).toBe(1);
      expect(countLook(start + 55.5, false).opacity).toBeCloseTo(0.5);
    }
  });

  it('shows each mark at once with Reduce effects', () => {
    for (const tick of [0, 59, 60, 180, 239]) expect(countLook(tick, true).opacity).toBe(1);
    expect(countLook(240, true).mark).toBeNull();
  });

  it('reads Go! / Já! and the numerals in both languages', () => {
    expect(markText('go', 'en')).toBe('Go!');
    expect(markText('go', 'pt')).toBe('Já!');
    expect(markText('3', 'pt')).toBe('3');
  });
});

describe('the goal on screen (spec 049 FR-002)', () => {
  it('shows on ticks 0 to 179, shrinks over 180 to 209, gone from 210', () => {
    expect(goalLook(0, false)).toEqual({ phase: 'shown', share: 0 });
    expect(goalLook(179, false)).toEqual({ phase: 'shown', share: 0 });
    expect(goalLook(180, false)).toEqual({ phase: 'shrinking', share: 0 });
    expect(goalLook(209, false)).toEqual({ phase: 'shrinking', share: 29 / 30 });
    expect(goalLook(210, false).phase).toBe('gone');
  });

  it('goes at once at tick 180 with Reduce effects', () => {
    expect(goalLook(179, true).phase).toBe('shown');
    expect(goalLook(180, true).phase).toBe('gone');
  });

  it('reads the race’s day and target', () => {
    expect(goalText(1, 40, 'en')).toBe('Day 1: overtake 40');
    expect(goalText(1, 40, 'pt')).toBe('Dia 1: ultrapasse 40');
  });
});
