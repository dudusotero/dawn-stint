/** Spec 028 SC-003, FR-005, User Story 2 scenario 1: the arrest scene. */
import { describe, expect, it } from 'vitest';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import {
  CAPTION_FROM,
  SCENE_STOP,
  SCENE_TICKS,
  SHOULDER_OFFSET,
  SIREN_OUT,
  bustCar,
  captionOpacity,
  sceneDriveShare,
  sceneSirenShare,
  skipArrest,
  startArrest,
  stepArrest,
} from '../../src/render/arrest';
import {
  MAX_ACROSS_STEP,
  MAX_ALONG_STEP,
  MAX_SPEED_STEP,
  overlapsCar,
  startPursuer,
  stepPursuer,
  type PursuerState,
} from '../../src/render/pursuer';
import { NONE } from '../core/race-helpers';
import { hitVehicle } from './pursuer-helpers';

const carOf = (race: RaceState) => ({
  distance: race.car.distance,
  offset: race.car.offset,
  speed: race.car.speed,
});

/** Seed `seed` with no key to its bust, the pursuer stepped beside it from the hit. */
function toBust(seed: number): { race: RaceState; pursuer: PursuerState } {
  const path = createRoadPath(seed);
  let race = createRace(seed, { path });
  let pursuer: PursuerState | null = null;
  while (race.result === null) {
    race = stepRace(race, NONE, path);
    const pursuit = race.police.pursuit;
    if (race.result !== null) break;
    if (pursuit !== null && pursuit.start === race.tick)
      pursuer = startPursuer(hitVehicle(race, pursuit.vehicleId), carOf(race), pursuit);
    else if (pursuer !== null) stepPursuer(pursuer, { tick: race.tick, car: carOf(race), pursuit });
  }
  return { race, pursuer: pursuer! };
}

describe('the arrest scene (SC-003, US2 scenario 1)', () => {
  for (const [seed, bust] of [
    [121, 1438],
    [76, 3082],
  ] as const) {
    it(`seed ${seed}: busted at ${bust}, 180 ticks to a stop on the shoulder with the pursuer behind`, () => {
      const { race, pursuer } = toBust(seed);
      expect([race.tick, race.result?.reason]).toEqual([bust, 'busted']);
      const frozen = JSON.stringify(race);
      const scene = startArrest(race.tick, bustCar(race), pursuer);
      let aim = scene.aim;
      let ticks = 0;
      while (!scene.over) {
        const before = { ...pursuer, previous: { ...pursuer.previous } };
        const car = { ...scene.car };
        stepArrest(scene);
        ticks += 1;
        // The pursuer within FR-002's limits, never into the car, never back.
        expect(Math.abs(pursuer.place - before.place)).toBeLessThanOrEqual(MAX_ALONG_STEP + 1e-9);
        expect(pursuer.place).toBeGreaterThanOrEqual(before.place);
        expect(Math.abs(pursuer.offset - before.offset)).toBeLessThanOrEqual(
          MAX_ACROSS_STEP + 1e-9,
        );
        expect(Math.abs(pursuer.speed - before.speed)).toBeLessThanOrEqual(MAX_SPEED_STEP + 1e-9);
        const drawn = {
          distance: scene.car.place,
          offset: scene.car.offset,
          speed: scene.car.speed,
        };
        expect(overlapsCar(pursuer.place, pursuer.offset, drawn)).toBe(false);
        // The car across within 0.2 m per tick; the aim forward only, at most 1 m per tick.
        expect(Math.abs(scene.car.offset - car.offset)).toBeLessThanOrEqual(0.2);
        expect(scene.aim).toBeGreaterThanOrEqual(aim);
        expect(scene.aim - aim).toBeLessThanOrEqual(1);
        aim = scene.aim;
        if (scene.k >= SCENE_STOP) {
          expect(scene.car.speed).toBe(0);
          expect(Math.abs(scene.car.offset)).toBeCloseTo(SHOULDER_OFFSET, 6);
          if (seed === 121) {
            const gap = scene.car.place - pursuer.place;
            expect(gap, `k ${scene.k}`).toBeGreaterThanOrEqual(6);
            expect(gap, `k ${scene.k}`).toBeLessThanOrEqual(8);
            expect(pursuer.speed, `k ${scene.k}`).toBe(0);
          }
        }
      }
      expect(ticks).toBe(SCENE_TICKS);
      expect(scene.skipped).toBe(false);
      // The race state stays the bust tick's.
      expect(JSON.stringify(race)).toBe(frozen);
      expect(pursuer.stage).toBe('arrest');
    });
  }

  it('the caption, the siren and the drive sounds fade on their ticks', () => {
    expect(captionOpacity(0)).toBe(0);
    expect(captionOpacity(CAPTION_FROM)).toBe(0);
    expect(captionOpacity(75)).toBeCloseTo(0.5);
    expect(captionOpacity(90)).toBe(1);
    expect(captionOpacity(180)).toBe(1);
    expect(sceneSirenShare(0)).toBe(1);
    expect(sceneSirenShare(SIREN_OUT)).toBe(0);
    expect(sceneDriveShare(SCENE_STOP)).toBe(0);
    expect(sceneDriveShare(60)).toBe(0.5);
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
