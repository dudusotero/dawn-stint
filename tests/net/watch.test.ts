import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { followNext, followed, watchKey, watchRace } from '../../src/net/watch';

describe('whom an eliminated player follows (spec 014 FR-003)', () => {
  it('follows the leader first (US1-3), and whoever is followed while they race', () => {
    expect(followed([3, 1, 2], null)).toBe(3);
    expect(followed([1, 3, 2], 3)).toBe(3);
    expect(followed([], 3)).toBeNull();
  });

  it('goes to the next and the previous in the scoreboard order, around its ends (US1-4)', () => {
    const racing = [3, 1, 2];
    expect(followNext(racing, 3, 1)).toBe(1);
    expect(followNext(racing, 2, 1)).toBe(3);
    expect(followNext(racing, 3, -1)).toBe(2);
    expect(followNext([3], 3, 1)).toBe(3);
  });

  it('changes to the leader when the followed player goes out (US1-4)', () => {
    expect(followed([1, 2], 3)).toBe(1);
    expect(followNext([1, 2], 3, 1)).toBe(1);
  });

  it('switches with the arrows or A and D; Esc and P are the menu’s (spec 023 FR-005)', () => {
    const keys = ['ArrowRight', 'KeyD', 'ArrowLeft', 'KeyA', 'Escape', 'KeyP', 'Enter'];
    expect(keys.map(watchKey)).toEqual(['next', 'next', 'previous', 'previous', null, null, null]);
  });
});

describe('the watched race (spec 014 FR-003)', () => {
  const car = { place: { distance: 900, offset: 1.5, heading: 0.1 }, speed: 33, left: 4 };

  it('is the room’s race at the tick with the followed car in it', () => {
    const base = createRace(7, { target: 12 });
    const state = watchRace(base, DAY_TICKS + 5, car);
    expect(state.car).toMatchObject({ distance: 900, offset: 1.5, heading: 0.1, speed: 33 });
    expect(state.tick).toBe(DAY_TICKS + 5);
    // Day 2's target is 60 + (12 − 40) (spec 049's table; 27 before it).
    expect(state.day).toMatchObject({ number: 2, target: 32, left: 4, met: false });
    expect([state.traffic, state.weather, state.result]).toEqual([
      base.traffic,
      base.weather,
      null,
    ]);
    expect(watchRace(base, 60, { ...car, left: 0 }).day).toMatchObject({ number: 1, met: true });
  });

  it('counts the days and the targets from the host’s ?day', () => {
    const base = createRace(7, { target: 3, startDay: 6, path: createRoadPath(7) });
    expect(watchRace(base, 5 * DAY_TICKS + 1, car).day).toMatchObject({ number: 6, target: 3 });
    expect(watchRace(base, 6 * DAY_TICKS, car).day).toMatchObject({ number: 7, target: 18 });
  });
});
