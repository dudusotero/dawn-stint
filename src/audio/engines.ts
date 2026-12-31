/**
 * The engines' loops, prepared on demand and kept for the page (spec 022 FR-008): a few loops per
 * task, so that the picture never waits long and a slow picture, which each task has to wait for, does
 * not hold the engine back (FR-003). The engine asked for last goes first. The samples live in the
 * context's buffers only.
 */
import type { EngineKey } from '../assets/manifest';
import { characterOf, type EngineCharacter } from './engine-drive';
import {
  ENGINE_RATE,
  FLUTTER_RATE,
  renderEngineSteps,
  type EngineBank,
  type EngineLoop,
} from './engine-sound';

/** A task starts no further loop once it has run for this long (ms). */
const TASK_MS = 25;

/** An engine ready to play: what `engineMix` needs, and the loops' buffers in the same order. */
export interface ReadyEngine {
  readonly character: EngineCharacter;
  readonly topRevs: number;
  readonly revs: readonly number[];
  readonly loops: readonly Omit<EngineLoop, 'samples'>[];
  readonly buffers: readonly AudioBuffer[];
  readonly flutter: AudioBuffer;
}

export interface Engines {
  /**
   * Calls `then` with the engine of `key`: at once when it is ready, else when it is. Only the last
   * call's `then` is kept, since one engine sounds at a time.
   */
  want(key: EngineKey, then: (engine: ReadyEngine) => void): void;
}

/** Runs a task later, after the page has had its turn. */
export type Later = (task: () => void) => void;

export function createEngines(
  context: AudioContext,
  later: Later = (task) => void setTimeout(task, 0),
  /** An engine's loops under way already, or null. */
  begun: (key: EngineKey) => Generator<void, EngineBank> | null = () => null,
): Engines {
  const ready = new Map<EngineKey, ReadyEngine>();
  const underWay = new Map<EngineKey, Generator<void, EngineBank>>();
  let wanted: { readonly key: EngineKey; readonly then: (engine: ReadyEngine) => void } | null =
    null;
  let working = false;

  function bufferFor(samples: Float32Array, rate: number): AudioBuffer {
    const buffer = context.createBuffer(1, samples.length, rate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }

  function finish(key: EngineKey, bank: EngineBank): ReadyEngine {
    const engine: ReadyEngine = {
      character: characterOf(key),
      topRevs: bank.topRevs,
      revs: bank.revs,
      loops: bank.loops.map(({ revs, load, loudness }) => ({ revs, load, loudness })),
      buffers: bank.loops.map((loop) => bufferFor(loop.samples, ENGINE_RATE)),
      flutter: bufferFor(bank.flutter, FLUTTER_RATE),
    };
    ready.set(key, engine);
    underWay.delete(key);
    return engine;
  }

  function work(): void {
    working = false;
    if (wanted === null) return;
    const { key, then } = wanted;
    let engine = ready.get(key);
    if (!engine) {
      const until = performance.now() + TASK_MS;
      const steps = underWay.get(key) ?? begun(key) ?? renderEngineSteps(characterOf(key));
      underWay.set(key, steps);
      let step = steps.next();
      while (!step.done && performance.now() < until) step = steps.next();
      if (step.done) engine = finish(key, step.value);
    }
    if (engine) {
      wanted = null;
      then(engine);
    } else {
      schedule();
    }
  }

  function schedule(): void {
    if (working) return;
    working = true;
    later(work);
  }

  return {
    want(key, then) {
      const engine = ready.get(key);
      if (engine) {
        wanted = null;
        then(engine);
        return;
      }
      wanted = { key, then };
      schedule();
    },
  };
}
