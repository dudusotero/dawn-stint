import { beforeAll, describe, expect, it } from 'vitest';
import {
  ENGINE_A,
  ENGINE_B,
  ENGINE_C,
  characterOf,
  settledEngine,
  stepEngine,
  type EngineState,
} from '../../src/audio/engine-drive';
import { renderEngine } from '../../src/audio/engine-sound';
import type { EngineKey } from '../../src/assets/manifest';
import type { RaceState } from '../../src/core/race';
import {
  bands,
  dB,
  noteAt,
  raceAt,
  record,
  repetition,
  rms,
  scriptSpeeds,
  soundDesk,
  type Recording,
} from './recording';

/** The engine after each tick of `speeds`, from a settled start at the first. */
function drive(speeds: readonly number[], engine = ENGINE_A): EngineState[] {
  const out = [settledEngine(engine, speeds[0]!)];
  for (let k = 1; k < speeds.length; k++) {
    out.push(stepEngine(engine, out[k - 1]!, speeds[k - 1]!, speeds[k]!));
  }
  return out;
}

/** `from` and the speeds of the `ticks` after it, changing by `perSecond` until `low` or `high`. */
function speeds(from: number, perSecond: number, ticks: number, low = 0, high = 40): number[] {
  const out = [from];
  for (let k = 0; k < ticks; k++) {
    out.push(Math.min(high, Math.max(low, out[k]! + perSecond / 60)));
  }
  return out;
}

/** The rules' acceleration, brake and slowing down off the road (m/s each second). */
const PULL = 40 / 4.5;
const BRAKE = -16;
const OFF_ROAD = -26 / 3;

/** The ticks on which the gear changes. */
const changes = (states: readonly EngineState[]) =>
  states.flatMap((s, k) => (k > 0 && s.gear !== states[k - 1]!.gear ? [k] : []));

function expectRow(state: EngineState, gear: number, revs: number, load: number): void {
  expect(state.gear).toBe(gear);
  expect(Math.abs(state.revs / revs - 1)).toBeLessThan(0.05);
  expect(Math.abs(state.load - load)).toBeLessThan(0.05);
}

describe('SC-001: the gears, the revs and the load', () => {
  it('pulls away through four gears and settles at a calmer note (US1-1, US1-2)', () => {
    const states = drive(speeds(0, PULL, 400));
    expectRow(states[0]!, 1, 850, 0.22);
    expectRow(states[60]!, 1, 3669, 1);
    expectRow(states[135]!, 2, 4765, 1);
    expectRow(states[200]!, 3, 4653, 1);
    expectRow(states[300]!, 4, 3920, 0.5);
    const ups = changes(states);
    expect(ups).toHaveLength(3);
    [81, 149, 223].forEach((tick, i) => {
      expect(Math.abs(ups[i]! - tick)).toBeLessThanOrEqual(1);
      expect(states[ups[i]! - 1]!.revs).toBeGreaterThan(4900);
    });
  });

  it('lets go under the brake and steps down to idle (US2-1)', () => {
    const states = drive(speeds(40, BRAKE, 180));
    expect(states[12]!.load).toBeLessThan(0.15);
    expectRow(states[30]!, 4, 3233, 0.1);
    expectRow(states[60]!, 3, 3978, 0.1);
    expectRow(states[100]!, 2, 3487, 0.1);
    expectRow(states[180]!, 1, 850, 0.22);
    const downs = changes(states);
    expect(downs).toHaveLength(3);
    [42, 83, 121].forEach((tick, i) => expect(Math.abs(downs[i]! - tick)).toBeLessThanOrEqual(1));
  });

  it('changes no gear at any steady speed, the shoulder’s and the barrier’s included (US3-2)', () => {
    for (let speed = 0; speed <= 40; speed += 0.5) {
      expect(changes(drive(speeds(speed, 0, 600)))).toEqual([]);
    }
    const shoulder = speeds(40, OFF_ROAD, 800, 14);
    const barrier = speeds(shoulder.at(-1)!, OFF_ROAD, 700, 8);
    const states = drive([...shoulder, ...barrier]);
    // 14 m/s is reached after 180 ticks, and 8 m/s about 42 ticks after leaving it.
    expect(changes(states).filter((tick) => tick > 181)).toEqual([]);
    expectRow(states.at(-1)!, 2, 1960, 0.5);
    expectRow(drive(speeds(0, PULL, 600, 0, 8)).at(-1)!, 1, 3520, 0.5);
  });

  it('drops to second gear in two ticks in a crash, and pulls away from there (US2-2)', () => {
    const after = [40, ...speeds(12, PULL, 120)];
    const states = drive(after);
    expect(states.slice(0, 3).map((s) => s.gear)).toEqual([4, 3, 2]);
    const next = changes(states)[2]!;
    expect(after[next]).toBeGreaterThan(22);
    expect(after[next - 1]).toBeLessThanOrEqual(22);
  });

  it('starts settled in the middle, and the revs never fall on the way to 33 m/s', () => {
    const states = drive(speeds(20, PULL, 200, 0, 33));
    expectRow(states[0]!, 3, 3200, 0.5);
    for (let k = 1; k < states.length; k++) {
      expect(states[k]!.revs).toBeGreaterThanOrEqual(states[k - 1]!.revs - 1e-6);
    }
  });

  it('is in the same state with a tick per frame and with 600', () => {
    const engines = [1, 600].map((perFrame) => {
      const { audio } = soundDesk();
      audio.begin(PROFILE[0]!);
      for (let k = 1; k <= 600; k++) {
        audio.tick(PROFILE[k - 1]!, PROFILE[k]!);
        if (k % perFrame === 0) audio.frame(0);
      }
      return audio.view(true, 100, false)!.engine;
    });
    expect(engines[1]).toEqual(engines[0]);
  });
});

