/** Offline recordings of the race's sounds and the measures of spec 020 (SC-002 and SC-003). */
import { SOUNDS, type EngineKey } from '../../src/assets/manifest';
import { createParamWriter } from '../../src/audio/engine-voice';
import { createEngines } from '../../src/audio/engines';
import { createRaceAudio, type RaceAudio } from '../../src/audio/race-audio';
import { createRaceSamples } from '../../src/audio/race-samples';
import { createRace, type RaceState } from '../../src/core/race';
import { FakeContext, type FakeNode } from './fake-audio';

export const RATE = 44100;
const DT = 1 / 60;
const TAU = Math.PI * 2;

/** The script's speed profile at tick `k`: 24 s, at rest, two pulls to top speed, two brakings. */
export function scriptSpeeds(): { speed: number; brake: boolean }[] {
  const out = [{ speed: 0, brake: false }];
  let speed = 0;
  for (let k = 1; k <= 24 * 60; k++) {
    const t = (k - 1) * DT;
    const brake = (t >= 11 && t < 12.2) || (t >= 19 && t < 21.8);
    if (brake) speed = Math.max(0, speed - 16 * DT);
    else if (t >= 1.5 && t < 19) speed = Math.min(40, speed + (40 / 4.5) * DT);
    out.push({ speed, brake });
  }
  return out;
}

const QUIET = createRace(1, { traffic: false, target: false, weather: false });

/** A race state with nothing in it but the car's speed and the brake. */
export function raceAt(tick: number, speed: number, brake = false): RaceState {
  return {
    ...QUIET,
    tick,
    car: { ...QUIET.car, speed },
    lastCommand: { steer: 0, brake },
  };
}

/** The race's sounds on the stand-in, straight to its output. */
export function soundDesk(engine: EngineKey = 'engine.four') {
  const context = new FakeContext();
  void context.resume();
  const real = context as unknown as AudioContext;
  const audio: RaceAudio = createRaceAudio({
    context: real,
    bus: context.destination as unknown as AudioNode,
    sounds: SOUNDS,
    engine,
    engines: createEngines(real, (task) => task()),
    samples: createRaceSamples(),
    params: createParamWriter(real),
    audible: () => true,
    decode: () => Promise.reject(new Error('no file')),
    warn: () => {},
  });
  return { context, audio };
}

export interface Recording {
  /** The engine alone, and the race's whole sound, at volume 100%. */
  readonly engine: Float32Array;
  readonly all: Float32Array;
  /** The engine's gear after each tick. */
  readonly gears: readonly number[];
}

/** Records `states`, one race tick and one frame each 1/60 s. */
export function record(
  states: readonly RaceState[],
  { engine, dayOffset = 0 }: { engine?: EngineKey; dayOffset?: number } = {},
): Recording {
  const { context, audio } = soundDesk(engine);
  const n = Math.round((states.length - 1) * DT * RATE);
  const out = [new Float32Array(n), new Float32Array(n)] as const;
  let at = 0;
  const gears: number[] = [];
  let nodes: FakeNode[] = [];
  states.forEach((state, k) => {
    context.advance(k * DT, nodes, (blocks) => {
      blocks.forEach((block, b) => out[b]!.set(block.subarray(0, Math.max(0, n - at)), at));
      at = Math.min(n, at + 128);
    });
    if (k === 0) {
      audio.begin(state);
      // The engine's gain is the first the race's sounds connect to the output.
      nodes = [[...context.destination.inputs][0]!, context.destination];
    } else {
      audio.tick(states[k - 1]!, state);
    }
    audio.frame(dayOffset);
    gears.push(audio.view(true, 100, false)!.engine.gear);
  });
  return { engine: out[0], all: out[1], gears };
}

type Filter = (x: number) => number;

/** The script's `bq`. */
function bq(hz: number, q: number, type: 'lp' | 'hp'): Filter {
  const w = (TAU * hz) / RATE;
  const a = Math.sin(w) / (2 * q);
  const c = Math.cos(w);
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c] : [(1 + c) / 2, -(1 + c)];
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = (b[0]! * (x + x2) + b[1]! * x1 + 2 * c * y1 - (1 - a) * y2) / (1 + a);
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

export function rms(x: Float32Array, from: number, to: number): number {
  let sum = 0;
  const a = Math.round(from * RATE);
  const b = Math.round(to * RATE);
  for (let i = a; i < b; i++) sum += x[i]! ** 2;
  return Math.sqrt(sum / (b - a));
}

export const dB = (ratio: number): number => 20 * Math.log10(ratio);

/** One bilinear first-order section of an analogue pole at `hz`: a high-pass s/(s+ω) or a low-pass ω/(s+ω). */
function firstOrder(hz: number, type: 'hp' | 'lp'): Filter {
  const k = 2 * RATE;
  const w = k * Math.tan((Math.PI * hz) / RATE);
  let x1 = 0;
  let y1 = 0;
  return (x) => {
    const y = ((type === 'hp' ? k * (x - x1) : w * (x + x1)) - (w - k) * y1) / (k + w);
    x1 = x;
    y1 = y;
    return y;
  };
}

