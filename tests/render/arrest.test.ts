/**
 * Spec 028 SC-003, FR-005, User Story 2 scenario 1, and spec 030 (User Story 1, SC-001 to SC-003):
 * the arrest scene, which always ends with the police car stopped 6 to 8 m behind the car.
 */
import { describe, expect, it } from 'vitest';
import {
  AFTER_STOP,
  CAR_FALL_STEP,
  CAR_RISE_STEP,
  LATEST_STOP,
  SCENE_STOP,
  SCENE_TICKS,
  SHOULDER_OFFSET,
  bustCar,
  captionOpacity,
  sceneDriveShare,
  sceneOffset,
  sceneSirenShare,
  skipArrest,
  startArrest,
  stepArrest,
} from '../../src/render/arrest';
import { SCRIPTS, endsBehind, playScene, toBust, type Script } from './arrest-helpers';
import { TRAP_ID } from '../../src/core/police';
import { officerPursuer } from '../../src/render/pursuer';

/** The brake held from `from` ticks after the hit to `to`. */
const brake =
  (from: number, to = Infinity): Script =>
  (since) => ({ steer: 0, brake: since !== null && since >= from && since < to });

describe('the arrest scene (spec 028 SC-003, US2 scenario 1; spec 030 US1 scenario 4, SC-002)', () => {
  // Spec 048 moved seed 121's bust (1438) and seed 76's (3082); spec 049 moved seed 22's (2249) and
  // seed 8's (3154). Seeds 20 and 8 bust with the pursuer behind.
  for (const [seed, bust] of [
    [20, 2145],
    [8, 2598],
  ] as const) {
    it(`seed ${seed} with no key: busted at ${bust}, spec 028's 180 ticks, the pursuer stopped behind`, () => {
      const { race, pursuer } = toBust(seed, SCRIPTS.none!)!;
      expect([race.tick, race.result?.reason]).toEqual([bust, 'busted']);
      const frozen = JSON.stringify(race);
      const from = bustCar(race);
      // Spec 028's scene as such: without the traffic, which may send the car to the other
      // shoulder (spec 054 FR-005; seed 20 takes the left one, a vehicle being on its right).
      const { scene, broken } = playScene(race, pursuer && structuredClone(pursuer), false);
      expect(broken).toBeNull();
      const drawn = playScene(race, pursuer && structuredClone(pursuer));
      expect(drawn.broken).toBeNull();
      expect(endsBehind(drawn.scene)).toBe(true);
      expect(drawn.measure.over).toBe(0);
      expect([scene.today, scene.stop, scene.length, scene.k]).toEqual([
        true,
        SCENE_STOP,
        SCENE_TICKS,
        SCENE_TICKS,
      ]);
      expect(endsBehind(scene)).toBe(true);
      expect(scene.skipped).toBe(false);
      // The race state stays the bust tick's.
      expect(JSON.stringify(race)).toBe(frozen);
      expect(scene.pursuer?.stage).toBe('arrest');
      // Spec 028's car at every tick: its speed falling evenly to 0 by 120, its offset eased.
      const again = startArrest(race.tick, from, null);
      for (let k = 1; k <= SCENE_TICKS; k++) {
        stepArrest(again);
        expect(again.car.speed).toBe(from.speed * Math.max(0, 1 - k / SCENE_STOP));
        expect(again.car.offset).toBe(sceneOffset(again, k));
      }
      expect(Math.abs(again.car.offset)).toBeCloseTo(SHOULDER_OFFSET, 6);
    });
  }
});

describe('the car rolls on past the police car (spec 030 US1 scenarios 1 to 3, SC-001)', () => {
  for (const [name, seed, day, script, bust] of [
    // Spec 048 moved these busts; before it: seed 121 at 1360, seed 101 at 3205, day 2 seed 60 at
    // 13 646, day 2 seed 1 at 17 509, seed 112 at 4533 (police 7.7 m ahead), seed 5 at 1302. Spec 049
    // moved the day-1 ones again, from seed 22 at 1796, seed 133 at 2927, seed 138 at 5753 (police
    // 6.6 m ahead) and seed 5 at 9127.
    ['behind, seed 20', 20, 1, brake(0), 2083],
    ['side, seed 213', 213, 1, brake(0), 4264],
    // Spec 031: an officer bust; the trap car pulls out as the pursuer.
    ['officer, trap car pursuer, day 2 seed 71', 71, 2, brake(0), 15857],
    ['trap car, day 2 seed 52', 52, 2, brake(0), 17301],
    ['behind, seed 233, police 7.2 m ahead', 233, 1, brake(0), 8988],
    ['behind, seed 93, brake 90 ticks', 93, 1, brake(0, 90), 2712],
  ] as const) {
    it(`${name}: busted at ${bust}, ends 6 to 8 m behind within 300 ticks`, () => {
      const found = toBust(seed, script, day)!;
      expect([found.race.tick, found.race.result?.reason]).toEqual([bust, 'busted']);
      const { scene, broken } = playScene(found.race, found.pursuer);
      expect(broken).toBeNull();
      expect(endsBehind(scene)).toBe(true);
      expect(scene.stop).toBeLessThanOrEqual(LATEST_STOP);
      expect(scene.length).toBe(scene.stop + AFTER_STOP);
      expect(scene.k).toBe(scene.length);
    });
  }

  // The Context's sweep cut to the script that holds the brake to the bust (spec 030 Notes for the
  // plan); the build measured the whole sweep once (plan.md).
  it('every bust of seeds 1 to 150 and day-2 seeds 1 to 60 with the brake held from the hit', () => {
    const failed: string[] = [];
    let busts = 0;
    for (const [day, seeds] of [
      [1, 150],
      [2, 60],
    ] as const) {
      for (let seed = 1; seed <= seeds; seed++) {
        const found = toBust(seed, SCRIPTS.brakeToBust!, day);
        if (found === null) continue;
        busts += 1;
        const { scene, broken } = playScene(found.race, found.pursuer);
        if (broken !== null || !endsBehind(scene) || scene.stop > LATEST_STOP)
          failed.push(`day ${day} seed ${seed}: ${broken ?? `stop ${scene.stop}`}`);
      }
    }
    expect(busts).toBeGreaterThan(100);
    expect(failed).toEqual([]);
  }, 120_000);

  it("the car's speed keeps FR-002's steps", () => {
    expect(CAR_RISE_STEP).toBeLessThanOrEqual(0.15);
    expect(CAR_FALL_STEP).toBeLessThanOrEqual(0.34);
  });
});