const PROFILE = scriptSpeeds().map((s, k) => raceAt(k, s.speed, s.brake));

/** The table of SC-002: the window, its loudness against 7 to 10 s and its five bands. */
const TABLE: readonly {
  from: number;
  to: number;
  level: number;
  wanted?: readonly number[];
}[] = [
  { from: 0.3, to: 1.4, level: -7.4, wanted: [-7.2, -4.8, -17.5, -30.7, -50.1] },
  { from: 2.0, to: 2.8, level: 1.9, wanted: [-8.4, -4.4, -15.6, -24.2, -36.0] },
  { from: 3.2, to: 3.9, level: 2.1 },
  { from: 4.4, to: 5.1, level: 1.7, wanted: [-11.1, -3.7, -14.7, -22.4, -33.2] },
  { from: 7, to: 10, level: 0, wanted: [-8.4, -4.7, -18.4, -27.4, -41.6] },
  { from: 11.15, to: 11.5, level: -5.7 },
  { from: 19.2, to: 21, level: -4.7, wanted: [-7.7, -4.8, -17.3, -29.7, -47.6] },
];

function expectBands(
  x: Float32Array,
  from: number,
  to: number,
  wanted: readonly number[],
  above = 4,
): void {
  const found = bands(x, from, to);
  for (const i of [0, 1, 2]) expect(Math.abs(found[i]! - wanted[i]!)).toBeLessThanOrEqual(3);
  expect(Math.abs(found[3]! - wanted[3]!)).toBeLessThanOrEqual(4);
  expect(found[4]!).toBeLessThanOrEqual(wanted[4]! + above);
}

/** No sample over `most` times `unit`, and no two neighbours more than `apart` times it apart. */
function expectSmooth(x: Float32Array, unit: number, most: number, apart: number): void {
  let peak = 0;
  let step = 0;
  for (let i = 1; i < x.length; i++) {
    peak = Math.max(peak, Math.abs(x[i]!));
    step = Math.max(step, Math.abs(x[i]! - x[i - 1]!));
  }
  expect(peak / unit).toBeLessThanOrEqual(most);
  expect(step / unit).toBeLessThanOrEqual(apart);
}

