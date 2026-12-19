/**
 * An engine heard on the car screen (spec 022 FR-003): what a race plays from rest with no brake,
 * 4.5 s from idle to top speed through the three changes up, then a fade of 0.5 s. It runs on the
 * context's clock, at the race's level, and one at a time.
 */
import type { EngineKey } from '../assets/manifest';
import { ACCELERATION, TICKS_PER_SECOND, TOP_SPEED } from '../core/car';
import { settledEngine, stepEngine, type EngineState } from './engine-drive';
import {
  FOLLOW_S,
  START_AHEAD_S,
  startEngineVoice,
  type EngineVoice,
  type ParamWriter,
} from './engine-voice';
import type { Engines, ReadyEngine } from './engines';

/** From rest to top speed, and the fade after it. */
export const PREVIEW_DRIVE_S = TOP_SPEED / ACCELERATION;
export const PREVIEW_FADE_S = 0.5;
/** A step or leaving: the engine before fades this fast (time constant) and ends this much later. */
const CUT_FADE_S = 0.04;
const CUT_END_S = 0.25;

/** The speed of a car that pulls away from rest with no brake, after `tick` ticks. */
const speedAt = (tick: number): number =>
  Math.min(TOP_SPEED, (tick * ACCELERATION) / TICKS_PER_SECOND);

export interface EnginePreview {
  /** Plays the engine of `key` as soon as it is ready, in place of the one before. */
  play(key: EngineKey): void;
  /** Once per frame: the engine follows the context's clock. */
  frame(): void;
  /** The engine ends, or never starts; `cut` at once, for a hidden page. */
  stop(cut: boolean): void;
  /** The engine heard now, its level before the volume (0 until its loops start), or null. */
  view(): null | {
    readonly engine: EngineKey;
    readonly seconds: number;
    readonly state: EngineState;
    readonly level: number;
  };
}

/** `sounding` is called when an engine starts and when none is left. */
export function createEnginePreview(deps: {
  readonly context: AudioContext;
  readonly bus: AudioNode;
  readonly engines: Engines;
  readonly params: ParamWriter;
  readonly sounding: (on: boolean) => void;
}): EnginePreview {
  const { context, bus, engines, params } = deps;
  let now: {
    readonly key: EngineKey;
    readonly engine: ReadyEngine;
    readonly voice: EngineVoice;
    readonly gain: GainNode;
    /** When the loops start on the context's clock, a little ahead of the call. */
    readonly startAt: number;
    tick: number;
    state: EngineState;
    level: number;
  } | null = null;
  /** The engine asked for and not playing yet. */
  let waiting: EngineKey | null = null;

  function end(cut: boolean): void {
    waiting = null;
    if (now === null) return;
    const { voice, gain } = now;
    now = null;
    if (cut) {
      voice.cut();
      gain.disconnect();
    } else {
      params.write(gain.gain, 0, CUT_FADE_S);
      voice.stop(context.currentTime + CUT_END_S, () => gain.disconnect());
    }
  }

  function start(key: EngineKey, engine: ReadyEngine): void {
    if (waiting !== key) return;
    waiting = null;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(bus);
    const state = settledEngine(engine.character, 0);
    const startAt = context.currentTime + START_AHEAD_S;
    const voice = startEngineVoice(context, params, engine, null, gain, startAt, state);
    now = { key, engine, voice, gain, startAt, tick: 0, state, level: 0 };
    deps.sounding(true);
    follow();
  }

  function follow(): void {
    if (now === null) return;
    const seconds = context.currentTime - now.startAt;
    const left = PREVIEW_DRIVE_S + PREVIEW_FADE_S - seconds;
    if (left <= 0) {
      end(false);
      deps.sounding(false);
      return;
    }
    const tick = Math.floor(seconds * TICKS_PER_SECOND);
    for (; now.tick < tick; now.tick++) {
      const { character } = now.engine;
      now.state = stepEngine(character, now.state, speedAt(now.tick), speedAt(now.tick + 1));
    }
    now.voice.set(now.state);
    now.level = now.voice.level(now.state) * Math.min(1, left / PREVIEW_FADE_S);
    params.write(now.gain.gain, now.level, FOLLOW_S);
  }

  return {
    play(key) {
      end(false);
      waiting = key;
      engines.want(key, (engine) => start(key, engine));
    },
    frame: follow,
    stop(cut) {
      if (now === null && waiting === null) return;
      end(cut);
      deps.sounding(false);
    },
    view: () =>
      now && {
        engine: now.key,
        seconds: Math.max(0, context.currentTime - now.startAt),
        state: now.state,
        level: context.currentTime < now.startAt ? 0 : now.level,
      },
  };
}
