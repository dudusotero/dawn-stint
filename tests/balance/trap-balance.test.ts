/**
 * Spec 036 SC-006: the speed trap's balance with spec 033's standard driver, run by hand only
 * (`TRAP_BALANCE=1 pnpm exec vitest run tests/balance/trap-balance.test.ts`; `TRAP_SEEDS` sets the
 * number of seeds, 100 by default). Each of days 2 to 5 is driven alone from its sunrise with that
 * day's own target, its one trap met by three behaviours: fast (ignores the trap), line (brakes to
 * 120 km/h only in the last 60 m, the old dodge) and clean (brakes just in time so the whole stretch
 * is at 120 or less, one lane right when clear). No nitro is pressed, so a rewarded nitro never changes
 * the drive, and the old rule's fine is computed on the same run from the line's reading (plan D13).
 * It writes the table to `trap-balance.md` in the working directory.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { BRAKE_DECELERATION } from '../../src/core/car';
import {
  FINE,
  SPEED_LIMIT_SHOWN,
  STRETCH_LENGTH,
  nextTrap,
  speedShown,
} from '../../src/core/police';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from '../../src/core/road';
import { createRoadPath, type RoadPath } from '../../src/core/road-path';
import { trafficBetween, vehicleOffset, type Vehicle } from '../../src/core/traffic';
import { steerTo } from '../core/nitro-helpers';

type Mode = 'fast' | 'line' | 'clean';

const CAR = startCarPlace(ROAD_LAYOUT);
const LOOK = 200;
/** Seconds lost are measured where the car's centre is this far past the trap. */
const PAST = 300;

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

interface Run {
  overtakes: number;
  /** Overtakes left added by the stretch rule's fine (the race's own). */
  fineNew: number;
  /** Overtakes left the old line rule would have added: the line's reading above 120. */
  fineOld: number;
  finedNew: number;
  finedOld: number;
  nitros: number;
  crashes: number;
  busted: number;
  /** The tick the centre was `PAST` metres beyond the trap, or null. */
  pastTick: number | null;
}

function driveDay(seed: number, day: number, mode: Mode): Run {
  const path: RoadPath = createRoadPath(seed);
  let race = createRace(seed, { startDay: day, path });
  const trap = nextTrap(seed, race.car.distance);
  let lane = 1;
  let braking = false;
  const out: Run = {
    overtakes: 0,
    fineNew: 0,
    fineOld: 0,
    finedNew: 0,
    finedOld: 0,
    nitros: 0,
    crashes: 0,
    busted: 0,
    pastTick: null,
  };
  const startCount = race.overtakes.count;
  const end = race.tick + DAY_TICKS;
  while (race.tick < end && race.result === null) {
    const plan = race.traffic;
    const near = plan
      ? trafficBetween(plan, race.tick, race.car.distance - 10, race.car.distance + LOOK + 10)
      : [];
    const clear = (l: number) => clearAt(race, near, laneCentre(ROAD_LAYOUT, l));
    const d = race.car.distance;
    const guarded = mode === 'clean' && d >= trap.signPlace && d < trap.place;
    for (const next of [lane - 1, lane + 1]) {
      if (next >= 0 && next < ROAD_LAYOUT.laneCount && clear(next) >= clear(lane) + 10) lane = next;
    }
    // Clean: one lane right (the slowest) when it is clear, from the sign to the line.
    if (guarded && lane < ROAD_LAYOUT.laneCount - 1 && clear(lane + 1) >= 40) lane += 1;
    const ahead = aheadOf(race, near);
    const closing = ahead === null ? 0 : Math.max(0, race.car.speed - ahead.speed);
    const shown = speedShown(race.car.speed);
    // Clean brakes just in time to be at 116 or less at the stretch's start, then holds 112 to 116;
    // line brakes from 60 m before the trap as the old dodge did.
    const reach = Math.max(0, (race.car.speed ** 2 - 23.2 ** 2) / (2 * BRAKE_DECELERATION)) + 5;
    const start = trap.place - STRETCH_LENGTH;
    if (mode === 'clean') {
      const zone = d >= start - reach && d < trap.place;
      braking = zone && (braking ? shown > 112 : shown > 116);
    } else {
      const zone = mode === 'line' && d >= trap.place - 60 && d < trap.place;
      braking = zone && (braking ? shown > 100 : shown > 110);
    }
    const brake = braking || (ahead !== null && ahead.gap < 2 + 0.6 * closing);
    const command: InputCommand = {
      steer: steerTo(race.car, path, laneCentre(ROAD_LAYOUT, lane)),
      brake,
    };
    const before = race;
    race = stepRace(race, command, path);
    if (race.crash.last !== before.crash.last) out.crashes += 1;
    const pass = race.police.lastPass;
    if (pass !== before.police.lastPass && pass !== null) {
      out.nitros += pass.reward;
      const fine = race.police.lastFine;
      if (fine !== null && fine.tick === race.tick) {
        out.fineNew = fine.added;
        out.finedNew = 1;
      }
      const dayBefore = before.day;
      if (dayBefore && !dayBefore.met && pass.shown > SPEED_LIMIT_SHOWN) {
        out.fineOld = Math.min(FINE, dayBefore.target - dayBefore.left);
        out.finedOld = 1;
      }
    }
    if (out.pastTick === null && race.car.distance >= trap.place + PAST) out.pastTick = race.tick;
  }
  out.overtakes = race.overtakes.count - startCount;
  out.busted = race.result?.reason === 'busted' ? 1 : 0;
  return out;
}