/** The race's whole sound at night, with the target met, the turn of the day and a crash. */
function expectNoClip(engine: EngineKey): void {
  const before: RaceState['day'] = {
    number: 1,
    target: 60,
    left: 1,
    met: false,
    firstTarget: 60,
    surplus: 0,
    carried: 0,
  };
  const loud = PROFILE.map((state) => ({
    ...state,
    day: state.tick < 480 ? before : { ...before, number: 2 },
    crash: {
      ...state.crash,
      last: state.tick < 600 ? null : ({ tick: 600 } as RaceState['crash']['last']),
    },
  }));
  const { all } = record(loud, { engine, dayOffset: 132 * 60 });
  // The cues at 8 s are in it.
  expect(rms(all, 8, 8.3)).toBeGreaterThan(1.1 * rms(all, 7, 7.3));
  expect(all.every((v) => Math.abs(v) < 1)).toBe(true);
}

describe('SC-002: close to sample A over the script’s drive', () => {
  let made: Recording;
  let unit: number;
  beforeAll(() => {
    made = record(PROFILE);
    unit = rms(made.engine, 7, 10);
  });

  it('changes gear when the sample does', () => {
    const at = made.gears.flatMap((g, k) => (k > 0 && g !== made.gears[k - 1] ? [k / 60] : []));
    const sample = [2.85, 3.97, 5.21, 11.69, 13.57, 19.69, 20.37, 21.0];
    expect(at).toHaveLength(sample.length);
    at.forEach((time, i) => expect(Math.abs(time - sample[i]!)).toBeLessThanOrEqual(0.05));
  });

  it('plays the firing note of the script’s revs within 2%', () => {
    const states = drive(PROFILE.map((s) => s.car.speed));
    for (const time of [2.6, 3.3, 4.2, 6, 8, 10, 14.2, 17]) {
      const note = states[Math.round(time * 60)]!.revs / 30;
      expect(Math.abs(noteAt(made.engine, time, note) / note - 1)).toBeLessThanOrEqual(0.02);
    }
  });

  it.each(TABLE)('sounds like the sample from $from to $to s', ({ from, to, level, wanted }) => {
    expect(Math.abs(dB(rms(made.engine, from, to) / unit) - level)).toBeLessThanOrEqual(2);
    if (wanted) expectBands(made.engine, from, to, wanted);
  });

  it('is as loud as the old engine at top speed and never clicks', () => {
    expect(Math.abs(dB(unit / 0.16))).toBeLessThanOrEqual(2);
    expectSmooth(made.engine, unit, 4, 0.5);
  });

  it('never clips with the race’s other sounds at night, the cues and a crash', () => {
    expectNoClip('engine.four');
  });
});

describe('SC-003: no part of it repeats', () => {
  it.each([40, 14, 8])('at a steady %i m/s', (speed) => {
    const steady = Array.from({ length: 14 * 60 + 1 }, (_, k) => raceAt(k, speed));
    expect(repetition(record(steady).engine)).toBeLessThanOrEqual(0.9);
  });
});

describe('SC-004: the character is data, and the engine is light', () => {
  it.each([ENGINE_A, ENGINE_B, ENGINE_C])('takes 3 MB at most', (character) => {
    const { loops, flutter } = renderEngine(character);
    const bytes = loops.reduce((sum, loop) => sum + loop.samples.byteLength, flutter.byteLength);
    expect(bytes).toBeLessThanOrEqual(3e6);
  });

  it('starts its sources once per race, none while driving, and prepares nothing twice', () => {
    const { context, audio } = soundDesk();
    const on = () => context.sources.filter((s) => s.started > 0 && !s.stopped).length;
    audio.begin(PROFILE[0]!);
    const started = context.sources.length;
    const prepared = context.buffers.length;
    // The other nine continuous sounds have one source each.
    expect(started - 9).toBeLessThanOrEqual(16);
    for (let k = 1; k <= 600; k++) {
      audio.tick(PROFILE[k - 1]!, PROFILE[k]!);
      audio.frame(0);
    }
    expect(audio.view(true, 100, false)!.engine.gear).toBe(4);
    expect(context.sources).toHaveLength(started);
    audio.stop();
    expect(on()).toBe(0);
    audio.begin(PROFILE[0]!);
    expect(on()).toBe(started);
    expect(context.sources).toHaveLength(2 * started);
    expect(context.buffers).toHaveLength(prepared);
  });
});

