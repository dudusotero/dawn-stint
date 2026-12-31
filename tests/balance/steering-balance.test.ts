/**
 * Spec 048 SC-006: how much easier the days became with the quicker steering and the softer
 * shoulder. Spec 033's standard driver with the smart nitro drives whole races from day 1 at the
 * real targets, run by hand only (`STEERING_BALANCE=1 pnpm exec vitest run
 * tests/balance/steering-balance.test.ts`; `STEERING_SEEDS` sets the number of roads, 6 by
 * default). It writes `steering-balance.md` in the working directory: one row per road and race
 * day with the overtakes made (passes), the close passes, the crashes and the seconds off the road
 * (shoulder or barrier), and one row per road with the days completed. Run the same file on `main`
 * (it imports only what `main` has) to compare.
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

interface DayRow {
  day: number;
  passes: number;
  close: number;
  crashes: number;
  offRoadSeconds: number;
}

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
function driveRace(seed: number): { days: number; reason: string; rows: DayRow[] } {
  const path = createRoadPath(seed);
  let race = createRace(seed);
  let lane = 1;
  const rows: DayRow[] = [];
  let row: DayRow = { day: 1, passes: 0, close: 0, crashes: 0, offRoadSeconds: 0 };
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
    if (race.day && before.day && race.day.number > before.day.number) {
      rows.push(row);
      row = { day: race.day.number, passes: 0, close: 0, crashes: 0, offRoadSeconds: 0 };
    }
    row.passes += race.overtakes.passes - before.overtakes.passes;
    row.close += (race.close?.passes ?? 0) - (before.close?.passes ?? 0);
    if (race.crash.last !== null && race.crash.last !== before.crash.last) row.crashes += 1;
    if (race.car.surface !== 'road') row.offRoadSeconds += 1 / 60;
  }
  rows.push(row);
  return { days: race.result?.days ?? MAX_DAYS, reason: race.result?.reason ?? 'stopped', rows };
}

const run = process.env.STEERING_BALANCE === '1';
const SEEDS = Number(process.env.STEERING_SEEDS ?? 6);

describe.skipIf(!run)('the steering’s balance (spec 048 SC-006)', () => {
  it(`${SEEDS} roads, whole races`, () => {
    const days = ['| Road (seed) | Days completed | End |', '|---|---|---|'];
    const perDay = [
      '| Road (seed) | Day | Overtakes made | Close passes | Crashes | Seconds off the road |',
      '|---|---|---|---|---|---|',
    ];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const r = driveRace(seed);
      days.push(`| ${seed} | ${r.days} | ${r.reason} |`);
      for (const d of r.rows) {
        perDay.push(
          `| ${seed} | ${d.day} | ${d.passes} | ${d.close} | ${d.crashes} | ${d.offRoadSeconds.toFixed(1)} |`,
        );
      }
    }
    writeFileSync('steering-balance.md', [...days, '', ...perDay].join('\n') + '\n');
    expect(days.length).toBe(SEEDS + 2);
  }, 7_200_000);
});
