/**
 * Spec 056 SC-001 (FR-001 to FR-004): during the arrest scene the scoreboard is given the scene
 * car's speed, from the busting tick (drawn with scene tick 0) to the scene's last tick, and the
 * race's own numbers for everything else; the race itself is never changed; while another player is
 * watched the board keeps the watched race's speed. The scenes are built as `src/loop.ts` builds
 * them, on the two addresses of the spec: seed 55 (a crash in the pursuit at tick 999) and
 * `day=2&seed=5` (the officer hit at tick 12 999), with no key held.
 */
import { describe, expect, it } from 'vitest';
import { speedShown } from '../../src/core/police';
import type { RaceState } from '../../src/core/race';
import {
  SCENE_STOP,
  SCENE_TICKS,
  bustCar,
  skipArrest,
  startArrest,
  stepArrest,
  type ArrestState,
} from '../../src/render/arrest';
import { sceneTraffic } from '../../src/render/arrest-traffic';
import { boardRace } from '../../src/ui/arrest-board';
import { scoreboardTexts } from '../../src/ui/format';
import { SCRIPTS, toBust } from '../render/arrest-helpers';

function sceneOf(seed: number, day: number) {
  const bust = toBust(seed, SCRIPTS.none!, day)!;
  const { race, pursuer } = bust;
  const scene = startArrest(
    race.tick,
    bustCar(race),
    pursuer,
    sceneTraffic(race, pursuer?.id ?? null),
  );
  return { ...bust, scene };
}

/** The board's speed on every tick from the busting tick (scene tick 0) to the scene's last. */
function boardSpeeds(race: RaceState, scene: ArrestState): number[] {
  const shown = [speedShown(boardRace(race, scene, false)!.car.speed)];
  while (!scene.over) {
    stepArrest(scene);
    shown.push(speedShown(boardRace(race, scene, false)!.car.speed));
  }
  return shown;
}

function expectFalling(shown: readonly number[], first: number): void {
  expect(shown[0]).toBe(first);
  expect(shown).toHaveLength(SCENE_TICKS + 1);
  for (let k = 1; k < shown.length; k++) {
    const drop = shown[k - 1]! - shown[k]!;
    expect(drop, `scene tick ${k}`).toBeGreaterThanOrEqual(0);
    expect(drop, `scene tick ${k}`).toBeLessThanOrEqual(2);
  }
  for (let k = SCENE_STOP; k <= SCENE_TICKS; k++) expect(shown[k], `scene tick ${k}`).toBe(0);
  expect(shown[SCENE_STOP - 1]).toBeGreaterThan(0);
}

describe('the speed falls to zero in the arrest scene (spec 056 SC-001)', () => {
  it('AS-1: seed 55 reads 174, then 175 on the busting tick, falling to 0 at the stop', () => {
    const { race, before, scene } = sceneOf(55, 1);
    expect(race.tick).toBe(999);
    expect(speedShown(before.car.speed)).toBe(174);
    // The frozen race holds the crash's 60 km/h, which the board never takes.
    expect(speedShown(race.car.speed)).toBe(60);
    expect(scene.stop).toBe(SCENE_STOP);
    const shown = boardSpeeds(race, scene);
    expectFalling(shown, 175);
    expect(shown.slice(1, 4)).toEqual([173, 172, 170]);
    // Its one 60 is the scene's own, at scene tick 79.
    expect(shown.indexOf(60)).toBe(79);
    expect(shown.filter((s) => s === 60)).toHaveLength(1);
  });

  it('AS-2: the officer hit at day 2, seed 5 reads 100 on the busting tick, falling to 0', () => {
    const { race, scene } = sceneOf(5, 2);
    expect(race.tick).toBe(12_999);
    expect(race.police.officerHit).not.toBeNull();
    expectFalling(boardSpeeds(race, scene), 100);
  });

  it("AS-1 and AS-3: the board's other rows and the race itself stay the busting tick's", () => {
    const { race, scene } = sceneOf(55, 1);
    const frozen = structuredClone(race);
    for (let k = 0; k < 50; k++) stepArrest(scene);
    const given = boardRace(race, scene, false)!;
    for (const language of ['en', 'pt'] as const) {
      const own = scoreboardTexts(race, language, true);
      const drawn = scoreboardTexts(given, language, true);
      expect(drawn.speed).not.toBe(own.speed);
      expect({ ...drawn, speed: own.speed }).toEqual(own);
    }
    expect(given.car).not.toBe(race.car);
    expect(race).toEqual(frozen);
    expect(race.result).toEqual(frozen.result);
  });

  it('keeps the last drawn speed after a skip, never the frozen race state’s', () => {
    const { race, scene } = sceneOf(55, 1);
    for (let k = 0; k < 30; k++) stepArrest(scene);
    const before = speedShown(boardRace(race, scene, false)!.car.speed);
    skipArrest(scene);
    stepArrest(scene);
    const after = speedShown(boardRace(race, scene, false)!.car.speed);
    expect(after).toBe(before);
    expect(after).not.toBe(speedShown(race.car.speed));
  });

  it("AS-4: while another player is watched the board shows the watched race's speed", () => {
    const { race, scene } = sceneOf(55, 1);
    const watched = { ...race, car: { ...race.car, speed: 33 } };
    expect(boardRace(watched, scene, true)).toBe(watched);
    expect(boardRace(race, null, false)).toBe(race);
    expect(boardRace(undefined, scene, false)).toBeUndefined();
  });
});