/** IEC 61672's A curve: poles at 20.6 Hz (×2), 107.7, 737.9 and 12 194 Hz (×2), unscaled. */
function aCurve(): Filter {
  const stages = [
    firstOrder(20.598997, 'hp'),
    firstOrder(20.598997, 'hp'),
    firstOrder(107.65265, 'hp'),
    firstOrder(737.86223, 'hp'),
    firstOrder(12194.217, 'lp'),
    firstOrder(12194.217, 'lp'),
  ];
  return (x) => stages.reduce((v, stage) => stage(v), x);
}

let aGain = 0;

/** The A curve's gain at 1 kHz, measured once on a sine, so the weighting is 0 dB there. */
function aNorm(): number {
  if (aGain > 0) return aGain;
  const f = aCurve();
  let sum = 0;
  let count = 0;
  for (let i = 0; i < RATE; i++) {
    const y = f(Math.sin((TAU * 1000 * i) / RATE));
    if (i >= RATE / 2) {
      sum += y * y;
      count++;
    }
  }
  aGain = Math.sqrt(sum / count) / Math.SQRT1_2;
  return aGain;
}

/** The A-weighted RMS (IEC 61672) of `x` from `from` to `to` s, the filter run from the start. */
export function rmsA(x: Float32Array, from: number, to: number): number {
  const f = aCurve();
  const norm = aNorm();
  const a = Math.round(from * RATE);
  const b = Math.round(to * RATE);
  let sum = 0;
  for (let i = 0; i < b; i++) {
    const y = f(x[i]!) / norm;
    if (i >= a) sum += y * y;
  }
  return Math.sqrt(sum / (b - a));
}

const BANDS = [
  [30, 120],
  [120, 400],
  [400, 1200],
  [1200, 4000],
  [4000, 12000],
] as const;

/** Each band's loudness between `from` and `to` seconds, in dB against the window's own. */
export function bands(x: Float32Array, from: number, to: number): number[] {
  const own = rms(x, from, to);
  return BANDS.map(([low, high]) => {
    const chain = [
      bq(low, 0.7, 'hp'),
      bq(low, 0.7, 'hp'),
      bq(high, 0.7, 'lp'),
      bq(high, 0.7, 'lp'),
    ];
    const a = Math.round(from * RATE);
    const b = Math.round(to * RATE);
    let sum = 0;
    for (let i = Math.max(0, a - 0.3 * RATE); i < b; i++) {
      const y = chain.reduce((v, f) => f(v), x[i]!);
      if (i >= a) sum += y * y;
    }
    return dB(Math.sqrt(sum / (b - a)) / own);
  });
}

/** The note (Hz) heard over 0.12 s around `time`, looked for within 25% of `expected`. */
export function noteAt(x: Float32Array, time: number, expected: number): number {
  const n = Math.round(0.12 * RATE);
  const period = RATE / expected;
  let best = 0;
  let found = 0;
  for (let lag = Math.ceil(period * 0.75); lag <= period * 1.25; lag++) {
    const from = Math.round(time * RATE - (n + lag) / 2);
    let ab = 0;
    let aa = 0;
    let bb = 0;
    for (let i = from; i < from + n; i++) {
      ab += x[i]! * x[i + lag]!;
      aa += x[i]! ** 2;
      bb += x[i + lag]! ** 2;
    }
    const alike = ab / Math.sqrt(aa * bb);
    if (alike > best) {
      best = alike;
      found = lag;
    }
  }
  return RATE / found;
}

/** How much the flutter of the sound's upper part resembles itself 0.25 to 10 s later (SC-003). */
export function repetition(x: Float32Array): number {
  const before = [bq(1000, 0.7, 'hp'), bq(1000, 0.7, 'hp')];
  const after = [bq(25, 0.7, 'lp'), bq(25, 0.7, 'lp'), bq(2, 0.7, 'hp')];
  const slow: number[] = [];
  x.forEach((v, i) => {
    const y = after.reduce((w, f) => f(w), Math.abs(before.reduce((w, f) => f(w), v)));
    if (i % (RATE / 100) === 0) slow.push(y);
  });
  const centred = (from: number) => {
    const part = slow.slice(from, from + 200);
    const mean = part.reduce((s, v) => s + v, 0) / part.length;
    return part.map((v) => v - mean);
  };
  const first = centred(100);
  const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i]!, 0);
  let most = -1;
  for (let lag = 25; lag <= 1000; lag++) {
    const later = centred(100 + lag);
    most = Math.max(most, dot(first, later) / Math.sqrt(dot(first, first) * dot(later, later)));
  }
  return most;
}
