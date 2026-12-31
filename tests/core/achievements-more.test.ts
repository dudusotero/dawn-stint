/** Spec 027 SC-001 and the acceptance scenarios: the four new achievements on the exact tick of their rules. */
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  trackRace,
  trackTick,
  type AchievementId,
  type Tracking,
} from '../../src/core/achievements';
import { DAY_TICKS } from '../../src/core/day-clock';
import { speedShown, trapOf } from '../../src/core/police';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { vehicleRole, type VehicleRole } from '../../src/core/roles';
import { trafficBetween, trafficPlan, type Vehicle } from '../../src/core/traffic';
import { NONE } from './race-helpers';

type Earned = [tick: number, id: AchievementId][];

/** A seeded race with no key held, from `?day` and `?target` as the debug page starts it. */
function noKey(
  seed: number,
  until: number,
  options: { startDay?: number; target?: number } = {},
): { race: RaceState; earned: Earned; log: { tick: number; tracking: Tracking }[] } {
  const path = createRoadPath(seed);
  let race = createRace(seed, { ...options, path });
  let tracking = trackRace(race);
  const earned: Earned = [];
  const log: { tick: number; tracking: Tracking }[] = [];
  while (race.tick < until && race.result === null) {
    const next = stepRace(race, NONE, path);
    const step = trackTick(tracking, race, next);
    for (const id of step.earned) earned.push([next.tick, id]);
    if (step.tracking !== tracking) log.push({ tick: next.tick, tracking: step.tracking });
    tracking = step.tracking;
    race = next;
  }
  return { race, earned, log };
}

const only = (earned: Earned, id: AchievementId) =>
  earned.filter((e) => e[1] === id).map((e) => e[0]);

/** Each change of one progress field, with its tick. */
function changes<K extends keyof Tracking>(
  log: { tick: number; tracking: Tracking }[],
  key: K,
  start: Tracking[K],
): [number, Tracking[K]][] {
  const out: [number, Tracking[K]][] = [];
  let last = start;
  for (const { tick, tracking } of log)
    if (JSON.stringify(tracking[key]) !== JSON.stringify(last))
      out.push([tick, (last = tracking[key])]);
  return out;
}

describe('the list keeps the eleven first (FR-005)', () => {
  it('adds the four after them, in FR-001 order', () => {
    expect(ACHIEVEMENTS.slice(0, 11)).toEqual([
      'day1',
      'days5',
      'days10',
      'cleanDay',
      'snow',
      'fog',
      'overtakes100',
      'beforeSunset',
      'lastSeconds',
      'onlineFinish',
      'onlineWin',
    ]);
    expect(ACHIEVEMENTS.slice(11, 15)).toEqual([
      'cleanGetaway',
      'byTheBook',
      'emergencyConvoy',
      'signalReader',
    ]);
  });
});

/** A race on day 2 of seed 1, its car alone on tick `tick`; `changes` edit its state. */
function quiet(tick: number, changes: Partial<RaceState> = {}) {
  const path = createRoadPath(1);
  const race = createRace(1, { traffic: false, startDay: 2, path });
  return { path, race: { ...race, tick, ...changes } };
}

describe('clean getaway (acceptance scenarios 1, 2)', () => {
  // Spec 048 moved the seeds: seed 55's pursuit (445 to 1345) ended busted at 1287, seed 26 no
  // longer met a police car and seed 121 got away clean (1878 to 2778). Spec 049's rolling start
  // moved them again: seed 184 is busted at 784 and seed 10 meets no police car on day 1.
  it('seed 99: a pursuit from 344 earns it at 1244, the race still on (SC-003; spec 049 moved it from seed 184 at 1348, seed 55 at 1345 before spec 048)', () => {
    const { race, earned } = noKey(99, 1300);
    expect(race.police.pursuit).toMatchObject({ start: 344, end: 1244 });
    expect(only(earned, 'cleanGetaway')).toEqual([1244]);
  });

  it('seed 450: a pursuit from 289 earns it at 1189 (spec 028 SC-001; spec 049 moved it from seed 10 at 2135, seed 26 at 1828 before spec 048)', () => {
    const { race, earned } = noKey(450, 1250);
    expect(race.result).toBeNull();
    expect(race.police.pursuit).toMatchObject({ start: 289, end: 1189 });
    expect(only(earned, 'cleanGetaway')).toEqual([1189]);
  });

  it('seed 55: busted at 999 in its pursuit from 288, not earned (spec 049 moved it from 1287 from 445, seed 121 at 1438 before spec 048)', () => {
    const { race, earned } = noKey(55, 2200);
    expect([race.tick, race.result?.reason]).toEqual([999, 'busted']);
    expect(only(earned, 'cleanGetaway')).toEqual([]);
  });

  it('a pursuit ending on a sunrise: earned when the day is met, not when the race ends there', () => {
    const sunrise = 2 * DAY_TICKS;
    for (const met of [true, false]) {
      const { race: base, path } = quiet(sunrise - 1);
      const pursuit = { vehicleId: 2, start: sunrise - 900, end: sunrise };
      const day = { ...base.day!, left: met ? 0 : 5, met };
      const race = { ...base, day, police: { ...base.police, pursuit } };
      const after = stepRace(race, NONE, path);
      expect(after.result === null).toBe(met);
      expect(trackTick(trackRace(race), race, after).earned.includes('cleanGetaway')).toBe(met);
    }
  });

  it('a race that ends at a sunrise before the pursuit ends never earns it', () => {
    const sunrise = 2 * DAY_TICKS;
    const { race: base, path } = quiet(sunrise - 1);
    const pursuit = { vehicleId: 2, start: sunrise - 100, end: sunrise + 800 };
    let race: RaceState = {
      ...base,
      day: { ...base.day!, left: 5 },
      police: { ...base.police, pursuit },
    };
    let tracking = trackRace(race);
    for (let i = 0; i < 1000; i++) {
      const next = stepRace(race, NONE, path);
      const step = trackTick(tracking, race, next);
      expect(step.earned).toEqual([]);
      [race, tracking] = [next, step.tracking];
    }
    expect([race.tick, race.result?.reason]).toEqual([sunrise, 'sunrise']);
  });
});

