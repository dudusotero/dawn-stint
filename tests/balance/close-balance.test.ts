/**
 * Spec 039 SC-004 (research R7): close passes with two drivers, run by hand only
 * (`CLOSE_BALANCE=1 pnpm exec vitest run tests/balance/close-balance.test.ts`; `CLOSE_SEEDS` sets
 * the number of roads, 2 by default). The "late" driver is spec 033's balance driver changing lanes
 * only once the vehicle ahead is near and never looking for close passes; the "seeker" steers to pass
 * about 0.3 m from the vehicle it is overtaking in the next lane. Both press a nitro whenever one is
 * kept and nothing is close ahead. It writes the table to `close-balance.md` in the working directory.
 * Spec 052 SC-006 adds the chains: the longest chain of each day and the days with a chain of 3, 6
 * and 10, in a second table, with a row per road and day.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { nitroUnderWay } from '../../src/core/nitro';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from '../../src/core/road';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { trafficBetween, vehicleOffset, type Vehicle } from '../../src/core/traffic';
import { steerTo } from '../core/nitro-helpers';

type Driver = 'late' | 'seeker';

const CAR = startCarPlace(ROAD_LAYOUT);
const LOOK = 200;
/** The late driver leaves its lane only when the vehicle ahead is this near, metres. */
const LATE_AT = 30;
/** The gap across the seeker aims at, metres. */
const SEEK_GAP = 0.3;

function clearAt(race: RaceState, near: readonly Vehicle[], offset: number): number {
  let clear = LOOK;
  for (const v of near) {
    if (Math.abs(vehicleOffset(v) - offset) >= (v.width + CAR.width) / 2 + 0.3) continue;
    const gap = v.place - v.length / 2 - (race.car.distance + CAR.length / 2);
    if (gap > -CAR.length) clear = Math.min(clear, Math.max(0, gap));
  }
  return clear;
}

function aheadOf(
  race: RaceState,
  near: readonly Vehicle[],
  offset: number,
): { gap: number; speed: number } | null {
  let best: { gap: number; speed: number } | null = null;
  for (const v of near) {
    if (Math.abs(vehicleOffset(v) - offset) >= (v.width + CAR.width) / 2) continue;
    const gap = v.place - v.length / 2 - (race.car.distance + CAR.length / 2);
    if (gap >= 0 && (best === null || gap < best.gap)) best = { gap, speed: v.speed };
  }
  return best;
}

/**
 * The seeker's aim: once the car is settled in its lane with clear road ahead, the nearest slower
 * vehicle keeping to a lane next to the car's, from 15 m ahead of the car's nose to alongside, passed
 * `SEEK_GAP` from its side when the road is clear at that offset too; null when there is none.
 */
function seekOffset(race: RaceState, near: readonly Vehicle[], lane: number): number | null {
  const centre = laneCentre(ROAD_LAYOUT, lane);
  if (Math.abs(race.car.offset - centre) > 1.2 || clearAt(race, near, centre) < 40) return null;
  let best: { gap: number; offset: number } | null = null;
  for (const v of near) {
    if (Math.abs(v.lane - lane) !== 1 || v.change !== null || v.speed >= race.car.speed) continue;
    const rear = v.place - v.length / 2;
    const front = v.place + v.length / 2;
    const nose = race.car.distance + CAR.length / 2;
    const tail = race.car.distance - CAR.length / 2;
    if (front < tail || rear > nose + 15) continue;
    const toward = vehicleOffset(v) > centre ? 1 : -1;
    const offset = vehicleOffset(v) - toward * ((v.width + CAR.width) / 2 + SEEK_GAP);
    if (clearAt(race, near, offset) < 40) continue;
    const gap = rear - nose;
    if (best === null || gap < best.gap) best = { gap, offset };
  }
  return best?.offset ?? null;
}

