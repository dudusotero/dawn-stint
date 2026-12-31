/** Spec 043 SC-002: the ghost's record, written and read back, within 10 cm at every tick; its size. */
import { describe, expect, test } from 'vitest';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { parseDaily, serializeDaily } from '../../src/save/daily-store';
import {
  createRecorder,
  finish,
  record,
  trackAt,
  trackEnd,
  type Track,
} from '../../src/save/ghost-track';

/** Steers left and right every 90 ticks across the lanes and brakes for 40 ticks every 600. */
const weave = (tick: number): InputCommand => ({
  steer: Math.floor(tick / 90) % 2 === 0 ? 8 : -8,
  brake: tick % 600 < 40,
});
const none = (): InputCommand => ({ steer: 0, brake: false });

interface Drive {
  readonly cars: { distance: number; offset: number }[];
  readonly track: Track;
  readonly crashes: number;
  readonly last: RaceState;
}

function drive(
  seed: number,
  keys: (tick: number) => InputCommand,
  ticks: number,
  target = true,
): Drive {
  const path = createRoadPath(seed);
  let race = createRace(seed, { path, ...(target ? {} : { target: false }) });
  const recorder = createRecorder();
  const cars = [{ distance: race.car.distance, offset: race.car.offset }];
  record(recorder, race.car, race.tick);
  let crashes = 0;
  while (race.result === null && race.tick < ticks) {
    const next = stepRace(race, keys(race.tick), path);
    if (next.crash.last !== race.crash.last) crashes += 1;
    race = next;
    cars.push({ distance: race.car.distance, offset: race.car.offset });
    record(recorder, race.car, race.tick);
  }
  return { cars, track: finish(recorder)!, crashes, last: race };
}

/** The track as the store writes it and reads it back. */
function savedAndRead(track: Track): { track: Track; chars: number } {
  const text = serializeDaily({
    date: { year: 2026, month: 12, day: 30 },
    days: 0,
    distance: 1,
    overtakes: 0,
    end: trackEnd(track),
    car: 'earlyRiser',
    improvements: 0,
    track,
  });
  return { track: parseDaily(text)!.track, chars: text.length };
}

function worstError(run: Drive): number {
  const { track } = savedAndRead(run.track);
  let worst = 0;
  run.cars.forEach((car, tick) => {
    const place = trackAt(track, tick);
    worst = Math.max(
      worst,
      Math.abs(place.distance - car.distance),
      Math.abs(place.offset - car.offset),
    );
  });
  return worst;
}

describe('the ghost track (FR-003, SC-002)', () => {
  test('a weaving, braking race with crashes into traffic: within 10 cm at every tick', () => {
    const run = drive(1, weave, 10_800);
    expect(run.crashes).toBeGreaterThan(0);
    expect(trackEnd(run.track)).toBe(run.last.tick);
    expect(worstError(run)).toBeLessThan(0.1);
  });

  test('a race busted by the police (seed 8, no key, at 2 598; spec 049 moved it from seed 3 at 2 072, seed 121 before spec 048): within 10 cm to its end tick', () => {
    const run = drive(8, none, 10_800);
    expect(run.last.result?.reason).toBe('busted');
    expect(run.last.result?.endTick).toBe(2598);
    expect(trackEnd(run.track)).toBe(run.last.result?.endTick);
    expect(worstError(run)).toBeLessThan(0.1);
  });

  test('between ticks it moves smoothly and holds at its end', () => {
    const run = drive(3, weave, 1200);
    const end = trackEnd(run.track);
    expect(trackAt(run.track, end + 50)).toEqual(trackAt(run.track, end));
    const a = trackAt(run.track, 600).distance;
    const b = trackAt(run.track, 600.5).distance;
    const c = trackAt(run.track, 601).distance;
    expect(b).toBeGreaterThanOrEqual(a);
    expect(c).toBeGreaterThanOrEqual(b);
  });

  test('ten days of the same lane-weaving driver are saved in under 200 000 characters', () => {
    const run = drive(2, weave, 108_000, false);
    expect(run.last.tick).toBe(108_000);
    expect(savedAndRead(run.track).chars).toBeLessThan(200_000);
  });
});