describe('by the book (acceptance scenario 3)', () => {
  const seed = 1;
  const plan = trafficPlan(seed);
  const base = createRace(seed, { startDay: 2, path: createRoadPath(seed) });

  /**
   * The car's centre passes road day `roadDay`'s trap on one tick, the speedometer showing `shown`
   * on the line and `top` at most over its stretch (spec 036), as `stepRace` records it.
   */
  function pass(tracking: Tracking, roadDay: number, shown: number, met = false, top = shown) {
    const trap = trapOf(seed, roadDay)!;
    const day = { ...base.day!, met, left: met ? 0 : 10 };
    const before: RaceState = {
      ...base,
      traffic: plan,
      day,
      car: { ...base.car, distance: trap.place - 0.5 },
    };
    const speed = shown / 5;
    expect(speedShown(speed)).toBe(shown);
    const tick = before.tick + 1;
    const after: RaceState = {
      ...before,
      tick,
      car: { ...before.car, distance: trap.place + 0.5, speed },
      police: { ...before.police, lastPass: { tick, roadDay, shown, top, reward: 0 } },
    };
    return trackTick(tracking, before, after);
  }

  it('the 5th trap at 120 or less earns it; 121, a fined trap and a met day add nothing and reset nothing (SC-001)', () => {
    let tracking = trackRace(base);
    const steps: [roadDay: number, shown: number, met: boolean, traps: number, earned: boolean][] =
      [
        [2, 120, false, 1, false],
        [3, 121, false, 1, false],
        [4, 73, false, 2, false],
        [5, 200, true, 2, false],
        [6, 110, true, 3, false],
        [7, 120, false, 4, false],
        [8, 121, true, 4, false],
        [9, 120, false, 5, true],
        [10, 90, false, 6, false],
      ];
    for (const [roadDay, shown, met, traps, earned] of steps) {
      const step = pass(tracking, roadDay, shown, met);
      expect([roadDay, step.tracking.traps, step.earned.includes('byTheBook')]).toEqual([
        roadDay,
        traps,
        earned,
      ]);
      tracking = step.tracking;
    }
  });

  it('a stretch over only before its line, passed at 120 or less, counts nothing (spec 036 US3-3)', () => {
    const step = pass(trackRace(base), 2, 102, false, 164);
    expect(step.tracking.traps).toBe(0);
  });

  // Spec 031: seed 5 now meets its trap's officer first (busted at 13 040). Spec 036: seed 25 enters
  // its stretch at top speed and crashes inside it, so its stretch is over and the line fines (seed 16
  // at 19 042, 81 on the line, before spec 048 moved its crash).
  it('seed 25 from day 2 is fined at 20 718 at 92 km/h on the line, top 200, and counts nothing (SC-004, spec 036)', () => {
    const { race, log } = noKey(25, 20_800, { startDay: 2 });
    expect(race.police.lastPass).toEqual({
      tick: 20_718,
      roadDay: 2,
      shown: 92,
      top: 200,
      reward: 0,
    });
    expect(changes(log, 'traps', 0)).toEqual([]);
    expect(race.police.fines).toBe(1);
    expect(race.police.lastFine?.shown).toBe(200);
  });

  it('seed 9 from day 2 is fined at 14 926 at 153 km/h and counts nothing (SC-004; 15 130 at 200 before spec 048)', () => {
    const { race, log } = noKey(9, 15_200, { startDay: 2 });
    expect(race.police.lastFine?.tick).toBe(14_926);
    expect(race.police.lastFine?.shown).toBe(153);
    expect(changes(log, 'traps', 0)).toEqual([]);
  });
});

