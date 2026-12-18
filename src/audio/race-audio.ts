/**
 * The race's sounds on the one audio context (spec 012, research R5): a gain node per sound and the
 * sounds' buffers, created once on the first race; one looping source per continuous sound for each
 * race, stopped when the race's sounds stop; the cues as one-shot sources that disconnect when they
 * end. The engine is a set of loops instead (spec 020): all play together, every one at the rate that
 * gives the engine's revs, and the gear, the revs and the load are stepped here with the race's ticks.
 * The levels come from the race's last tick (`race-mix.ts`, `engine-sound.ts`) and are written once per
 * frame, only when they change. It reads the race and never changes it.
 */
import {
  RACE_SOUND_KEYS,
  type RaceSoundKey,
  type SoundKey,
  type SoundSource,
} from '../assets/manifest';
import type { DayPhase } from '../core/day-clock';
import type { RaceState } from '../core/race';
import {
  ENGINE_A,
  settledEngine,
  stepEngine,
  type EngineCharacter,
  type EngineState,
} from './engine-drive';
import {
  ENGINE_RATE,
  FLUTTER_RATE,
  engineMix,
  renderEngine,
  type EngineBank,
} from './engine-sound';
import {
  AMBIENCE_PHASES,
  CUE_LEVELS,
  raceEvents,
  raceMix,
  reportedLevel,
  type DryTyreKind,
  type RaceMix,
  type TyreKind,
} from './race-mix';
import { SYNTH_RATE, renderSound } from './synth';

/** The continuous sounds but the engine, each a looping source for the whole race. */
const LOOPS = [
  'sound.wind',
  'sound.tyres.asphalt',
  'sound.tyres.shoulder',
  'sound.tyres.snow',
  'sound.barrier',
  'sound.ambience.sunrise',
  'sound.ambience.daylight',
  'sound.ambience.dusk',
  'sound.ambience.night',
] as const satisfies readonly RaceSoundKey[];

type CueKind = 'crash' | 'target' | 'dayTurn';
const CUE_KEYS: Readonly<Record<CueKind, RaceSoundKey>> = {
  crash: 'sound.crash',
  target: 'sound.target',
  dayTurn: 'sound.dayTurn',
};
const DRY_TYRE_KEYS: Readonly<Record<Exclude<DryTyreKind, 'none'>, RaceSoundKey>> = {
  asphalt: 'sound.tyres.asphalt',
  shoulder: 'sound.tyres.shoulder',
};
const AMBIENCE_KEYS: Readonly<Record<DayPhase, RaceSoundKey>> = {
  sunrise: 'sound.ambience.sunrise',
  daylight: 'sound.ambience.daylight',
  dusk: 'sound.ambience.dusk',
  night: 'sound.ambience.night',
};

/** How fast a gain follows its level (s); the end's fade and the stop's are slower. */
const FOLLOW_S = 0.03;
const FADE_S = 0.1;
/** How fast the engine's note follows its revs (s): they are already smooth, so only a little. */
const REVS_FOLLOW_S = 0.005;
/** The engine's loops start this much later (s), so that the audio thread starts them together. */
const START_AHEAD_S = 0.05;
/** The sources stop this long after the fade starts. */
const STOP_AFTER_S = 1;

export type EventKind = 'crash' | 'barrier' | 'target' | 'dayTurn';

interface Voice {
  readonly playing: boolean;
  readonly level: number;
}

/** The snapshot's `audio.race` block (contracts/debug-api.md). */
export interface RaceSoundView {
  readonly on: boolean;
  readonly tick: number;
  /** The revs per minute, the gear (1 to 4) and the load (0 to 1) of `tick` (spec 020 FR-008). */
  readonly engine: Voice & {
    readonly revs: number;
    readonly gear: number;
    readonly load: number;
  };
  readonly wind: Voice;
  readonly tyres: Voice & {
    readonly kind: TyreKind;
    readonly snow: Voice;
    readonly dry: Voice & { readonly kind: DryTyreKind };
  };
  readonly scrape: Voice;
  readonly ambience: { readonly inForce: DayPhase } & Readonly<Record<DayPhase, Voice>>;
  readonly events: Readonly<Record<EventKind, number>>;
  readonly played: Readonly<Record<CueKind, number>>;
  readonly lastEvent: null | { readonly kind: EventKind; readonly tick: number };
  readonly sources: Readonly<Record<RaceSoundKey, 'file' | 'generated'>>;
}