describe('the marks follow the stop (spec 030 FR-004, SC-003)', () => {
  for (const s of [120, 171, 230]) {
    it(`stop ${s}: the caption, the siren and the drive sounds`, () => {
      expect(captionOpacity(s - 61, s)).toBe(0);
      expect(captionOpacity(s - 60, s)).toBe(0);
      expect(captionOpacity(s - 45, s)).toBeCloseTo(0.5);
      expect(captionOpacity(s - 30, s)).toBe(1);
      expect(captionOpacity(s + 60, s)).toBe(1);
      expect(sceneSirenShare(0, s)).toBe(1);
      expect(sceneSirenShare(s - 31, s)).toBeGreaterThan(0);
      expect(sceneSirenShare(s - 30, s)).toBe(0);
      expect(sceneDriveShare(s - 1, s)).toBeGreaterThan(0);
      expect(sceneDriveShare(s, s)).toBe(0);
    });
  }

  it("spec 028's ticks for stop 120", () => {
    expect(captionOpacity(60)).toBe(0);
    expect(captionOpacity(75)).toBeCloseTo(0.5);
    expect(captionOpacity(90)).toBe(1);
    expect(sceneSirenShare(90)).toBe(0);
    expect(sceneDriveShare(60)).toBe(0.5);
    expect(sceneDriveShare(120)).toBe(0);
  });

  it('a skip ends it at once and steps nothing more', () => {
    const scene = startArrest(100, { distance: 50, offset: 0, speed: 10 }, null);
    expect(scene.side).toBe(-1);
    stepArrest(scene);
    skipArrest(scene);
    expect([scene.over, scene.skipped, scene.k]).toEqual([true, true, 1]);
    stepArrest(scene);
    expect(scene.k).toBe(1);
  });
});

describe('the arrest scene after hitting the officer (spec 031 FR-007, US2 scenario 1)', () => {
  it('seed 5 from day 2 with no key: the trap car is the pursuer and stops 6 to 8 m behind (spec 048 moved it from 13 040)', () => {
    const found = toBust(5, SCRIPTS.none!, 2)!;
    expect([found.race.tick, found.race.police.officerHit]).toEqual([12_999, 2]);
    expect(found.pursuer?.id).toBe(TRAP_ID + 2);
    expect(found.pursuer?.kind).toBe('trap');
    const { scene, broken } = playScene(found.race, found.pursuer);
    expect(broken).toBeNull();
    expect(endsBehind(scene)).toBe(true);
    expect(scene.pursuer?.id).toBe(TRAP_ID + 2);
  });

  it('keeps a pursuit under way as the scene’s pursuer', () => {
    const found = toBust(5, SCRIPTS.none!, 2)!;
    const pursuit = { vehicleId: 77, start: found.race.tick - 10, end: found.race.tick + 890 };
    const chased = { ...found.race, police: { ...found.race.police, pursuit } };
    expect(officerPursuer(chased)).toBeNull();
    expect(officerPursuer(found.race)?.id).toBe(TRAP_ID + 2);
  });
});

describe('a bust on the nitro (spec 033 FR-002)', () => {
  it('seeds 7, 12 and 50 busted at 56 m/s stop later, within the steps, 6 to 8 m behind (spec 049 moved them from seeds 3, 8 and 34; seeds 1, 5 and 40 before spec 048)', () => {
    for (const seed of [7, 12, 50]) {
      const bust = toBust(seed, (since) => ({
        steer: 0,
        brake: false,
        nitro: since !== null && since % 200 === 1,
      }));
      expect(bust, `seed ${seed}`).not.toBeNull();
      if (bust === null) continue;
      expect(bust.race.crash.last?.speedBefore).toBe(56);
      const { scene, broken } = playScene(bust.race, bust.pursuer);
      expect(broken, `seed ${seed}`).toBeNull();
      expect(endsBehind(scene), `seed ${seed}`).toBe(true);
      expect(scene.stop).toBe(168);
    }
  });
});