/** The traffic of seed 1 on `tick` within 20 km of the start. */
function trafficAt(tick: number): Vehicle[] {
  return trafficBetween(trafficPlan(1), tick, 0, 20_000);
}

/** A vehicle of seed 1 on `tick` that matches `test`. */
function find(tick: number, test: (v: Vehicle) => boolean): Vehicle {
  const vehicle = trafficAt(tick).find(test);
  if (!vehicle) throw new Error(`nothing found on tick ${tick}`);
  return vehicle;
}

/**
 * One tick on which the car overtakes `vehicle`, as spec 005 counts it: wholly ahead before, wholly
 * behind after. `crash` makes it a crash's tick too.
 */
function overtake(tracking: Tracking, vehicle: Vehicle, tick: number, crash = false) {
  const path = createRoadPath(1);
  const race = createRace(1, { path });
  const car = { ...race.car, distance: vehicle.place };
  const overtakes = (side: 'ahead' | 'behind', passes: number) => ({
    count: passes,
    passes,
    passedBy: 0,
    sides: [[vehicle.id, side] as const],
  });
  const before: RaceState = { ...race, tick: tick - 1, car, overtakes: overtakes('ahead', 0) };
  const last = {
    tick,
    speedBefore: 40,
    speedAfter: 12,
    vehicleId: vehicle.id,
    controlUntil: tick + 30,
    protectedUntil: tick + 60,
  };
  const after: RaceState = {
    ...before,
    tick,
    overtakes: overtakes('behind', 1),
    crash: crash ? { controlUntil: tick + 30, protectedUntil: tick + 60, last } : before.crash,
  };
  return trackTick(tracking, before, after);
}

const ofRole = (role: VehicleRole) => (v: Vehicle) => vehicleRole(v) === role;

describe('emergency convoy (acceptance scenario 4)', () => {
  const start = trackRace(createRace(1));
  const ORDERS: VehicleRole[][] = [
    ['ambulance', 'fireTruck', 'police'],
    ['ambulance', 'police', 'fireTruck'],
    ['fireTruck', 'ambulance', 'police'],
    ['fireTruck', 'police', 'ambulance'],
    ['police', 'ambulance', 'fireTruck'],
    ['police', 'fireTruck', 'ambulance'],
  ];

  it.each(ORDERS)('is earned on the third role in the order %s, %s, %s', (...order) => {
    let tracking = start;
    order.forEach((role, i) => {
      const tick = 100 * (i + 1);
      const step = overtake(tracking, find(tick, ofRole(role)), tick);
      expect(step.earned).toEqual(i === 2 ? ['emergencyConvoy'] : []);
      tracking = step.tracking;
    });
    expect(tracking.roles).toEqual(['ambulance', 'fireTruck', 'police']);
  });

  it('the third on the sunrise counts for the day it ends; on the next tick it does not', () => {
    let tracking = start;
    tracking = overtake(tracking, find(100, ofRole('ambulance')), 100).tracking;
    tracking = overtake(tracking, find(200, ofRole('fireTruck')), 200).tracking;
    const onSunrise = overtake(tracking, find(DAY_TICKS, ofRole('police')), DAY_TICKS);
    expect(onSunrise.earned).toEqual(['emergencyConvoy']);
    expect(onSunrise.tracking.roles).toEqual([]);
    // The sunrise passes with no overtake, as every tick of a race reaches the rules.
    const race = createRace(1);
    const sunrise = trackTick(
      tracking,
      { ...race, tick: DAY_TICKS - 1 },
      { ...race, tick: DAY_TICKS },
    );
    const after = overtake(sunrise.tracking, find(DAY_TICKS + 1, ofRole('police')), DAY_TICKS + 1);
    expect(after.earned).toEqual([]);
    expect(after.tracking.roles).toEqual(['police']);
  });

  it('a police car passed back and passed again counts once toward the set', () => {
    const police = find(100, ofRole('police'));
    const once = overtake(start, police, 100).tracking;
    const twice = overtake(once, police, 300).tracking;
    expect(twice.roles).toEqual(['police']);
  });

  it('seed 3 with target 1: ambulance at 409, fire truck at 887, police and the convoy at 1301 (SC-003; spec 049 moved it from seed 31 at 8731, seed 7 at 10 593 before spec 048)', () => {
    const { earned, log } = noKey(3, 1400, { target: 1 });
    expect(changes(log, 'roles', []).map(([tick, roles]) => [tick, roles.at(-1)])).toEqual([
      [409, 'ambulance'],
      [887, 'fireTruck'],
      [1301, 'police'],
    ]);
    expect(only(earned, 'emergencyConvoy')).toEqual([1301]);
  });
});

