import { describe, expect, it } from 'vitest';
import { COUNT_TICKS } from '../../src/core/count';
import { IDLE_OUT_TICKS, resumeIdle } from '../../src/core/idle';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import type { Status } from '../../src/net/protocol';
import { resumeOf, stepOnline, type Resume } from '../../src/net/resume';
import { NEUTRAL } from '../../src/net/session';
import { endFor, keep, type Entry } from '../../src/net/standings';

// Seed 45 with no key: a police car at 291, away clean at 1 191, never busted through tick 4 000
// (spec 049 moved it from seed 26, a police car at 928 and away clean at 1 828 in spec 047's R13,
// now busted at 3 684).
const SEED = 45;
const path = createRoadPath(SEED);
const start = (): RaceState => createRace(SEED, { path, idle: true });

/** The seat's last status before the network dropped (the review's reproduction). */
const LAST: Status = {
  tick: 2099,
  distance: 912.4,
  offset: 1.25,
  speed: 39.5,
  heading: 0,
  left: 41,
  crash: false,
  overtakes: 19,
  idle: 23,
  driven: true,
  markDay: 1,
  markDistance: 907.57,
};
/** Two players still racing: this page is player 2. */
const RACING: Entry[] = [
  { n: 1, nick: 'Ana', name: 'Ana', end: null },
  { n: 2, nick: 'Bia', name: 'Bia', end: null },
];
/** The room's tick at the reload's welcome. */
const ROOM_TICK = 2104;

function run(state: RaceState, until: number, resume: Resume | null, steer = 0): RaceState {
  let current = state;
  while (current.tick < until && current.result === null) {
    current = stepOnline(current, { ...NEUTRAL, steer }, path, resume);
  }
  return current;
}

describe('a page reloaded with no away state (spec 047 FR-004)', () => {
  it('would end stopped at 0 m inside a plain catch-up', () => {
    let race = start();
    while (race.tick < ROOM_TICK && race.result === null) race = stepRace(race, NEUTRAL, path);
    // The idle count stays 0 through the rolling start's count (spec 049 moved it from 1 800).
    expect(race.result).toMatchObject({ reason: 'stopped', endTick: COUNT_TICKS + IDLE_OUT_TICKS });
    expect(race.idle?.mark).toEqual({ day: 1, distance: 0 });
  });

  it('holds the last status idle count and mark through the catch-up', () => {
    const first = start();
    const resume = resumeOf(first, ROOM_TICK, LAST);
    expect(resume).toEqual({
      tick: ROOM_TICK,
      idle: { count: 23, ever: true, mark: { day: 1, distance: 907.57 } },
    });
    const caught = run(first, ROOM_TICK, resume);
    expect(caught.tick).toBe(ROOM_TICK);
    expect(caught.result).toBeNull();
    expect(caught.idle).toEqual(resume?.idle);
    // No end to report: the catch-up gives none.
    expect(endFor(RACING, 2, keep(null, caught))).toBeNull();
  });

  it('counts on from the status once caught up, out with the mark it had', () => {
    const first = start();
    const resume = resumeOf(first, ROOM_TICK, LAST);
    const ended = run(first, ROOM_TICK + IDLE_OUT_TICKS, resume);
    expect(ended.result).toMatchObject({
      reason: 'stopped',
      endTick: ROOM_TICK + IDLE_OUT_TICKS - LAST.idle,
    });
    expect(ended.idle?.mark.day).toBeGreaterThanOrEqual(1);
    const report = endFor(RACING, 2, keep(null, ended));
    expect(report?.kind).toBe('stopped');
    expect(report?.distance).toBeGreaterThanOrEqual(907.5);
  });

  it('never lets the rebuilt car take the mark below the one the room had', () => {
    const first = start();
    // A mark far past where a car with no input gets to.
    const far: Status = { ...LAST, markDistance: 2500 };
    const resume = resumeOf(first, ROOM_TICK, far);
    const driven = run(run(first, ROOM_TICK, resume), ROOM_TICK + 120, resume, 3);
    expect(driven.car.distance).toBeLessThan(2500);
    expect(driven.idle).toMatchObject({ count: 0, ever: true, mark: { day: 1, distance: 2500 } });
    const further = resumeOf(first, ROOM_TICK, { ...LAST, markDistance: 10 });
    const past = run(run(first, ROOM_TICK, further), ROOM_TICK + 120, further, 3);
    expect(past.idle?.mark.distance).toBe(past.car.distance);
  });

  it('with no status heard, catches up from the start idle state and counts from there', () => {
    const first = start();
    const resume = resumeOf(first, ROOM_TICK, null);
    expect(resume).toEqual({ tick: ROOM_TICK, idle: first.idle });
    const caught = run(first, ROOM_TICK, resume);
    expect(caught.result).toBeNull();
    expect(caught.idle).toEqual(first.idle);
  });

  it('starts no earlier than the status tick and keeps the count below the end', () => {
    const first = start();
    expect(resumeOf(first, 2000, LAST)?.tick).toBe(LAST.tick);
    expect(resumeIdle(IDLE_OUT_TICKS, true, { day: 1, distance: 5 }).count).toBe(
      IDLE_OUT_TICKS - 1,
    );
    expect(resumeIdle(0, false, { day: 1, distance: 0 }).ever).toBe(false);
    expect(resumeOf(createRace(SEED, { path }), ROOM_TICK, LAST)).toBeNull();
  });
});
