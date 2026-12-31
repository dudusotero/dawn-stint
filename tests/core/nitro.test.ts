/**
 * The nitro (spec 033): the canisters (FR-003, SC-001), the boost's timing and its ends (FR-001,
 * SC-002), the presses that use one or nothing (FR-002) and US1's acceptance scenarios 1 to 4.
 */
import { describe, expect, it } from 'vitest';
import { autopilotCommand } from '../../src/core/autopilot';
import { ROAD_EDGE, SHOULDER_SPEED_SHARE, TOP_SPEED } from '../../src/core/car';
import { DAY_DISTANCE } from '../../src/core/difficulty';
import {
  CANISTERS_PER_DAY,
  CANISTER_MIN_GAP,
  NITRO_MAX,
  NITRO_SPEED,
  NITRO_TICKS,
  canistersBetween,
  nitroUnderWay,
  type NitroState,
} from '../../src/core/nitro';
import { officersBetween, speedShown, trapsBetween, TRAP_OFFSET } from '../../src/core/police';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre } from '../../src/core/road';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { holdOffset } from './nitro-helpers';

const NONE: InputCommand = { steer: 0, brake: false };

function nitroOf(race: RaceState): NitroState {
  if (race.nitro === null) throw new Error('no nitro');
  return race.nitro;
}

/** Steps `race` with `command(race)` until `stop(race)` or `limit` ticks. */
function drive(
  race: RaceState,
  path: RoadPath,
  command: (race: RaceState) => InputCommand,
  stop: (race: RaceState) => boolean,
  limit = 20_000,
): RaceState {
  let current = race;
  for (let i = 0; i < limit && !stop(current) && current.result === null; i++) {
    current = stepRace(current, command(current), path);
  }
  return current;
}

/** A race on an empty road at top speed in the middle lane, the autopilot driving. */
function emptyRoadAtTopSpeed(seed = 4): { race: RaceState; path: RoadPath } {
  const path = createRoadPath(seed);
  const race = drive(
    createRace(seed, { traffic: false }),
    path,
    (r) => autopilotCommand(r.car, path),
    (r) => r.car.speed >= TOP_SPEED,
  );
  return { race, path };
}

describe('the canisters (FR-003, SC-001)', () => {
  it('are 8 per road day at lane centres, at least 300 m apart, from the seed and the road day only', () => {
    expect(CANISTERS_PER_DAY).toBe(8);
    expect(CANISTER_MIN_GAP).toBe(300);
    const lanes = [0, 1, 2].map((lane) => laneCentre(ROAD_LAYOUT, lane));
    for (let seed = 1; seed <= 50; seed++) {
      const list = canistersBetween(seed, 0, 10 * DAY_DISTANCE);
      expect(list).toHaveLength(10 * CANISTERS_PER_DAY);
      for (let i = 0; i < list.length; i++) {
        const c = list[i]!;
        expect(lanes).toContain(c.offset);
        expect(Math.abs(c.offset)).toBeLessThan(ROAD_EDGE);
        expect(c.id).toBe(c.roadDay * CANISTERS_PER_DAY + c.k);
        expect(Math.floor(c.place / DAY_DISTANCE) + 1).toBe(c.roadDay);
        if (i > 0) expect(c.place - list[i - 1]!.place).toBeGreaterThanOrEqual(CANISTER_MIN_GAP);
        // Nothing static stands on a canister: the trap car and the officer are on the shoulder.
        if (trapsBetween(seed, c.place - 10, c.place + 10).length > 0)
          expect(Math.abs(TRAP_OFFSET - c.offset)).toBeGreaterThan(2);
        for (const o of officersBetween(seed, c.place - 10, c.place + 10))
          expect(Math.abs(o.offset - c.offset)).toBeGreaterThan(2);
      }
    }
    // The same for two calls whatever was driven, different between seeds.
    expect(canistersBetween(7, 0, 20_000)).toEqual(canistersBetween(7, 0, 20_000));
    expect(canistersBetween(7, 0, 20_000)).not.toEqual(canistersBetween(8, 0, 20_000));
  });
});

