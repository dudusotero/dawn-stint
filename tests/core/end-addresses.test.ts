/**
 * Spec 050 FR-008 and research R12: a quick address for each ending and each tip, re-pinned after
 * spec 049's rolling start, for Web QA and the agent guide (`specs/050-race-end-reason/quickstart.md`).
 * Each race runs the core as the page does with no key held, or with the script named: "park" holds
 * the right arrow (spec 048's keyboard ramp) for the first 120 ticks, which takes the car to the right
 * barrier, then the brake to the sunrise, so the car stands on the shoulder with no crash.
 */
import { describe, expect, it } from 'vitest';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { nextSteer } from '../../src/input/keyboard';
import { NO_CRASHES, countCrashes, endReason, endTip } from '../../src/ui/end-reason';
import { NONE } from './race-helpers';

const PARK_TICKS = 120;

interface Address {
  readonly seed: number;
  readonly day?: number;
  readonly nitro?: number;
  readonly park?: boolean;
}

/** The race from its first tick to its end (or `until`), with the last day's crash count beside it. */
function run({ seed, day, nitro, park }: Address, until = Infinity) {
  const path = createRoadPath(seed);
  let race: RaceState = createRace(seed, { path, ...(day !== undefined && { startDay: day }) });
  if (nitro !== undefined) race = { ...race, nitro: { ...race.nitro!, count: nitro } };
  const start = race.tick;
  let crashes = NO_CRASHES;
  let steer = 0;
  let pursuitStart: number | null = null;
  while (race.result === null && race.tick < until) {
    let command: InputCommand = NONE;
    if (park) {
      const parking = race.tick - start < PARK_TICKS;
      steer = parking ? nextSteer(steer, false, true) : 0;
      command = { steer, brake: !parking };
    }
    const before = race;
    race = stepRace(race, command, path);
    crashes = countCrashes(crashes, before, race);
    if (pursuitStart === null && race.police.pursuit !== null)
      pursuitStart = race.police.pursuit.start;
  }
  return { race, crashes, pursuitStart };
}

describe('the addresses of each ending (spec 050 FR-008)', () => {
  it('seed 450 with no key gets away clean: pursuit from 289, "You got away!" at 1189', () => {
    const { race, pursuitStart } = run({ seed: 450 }, 1189);
    expect(pursuitStart).toBe(289);
    expect(race.police.pursuit).toMatchObject({ start: 289, end: 1189 });
    expect(race.tick).toBe(1189);
    expect(race.result).toBeNull();
  });

  it('seed 55 with no key is busted by its pursuit at 999: the pursuit reason and tip', () => {
    const { race, crashes, pursuitStart } = run({ seed: 55 });
    expect(pursuitStart).toBe(288);
    expect(race.result).toMatchObject({ reason: 'busted', endTick: 999 });
    expect(endReason(race)).toEqual({ kind: 'pursuit' });
    expect(endTip(race, crashes)).toBe('pursuit');
  });

  it('?day=2 seed 5 with no key is busted by the officer at 12 999: the officer reason and the trap tip', () => {
    const { race, crashes } = run({ seed: 5, day: 2 });
    expect(race.result).toMatchObject({ reason: 'busted', endTick: 12999 });
    expect(race.police.officerHit).not.toBeNull();
    expect(endReason(race)).toEqual({ kind: 'officer' });
    expect(endTip(race, crashes)).toBe('trap');
  });

  it('seed 2 with no key misses day 1 by 38 at the sunrise with 17 crashes: the crash tip', () => {
    const { race, crashes } = run({ seed: 2 });
    expect(race.result).toMatchObject({ reason: 'sunrise', endTick: 10800 });
    expect(endReason(race)).toEqual({ kind: 'target', missing: 38, day: 1 });
    expect(crashes).toEqual({ day: 1, count: 17 });
    expect(endTip(race, crashes)).toBe('crashes');
  });

  it('seed 2 parked misses day 1 by 40 with no crash and its nitro kept: the nitro tip', () => {
    const { race, crashes } = run({ seed: 2, park: true });
    expect(race.result).toMatchObject({ reason: 'sunrise', endTick: 10800 });
    expect(endReason(race)).toEqual({ kind: 'target', missing: 40, day: 1 });
    expect(crashes.count).toBe(0);
    expect(race.nitro!.count).toBe(1);
    expect(endTip(race, crashes)).toBe('nitro');
  });

  it('seed 2 parked with ?nitro=0 has no nitro and no close pass: the close-pass tip', () => {
    const { race, crashes } = run({ seed: 2, park: true, nitro: 0 });
    expect(race.result).toMatchObject({ reason: 'sunrise', endTick: 10800 });
    expect(race.close!.passes).toBe(0);
    expect(endTip(race, crashes)).toBe('close');
  });
});
