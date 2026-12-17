import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../../src/core/car';
import {
  DAY_SECONDS,
  DAY_TICKS,
  PHASE_STARTS,
  offsetForShare,
  timeOfDay,
  type TimeOfDay,
} from '../../src/core/day-clock';
import { STEER_MAX, createRace, stepRace, type InputCommand } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';

const SEED = 11;
const TICKS = 12000;

/** None, right, brake with left, left, none in turn, 150 ticks each. */
function command(i: number): InputCommand {
  const phases: InputCommand[] = [
    { steer: 0, brake: false },
    { steer: STEER_MAX, brake: false },
    { steer: -STEER_MAX, brake: true },
    { steer: -STEER_MAX, brake: false },
    { steer: 0, brake: false },
  ];
  return phases[Math.floor(i / 150) % phases.length] as InputCommand;
}

describe('day clock', () => {
  it('is one day of 180 s in ticks', () => {
    expect(DAY_SECONDS).toBe(180);
    expect(DAY_TICKS).toBe(DAY_SECONDS * TICKS_PER_SECOND);
    expect(DAY_TICKS).toBe(10800);
    expect(PHASE_STARTS.map((p) => p.tick)).toEqual([0, 1080, 5400, 7020]);
  });

  it('starts at the beginning of the sunrise of day 1', () => {
    expect(timeOfDay(0)).toEqual({ day: 1, dayTick: 0, share: 0, seconds: 0, phase: 'sunrise' });
  });

  it('changes phase exactly at the phase starts, on the first and the second day', () => {
    for (const base of [0, DAY_TICKS]) {
      const day = base / DAY_TICKS + 1;
      const expected: ReadonlyArray<readonly [number, TimeOfDay['phase']]> = [
        [1080, 'daylight'],
        [5400, 'dusk'],
        [7020, 'night'],
      ];
      for (const [tick, phase] of expected) {
        const before = timeOfDay(base + tick - 1);
        const at = timeOfDay(base + tick);
        expect(before.phase).not.toBe(phase);
        expect(at.phase).toBe(phase);
        expect(at.day).toBe(day);
      }
      const nextSunrise = timeOfDay(base + DAY_TICKS);
      expect(timeOfDay(base + DAY_TICKS - 1).phase).toBe('night');
      expect(nextSunrise).toEqual({
        day: day + 1,
        dayTick: 0,
        share: 0,
        seconds: 0,
        phase: 'sunrise',
      });
    }
  });

  it('reports the share and the seconds of the tick', () => {
    const t = timeOfDay(DAY_TICKS + 6480);
    expect(t.dayTick).toBe(6480);
    expect(t.share).toBe(0.6);
    expect(t.seconds).toBe(108);
    expect(timeOfDay(100, 50).dayTick).toBe(150);
  });

  it('is the same for two races from one seed with the same commands', () => {
    const pathA = createRoadPath(SEED);
    const pathB = createRoadPath(SEED);
    let a = createRace(SEED);
    let b = createRace(SEED);
    for (let i = 0; i < TICKS; i++) {
      a = stepRace(a, command(i), pathA);
      b = stepRace(b, command(i), pathB);
      expect(timeOfDay(a.tick)).toEqual(timeOfDay(b.tick));
    }
  });

  it('a debug offset changes the time of day only, never the race', () => {
    const offset = offsetForShare(0, 0.6);
    const pathA = createRoadPath(SEED);
    const pathB = createRoadPath(SEED);
    let a = createRace(SEED);
    let b = createRace(SEED);
    for (let i = 0; i < TICKS; i++) {
      a = stepRace(a, command(i), pathA);
      b = stepRace(b, command(i), pathB);
      expect(b).toEqual(a);
      expect(timeOfDay(b.tick, offset)).not.toEqual(timeOfDay(a.tick));
    }
  });

  it('offsetForShare puts the tick at the rounded share, as a whole offset in [0, DAY_TICKS)', () => {
    for (const tick of [0, 1, 59, 1080, 7019, 10799, 10800, 12345, 50000]) {
      for (const share of [0, 0.03, 0.1, 0.25, 0.5, 0.6, 0.97, 0.99995, 0.999]) {
        const offset = offsetForShare(tick, share);
        expect(Number.isInteger(offset)).toBe(true);
        expect(offset).toBeGreaterThanOrEqual(0);
        expect(offset).toBeLessThan(DAY_TICKS);
        expect(timeOfDay(tick, offset).dayTick).toBe(Math.round(share * DAY_TICKS) % DAY_TICKS);
      }
    }
  });
});
