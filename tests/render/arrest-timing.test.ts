/**
 * Spec 054 SC-004, measured by hand (`ARREST_TIMING=1 pnpm test tests/render/arrest-timing.test.ts`):
 * the time the scene's plan takes on the busting tick (the traffic read once and the search), for
 * every arrest of SC-001's sweep, each the best of 7 warmed runs; the largest of each group is
 * printed for the PR and must stay within one frame at 60 frames a second.
 */
import { describe, expect, it } from 'vitest';
import { bustCar, startArrest } from '../../src/render/arrest';
import { sceneTraffic } from '../../src/render/arrest-traffic';
import { SCRIPTS, SWEEP_SCRIPTS, crashKind, toBust } from './arrest-helpers';

const RUNS = 7;
const FRAME_MS = 16;

describe.skipIf(!process.env.ARREST_TIMING)('the plan’s time on the busting tick (SC-004)', () => {
  it('is at most 16 ms for every arrest of the sweep', () => {
    const largest = { day1: 0, officer: 0 };
    const where = { day1: '', officer: '' };
    for (const script of SWEEP_SCRIPTS) {
      for (const [day, seeds] of [
        [1, 160],
        [2, 80],
      ] as const) {
        for (let seed = 1; seed <= seeds; seed++) {
          const found = toBust(seed, SCRIPTS[script]!, day);
          if (found === null) continue;
          if (day > 1 && crashKind(found.race, found.before) !== 'officer') continue;
          const car = bustCar(found.race);
          let best = Infinity;
          for (let run = 0; run <= RUNS; run++) {
            const pursuer = found.pursuer && structuredClone(found.pursuer);
            const start = performance.now();
            startArrest(
              found.race.tick,
              car,
              pursuer,
              sceneTraffic(found.race, pursuer?.id ?? null),
            );
            const ms = performance.now() - start;
            // The first run warms up and is not counted.
            if (run > 0) best = Math.min(best, ms);
          }
          const group = day === 1 ? 'day1' : 'officer';
          if (best > largest[group]) {
            largest[group] = best;
            where[group] = `${script} day ${day} seed ${seed}`;
          }
        }
      }
    }
    console.log(
      `largest plan time: day 1 ${largest.day1.toFixed(2)} ms (${where.day1}), officer ${largest.officer.toFixed(2)} ms (${where.officer})`,
    );
    expect(Math.max(largest.day1, largest.officer)).toBeLessThanOrEqual(FRAME_MS);
  }, 1_200_000);
});
