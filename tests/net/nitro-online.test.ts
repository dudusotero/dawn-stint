/**
 * Online with nitro (spec 033 FR-007, US3 scenarios 1 and 3): the same canisters for every player,
 * and the statuses, ends and away states of a car that used nitros accepted by the pages and the
 * relay (which parses with the same `parseClient`), so every page keeps the same table.
 */
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { canistersBetween } from '../../src/core/nitro';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre } from '../../src/core/road';
import { createRoadPath } from '../../src/core/road-path';
import { awayRace } from '../../src/net/ghost';
import { encodeClient, parseClient, reachAt, statusOf } from '../../src/net/protocol';
import { flameSize } from '../../src/render/nitro-look';
import { holdOffset } from '../core/nitro-helpers';

const lane0 = laneCentre(ROAD_LAYOUT, 0);

function driveTo(seed: number, tick: number, press: (t: number) => boolean): RaceState {
  const path = createRoadPath(seed);
  let race = createRace(seed, { idle: true });
  while (race.tick < tick) {
    const command: InputCommand = holdOffset(race.car, path, lane0, {
      nitro: press(race.tick + 1),
    });
    race = stepRace(race, command, path);
  }
  return race;
}

describe('US3: online with nitro', () => {
  it('scenario 1: a canister taken on one page is still there for another', () => {
    const one = driveTo(29, 700, () => false);
    expect(one.nitro?.lastTaken).toBe(canistersBetween(29, 0, 1000)[0]!.id);
    // Another page of the room: the same canisters, its own count, nothing taken.
    const other = createRace(29);
    expect(other.nitro).toEqual({ count: 1, start: null, end: null, lastTaken: null });
    expect(canistersBetween(29, 0, 7200)).toEqual(canistersBetween(29, 0, 7200));
    expect(driveTo(29, 700, () => false).nitro?.lastTaken).toBe(one.nitro?.lastTaken);
  });

  it('scenario 3: a nitro car’s status, end and away state are accepted unclamped', () => {
    // A status at 56 m/s past what a car at 40 m/s could reach.
    const tick = 600;
    const distance = (40 * tick) / 60 + 150;
    expect(distance).toBeLessThan(reachAt(tick));
    const status = {
      tick,
      distance,
      offset: 0,
      speed: 56,
      heading: 0,
      left: 10,
      crash: false,
      overtakes: 0,
      idle: 0,
      driven: true,
      markDay: 1,
      markDistance: distance,
    };
    expect(parseClient(encodeClient({ t: 's', status }))).toEqual({ t: 's', status });
    // An end with a distance a nitro gave: every page reads the same number.
    const end = {
      kind: 'won' as const,
      tick: DAY_TICKS,
      day: 2,
      distance: 7300 + 400,
      overtakes: 70,
    };
    expect(parseClient(encodeClient({ t: 'e', n: 1, end }))).toEqual({ t: 'e', n: 1, end });
    // A hidden page's race with a nitro under way: accepted and stepped like its own.
    const own = driveTo(29, 900, (t) => t === 880);
    expect(own.nitro?.start).toBe(880);
    const away = awayRace(JSON.parse(JSON.stringify(own)), { seed: 29, target: null, day: null });
    expect(away).not.toBeNull();
    const path = createRoadPath(29);
    const a = stepRace(own, { steer: 0, brake: false }, path);
    const b = stepRace(away!, { steer: 0, brake: false }, path);
    expect(b.car).toEqual(a.car);
    expect(b.nitro).toEqual(a.nitro);
  });

  it('scenario 2: a ghost shows flames above 200 km/h shown from its status speed, growing with it', () => {
    // Pressed after spec 049's count, before seed 29's crash at 478 (it was pressed at 401).
    const before = driveTo(29, 200, () => false);
    expect(flameSize(statusOf(before).speed)).toBe(0);
    const boosted = driveTo(29, 260, (t) => t === 201);
    const speed = statusOf(boosted).speed;
    expect(speed).toBeGreaterThan(40.1);
    expect(flameSize(speed)).toBeGreaterThan(0);
    expect(flameSize(56)).toBeGreaterThan(flameSize(speed - 4));
    expect(flameSize(40)).toBe(0);
  });
});
