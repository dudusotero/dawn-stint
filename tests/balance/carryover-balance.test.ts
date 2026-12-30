/**
 * Spec 041 SC-004: days completed with spec 033's standard driver (smart nitro) on whole races at the
 * real targets, run by hand only (`CARRYOVER_BALANCE=1 pnpm exec vitest run
 * tests/balance/carryover-balance.test.ts`; `CARRYOVER_SEEDS` sets the number of roads, 12 by
 * default). It writes one row per road to `carryover-balance.md` in the working directory: the days
 * completed, the overtakes carried into each day and the result's end.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { canistersBetween, nitroUnderWay } from '../../src/core/nitro';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from '../../src/core/road';
import { createRoadPath } from '../../src/core/road-path';
import { trafficBetween, vehicleOffset, type Vehicle } from '../../src/core/traffic';
import { steerTo } from '../core/nitro-helpers';

const CAR = startCarPlace(ROAD_LAYOUT);
const LOOK = 200;
const SMART_CLEAR = 120;
/** A race that reaches this many days is stopped there. */
const MAX_DAYS = 12;

function clearAt(race: RaceState, near: readonly Vehicle[], offset: number): number {
  let clear = LOOK;
  for (const v of near) {
    if (Math.abs(vehicleOffset(v) - offset) >= (v.width + CAR.width) / 2 + 0.3) continue;
    const gap = v.place - v.length / 2 - (race.car.distance + CAR.length / 2);
    if (gap > -CAR.length) clear = Math.min(clear, Math.max(0, gap));
  }
  return clear;
}

function aheadOf(race: RaceState, near: readonly Vehicle[]): { gap: number; speed: number } | null {
  let best: { gap: number; speed: number } | null = null;
  for (const v of near) {
    if (Math.abs(vehicleOffset(v) - race.car.offset) >= (v.width + CAR.width) / 2) continue;
    const gap = v.place - v.length / 2 - (race.car.distance + CAR.length / 2);
    if (gap >= 0 && (best === null || gap < best.gap)) best = { gap, speed: v.speed };
  }
  return best;
}

/** Spec 033's standard driver with the smart nitro, over a whole race from day 1. */
function driveRace(seed: number) {
  const path = createRoadPath(seed);
  let race = createRace(seed);
  let lane = 1;
  const carried: number[] = [];
  while (race.result === null && race.tick < MAX_DAYS * DAY_TICKS) {
    const plan = race.traffic;
    const near = plan
      ? trafficBetween(plan, race.tick, race.car.distance - 10, race.car.distance + LOOK + 10)
      : [];
    const clear = (l: number) => clearAt(race, near, laneCentre(ROAD_LAYOUT, l));
    for (const next of [lane - 1, lane + 1]) {
      if (next >= 0 && next < ROAD_LAYOUT.laneCount && clear(next) >= clear(lane) + 10) lane = next;
    }
    const nitro = race.nitro;
    if (nitro !== null && nitro.count < 2) {
      const goal = canistersBetween(seed, race.car.distance + 5, race.car.distance + 150)[0];
      if (
        goal &&
        Math.abs(goal.lane - lane) <= 1 &&
        clear(goal.lane) >= goal.place - race.car.distance + 5
      ) {
        lane = goal.lane;
      }
    }
    const ahead = aheadOf(race, near);
    const closing = ahead === null ? 0 : Math.max(0, race.car.speed - ahead.speed);
    const brake = ahead !== null && ahead.gap < 2 + 0.6 * closing;
    const kept = nitro !== null && nitro.count > 0 && !nitroUnderWay(nitro, race.tick);
    const press = !brake && kept && clear(lane) >= SMART_CLEAR;
    const command: InputCommand = {
      steer: steerTo(race.car, path, laneCentre(ROAD_LAYOUT, lane)),
      brake,
      ...(press && { nitro: true }),
    };
    const before = race;
    race = stepRace(race, command, path);
    const day = race.day as unknown as Record<string, unknown>;
    if (before.day && race.day && race.day.number > before.day.number) {
      carried.push(typeof day.carried === 'number' ? day.carried : 0);
    }
  }
  return {
    days: race.result?.days ?? MAX_DAYS,
    reason: race.result?.reason ?? 'stopped',
    carried,
  };
}

const run = process.env.CARRYOVER_BALANCE === '1';
const SEEDS = Number(process.env.CARRYOVER_SEEDS ?? 12);

describe.skipIf(!run)('the carry-over’s balance (spec 041 SC-004)', () => {
  it(`${SEEDS} roads, whole races`, () => {
    const rows = [
      '| Road (seed) | Days completed | Carried into days 2, 3, … | End |',
      '|---|---|---|---|',
    ];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const r = driveRace(seed);
      rows.push(`| ${seed} | ${r.days} | ${r.carried.join(', ') || '–'} | ${r.reason} |`);
    }
    writeFileSync('carryover-balance.md', rows.join('\n') + '\n');
    expect(rows.length).toBe(SEEDS + 2);
  }, 7_200_000);
});
