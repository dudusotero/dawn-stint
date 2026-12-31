/** Spec 011 FR-007: the debug start on a later day. */
import { describe, expect, it } from 'vitest';
import { dayTarget } from '../../src/core/days';
import { TOP_SPEED } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace } from '../../src/core/race';
import { createRoadPath, headingAt } from '../../src/core/road-path';

describe('a race started on a later day', () => {
  it('starts at the pace’s place and tick, at top speed in the middle lane along the road', () => {
    for (const seed of [1, 7, 42]) {
      const path = createRoadPath(seed);
      const race = createRace(seed, { startDay: 5, path });
      expect(race.tick).toBe(4 * DAY_TICKS);
      expect(race.car.distance).toBe(4 * 7200);
      expect(race.car.speed).toBe(TOP_SPEED);
      expect(race.car.offset).toBe(0);
      expect(race.car.heading).toBe(headingAt(path, 4 * 7200));
      expect(race.day).toMatchObject({ number: 5, target: 120, left: 120, met: false });
    }
  });

  it('follows the road on its first ticks, also where the start is in a curve', () => {
    let curved = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const path = createRoadPath(seed);
      if (headingAt(path, 4 * 7200) !== 0) curved += 1;
      let race = createRace(seed, { startDay: 5, path, traffic: false });
      // Heading 0 in a 7° stretch would leave the lane by 0.08 m a tick; along the road, ~0.
      race = stepRace(race, { steer: 0, brake: false }, path);
      expect(Math.abs(race.car.offset)).toBeLessThan(0.01);
    }
    expect(curved).toBeGreaterThan(0);
  });

  it('makes `target` the start day’s target and shifts the table after it (spec 049 US3 scenario 3)', () => {
    const path = createRoadPath(3);
    const race = createRace(3, { startDay: 6, path, target: 100 });
    expect(race.day).toMatchObject({ number: 6, target: 100 });
    expect(dayTarget(7, race.day!.firstTarget)).toBe(115);
  });

  it('makes `target` the start day’s target, the days after following the table up to 150', () => {
    const path = createRoadPath(3);
    expect(createRace(3, { startDay: 6, path, target: 10 }).day).toMatchObject({
      number: 6,
      target: 10,
    });
    expect(createRace(3, { startDay: 20, path }).day?.target).toBe(150);
    expect(createRace(3, { target: 25 }).day).toMatchObject({ number: 1, target: 25 });
  });

  it('ends a day-6 start with no key held at the next sunrise with 5 days completed', () => {
    // Seed 2: seed 7's car meets a police car twice on day 6 and is busted (spec 026), and seed 4's
    // since spec 048's steering and shoulder.
    const path = createRoadPath(2);
    let race = createRace(2, { startDay: 6, path });
    for (let i = 0; i < DAY_TICKS; i++) race = stepRace(race, { steer: 0, brake: false }, path);
    expect(race.result).toMatchObject({ days: 5, endTick: 6 * DAY_TICKS });
  });
});