export interface RaceAudio {
  /**
   * The race on screen, at `state`, sounds from now on: the counts are reset, or go on after a
   * `hold`, and a source per continuous sound starts. Does nothing while the sounds are on.
   */
  begin(state: RaceState): void;
  /** Called after every tick of the race with the states before and after it. */
  tick(before: RaceState, after: RaceState): void;
  /**
   * The race on screen is only watched from now on, at `state` (spec 014 FR-002): the ambience goes
   * on alone and no cue plays, until the next `begin`.
   */
  watch(state: RaceState): void;
  /** Once per frame while the race is shown: the gains follow the last tick; queued cues play once. */
  frame(dayOffset: number): void;
  /** The race's screen is left: the gains fade and the sources stop a second later. */
  stop(): void;
  /**
   * The race is paused (spec 017 FR-007): every sound falls silent, a cue under way too, until the
   * next `begin`, which goes on with the same counts. `cut` ends them at once, for a page that is
   * hidden, whose context stops before a fade could pass. Does nothing while the sounds are off.
   */
  hold(cut: boolean): void;
  /** Null before the first race. */
  view(running: boolean, volume: number, muted: boolean): RaceSoundView | null;
}

export interface RaceAudioDeps {
  readonly context: AudioContext;
  /** Where every race sound goes (the master gain applies the volume and the mute). */
  readonly bus: AudioNode;
  readonly sounds: Readonly<Record<SoundKey, SoundSource>>;
  /** The car's engine; the game ships engine A only (spec 020 FR-006). */
  readonly engine?: EngineCharacter;
  /** Whether a cue would be heard now: the context runs and the master gain is above 0. */
  readonly audible: () => boolean;
  readonly decode: (url: string) => Promise<AudioBuffer>;
  readonly warn: (topic: string, error: unknown) => void;
}

function zeroCounts<K extends string>(keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
}

