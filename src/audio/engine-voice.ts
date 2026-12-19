/**
 * One engine playing (spec 020, research R1): its loops all start at one time and are played by one
 * signal, the flutter, around 1, times the revs, divided by each loop's own revs, so that they never
 * drift apart. The race and the car screen's preview play their engines with this.
 */
import type { EngineState } from './engine-drive';
import { engineMix } from './engine-sound';
import type { ReadyEngine } from './engines';

/** How fast a gain follows its level (s). */
export const FOLLOW_S = 0.03;
/** An engine's loops start this much later (s), so that the audio thread starts them together. */
export const START_AHEAD_S = 0.05;
/** How fast the engine's note follows its revs (s): they are already smooth, so only a little. */
const REVS_FOLLOW_S = 0.005;

/** Writes audio params, only when their value changes. */
export interface ParamWriter {
  write(param: AudioParam, value: number, follow: number): void;
  /** At once, with no way to it. */
  put(param: AudioParam, value: number): void;
}

export function createParamWriter(context: AudioContext): ParamWriter {
  /** The value last written to each param. */
  const written = new WeakMap<AudioParam, number>();
  return {
    write(param, value, follow) {
      if (Math.abs((written.get(param) ?? 0) - value) < 1e-4) return;
      written.set(param, value);
      param.cancelScheduledValues(context.currentTime);
      param.setTargetAtTime(value, context.currentTime, follow);
    },
    put(param, value) {
      written.set(param, value);
      param.cancelScheduledValues(context.currentTime);
      param.setValueAtTime(value, context.currentTime);
    },
  };
}

export interface EngineVoice {
  /** The loops follow the engine's revs and load. */
  set(state: EngineState): void;
  /** The engine's level at `state`, before the volume. */
  level(state: EngineState): number;
  /** The loops' sources end at `at`, and then `ended` is called. */
  stop(at: number, ended?: () => void): void;
  /** Off at once. */
  cut(): void;
}

/**
 * Starts `engine` at `state` from `at` on, into `out`, whose gain the caller sets. `file`, when there
 * is one, plays in place of the loops: one steady recording at the revs of top speed.
 */
export function startEngineVoice(
  context: AudioContext,
  { put, write }: ParamWriter,
  engine: ReadyEngine,
  file: AudioBuffer | null,
  out: AudioNode,
  at: number,
  state: EngineState,
): EngineVoice {
  const sources: AudioBufferSourceNode[] = [];
  const gains: GainNode[] = [];
  const revs = context.createGain();

  function start(buffer: AudioBuffer, target: AudioNode, drive?: AudioNode): void {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    if (drive) {
      source.playbackRate.value = 0;
      drive.connect(source.playbackRate);
    }
    source.connect(target);
    source.onended = () => {
      source.disconnect();
      target.disconnect();
    };
    source.start(at);
    sources.push(source);
  }

  function play(buffer: AudioBuffer, ownRevs: number): void {
    const rate = context.createGain();
    rate.gain.value = 1 / ownRevs;
    revs.connect(rate);
    const gain = context.createGain();
    gain.connect(out);
    gains.push(gain);
    start(buffer, gain, rate);
  }

  start(engine.flutter, revs);
  if (file) play(file, engine.topRevs);
  else engine.loops.forEach((loop, i) => play(engine.buffers[i]!, loop.revs));
  put(revs.gain, state.revs);
  const weigh = (to: EngineState, write: (param: AudioParam, weight: number) => void): void => {
    if (file) return write(gains[0]!.gain, 1);
    engineMix(engine, to.revs, to.load).weights.forEach((weight, i) =>
      write(gains[i]!.gain, weight),
    );
  };
  weigh(state, put);

  return {
    set(next) {
      write(revs.gain, next.revs, REVS_FOLLOW_S);
      weigh(next, (param, weight) => write(param, weight, FOLLOW_S));
    },
    level: (next) => engineMix(engine, next.revs, next.load).level,
    stop(end, ended) {
      for (const source of sources) source.stop(end);
      if (!ended) return;
      const flutter = sources[0]!;
      flutter.onended = () => {
        flutter.disconnect();
        revs.disconnect();
        ended();
      };
    },
    cut() {
      for (const source of sources) {
        source.stop();
        source.disconnect();
      }
      for (const gain of gains) gain.disconnect();
    },
  };
}