const run = process.env.TRAP_BALANCE === '1';
const SEEDS = Number(process.env.TRAP_SEEDS ?? 100);

describe.skipIf(!run)('the speed trap’s balance (spec 036 SC-006)', () => {
  it(`${SEEDS} seeds × days 2 to 5`, () => {
    const rows: string[] = [
      '| Day | Old rule: fast net | Old rule: line net (lost s) | New rule: fast net | New rule: line net | New rule: clean net (lost s) | Fined % fast / line / clean (new) | Clean nitros per trap | Clean better / fast better / tie (new, %) | Crashes fast / line / clean | Busted fast / line / clean |',
      '|---|---|---|---|---|---|---|---|---|---|---|',
    ];
    let alwaysOne = false;
    const f = (n: number) => (n / SEEDS).toFixed(1);
    const pct = (n: number) => Math.round((100 * n) / SEEDS);
    for (let day = 2; day <= 5; day++) {
      const zero = () => ({
        overtakes: 0,
        netOld: 0,
        netNew: 0,
        finedNew: 0,
        nitros: 0,
        crashes: 0,
        busted: 0,
        lost: 0,
        lostRuns: 0,
      });
      const sum = { fast: zero(), line: zero(), clean: zero() };
      let cleanBetter = 0;
      let fastBetter = 0;
      for (let seed = 1; seed <= SEEDS; seed++) {
        const runs = {
          fast: driveDay(seed, day, 'fast'),
          line: driveDay(seed, day, 'line'),
          clean: driveDay(seed, day, 'clean'),
        };
        for (const mode of ['fast', 'line', 'clean'] as const) {
          const r = runs[mode];
          const s = sum[mode];
          s.overtakes += r.overtakes;
          s.netOld += r.overtakes - r.fineOld;
          s.netNew += r.overtakes - r.fineNew;
          s.finedNew += r.finedNew;
          s.nitros += r.nitros;
          s.crashes += r.crashes;
          s.busted += r.busted;
          if (r.pastTick !== null && runs.fast.pastTick !== null) {
            s.lost += (r.pastTick - runs.fast.pastTick) / 60;
            s.lostRuns += 1;
          }
        }
        const clean = runs.clean.overtakes - runs.clean.fineNew;
        const fast = runs.fast.overtakes - runs.fast.fineNew;
        if (clean > fast) cleanBetter += 1;
        else if (fast > clean) fastBetter += 1;
      }
      if (cleanBetter === SEEDS || fastBetter === SEEDS) alwaysOne = true;
      const lost = (s: { lost: number; lostRuns: number }) =>
        (s.lostRuns === 0 ? 0 : s.lost / s.lostRuns).toFixed(1);
      rows.push(
        `| ${day} | ${f(sum.fast.netOld)} | ${f(sum.line.netOld)} (${lost(sum.line)}) | ${f(sum.fast.netNew)} | ${f(sum.line.netNew)} | ${f(sum.clean.netNew)} (${lost(sum.clean)}) | ${pct(sum.fast.finedNew)} / ${pct(sum.line.finedNew)} / ${pct(sum.clean.finedNew)} | ${(sum.clean.nitros / SEEDS).toFixed(2)} | ${pct(cleanBetter)} / ${pct(fastBetter)} / ${pct(SEEDS - cleanBetter - fastBetter)} | ${f(sum.fast.crashes)} / ${f(sum.line.crashes)} / ${f(sum.clean.crashes)} | ${sum.fast.busted} / ${sum.line.busted} / ${sum.clean.busted} |`,
      );
    }
    writeFileSync('trap-balance.md', rows.join('\n') + '\n');
    // Neither behaviour may net more on every seed of a day (SC-006).
    expect(alwaysOne).toBe(false);
  }, 7_200_000);
});