/** Spec 022's SC-002: engines B and C against their samples of issue #83. */
const OTHERS: readonly {
  key: EngineKey;
  topRevs: number;
  /** Firings a turn. */
  pulses: number;
  /** Each window, its loudness against 7 to 10 s and, where the spec has them, its bands. */
  windows: readonly { from: number; to: number; level: number; wanted?: readonly number[] }[];
}[] = [
  {
    key: 'engine.eight',
    topRevs: 3360,
    pulses: 4,
    windows: [
      { from: 0.3, to: 1.4, level: -4.5, wanted: [-4.4, -6.8, -22.9, -39.0, -58.6] },
      { from: 2.0, to: 2.8, level: 2.6, wanted: [-10.8, -3.0, -15.9, -27.5, -40.8] },
      { from: 3.2, to: 3.9, level: 2.9 },
      { from: 4.4, to: 5.1, level: 3.0 },
      { from: 7, to: 10, level: 0, wanted: [-13.8, -2.4, -15.3, -28.6, -44.3] },
      { from: 11.15, to: 11.5, level: -5.4 },
      { from: 19.2, to: 21, level: -4.0 },
    ],
  },
  {
    key: 'engine.six',
    topRevs: 4960,
    pulses: 3,
    windows: [
      { from: 0.3, to: 1.4, level: -3.8, wanted: [-4.3, -5.9, -15.5, -29.2, -49.1] },
      { from: 2.0, to: 2.8, level: 4.5, wanted: [-16.9, -2.9, -10.9, -20.3, -32.9] },
      { from: 3.2, to: 3.9, level: 4.6 },
      { from: 4.4, to: 5.1, level: 4.5 },
      { from: 7, to: 10, level: 0, wanted: [-22.0, -4.8, -6.3, -15.9, -30.6] },
      { from: 11.15, to: 11.5, level: -1.6 },
      { from: 19.2, to: 21, level: -1.7 },
    ],
  },
];

describe.each(OTHERS)('spec 022 SC-002: $key', ({ key, topRevs, pulses, windows }) => {
  let made: Recording;
  let unit: number;
  beforeAll(() => {
    made = record(PROFILE, { engine: key });
    unit = rms(made.engine, 7, 10);
  });

  it.each(windows)('sounds like its sample from $from to $to s', ({ from, to, level, wanted }) => {
    expect(Math.abs(dB(rms(made.engine, from, to) / unit) - level)).toBeLessThanOrEqual(3);
    if (wanted) expectBands(made.engine, from, to, wanted, 6);
  });

  it('plays its firing note within 3%, at its own revs', () => {
    const character = characterOf(key);
    expect(settledEngine(character, 40).revs).toBe(topRevs);
    const driven = PROFILE.map((s) => s.car.speed);
    const states = drive(driven, character);
    for (const time of [2.6, 3.3, 4.2, 6, 8, 10, 14.2, 17]) {
      const note = (states[Math.round(time * 60)]!.revs / 60) * pulses;
      expect(Math.abs(noteAt(made.engine, time, note) / note - 1)).toBeLessThanOrEqual(0.03);
    }
  });

  it('is as loud as the others at top speed, and never clicks', () => {
    expect(Math.abs(dB(unit / 0.16))).toBeLessThanOrEqual(2);
    expectSmooth(made.engine, unit, 5, 0.8);
  });

  it('never clips with the race’s other sounds', () => {
    expectNoClip(key);
  });

  it.each([40, 14, 8])('does not repeat at a steady %i m/s', (speed) => {
    const steady = Array.from({ length: 14 * 60 + 1 }, (_, k) => raceAt(k, speed));
    expect(repetition(record(steady, { engine: key }).engine)).toBeLessThanOrEqual(0.9);
  });
});
