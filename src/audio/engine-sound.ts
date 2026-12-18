/**
 * The engine's sound made in code (spec 020, research R1): the recipe of issue #83 rendered once into
 * a few loops, each at one number of revs and one load. `race-audio.ts` plays all of them together,
 * each at the rate that brings it to the engine's revs, and `engineMix` says how much of each is
 * heard. Every loop holds whole engine cycles, so loops started together stay in step and add up to
 * one engine; they have different lengths and their own irregularities, so the sum does not repeat.
 * Pure: no Web Audio here.
 */
import { TOP_SPEED } from '../core/car';
import { LOAD, revsAt, type EngineCharacter } from './engine-drive';

const TAU = Math.PI * 2;
/** The loops' sample rate, and the flutter's. */
export const ENGINE_RATE = 24000;
export const FLUTTER_RATE = 8000;
/** The engine's level at a steady top speed (FR-008), the same as before spec 020. */
export const ENGINE_TOP_LEVEL = 0.5;
/** Every loop's loudness (RMS): at `ENGINE_TOP_LEVEL` as loud as the engine before spec 020. */
const LOOP_RMS = 0.32;
/** Louder and softer moments are brought this much closer together, as in the recipe. */
const LEVELLING = 0.4;
/** Opens each loop a little more than the recipe: two loops with their own irregularities add up duller. */
const BRIGHTER = 1.25;

export interface EngineLoop {
  readonly revs: number;
  readonly load: number;
  readonly samples: Float32Array;
  /** How loud the recipe is at these revs and load, against a steady top speed. */
  readonly loudness: number;
}

export interface EngineBank {
  /** The revs of a steady top speed, those of a file under `sound.engine` too. */
  readonly topRevs: number;
  /** The loops' revs, rising from the idle's; `loops` has the low load's and the high load's for each. */
  readonly revs: readonly number[];
  readonly loops: readonly EngineLoop[];
  /** A slow, slight unsteadiness of the revs, around 1. */
  readonly flutter: Float32Array;
}

/** The loads the loops are rendered at, but for the idle's: two takes of the load at rest. */
const LOADS = [LOAD.falling, LOAD.rising] as const;
/** About how long the loops last (s), all different. */
const SECONDS = [1.31, 1.47, 1.39, 1.61, 1.83, 2.11, 1.27, 1.43] as const;

type Filter = (x: number) => number;

/** A second-order filter: band-pass, or high-pass at the same Q. */
function biquad(kind: 'band' | 'high', hz: number, q: number, rate: number): Filter {
  const w = (TAU * hz) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const c = Math.cos(w);
  const a0 = 1 + alpha;
  const [b0, b1, b2] = kind === 'band' ? [alpha, 0, -alpha] : [(1 + c) / 2, -(1 + c), (1 + c) / 2];
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - alpha) * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** A deterministic noise source from −1 to 1. */
function noise(seed: number): () => number {
  let s = seed;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 1 | s);
    s ^= s + Math.imul(s ^ (s >>> 7), 61 | s);
    return ((s ^ (s >>> 14)) >>> 0) / 2 ** 31 - 1;
  };
}

/**
 * The recipe at steady revs and load, closed on itself: what goes in (the firings with their
 * irregularities, the noise) comes round with the loop, and the recipe runs over the loop's end
 * first, so its pipes and filters are already in the state the end leaves them in.
 */
function renderLoop(
  engine: EngineCharacter,
  aimRevs: number,
  load: number,
  seconds: number,
  seed: number,
): { revs: number; samples: Float32Array; rms: number } {
  const rate = ENGINE_RATE;
  // An odd number, so that the idle's two takes, only some cycles long, meet again as late as they can.
  const cycles = Math.round((seconds * aimRevs) / 120) | 1;
  const n = Math.round((cycles * 120 * rate) / aimRevs);
  const revs = (cycles * 120 * rate) / n;
  const rnd = noise(seed);

  const pulses = new Float32Array(n);
  for (let cycle = 0; cycle < cycles; cycle++) {
    engine.fire.forEach((share, i) => {
      const at = ((cycle + share + rnd() * 0.0035) * n) / cycles;
      pulses[Math.round(at) % n] = engine.gain[i]! * (1 + rnd() * 0.1) * (0.28 + 0.72 * load);
    });
  }
  const air = new Float32Array(n);
  // White noise as strong in each band as at the recipe's own sample rate.
  const airGain = Math.sqrt(rate / 44100);
  for (let i = 0; i < n; i++) air[i] = rnd() * airGain;

  const pole = (hz: number) => 1 - Math.exp((-TAU * hz) / rate);
  const decay = (s: number) => Math.exp(-1 / (rate * s));
  const wear = 1 + revs / 5000;
  const slow = decay(0.0042 / wear);
  const fast = decay(0.0009 / wear);
  const hissFall = decay(0.006);
  const airPole = pole(2306);
  const pipePole = pole(3023);
  const pipes = engine.pipes.map(([ms, feedback]) => ({
    buffer: new Float32Array(Math.round((ms * rate) / 1000)),
    at: 0,
    feedback,
    low: 0,
  }));
  const form = engine.form.map(([hz, q, gain]) => ({
    filter: biquad('band', hz, q, rate),
    gain,
  }));
  const high1 = biquad('high', 38, 0.7, rate);
  const high2 = biquad('high', 38, 0.7, rate);
  const open = pole(
    Math.min(9000, BRIGHTER * engine.bright * (0.35 + 0.65 * load) * (0.6 + revs / 5500)),
  );
  const push = engine.drive * (0.6 + 0.6 * load);
  const bed = 0.02 + (0.05 * load * revs) / 6000;
  const out = 0.5 + 0.3 * load + 0.35 * Math.min(1, revs / 5500);

  const samples = new Float32Array(n);
  let a = 0;
  let b = 0;
  let hiss = 0;
  let airLow = 0;
  let l1 = 0;
  let l2 = 0;
  let sum = 0;
  const lead = Math.round(rate * 0.15);
  for (let k = -lead; k < n; k++) {
    const i = k < 0 ? k + n : k;
    const pulse = pulses[i]!;
    if (pulse > 0) {
      a += pulse;
      b += pulse;
      hiss = Math.max(hiss, pulse);
    }
    a *= slow;
    b *= fast;
    hiss *= hissFall;
    airLow += (air[i]! - airLow) * airPole;
    const x = (a - b) * 1.1 + airLow * (hiss * engine.hiss + bed);
    let y = x;
    for (const pipe of pipes) {
      const back = pipe.buffer[pipe.at]!;
      pipe.low += (back - pipe.low) * pipePole;
      pipe.buffer[pipe.at] = x - pipe.low * pipe.feedback;
      pipe.at = (pipe.at + 1) % pipe.buffer.length;
      y += back * 0.6;
    }
    y = high2(high1(y));
    let z = y * 0.55;
    for (const { filter, gain } of form) z += filter(y) * gain;
    z = Math.tanh(z * push);
    l1 += (z - l1) * open;
    l2 += (l1 - l2) * open;
    if (k < 0) continue;
    const v = l2 * out;
    samples[k] = v;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / n);
  for (let i = 0; i < n; i++) samples[i] = (samples[i]! / rms) * LOOP_RMS;
  return { revs, samples, rms };
}