export function createRaceAudio(deps: RaceAudioDeps): RaceAudio {
  const { context, bus, sounds, engine: character = ENGINE_A } = deps;
  const buffers = new Map<RaceSoundKey, AudioBuffer>();
  const files = new Map<RaceSoundKey, AudioBuffer>();
  const gains = new Map<RaceSoundKey, GainNode>();
  let sources: AudioBufferSourceNode[] = [];
  /** The value last written to each param. */
  const written = new Map<AudioParam, number>();
  /** The engine's loops, their buffers and a gain for each, into the gain of `sound.engine`. */
  let bank: EngineBank | null = null;
  let engineBuffers: AudioBuffer[] = [];
  let flutterBuffer: AudioBuffer | null = null;
  let engineGains: GainNode[] = [];
  /** The gain whose value is the engine's revs, for the sources now on. */
  let revsGain: GainNode | null = null;
  /** Loops stopped but still fading out, and the cues under way. */
  const fading = new Set<AudioBufferSourceNode>();
  const cues = new Set<AudioBufferSourceNode>();
  let built = false;

  let latest: RaceState | null = null;
  /** The engine at `latest`'s tick. */
  let engine: EngineState | null = null;
  let on = false;
  /** Off because the race is paused: the next `begin` keeps the counts. */
  let held = false;
  /** The cues' gains were faded by a hold. */
  let cuesOff = false;
  let watched = false;
  let dayOffset = 0;
  const queued = new Set<CueKind>();
  let events = zeroCounts<EventKind>(['crash', 'barrier', 'target', 'dayTurn']);
  let played = zeroCounts<CueKind>(['crash', 'target', 'dayTurn']);
  let lastEvent: RaceSoundView['lastEvent'] = null;

  function bufferFor(samples: Float32Array, rate: number): AudioBuffer {
    const buffer = context.createBuffer(1, samples.length, rate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }

  function build(): void {
    if (built) return;
    built = true;
    for (const key of RACE_SOUND_KEYS) {
      if (key !== 'sound.engine') buffers.set(key, bufferFor(renderSound(key), SYNTH_RATE));
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(bus);
      gains.set(key, gain);
      const url = sounds[key].url;
      if (url !== null) {
        deps.decode(url).then(
          (decoded) => files.set(key, decoded),
          (error: unknown) => deps.warn(`the sound ${key} could not be loaded`, error),
        );
      }
    }
    for (const kind of Object.keys(CUE_KEYS) as CueKind[]) {
      gains.get(CUE_KEYS[kind])!.gain.value = CUE_LEVELS[kind];
    }
    bank = renderEngine(character);
    engineBuffers = bank.loops.map((loop) => bufferFor(loop.samples, ENGINE_RATE));
    flutterBuffer = bufferFor(bank.flutter, FLUTTER_RATE);
    engineGains = bank.loops.map(() => {
      const gain = context.createGain();
      gain.connect(gains.get('sound.engine')!);
      return gain;
    });
  }

  function drop(nodes: Set<AudioBufferSourceNode>): void {
    for (const node of nodes) node.disconnect();
    nodes.clear();
  }

  /** Fades the cues under way, or after a hold ends them and gives their gains back their levels. */
  function silenceCues(off: boolean): void {
    if (off === cuesOff) return;
    cuesOff = off;
    if (!off) drop(cues);
    const now = context.currentTime;
    for (const kind of Object.keys(CUE_KEYS) as CueKind[]) {
      const param = gains.get(CUE_KEYS[kind])!.gain;
      param.cancelScheduledValues(now);
      if (off) param.setTargetAtTime(0, now, FADE_S);
      else param.setValueAtTime(CUE_LEVELS[kind], now);
    }
  }

  function bufferOf(key: RaceSoundKey): AudioBuffer {
    return files.get(key) ?? buffers.get(key)!;
  }

  function release(at: number): void {
    for (const source of sources) {
      fading.add(source);
      source.onended = () => {
        source.disconnect();
        fading.delete(source);
      };
      try {
        source.stop(at);
      } catch {
        source.disconnect();
      }
    }
    sources = [];
  }

  function write(param: AudioParam, value: number, follow: number): void {
    if (Math.abs((written.get(param) ?? 0) - value) < 1e-4) return;
    written.set(param, value);
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(value, context.currentTime, follow);
  }

  /** Writes a param at once, with no way to it. */
  function put(param: AudioParam, value: number): void {
    written.set(param, value);
    param.cancelScheduledValues(context.currentTime);
    param.setValueAtTime(value, context.currentTime);
  }

  /** A looping source from `at` on; `drive`, when given, is its whole playback rate. */
  function startLoop(buffer: AudioBuffer, target: AudioNode, at: number, drive?: AudioNode): void {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    if (drive) {
      source.playbackRate.value = 0;
      drive.connect(source.playbackRate);
    }
    source.connect(target);
    source.start(at);
    sources.push(source);
  }

  /**
   * Starts the engine's loops at one time, all played by one signal: the flutter, around 1, times the
   * revs, divided by each loop's own revs, so that they never drift apart. A file is one loop at the
   * revs of top speed.
   */
  function startEngine(at: number): void {
    const { loops, topRevs } = bank!;
    const file = files.get('sound.engine');
    const out = gains.get('sound.engine')!;
    const revs = context.createGain();
    startLoop(flutterBuffer!, revs, at);
    const play = (buffer: AudioBuffer, target: AudioNode, ownRevs: number): void => {
      const rate = context.createGain();
      rate.gain.value = 1 / ownRevs;
      revs.connect(rate);
      startLoop(buffer, target, at, rate);
    };
    if (file) play(file, out, topRevs);
    else loops.forEach((loop, i) => play(engineBuffers[i]!, engineGains[i]!, loop.revs));
    revsGain = revs;
    put(revs.gain, engine!.revs);
    const { weights } = engineMix(bank!, engine!.revs, engine!.load);
    weights.forEach((weight, i) => put(engineGains[i]!.gain, weight));
  }

  /** The engine's level at the last tick: silent while the race is watched and after its end. */
  function engineLevel(): number {
    if (bank === null || engine === null || watched || latest?.result !== null) return 0;
    return engineMix(bank, engine.revs, engine.load).level;
  }

  function targets(mix: RaceMix): Map<RaceSoundKey, number> {
    const out = new Map<RaceSoundKey, number>([
      ['sound.engine', engineLevel()],
      ['sound.wind', mix.wind],
      ['sound.barrier', mix.scrape],
      ['sound.tyres.snow', mix.tyres.snow],
    ]);
    const { dry } = mix.tyres;
    for (const kind of Object.keys(DRY_TYRE_KEYS) as (keyof typeof DRY_TYRE_KEYS)[]) {
      out.set(DRY_TYRE_KEYS[kind], dry.kind === kind ? dry.level : 0);
    }
    for (const phase of AMBIENCE_PHASES) out.set(AMBIENCE_KEYS[phase], mix.ambience.levels[phase]);
    return out;
  }

  function playCue(kind: CueKind): void {
    if (!deps.audible()) return;
    const key = CUE_KEYS[kind];
    const node = context.createBufferSource();
    node.buffer = bufferOf(key);
    node.connect(gains.get(key)!);
    cues.add(node);
    node.onended = () => {
      node.disconnect();
      cues.delete(node);
    };
    node.start();
    played[kind] += 1;
  }

  return {
    begin(state) {
      if (on) return;
      build();
      release(context.currentTime);
      // Loops still fading out share the gains that rise again now.
      drop(fading);
      silenceCues(false);
      if (!held || engine === null) engine = settledEngine(character, state.car.speed);
      const now = context.currentTime;
      put(gains.get('sound.engine')!.gain, 0);
      startEngine(now + START_AHEAD_S);
      for (const key of LOOPS) {
        const gain = gains.get(key)!;
        put(gain.gain, 0);
        startLoop(bufferOf(key), gain, now);
      }
      latest = state;
      on = true;
      watched = false;
      queued.clear();
      if (held) {
        // The paused race goes on: its counts too, and the engine as it was.
        held = false;
        return;
      }
      events = zeroCounts<EventKind>(['crash', 'barrier', 'target', 'dayTurn']);
      played = zeroCounts<CueKind>(['crash', 'target', 'dayTurn']);
      lastEvent = null;
    },

    tick(before, after) {
      latest = after;
      engine = stepEngine(
        character,
        engine ?? settledEngine(character, before.car.speed),
        before.car.speed,
        after.car.speed,
      );
      const found = raceEvents(before, after);
      for (const kind of ['crash', 'barrier', 'target', 'dayTurn'] as const) {
        if (!found[kind]) continue;
        events[kind] += 1;
        lastEvent = { kind, tick: after.tick };
        if (kind !== 'barrier') queued.add(kind);
      }
    },

    watch(state) {
      latest = state;
      watched = true;
      queued.clear();
    },

    frame(offset) {
      dayOffset = offset;
      if (!on || latest === null) return;
      const mix = raceMix(latest, dayOffset, watched);
      const ended = watched || latest.result !== null;
      for (const [key, level] of targets(mix)) {
        write(gains.get(key)!.gain, level, ended ? FADE_S : FOLLOW_S);
      }
      if (engine !== null && revsGain !== null) {
        write(revsGain.gain, engine.revs, REVS_FOLLOW_S);
        const { weights } = engineMix(bank!, engine.revs, engine.load);
        weights.forEach((weight, i) => write(engineGains[i]!.gain, weight, FOLLOW_S));
      }
      for (const kind of queued) playCue(kind);
      queued.clear();
    },

    hold(cut) {
      if (!on) return;
      this.stop();
      held = true;
      silenceCues(true);
      if (cut) {
        drop(fading);
        drop(cues);
      }
    },

    stop() {
      held = false;
      if (!on) return;
      on = false;
      queued.clear();
      for (const key of ['sound.engine', ...LOOPS] as const) write(gains.get(key)!.gain, 0, FADE_S);
      release(context.currentTime + STOP_AFTER_S);
    },

    view(running, volume, muted) {
      if (latest === null || engine === null) return null;
      const live = on && (watched || latest.result === null);
      const mix = raceMix(latest, dayOffset, watched);
      const voice = (level: number): Voice => {
        const heard = live ? reportedLevel(level, volume, muted) : 0;
        return { playing: running && heard > 0, level: heard };
      };
      const ambience = Object.fromEntries(
        AMBIENCE_PHASES.map((phase) => [phase, voice(mix.ambience.levels[phase])]),
      ) as Record<DayPhase, Voice>;
      return {
        on: live,
        tick: latest.tick,
        engine: {
          ...voice(engineLevel()),
          revs: engine.revs,
          gear: engine.gear,
          load: engine.load,
        },
        wind: voice(mix.wind),
        tyres: {
          ...voice(mix.tyres.level),
          kind: live ? mix.tyres.kind : 'none',
          snow: voice(mix.tyres.snow),
          dry: { ...voice(mix.tyres.dry.level), kind: live ? mix.tyres.dry.kind : 'none' },
        },
        scrape: voice(mix.scrape),
        ambience: { inForce: mix.ambience.inForce, ...ambience },
        events: { ...events },
        played: { ...played },
        lastEvent: lastEvent && { ...lastEvent },
        sources: Object.fromEntries(
          RACE_SOUND_KEYS.map((key) => [key, files.has(key) ? 'file' : 'generated']),
        ) as Record<RaceSoundKey, 'file' | 'generated'>,
      };
    },
  };
}
