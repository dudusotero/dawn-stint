/**
 * Spec 049 SC-004 (research R16): the rolling start's balance, run by hand only
 * (`START_BALANCE=1 pnpm exec vitest run tests/balance/start-balance.test.ts`; `START_SEEDS` sets
 * the keep driver's roads, 40 by default, and `START_DAYS_SEEDS` the standard driver's, 12). It
 * writes the table to `start-balance.md` in the working directory. Nothing here is tuned: the
 * figures are measured and reported as they are.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canistersBetween, nitroUnderWay } from '../../src/core/nitro';
import { speedShown } from '../../src/core/police';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from '../../src/core/road';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { trafficBetween, vehicleOffset, type Vehicle } from '../../src/core/traffic';
import { steerTo } from '../core/nitro-helpers';

const CAR = startCarPlace(ROAD_LAYOUT);
const LOOK = 200;
const SMART_CLEAR = 120;
/** The keep driver re-chooses its lane on each tick its centre is this near a lane centre, metres. */
const RECHOOSE_NEAR = 0.2;
/** The window of the overtakes count, ticks (15 s after "Go!"). */
const COUNT_BY = 1080;

/** Metres from the car's nose to the next vehicle ahead in `lane`, at most `LOOK`. */
function nextAhead(race: RaceState, near: readonly Vehicle[], lane: number): number {
  const offset = laneCentre(ROAD_LAYOUT, lane);
  let gap = LOOK;
  for (const v of near) {
    if (Math.abs(vehicleOffset(v) - offset) >= (v.width + CAR.width) / 2) continue;
    const g = v.place - v.length / 2 - (race.car.distance + CAR.length / 2);
    if (g >= 0) gap = Math.min(gap, g);
  }
  return gap;
}

/**
 * The keep driver (pinned, research R16): the lane whose next vehicle ahead is farthest, re-chosen
 * on each tick the car's centre is within 0.2 m of a lane centre (the lane kept on a tie), never
 * braking, no nitro.
 */
function keepRoad(seed: number) {
  const path: RoadPath = createRoadPath(seed);
  let race = createRace(seed, { path });
  let lane = 1;
  let at200: number | null = null;
  let firstCrash: number | null = null;
  const passes: number[] = [];
  while (race.tick < COUNT_BY && race.result === null) {
    const centre = laneCentre(ROAD_LAYOUT, lane);
    if (Math.abs(race.car.offset - centre) <= RECHOOSE_NEAR || race.tick === 0) {
      const near = trafficBetween(
        race.traffic!,
        race.tick,
        race.car.distance - 10,
        race.car.distance + LOOK + 10,
      );
      let best = lane;
      for (let l = 0; l < ROAD_LAYOUT.laneCount; l++) {
        if (nextAhead(race, near, l) > nextAhead(race, near, best)) best = l;
      }
      lane = best;
    }
    const command: InputCommand = {
      steer: steerTo(race.car, path, laneCentre(ROAD_LAYOUT, lane)),
      brake: false,
    };
    const before = race;
    race = stepRace(race, command, path);
    if (at200 === null && speedShown(race.car.speed) >= 200) at200 = race.tick;
    if (firstCrash === null && race.crash.last !== before.crash.last) firstCrash = race.tick;
    for (let n = before.overtakes.passes; n < race.overtakes.passes; n++) passes.push(race.tick);
  }
  return { at200, firstCrash, passes, byWindow: race.overtakes.passes };
}

/** The vehicle ahead in the car's own path, or null. */
function aheadOf(race: RaceState, near: readonly Vehicle[]): { gap: number; speed: number } | null {
  let best: { gap: number; speed: number } | null = null;
  for (const v of near) {
    if (Math.abs(vehicleOffset(v) - race.car.offset) >= (v.width + CAR.width) / 2) continue;
    const gap = v.place - v.length / 2 - (race.car.distance + CAR.length / 2);
    if (gap >= 0 && (best === null || gap < best.gap)) best = { gap, speed: v.speed };
  }
  return best;
}

/** Metres of clear road ahead of the car's nose at `offset`, at most `LOOK`. */
function clearAt(race: RaceState, near: readonly Vehicle[], offset: number): number {
  let clear = LOOK;
  for (const v of near) {
    if (Math.abs(vehicleOffset(v) - offset) >= (v.width + CAR.width) / 2 + 0.3) continue;
    const gap = v.place - v.length / 2 - (race.car.distance + CAR.length / 2);
    if (gap > -CAR.length) clear = Math.min(clear, Math.max(0, gap));
  }
  return clear;
}

/** Spec 033's standard driver with the smart nitro (`nitro-balance.test.ts`), a whole race. */
function standardRace(seed: number): number {
  const path: RoadPath = createRoadPath(seed);
  let race = createRace(seed, { path });
  let lane = 1;
  while (race.result === null) {
    const near = trafficBetween(
      race.traffic!,
      race.tick,
      race.car.distance - 10,
      race.car.distance + LOOK + 10,
    );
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
    race = stepRace(
      race,
      {
        steer: steerTo(race.car, path, laneCentre(ROAD_LAYOUT, lane)),
        brake,
        ...(press && { nitro: true }),
      },
      path,
    );
  }
  return race.result.days;
}

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length / 2;
  return sorted.length % 2 === 1 ? sorted[Math.floor(mid)]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};
const seconds = (tick: number): string => (tick / 60).toFixed(2);

const run = process.env.START_BALANCE === '1';
const SEEDS = Number(process.env.START_SEEDS ?? 40);
const DAY_SEEDS = Number(process.env.START_DAYS_SEEDS ?? 12);

describe.skipIf(!run)('the rolling start’s balance (spec 049 SC-004)', () => {
  it(`keep driver on ${SEEDS} roads, standard driver on ${DAY_SEEDS}`, () => {
    const roads = Array.from({ length: SEEDS }, (_, i) => keepRoad(i + 1));
    const at200 = roads.map((r) => r.at200 ?? Infinity);
    const clean = (k: number) =>
      roads.filter(
        (r) => r.passes.length >= k && (r.firstCrash === null || r.firstCrash > r.passes[k - 1]!),
      );
    const firsts = clean(1).map((r) => r.passes[0]!);
    const thirds = clean(3).map((r) => r.passes[2]!);
    const byWindow = roads.map((r) => r.byWindow);
    const days = Array.from({ length: DAY_SEEDS }, (_, i) => standardRace(i + 1));
    const rows = [
      '| Figure | Measured | SC-004 |',
      '|---|---|---|',
      `| 200 km/h shown, latest of ${SEEDS} roads | ${seconds(Math.max(...at200))} s (tick ${Math.max(...at200)}) | 4.1 s on every road |`,
      `| First overtake, median over the ${firsts.length} roads with no crash before it | ${seconds(median(firsts))} s | ≤ 6.8 s |`,
      `| First overtake, worst over those roads | ${seconds(Math.max(...firsts))} s | < 8 s |`,
      `| Third overtake, median over the ${thirds.length} roads with no crash before it | ${seconds(median(thirds))} s | reported |`,
      `| Overtakes by tick ${COUNT_BY}, median of ${SEEDS} roads | ${median(byWindow)} | ≥ 6 |`,
      `| Standard driver, days completed on seeds 1 to ${DAY_SEEDS} | ${days.reduce((a, b) => a + b, 0)} (${days.join(', ')}) | reported (main 23) |`,
    ];
    writeFileSync('start-balance.md', rows.join('\n') + '\n');
    expect(roads.length).toBe(SEEDS);
  }, 3_600_000);
});
