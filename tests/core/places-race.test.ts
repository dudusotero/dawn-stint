/**
 * Spec 042 SC-002 and acceptance scenario US1-3: the places change nothing in the race. A race of
 * seed 9 from day 2's sunrise, driven by a fixed script through traffic, a radar and canisters over
 * two race days, ends with a `RaceState` deep-equal to the one `main` gave before this feature
 * (`fixtures/places-race-main.json`, captured on `main` at `ba6023e`, re-recorded by spec 048, whose
 * steering and shoulder change the race; the script divides by `turnRate`). `WRITE_PLACES_FIXTURE=1`
 * rewrites the fixture (only ever on `main`'s rules, or a change of the car's rules).
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STEER_MAX, turnRate } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { curvatureAt, createRoadPath, headingAt, type RoadPath } from '../../src/core/road-path';
import { ROAD_LAYOUT, laneCentre } from '../../src/core/road';
import { trafficBetween } from '../../src/core/traffic';
import { isAwayState } from '../../src/net/protocol';
import fixture from './fixtures/places-race-main.json';

const SEED = 9;
const TICKS = 2 * DAY_TICKS;

/**
 * The script: the road-following driver of `autopilot.ts`, aiming at the lane whose next vehicle
 * ahead is farthest (so it overtakes), braking when one is close in its own lane, and pressing the
 * nitro every 20 s.
 */
function commandAt(race: RaceState, path: RoadPath): InputCommand {
  const { car } = race;
  const ahead = trafficBetween(race.traffic!, race.tick, car.distance + 3, car.distance + 90);
  let best = 1;
  let room = -1;
  for (const lane of [1, 0, 2] as const) {
    const centre = laneCentre(ROAD_LAYOUT, lane);
    const next = ahead
      .filter((v) => Math.abs(v.offset - centre) < 2.5)
      .reduce((gap, v) => Math.min(gap, v.place - car.distance), 200);
    if (next > room + 10) {
      room = next;
      best = lane;
    }
  }
  const target = laneCentre(ROAD_LAYOUT, best);
  const angle = car.heading - headingAt(path, car.distance);
  const aim = Math.min(0.07, Math.max(-0.07, -0.06 * (car.offset - target)));
  const rate = car.speed * curvatureAt(path, car.distance) + 3 * (aim - angle);
  const steer = car.speed === 0 ? 0 : Math.round((-rate / turnRate(car.speed)) * STEER_MAX);
  const clamped = Math.min(STEER_MAX, Math.max(-STEER_MAX, steer));
  const close = ahead.some(
    (v) => Math.abs(v.offset - car.offset) < 2.2 && v.place - car.distance < 12,
  );
  const command: InputCommand = { steer: clamped === 0 ? 0 : clamped, brake: close };
  return race.tick % 1200 === 600 ? { ...command, nitro: true } : command;
}

/** The race from day 2's sunrise (day 2's target 1), and its state at each quarter day (day 2's target 1, day 3's 21 since spec 049; still racing on day 4 at tick 32 400; busted on day 3 at tick 22 255 before spec 048). */
function drive(): { checkpoints: RaceState[]; race: RaceState } {
  const path = createRoadPath(SEED);
  let race = createRace(SEED, { startDay: 2, path, target: 1 });
  const checkpoints: RaceState[] = [];
  for (let i = 1; i <= TICKS && race.result === null; i++) {
    race = stepRace(race, commandAt(race, path), path);
    if (i % (DAY_TICKS / 4) === 0) checkpoints.push(JSON.parse(JSON.stringify(race)) as RaceState);
  }
  return { checkpoints, race: JSON.parse(JSON.stringify(race)) as RaceState };
}

/** The run without spec 052's chain fields in `close`, which `main` before spec 052 did not have. */
function withoutChain(value: { checkpoints: RaceState[]; race: RaceState }): unknown {
  return JSON.parse(JSON.stringify(value), (key, entry: unknown) => {
    if (key === 'close' && entry !== null && typeof entry === 'object') {
      const { chain: _chain, ended: _ended, ...rest } = entry as Record<string, unknown>;
      return rest;
    }
    return entry;
  });
}

describe('the places leave the race unchanged (spec 042 SC-002)', () => {
  const run = drive();
  const { race, checkpoints } = run;

  it('ends deep-equal to main before the feature, at every quarter day too', () => {
    if (process.env.WRITE_PLACES_FIXTURE === '1') {
      writeFileSync(
        new URL('./fixtures/places-race-main.json', import.meta.url),
        `${JSON.stringify(run)}\n`,
      );
    }
    // The close-pass chain (spec 052) came after the fixture: it is compared without it.
    expect(withoutChain(run)).toEqual(withoutChain(fixture as typeof run));
  });

  it('drove through traffic, a radar and canisters', () => {
    expect(race.overtakes.count).toBeGreaterThan(20);
    expect(race.day!.number).toBeGreaterThan(2);
    expect(race.police?.lastPass).not.toBeNull();
    expect(race.nitro?.lastTaken).not.toBeNull();
  });

  it('is still accepted as an away state with the same keys', () => {
    const mid = checkpoints[2]!;
    expect(mid.result).toBeNull();
    expect(isAwayState(mid)).toBe(true);
    expect(Object.keys(race).sort()).toEqual(Object.keys(fixture.race).sort());
  });
});
