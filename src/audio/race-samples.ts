/**
 * The race's sounds as samples, each rendered once. Ahead: from the first screen's picture on, one
 * sound per task, while the page waits for its first press and nothing moves, so that the first race
 * starts with no standstill (constitution VII). Whatever is not ready at the first race is rendered
 * there. Pure but for `later`: no Web Audio here, and nothing before `ahead()`.
 */
import { RACE_SOUND_KEYS, type EngineKey, type RaceSoundKey } from '../assets/manifest';
import { CHAIN_STEPS } from '../core/close-chain';
import { CAMERA_RATE, renderCamera } from './camera';
import { CLOSE_RATE, renderCloseStep } from './close-sound';
import { characterOf } from './engine-drive';
import { renderEngineSteps, type EngineBank } from './engine-sound';
import type { Later } from './engines';
import { NITRO_RATE, renderNitro } from './nitro-sound';
import { SIREN_RATE, renderSiren } from './siren';
import { SYNTH_RATE, renderSound } from './synth';

export interface Samples {
  readonly samples: Float32Array;
  readonly rate: number;
}

type OneSound = Exclude<RaceSoundKey, 'sound.engine' | 'sound.closePass'>;
/** A race sound, the close pass's at one step of the chain (semitones), or the nitro's. */
export type SampleKey = OneSound | 'nitro' | number;

/** In the order they are rendered ahead: the longest one first, while nothing moves yet. */
export const SAMPLE_KEYS: readonly SampleKey[] = [
  'nitro',
  ...RACE_SOUND_KEYS.filter(
    (key): key is OneSound => key !== 'sound.engine' && key !== 'sound.closePass',
  ),
  ...CHAIN_STEPS,
];

function render(key: SampleKey): Samples {
  if (typeof key === 'number') return { samples: renderCloseStep(key), rate: CLOSE_RATE };
  if (key === 'nitro') return { samples: renderNitro(), rate: NITRO_RATE };
  if (key === 'sound.siren') return { samples: renderSiren(), rate: SIREN_RATE };
  // The speed camera (spec 031 FR-004) in place of the fine's two notes, under the same key.
  if (key === 'sound.fine') return { samples: renderCamera(), rate: CAMERA_RATE };
  return { samples: renderSound(key), rate: SYNTH_RATE };
}

/** Steps that only hand over loops already rendered. */
function* rendered(bank: EngineBank): Generator<void, EngineBank> {
  yield;
  return bank;
}

export interface RaceSamples {
  /** Renders, one sound per task, what no race has taken yet, then the loops of `engine`. */
  ahead(engine: EngineKey): void;
  /** The sound's samples, rendered now unless they are ready; kept no longer. */
  take(key: SampleKey): Samples;
  /** The rendering of the engine's loops, as far as it went ahead, to go on with; null for another. */
  takeEngine(key: EngineKey): Generator<void, EngineBank> | null;
}

export function createRaceSamples(later: Later = (task) => void setTimeout(task, 0)): RaceSamples {
  const ready = new Map<SampleKey, Samples>();
  const waiting = new Set(SAMPLE_KEYS);
  let loops: { readonly key: EngineKey; steps: Generator<void, EngineBank> } | null = null;

  /** One sound, or one of the engine's loops, then the page's turn; false once all is ready. */
  function step(): boolean {
    const [key] = waiting;
    if (key !== undefined) {
      waiting.delete(key);
      ready.set(key, render(key));
      return true;
    }
    if (loops === null) return false;
    const next = loops.steps.next();
    if (next.done) loops.steps = rendered(next.value);
    return !next.done;
  }

  return {
    ahead(engine) {
      loops = { key: engine, steps: renderEngineSteps(characterOf(engine)) };
      const work = (): void => {
        if (step()) later(work);
      };
      later(work);
    },
    take(key) {
      waiting.delete(key);
      const samples = ready.get(key) ?? render(key);
      ready.delete(key);
      return samples;
    },
    takeEngine(key) {
      if (loops?.key !== key) return null;
      const { steps } = loops;
      loops = null;
      return steps;
    },
  };
}