function renderFlutter(seed: number): Float32Array {
  const n = FLUTTER_RATE * 5;
  const rnd = noise(seed);
  const raw = Float32Array.from({ length: n }, () => rnd());
  const step = 1 - Math.exp(-1 / (0.057 * FLUTTER_RATE));
  const gain = 0.5 * Math.sqrt(FLUTTER_RATE / 44100);
  const out = new Float32Array(n);
  let value = 0;
  for (let k = -FLUTTER_RATE; k < n; k++) {
    value += (raw[(k + n) % n]! - value) * step;
    if (k >= 0) out[k] = 1 + value * gain;
  }
  return out;
}

/**
 * Everything the engine plays, rendered once and loop by loop: it gives way after each, so that the
 * caller can let the page draw in between (spec 022 FR-008).
 */
export function* renderEngineSteps(engine: EngineCharacter): Generator<void, EngineBank> {
  const topRevs = revsAt(engine, engine.gears.length, TOP_SPEED);
  const highest = engine.gears[0]! * engine.changeUp[0]!;
  const revs = [engine.idle, Math.sqrt(engine.idle * topRevs), topRevs, highest];
  const loops: (ReturnType<typeof renderLoop> & { load: number })[] = [];
  for (const [r, aim] of revs.entries()) {
    for (const [l, ownLoad] of LOADS.entries()) {
      const load = r === 0 ? LOAD.rest : ownLoad;
      const index = r * LOADS.length + l;
      const loop = renderLoop(engine, aim, load, SECONDS[index]!, engine.seed + 101 * index);
      loops.push({ ...loop, load });
      yield;
    }
  }
  const bank = {
    topRevs,
    revs,
    loops: loops.map(({ rms, ...loop }) => ({ ...loop, loudness: rms ** LEVELLING })),
    flutter: renderFlutter(engine.seed + 997),
  };
  const top = engineMix(bank, topRevs, LOAD.steady).level / ENGINE_TOP_LEVEL;
  return { ...bank, loops: bank.loops.map((l) => ({ ...l, loudness: l.loudness / top })) };
}

/** The whole of `renderEngineSteps` at once. */
export function renderEngine(engine: EngineCharacter): EngineBank {
  const steps = renderEngineSteps(engine);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** How much of each loop is heard at `revs` and `load`, and the engine's level (FR-004, FR-008). */
export function engineMix(
  bank: {
    readonly revs: readonly number[];
    readonly loops: readonly Pick<EngineLoop, 'loudness'>[];
  },
  revs: number,
  load: number,
): { readonly weights: readonly number[]; readonly level: number } {
  const high = Math.min(Math.max((load - LOADS[0]) / (LOADS[1] - LOADS[0]), 0), 1);
  let level = 0;
  const weights = bank.loops.map((loop, i) => {
    const r = i >> 1;
    const at = bank.revs[r]!;
    const below = bank.revs[r - 1];
    const above = bank.revs[r + 1];
    let share = 1;
    if (revs < at && below !== undefined) share = Math.max(0, (revs - below) / (at - below));
    if (revs > at && above !== undefined) share = Math.max(0, (above - revs) / (above - at));
    const second = r === 0 ? 0.5 : high;
    const weight = share * (i % 2 === 0 ? 1 - second : second);
    level += weight * loop.loudness;
    return weight;
  });
  return { weights, level: ENGINE_TOP_LEVEL * level };
}
