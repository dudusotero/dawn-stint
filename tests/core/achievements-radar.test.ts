/** Spec 036 SC-004: "Good deal" and "By the book" from the trap lines `stepRace` records. */
import { describe, expect, it } from 'vitest';
import {
  RADAR_NITROS_NEEDED,
  trackRace,
  trackTick,
  type Tracking,
} from '../../src/core/achievements';
import { DAY_TICKS } from '../../src/core/day-clock';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { nextTrap, speedShown } from '../../src/core/police';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from '../../src/core/road';
import { trafficBetween, vehicleOffset } from '../../src/core/traffic';
import { createRoadPath } from '../../src/core/road-path';
import { keepOffset } from './trap-seeds';

const SEED = 1;
const CAR = startCarPlace(ROAD_LAYOUT);
const base = createRace(SEED, { startDay: 2, path: createRoadPath(SEED) });

/**
 * One tick of a driven race: the line of road day `roadDay` recorded with `top` and `reward`, or a
 * canister taken (`canister`), as `stepRace` writes them.
 */
function tick(
  tracking: Tracking,
  at: number,
  line: { roadDay: number; top: number; reward: number } | null,
  canister = false,
) {
  const before: RaceState = { ...base, tick: at - 1 };
  const count = before.nitro!.count;
  const after: RaceState = {
    ...before,
    tick: at,
    police: {
      ...before.police,
      lastPass: line && { tick: at, shown: line.top, ...line },
    },
    nitro: {
      ...before.nitro!,
      count: Math.min(2, count + (line?.reward ?? 0) + (canister ? 1 : 0)),
      lastTaken: canister ? at : before.nitro!.lastTaken,
    },
  };
  return trackTick(tracking, before, after);
}

describe('Good deal (spec 036 FR-005, US3)', () => {
  it('US3-1: earned on the line tick of the third nitro added by radars, across sunrises', () => {
    expect(RADAR_NITROS_NEEDED).toBe(3);
    let tracking = trackRace(base);
    const t0 = base.tick;
    const steps: [at: number, reward: number, total: number, earned: boolean][] = [
      [t0 + 100, 1, 1, false],
      [t0 + DAY_TICKS + 100, 1, 2, false],
      [t0 + 2 * DAY_TICKS + 100, 1, 3, true],
      [t0 + 3 * DAY_TICKS + 100, 1, 4, false],
    ];
    for (const [at, reward, total, earned] of steps) {
      const step = tick(tracking, at, { roadDay: 2, top: 110, reward });
      expect([at, step.tracking.radarNitros, step.earned.includes('goodDeal')]).toEqual([
        at,
        total,
        earned,
      ]);
      tracking = step.tracking;
    }
  });

  it('US3-2: clean passes at full tanks and canisters never count', () => {
    let tracking = trackRace(base);
    for (let i = 1; i <= 5; i++) {
      const full = tick(tracking, base.tick + i * 100, { roadDay: 2, top: 110, reward: 0 });
      expect(full.earned).not.toContain('goodDeal');
      const canister = tick(full.tracking, base.tick + i * 100 + 50, null, true);
      expect(canister.earned).not.toContain('goodDeal');
      tracking = canister.tracking;
    }
    expect(tracking.radarNitros).toBe(0);
    // The clean passes still count toward By the book.
    expect(tracking.traps).toBe(5);
  });

  it('US3-3: a stretch over before its line does not count for By the book, nor give a nitro', () => {
    const step = tick(trackRace(base), base.tick + 10, { roadDay: 2, top: 164, reward: 0 });
    expect(step.tracking.traps).toBe(0);
    expect(step.tracking.radarNitros).toBe(0);
  });

  it('a driven race earns it on the exact line tick of its third radar nitro (seed 13 from day 2, pinned)', () => {
    // The right lane, braking for the vehicle ahead and under 110 km/h from each sign to its line;
    // no nitro kept at the start, each one spent on its line tick so the next has a free place.
    const seed = 13;
    const path = createRoadPath(seed);
    let race: RaceState = createRace(seed, { startDay: 2, path });
    race = { ...race, nitro: { ...race.nitro!, count: 0 } };
    let tracking = trackRace(race);
    const earned: number[] = [];
    const lines: number[] = [];
    let braking = false;
    const right = laneCentre(ROAD_LAYOUT, 2);
    while (race.result === null && lines.length < 3 && race.tick < 12 * DAY_TICKS) {
      const trap = nextTrap(seed, race.car.distance);
      const shown = speedShown(race.car.speed);
      const near = race.car.distance >= trap.signPlace;
      const d = race.car.distance;
      const ahead = trafficBetween(race.traffic!, race.tick, d, d + 60).some((v) => {
        if (Math.abs(vehicleOffset(v) - race.car.offset) >= (v.width + CAR.width) / 2) return false;
        const gap = v.place - v.length / 2 - (d + CAR.length / 2);
        return gap >= 0 && gap < 2 + 0.6 * Math.max(0, race.car.speed - v.speed);
      });
      braking = ahead || (near && (braking ? shown > 100 : shown > 110));
      const press = race.nitro!.count > 0 && race.police.lastPass?.tick === race.tick;
      const command = { steer: keepOffset(race.car, path, right), brake: braking, nitro: press };
      const stepped = stepRace(race, command, path);
      // Every day is kept met, as if its overtakes were made: a line still rewards (FR-002).
      const next = { ...stepped, day: stepped.day && { ...stepped.day, left: 0, met: true } };
      const step = trackTick(tracking, race, next);
      if (step.earned.includes('goodDeal')) earned.push(next.tick);
      if (next.police.lastPass !== race.police.lastPass && next.police.lastPass!.reward > 0) {
        lines.push(next.tick);
      }
      tracking = step.tracking;
      race = next;
    }
    expect(lines).toEqual([16_089, 34_161, 97_875]);
    expect(earned).toEqual([97_875]);
    expect(tracking.radarNitros).toBe(3);
  });
});