function driveDay(seed: number, day: number, driver: Driver) {
  const path: RoadPath = createRoadPath(seed);
  let race = createRace(seed, { startDay: day, path, target: 1 });
  let lane = 1;
  let crashes = 0;
  let longest = 0;
  const start = { passes: race.overtakes.passes, close: 0, nitros: 0, full: 0 };
  const end = race.tick + DAY_TICKS;
  while (race.tick < end && race.result === null) {
    const plan = race.traffic;
    const near = plan
      ? trafficBetween(plan, race.tick, race.car.distance - 10, race.car.distance + LOOK + 10)
      : [];
    const clear = (l: number) => clearAt(race, near, laneCentre(ROAD_LAYOUT, l));
    for (const next of [lane - 1, lane + 1]) {
      if (next < 0 || next >= ROAD_LAYOUT.laneCount) continue;
      const late = driver === 'late' && clear(lane) > LATE_AT;
      if (!late && clear(next) >= clear(lane) + 10) lane = next;
    }
    const seek = driver === 'seeker' ? seekOffset(race, near, lane) : null;
    const ahead = aheadOf(race, near, race.car.offset);
    const closing = ahead === null ? 0 : Math.max(0, race.car.speed - ahead.speed);
    const brake = ahead !== null && ahead.gap < 2 + 0.6 * closing;
    const nitro = race.nitro;
    const press = !brake && nitro !== null && nitro.count > 0 && !nitroUnderWay(nitro, race.tick);
    const command: InputCommand = {
      steer: steerTo(race.car, path, seek ?? laneCentre(ROAD_LAYOUT, lane)),
      brake,
      ...(press && { nitro: true }),
    };
    const before = race;
    race = stepRace(race, command, path);
    if (race.crash.last !== before.crash.last) crashes += 1;
    // The chain at its longest on a tick (spec 052): a crash's tick's links count before it ends.
    const close = race.close;
    if (close !== null) {
      const ended = close.ended?.tick === race.tick ? close.ended.length : 0;
      longest = Math.max(longest, close.chain.length, ended);
    }
    const last = race.close?.last;
    if (last && last !== before.close?.last && last.lit === 0) start.full += 1;
  }
  return {
    overtakes: race.overtakes.passes - start.passes,
    close: race.close?.passes ?? 0,
    nitros: race.close?.nitros ?? 0,
    full: start.full,
    crashes,
    busted: race.result?.reason === 'busted' ? 1 : 0,
    longest,
  };
}

const run = process.env.CLOSE_BALANCE === '1';
const SEEDS = Number(process.env.CLOSE_SEEDS ?? 2);

describe.skipIf(!run)('close passes’ balance (spec 039 SC-004)', () => {
  it(`${SEEDS} roads × days 1 and 2 × two drivers`, () => {
    const rows: string[] = [
      '| Driver | Day | Close passes | Nitros from close passes | Close passes with 2 kept | Overtakes | Crashes | Busted |',
      '|---|---|---|---|---|---|---|---|',
    ];
    const f = (n: number) => (n / SEEDS).toFixed(1);
    const chains: string[] = [
      '| Driver | Road | Day | Close passes | Longest chain |',
      '|---|---|---|---|---|',
    ];
    const summary: string[] = [
      '| Driver | Days | Close passes a day | Longest chain (min to max) | Days with 3 | Days with 6 | Days with 10 |',
      '|---|---|---|---|---|---|---|',
    ];
    for (const driver of ['late', 'seeker'] as const) {
      const longest: number[] = [];
      let closeAll = 0;
      for (const day of [1, 2]) {
        const sum = { overtakes: 0, close: 0, nitros: 0, full: 0, crashes: 0, busted: 0 };
        for (let seed = 1; seed <= SEEDS; seed++) {
          const r = driveDay(seed, day, driver);
          for (const key of Object.keys(sum) as (keyof typeof sum)[]) sum[key] += r[key];
          chains.push(`| ${driver} | ${seed} | ${day} | ${r.close} | ${r.longest} |`);
          longest.push(r.longest);
          closeAll += r.close;
        }
        rows.push(
          `| ${driver} | ${day} | ${f(sum.close)} | ${f(sum.nitros)} | ${f(sum.full)} | ${f(sum.overtakes)} | ${f(sum.crashes)} | ${sum.busted} |`,
        );
      }
      const days = longest.length;
      const withAtLeast = (n: number) => longest.filter((l) => l >= n).length;
      summary.push(
        `| ${driver} | ${days} | ${(closeAll / days).toFixed(1)} | ${Math.min(...longest)} to ${Math.max(...longest)} | ${withAtLeast(3)} | ${withAtLeast(6)} | ${withAtLeast(10)} |`,
      );
    }
    writeFileSync('close-balance.md', [...rows, '', ...summary, '', ...chains].join('\n') + '\n');
    expect(rows.length).toBe(6);
  }, 3_600_000);
});
