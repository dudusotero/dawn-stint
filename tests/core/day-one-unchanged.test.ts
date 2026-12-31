/**
 * Spec 011 SC-001 and acceptance scenario US1-1: day 1 is the game before the harder days. The
 * fixture holds fingerprints of `main`'s road and traffic captured before the change.
 */
import { describe, expect, it } from 'vitest';
import { createRace, stepRace, type InputCommand } from '../../src/core/race';
import { createRoadPath, ensureRoad } from '../../src/core/road-path';
import { trafficBetween } from '../../src/core/traffic';
import { roadFingerprint, trafficFingerprint } from './day-one-fingerprint';
import fixture from './fixtures/day-one-main.json';

const MAIN = fixture as { road: Record<string, string>; traffic: Record<string, string> };

describe('day 1 unchanged (spec 011 SC-001)', () => {
  it('keeps the first 7 200 m of road of seeds 1 to 100 bit-identical to main', () => {
    for (let seed = 1; seed <= 100; seed++) {
      expect(roadFingerprint(seed), `seed ${seed}`).toBe(MAIN.road[String(seed)]);
    }
  });

  it('keeps every vehicle met on day 1 by seeds 1 to 10 at the same place at every sampled tick', () => {
    for (let seed = 1; seed <= 10; seed++) {
      expect(trafficFingerprint(seed), `seed ${seed}`).toBe(MAIN.traffic[String(seed)]);
    }
  });

  it('still has seed 3 with no key crash first at tick 1304 (spec 049 moved it from 1739, spec 048 from 921)', () => {
    const path = createRoadPath(3);
    let race = createRace(3);
    const none: InputCommand = { steer: 0, brake: false };
    while (race.crash.last === null && race.tick < 2000) race = stepRace(race, none, path);
    expect(race.tick).toBe(1304);
  });

  it('gives two races of one seed with different commands the same road and vehicles over 6 days', () => {
    const seed = 11;
    const a = { path: createRoadPath(seed), race: createRace(seed, { target: 1 }) };
    const b = { path: createRoadPath(seed), race: createRace(seed, { target: 1 }) };
    for (let tick = 1; tick <= 6 * 10800; tick++) {
      // A meets every target at once; B steers and brakes in turns.
      a.race = stepRace(a.race, { steer: 0, brake: false }, a.path);
      const phase = Math.floor(tick / 300) % 3;
      b.race = stepRace(
        b.race,
        { steer: phase === 0 ? 8 : phase === 1 ? -8 : 0, brake: phase === 2 },
        b.path,
      );
      if (tick % 3600 === 0) {
        const at = tick * (2 / 3);
        expect(trafficBetween(a.race.traffic!, tick, at - 200, at + 400)).toEqual(
          trafficBetween(b.race.traffic!, tick, at - 200, at + 400),
        );
      }
    }
    const far = 6 * 7200 + 500;
    ensureRoad(a.path, far);
    ensureRoad(b.path, far);
    expect(a.path.segments.filter((s) => s.start < far)).toEqual(
      b.path.segments.filter((s) => s.start < far),
    );
  });
});