describe('signal reader (acceptance scenario 5)', () => {
  const day3 = 2 * DAY_TICKS;
  /** A car or van of seed 1 in lane change phase `phase` on a tick of day 3. */
  function inPhase(phase: string | null): { vehicle: Vehicle; tick: number } {
    for (let tick = day3; tick < day3 + DAY_TICKS; tick += 30) {
      const vehicle = trafficAt(tick).find(
        (v) => v.kind !== 'truck' && (v.change?.phase ?? null) === phase,
      );
      if (vehicle) return { vehicle, tick };
    }
    throw new Error(`no vehicle in phase ${phase}`);
  }
  const start = trackRace(createRace(1));
  const signalling = inPhase('signal');

  /** `n` signalling overtakes from `tracking`, the last one also a crash's tick if `crashLast`. */
  function overtakes(tracking: Tracking, n: number, crashLast = false) {
    let current = tracking;
    const earned: AchievementId[] = [];
    for (let i = 0; i < n; i++) {
      const step = overtake(current, signalling.vehicle, signalling.tick, crashLast && i === n - 1);
      earned.push(...step.earned);
      current = step.tracking;
    }
    return { tracking: current, earned };
  }

  it('the 25th signalling overtake earns it, the 24th does not (SC-001)', () => {
    const at24 = overtakes(start, 24);
    expect([at24.tracking.signals, at24.earned]).toEqual([24, []]);
    const at25 = overtakes(at24.tracking, 1);
    expect([at25.tracking.signals, at25.earned]).toEqual([25, ['signalReader']]);
    expect(overtakes(at25.tracking, 1).earned).toEqual([]);
  });

  it('each signalling phase counts; the easings, the ride, no change and a truck do not', () => {
    for (const phase of ['signal', 'move', 'signalBack', 'moveBack'] as const) {
      const { vehicle, tick } = inPhase(phase);
      expect([phase, overtake(start, vehicle, tick).tracking.signals]).toEqual([phase, 1]);
    }
    for (const phase of ['easing', 'ride', 'easingBack', null]) {
      const { vehicle, tick } = inPhase(phase);
      expect([phase, overtake(start, vehicle, tick).tracking.signals]).toEqual([phase, 0]);
    }
    const truck = find(day3, (v) => v.kind === 'truck');
    expect(overtake(start, truck, day3).tracking.signals).toBe(0);
  });

  it('a crash on the 25th tick or on any tick before spoils it for the race', () => {
    const spoiledLast = overtakes(overtakes(start, 24).tracking, 1, true);
    expect([spoiledLast.tracking.signals, spoiledLast.earned]).toEqual([25, []]);
    const spoiledFirst = overtakes(overtakes(start, 1, true).tracking, 30);
    expect([spoiledFirst.tracking.signals, spoiledFirst.tracking.crashFree]).toEqual([31, false]);
    expect(spoiledFirst.earned).toEqual([]);
  });

  it('seed 30 from day 5: first crash at 43 305, a car or van in its move overtaken at 43 762 (SC-004; 43 768 before spec 048)', () => {
    const { log } = noKey(30, 43_800, { startDay: 5 });
    expect(changes(log, 'crashFree', true)).toEqual([[43_305, false]]);
    expect(changes(log, 'signals', 0)).toEqual([[43_762, 1]]);
  });
});

describe('beside the race (FR-002)', () => {
  it('a race earns the same on the same ticks at 1 and 600 ticks a frame, and is the same without them', () => {
    // Seed 99's clean getaway at 1244 (spec 049 moved it from seed 184 at 1348).
    const seed = 99;
    const path = createRoadPath(seed);
    const ticks = 1300;
    const states: RaceState[] = [createRace(seed, { path })];
    for (let i = 0; i < ticks; i++) states.push(stepRace(states.at(-1)!, NONE, path));
    const perFrame = (size: number): Earned => {
      const earned: Earned = [];
      let race = createRace(seed, { path });
      let tracking = trackRace(race);
      for (let frame = 0; frame < ticks; frame += size)
        for (let i = frame; i < Math.min(frame + size, ticks); i++) {
          const next = stepRace(race, NONE, path);
          const step = trackTick(tracking, race, next);
          tracking = step.tracking;
          for (const id of step.earned) earned.push([next.tick, id]);
          expect(next).toEqual(states[i + 1]);
          race = next;
        }
      return earned;
    };
    const one = perFrame(1);
    expect(one).toContainEqual([1244, 'cleanGetaway']);
    expect(perFrame(600)).toEqual(one);
  });
});
