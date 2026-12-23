/**
 * Spec 033 SC-004: the nitro's balance with the spec's standard driver, run by hand only
 * (`NITRO_BALANCE=1 pnpm exec vitest run tests/balance`; `NITRO_SEEDS` sets the number of seeds,
 * 200 by default). It writes the before/after table to `nitro-balance.md` in the working directory.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { canistersBetween, nitroUnderWay } from '../../src/core/nitro';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from '../../src/core/road';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { trafficBetween, vehicleOffset, type Vehicle } from '../../src/core/traffic';
import { steerTo } from '../core/nitro-helpers';

type Mode = 'none' | 'once' | 'smart';

const CAR = startCarPlace(ROAD_LAYOUT);
const LOOK = 200;
const SMART_CLEAR = 120;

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

/** The standard driver of spec 033's balance (spec "Balance (measured)"), one day from its sunrise. */
function driveDay(seed: number, day: number, mode: Mode) {
  const path: RoadPath = createRoadPath(seed);
  let race = createRace(seed, { startDay: day, path, target: 1 });
  let lane = 1;
  let crashes = 0;
  let used = 0;
  let taken = 0;
  const startCount = race.overtakes.count;
  const end = race.tick + DAY_TICKS;
  while (race.tick < end && race.result === null) {
    const plan = race.traffic;
    const near = plan
      ? trafficBetween(plan, race.tick, race.car.distance - 10, race.car.distance + LOOK + 10)
      : [];
    const clear = (l: number) => clearAt(race, near, laneCentre(ROAD_LAYOUT, l));
    for (const next of [lane - 1, lane + 1]) {
      if (next >= 0 && next < ROAD_LAYOUT.laneCount && clear(next) >= clear(lane) + 10) lane = next;
    }
    const nitro = race.nitro;
    if (mode !== 'none' && nitro !== null && nitro.count < 2) {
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
    const press =
      !brake && kept && (mode === 'once' || (mode === 'smart' && clear(lane) >= SMART_CLEAR));
    const command: InputCommand = {
      steer: steerTo(race.car, path, laneCentre(ROAD_LAYOUT, lane)),
      brake,
      ...(press && { nitro: true }),
    };
    const before = race;
    race = stepRace(race, command, path);
    if (race.crash.last !== before.crash.last) crashes += 1;
    if (race.nitro && before.nitro && race.nitro.start !== before.nitro.start) used += 1;
    if (race.nitro?.lastTaken !== before.nitro?.lastTaken) taken += 1;
  }
  return {
    overtakes: race.overtakes.count - startCount,
    crashes,
    used,
    taken,
    busted: race.result?.reason === 'busted' ? 1 : 0,
  };
}

const run = process.env.NITRO_BALANCE === '1';
const SEEDS = Number(process.env.NITRO_SEEDS ?? 200);

describe.skipIf(!run)('the nitro’s balance (spec 033 SC-004)', () => {
  it(`${SEEDS} seeds × days 1 to 5`, () => {
    const rows: string[] = [
      '| Day | Overtakes, no nitro | Once | Smart | Gain, best (%) | Crashes no / once / smart | Nitros used once / smart | Canisters once / smart | Busted no / once / smart |',
      '|---|---|---|---|---|---|---|---|---|',
    ];
    let worst = 0;
    const f = (n: number) => (n / SEEDS).toFixed(1);
    for (let day = 1; day <= 5; day++) {
      const zero = () => ({ overtakes: 0, crashes: 0, used: 0, taken: 0, busted: 0 });
      const sum = { none: zero(), once: zero(), smart: zero() };
      for (let seed = 1; seed <= SEEDS; seed++) {
        for (const mode of ['none', 'once', 'smart'] as const) {
          const r = driveDay(seed, day, mode);
          const s = sum[mode];
          s.overtakes += r.overtakes;
          s.crashes += r.crashes;
          s.used += r.used;
          s.taken += r.taken;
          s.busted += r.busted;
        }
      }
      const gain = Math.max(sum.once.overtakes, sum.smart.overtakes) / sum.none.overtakes - 1;
      worst = Math.max(worst, gain);
      rows.push(
        `| ${day} | ${f(sum.none.overtakes)} | ${f(sum.once.overtakes)} | ${f(sum.smart.overtakes)} | ${(gain * 100).toFixed(1)} | ${f(sum.none.crashes)} / ${f(sum.once.crashes)} / ${f(sum.smart.crashes)} | ${f(sum.once.used)} / ${f(sum.smart.used)} | ${f(sum.once.taken)} / ${f(sum.smart.taken)} | ${sum.none.busted} / ${sum.once.busted} / ${sum.smart.busted} |`,
      );
    }
    writeFileSync('nitro-balance.md', rows.join('\n') + '\n');
    expect(worst).toBeGreaterThan(-1);
  }, 7_200_000);
});
