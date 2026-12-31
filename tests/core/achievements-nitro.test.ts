/**
 * The nitro's four achievements (spec 033 FR-006, SC-003, US2 scenarios 1 to 4): each earned on
 * exactly the tick its condition is met, on pinned seeds and press scripts.
 */
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  trackRace,
  trackTick,
  type AchievementId,
} from '../../src/core/achievements';
import { autopilotCommand } from '../../src/core/autopilot';
import { speedShown } from '../../src/core/police';
import {
  createRace,
  stepRace,
  type InputCommand,
  type RaceOptions,
  type RaceState,
} from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';

const NONE: InputCommand = { steer: 0, brake: false };

interface Earned {
  readonly id: AchievementId;
  readonly tick: number;
  readonly race: RaceState;
}

/** Drives `seed` to `until` with no key (or the autopilot), pressing the nitro on `presses`. */
function earnedIn(
  seed: number,
  options: RaceOptions & { auto?: boolean },
  until: number,
  presses: readonly number[],
): Earned[] {
  const path = createRoadPath(seed);
  let race = createRace(seed, { ...options, path });
  let tracking = trackRace(race);
  const earned: Earned[] = [];
  while (race.tick < until && race.result === null) {
    const base = options.auto ? autopilotCommand(race.car, path) : NONE;
    const next = stepRace(race, { ...base, nitro: presses.includes(race.tick + 1) }, path);
    const step = trackTick(tracking, race, next);
    tracking = step.tracking;
    for (const id of step.earned) earned.push({ id, tick: next.tick, race: next });
    race = next;
  }
  return earned;
}

const first = (list: readonly Earned[], id: AchievementId): Earned | undefined =>
  list.find((e) => e.id === id);

describe('the list (SC-003)', () => {
  it('has twenty-seven identifiers: the fifteen, the nitro’s four, goodDeal, spec 039’s three, spec 041’s two, spec 042’s two', () => {
    expect(ACHIEVEMENTS).toHaveLength(30);
    expect(ACHIEVEMENTS.slice(20, 23)).toEqual(['paintSaver', 'weavingThrough', 'nervesOfSteel']);
    expect(ACHIEVEMENTS.slice(15, 20)).toEqual([
      'fullSend',
      'pureEngine',
      'turboGetaway',
      'sayCheese',
      'goodDeal',
    ]);
    expect(ACHIEVEMENTS.slice(0, 3)).toEqual(['day1', 'days5', 'days10']);
    expect(ACHIEVEMENTS[14]).toBe('signalReader');
  });
});

describe('US2: the nitro with the police, the traps and the achievements', () => {
  it('scenario 1: a trap passed on nitro at 269 km/h is fined and earns Say cheese on that tick', () => {
    // Seed 67 from day 2, pressed at 15 839 (seed 9 pressed at 15 070 and fined at 15 121 before
    // spec 048, whose car now crashes before that trap).
    const earned = earnedIn(67, { startDay: 2 }, 16_000, [15_839]);
    const cheese = first(earned, 'sayCheese');
    expect(cheese?.tick).toBe(15_905);
    const police = cheese!.race.police;
    expect(police.lastFine).toMatchObject({ tick: 15_905, shown: 269, added: 2 });
    expect(speedShown(cheese!.race.car.speed)).toBe(269);
    // Without the nitro the same trap is passed under 250: fined, no Say cheese.
    expect(first(earnedIn(67, { startDay: 2 }, 16_000, []), 'sayCheese')).toBeUndefined();
  });

  it('scenario 2: a nitro used in a pursuit that ends clean earns Turbo getaway with Clean getaway', () => {
    // Seed 99's pursuit from 344 (spec 049 moved it from seed 184's from 448, ended at 1 348; seed
    // 55's from 445 before spec 048, now busted).
    const earned = earnedIn(99, {}, 1_300, [399]);
    expect(first(earned, 'turboGetaway')?.tick).toBe(1_244);
    expect(first(earned, 'cleanGetaway')?.tick).toBe(1_244);
    // The same pursuit with no nitro: Clean getaway only.
    const plain = earnedIn(99, {}, 1_300, []);
    expect(first(plain, 'cleanGetaway')?.tick).toBe(1_244);
    expect(first(plain, 'turboGetaway')).toBeUndefined();
  });

  it('scenario 3: the fifth overtake of one nitro earns Full send on its tick', () => {
    const press = 43_920;
    const earned = earnedIn(44, { startDay: 5, auto: true }, press + 400, [press]);
    const send = first(earned, 'fullSend');
    expect(send?.tick).toBe(44_179); // 44 186 before spec 048
    // Still inside the window: after its 3 s, above 200 km/h shown.
    expect(send!.race.nitro!.start).toBe(press);
    expect(speedShown(send!.race.car.speed)).toBeGreaterThan(200);
    expect(
      first(earnedIn(44, { startDay: 5, auto: true }, press + 400, []), 'fullSend'),
    ).toBeUndefined();
  });

  it('scenario 4: a day’s target met with no nitro used that day earns Pure engine on that tick', () => {
    const earned = earnedIn(2, { target: 1 }, 600, []);
    expect(first(earned, 'pureEngine')?.tick).toBe(320); // 510 before spec 049, 526 before spec 048
    expect(first(earned, 'beforeSunset')?.tick).toBe(320);
    // A nitro used before the target is met that day gives it up (pressed after spec 049's count).
    expect(first(earnedIn(2, { target: 1 }, 600, [200]), 'pureEngine')).toBeUndefined();
  });
});