describe('the boost (FR-001, SC-002)', () => {
  it('a press at 200 km/h reaches 280 within 61 ticks, holds to press + 180, back at 200 within 115', () => {
    const { race, path } = emptyRoadAtTopSpeed();
    const press = race.tick + 1;
    let current = stepRace(race, { ...autopilotCommand(race.car, path), nitro: true }, path);
    expect(nitroOf(current)).toMatchObject({ count: 0, start: press, end: press + NITRO_TICKS });
    let reached = -1;
    let back = -1;
    while (current.tick < press + NITRO_TICKS + 200) {
      current = stepRace(current, autopilotCommand(current.car, path), path);
      const shown = speedShown(current.car.speed);
      if (reached < 0 && shown === 280) reached = current.tick;
      if (current.tick < press + NITRO_TICKS)
        expect(current.car.speed).toBeLessThanOrEqual(NITRO_SPEED);
      if (current.tick === press + NITRO_TICKS - 1) expect(current.car.speed).toBe(NITRO_SPEED);
      if (current.tick >= press + NITRO_TICKS && back < 0 && shown === 200) back = current.tick;
    }
    expect(reached - press).toBeLessThanOrEqual(61);
    expect(back - (press + NITRO_TICKS)).toBeLessThanOrEqual(115);
    expect(current.car.speed).toBe(TOP_SPEED);
  });

  it('a press while one runs, with none kept or without control uses nothing (FR-002)', () => {
    const { race, path } = emptyRoadAtTopSpeed();
    const kept: RaceState = { ...race, nitro: { ...nitroOf(race), count: 2 } };
    const first = stepRace(kept, { ...NONE, nitro: true }, path);
    const again = stepRace(first, { ...NONE, nitro: true }, path);
    expect(nitroOf(again)).toMatchObject({ count: 1, start: first.tick });
    const none: RaceState = { ...race, nitro: { ...nitroOf(race), count: 0 } };
    expect(nitroOf(stepRace(none, { ...NONE, nitro: true }, path)).start).toBeNull();
    const crashed: RaceState = {
      ...race,
      crash: {
        controlUntil: race.tick + 30,
        protectedUntil: race.tick + 60,
        last: {
          tick: race.tick,
          speedBefore: 40,
          speedAfter: 12,
          vehicleId: 1,
          controlUntil: race.tick + 30,
          protectedUntil: race.tick + 60,
        },
      },
    };
    expect(nitroOf(stepRace(crashed, { ...NONE, nitro: true }, path))).toEqual(nitroOf(race));
  });

  it('the title drive has no nitro and no canister taken', () => {
    expect(createRace(3, { traffic: false, target: false }).nitro).toBeNull();
    expect(createRace(3).nitro).toEqual({ count: 1, start: null, end: null, lastTaken: null });
  });

  it('the same seed and commands give the same race, tick for tick, with presses', () => {
    const seed = 29;
    const path = createRoadPath(seed);
    const command = (r: RaceState): InputCommand =>
      holdOffset(r.car, path, laneCentre(ROAD_LAYOUT, 0), { nitro: r.tick % 400 === 399 });
    const a = drive(createRace(seed), path, command, (r) => r.tick >= 3000);
    const b = drive(createRace(seed), createRoadPath(seed), command, (r) => r.tick >= 3000);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});

describe('US1: collect a canister and use the nitro', () => {
  // Spec 049 moved it from seed 29, taken at 570, whose car now crashes on the way at 478.
  const seed = 6;
  const lane0 = laneCentre(ROAD_LAYOUT, 0);

  it('scenario 1: a canister met with 1 kept raises the count to 2; with 2 kept it stays', () => {
    const path = createRoadPath(seed);
    const canister = canistersBetween(seed, 0, DAY_DISTANCE)[0]!;
    expect(canister.offset).toBe(lane0);
    const race = drive(
      createRace(seed),
      path,
      (r) => holdOffset(r.car, path, lane0),
      (r) => nitroOf(r).lastTaken !== null,
    );
    expect(race.tick).toBe(379);
    expect(race.crash.last).toBeNull();
    expect(nitroOf(race)).toMatchObject({ count: 2, lastTaken: canister.id });
    // With 2 kept the same drive takes nothing and the canister is not taken.
    const two = drive(
      { ...createRace(seed), nitro: { count: NITRO_MAX, start: null, end: null, lastTaken: null } },
      path,
      (r) => holdOffset(r.car, path, lane0),
      (r) => r.tick >= 700,
    );
    expect(nitroOf(two)).toMatchObject({ count: 2, lastTaken: null });
  });

  it('scenario 3: a crash ends the nitro on its tick; so does the brake', () => {
    // Seed 3 with no key has its first crash, a rear-end, at tick 1304 (spec 049 moved it from 1739,
    // spec 048 from 921).
    const path = createRoadPath(3);
    const before = drive(
      createRace(3),
      path,
      () => NONE,
      (r) => r.tick >= 1263,
    );
    const crashed = drive(
      before,
      path,
      (r) => ({ ...NONE, nitro: r.tick === 1263 }),
      (r) => r.crash.last !== null,
    );
    const crash = crashed.crash.last!.tick;
    expect(crash).toBeLessThan(1264 + NITRO_TICKS);
    expect(nitroOf(crashed).end).toBe(crash);
    expect(nitroUnderWay(crashed.nitro, crash)).toBe(false);
    expect(crashed.car.speed).toBeLessThanOrEqual(12);

    const { race, path: empty } = emptyRoadAtTopSpeed();
    const pressed = drive(
      race,
      empty,
      (r) => ({ ...NONE, nitro: r.tick === race.tick }),
      (r) => r.tick >= race.tick + 30,
    );
    const braked = stepRace(pressed, { ...NONE, brake: true }, empty);
    expect(nitroOf(braked).end).toBe(braked.tick);
    expect(braked.car.speed).toBeLessThan(pressed.car.speed);
  });

  it('scenario 4: a press on the shoulder uses one and the speed stays under the shoulder’s limit', () => {
    const { race, path } = emptyRoadAtTopSpeed();
    const shoulder = -(ROAD_EDGE + 1.2);
    const onShoulder = drive(
      race,
      path,
      (r) => holdOffset(r.car, path, shoulder),
      (r) => r.car.surface === 'shoulder' && r.car.speed <= TOP_SPEED * SHOULDER_SPEED_SHARE,
    );
    let current = stepRace(
      onShoulder,
      { ...holdOffset(onShoulder.car, path, shoulder), nitro: true },
      path,
    );
    expect(nitroOf(current).count).toBe(0);
    for (let i = 0; i < NITRO_TICKS; i++) {
      current = stepRace(current, holdOffset(current.car, path, shoulder), path);
      expect(current.car.speed).toBeLessThanOrEqual(TOP_SPEED * SHOULDER_SPEED_SHARE);
    }
  });

  it('edge case: an ended (busted) race collects nothing', () => {
    const path = createRoadPath(seed);
    const at = drive(
      createRace(seed),
      path,
      (r) => holdOffset(r.car, path, lane0),
      (r) => r.tick >= 378,
    );
    expect(nitroOf(stepRace(at, holdOffset(at.car, path, lane0), path)).count).toBe(2);
    const busted: RaceState = {
      ...at,
      result: {
        days: 0,
        distance: at.car.distance,
        overtakes: 0,
        endTick: at.tick,
        reason: 'busted',
      },
    };
    expect(nitroOf(stepRace(busted, holdOffset(at.car, path, lane0), path)).count).toBe(1);
  });
});
