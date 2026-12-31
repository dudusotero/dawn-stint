/**
 * The race's sounds on the one audio context (spec 012, research R5): a gain node per sound and the
 * sounds' buffers, created once on the first race; one looping source per continuous sound for each
 * race, stopped when the race's sounds stop; the cues as one-shot sources that disconnect when they
 * end. The engine is a set of loops instead (spec 020, `engine-voice.ts`), the car's own (spec 022): it
 * joins the other sounds when it is ready, and its gear, revs and load are stepped here with the
 * race's ticks.
 * The levels come from the race's last tick (`race-mix.ts`, the engine's voice) and are written once per
 * frame, only when they change. It reads the race and never changes it.
 */
import {
  RACE_SOUND_KEYS,
  type EngineKey,
  type RaceSoundKey,
  type SoundKey,
  type SoundSource,
} from '../assets/manifest';
import type { DayPhase } from '../core/day-clock';
import { TICKS_PER_SECOND } from '../core/car';
import type { RaceState } from '../core/race';
import { characterOf, settledEngine, stepEngine, type EngineState } from './engine-drive';
import {
  FOLLOW_S,
  START_AHEAD_S,
  startEngineVoice,
  type EngineVoice,
  type ParamWriter,
} from './engine-voice';
import type { Engines } from './engines';
import {
  AMBIENCE_PHASES,
  COLLECT_DELAY_TICKS,
  CUE_LEVELS,
  raceEvents,
  raceMix,
  sceneDriveShare,
  type SceneTick,
  reportedLevel,
  type DryTyreKind,
  type RaceMix,
  type TyreKind,
} from './race-mix';
import { CAMERA_RATE, renderCamera } from './camera';
import { CLOSE_GAIN, CLOSE_RATE, renderCloseStep } from './close-sound';
import { CHAIN_STEPS, linkOnTick } from '../core/close-chain';
import { SIREN_RATE, renderSiren } from './siren';
import { SYNTH_RATE, renderSound } from './synth';
import { NITRO_FADE_S, NITRO_LEVEL, NITRO_RATE, renderNitro } from './nitro-sound';
import { NITRO_TICKS, nitroUnderWay } from '../core/nitro';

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
  'sound.siren',
] as const satisfies readonly RaceSoundKey[];

type CueKind =
  | 'crash'
  | 'target'
  | 'dayTurn'
  | 'fine'
  | 'canister'
  | 'canisterFull'
  | 'radarNitro'
  | 'closeNitro'
  | 'closePass';
const CUE_KEYS: Readonly<Record<CueKind, RaceSoundKey>> = {
  crash: 'sound.crash',
  target: 'sound.target',
  dayTurn: 'sound.dayTurn',
  fine: 'sound.fine',
  canister: 'sound.canister',
  canisterFull: 'sound.canisterFull',
  // A radar's nitro plays the collect cue, counted on its own (spec 036 FR-002).
  radarNitro: 'sound.canister',
  // A fifth close pass's nitro too (spec 039 FR-003).
  closeNitro: 'sound.canister',
  // A close pass's own sound at its chain's step (spec 052 FR-003).
  closePass: 'sound.closePass',
};
const CUE_KINDS = [
  'crash',
  'target',
  'dayTurn',
  'fine',
  'canister',
  'canisterFull',
  'radarNitro',
  'closeNitro',
  'closePass',
] as const satisfies readonly CueKind[];
const EVENT_KINDS = [
  'crash',
  'barrier',
  'target',
  'dayTurn',
  'fine',
  'canister',
  'canisterFull',
  'radarNitro',
  'closePass',
  'closeNitro',
] as const satisfies readonly EventKind[];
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

/** How fast a gain falls (s) at the end and at a stop, slower than `FOLLOW_S`. */
const FADE_S = 0.1;
/** The sources stop this long after the fade starts. */
const STOP_AFTER_S = 1;

export type EventKind = CueKind | 'barrier';

/** The last close-pass sound played (spec 052 FR-008). */
export interface CloseSoundView {
  readonly last: null | {
    /** The race tick of the close pass. */
    readonly tick: number;
    /** The step in semitones: 0, 2, 4, 7 or 9. */
    readonly step: number;
    /** The tick's highest link. */
    readonly chain: number;
    /** `CLOSE_GAIN` after the volume and the mute. */
    readonly level: number;
  };
  /** Close-pass sounds played. */
  readonly played: number;
}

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
  /** The police siren (spec 026). */
  readonly siren: Voice;
  /** The nitro's one shot (spec 033): sounding from a press to its end, or faded by an early end. */
  readonly nitro: Voice;
  readonly ambience: { readonly inForce: DayPhase } & Readonly<Record<DayPhase, Voice>>;
  readonly events: Readonly<Record<EventKind, number>>;
  readonly played: Readonly<Record<CueKind, number>>;
  /** The close pass's own sound (spec 052). */
  readonly closeSound: CloseSoundView;
  readonly lastEvent: null | { readonly kind: EventKind; readonly tick: number };
  readonly sources: Readonly<Record<RaceSoundKey, 'file' | 'generated'>>;
}

export interface RaceAudio {
  /** The player's car has this engine: heard from the next `begin` on, and made ready by `prepare`. */
  setEngine(key: EngineKey): void;
  /** A race is about to begin: its engine is made ready, a little at a time (spec 022 FR-008). */
  prepare(): void;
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
  /** The arrest scene's tick and stop after a bust (spec 028 FR-005), or null: its sounds wind down then. */
  scene(scene: SceneTick | null): void;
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
  /** The engine of the player's car, until `setEngine`. */
  readonly engine: EngineKey;
  readonly engines: Engines;
  readonly params: ParamWriter;
  /** Whether a cue would be heard now: the context runs and the master gain is above 0. */
  readonly audible: () => boolean;
  readonly decode: (url: string) => Promise<AudioBuffer>;
  readonly warn: (topic: string, error: unknown) => void;
}

function zeroCounts<K extends string>(keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
}

export function createRaceAudio(deps: RaceAudioDeps): RaceAudio {
  const { context, bus, sounds, engines } = deps;
  const { write, put } = deps.params;
  const buffers = new Map<RaceSoundKey, AudioBuffer>();
  const files = new Map<RaceSoundKey, AudioBuffer>();
  const gains = new Map<RaceSoundKey, GainNode>();
  let sources: AudioBufferSourceNode[] = [];
  /** The engine of the player's car, and the one of the race on now. */
  let chosen = deps.engine;
  let character = characterOf(chosen);
  /** The engine's loops, into the gain of `sound.engine`; null until they are ready. */
  let voice: EngineVoice | null = null;
  let fadingVoice: EngineVoice | null = null;
  /** Loops stopped but still fading out, and the cues under way. */
  const fading = new Set<AudioBufferSourceNode>();
  const cues = new Set<AudioBufferSourceNode>();
  let built = false;
  // The nitro's sound (spec 033): its buffer and gain, made with the others, and the shot under way.
  let nitroBuffer: AudioBuffer | null = null;
  let nitroGain: GainNode | null = null;
  let nitroSource: AudioBufferSourceNode | null = null;
  /** What the last ticks asked of it: a press to start it, an early end to fade it. */
  let nitroAsk: 'start' | 'fade' | null = null;
  /** Seconds into a nitro still running when a paused race resumes: its whoosh goes on from there. */
  let nitroResumeS: number | null = null;

  let latest: RaceState | null = null;
  /** The engine at `latest`'s tick. */
  let engine: EngineState | null = null;
  let on = false;
  /** Off because the race is paused: the next `begin` keeps the counts. */
  let held = false;
  /** The cues' gains were faded by a hold. */
  let cuesOff = false;
  let watched = false;
  // The arrest scene's tick and stop (spec 028, spec 030), set by the page every frame; null outside one.
  let sceneTick: SceneTick | null = null;
  let dayOffset = 0;
  const queued = new Set<CueKind>();
  let events = zeroCounts<EventKind>(EVENT_KINDS);
  let played = zeroCounts<CueKind>(CUE_KINDS);
  let lastEvent: RaceSoundView['lastEvent'] = null;
  // The close pass's sound (spec 052): a buffer per step, the one asked for by the last ticks, the
  // voice under way (a new one stops it) and the last one played.
  const closeBuffers = new Map<number, AudioBuffer>();
  let closeAsk: { tick: number; step: number; chain: number } | null = null;
  let closeVoice: AudioBufferSourceNode | null = null;
  let lastClose: { tick: number; step: number; chain: number } | null = null;
  /** The race tick the fifth mark's collect cue is due on (spec 052 FR-003), or null. */
  let collectDue: number | null = null;

  function bufferFor(samples: Float32Array, rate = SYNTH_RATE): AudioBuffer {
    const buffer = context.createBuffer(1, samples.length, rate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }

  function build(): void {
    if (built) return;
    built = true;
    for (const key of RACE_SOUND_KEYS) {
      if (key === 'sound.siren') buffers.set(key, bufferFor(renderSiren(), SIREN_RATE));
      // The speed camera (spec 031 FR-004) in place of the fine's two notes, under the same key.
      else if (key === 'sound.fine') buffers.set(key, bufferFor(renderCamera(), CAMERA_RATE));
      // The close pass's sound: one buffer per step, each rendered once (spec 052 FR-002).
      else if (key === 'sound.closePass') {
        for (const step of CHAIN_STEPS) {
          closeBuffers.set(step, bufferFor(renderCloseStep(step), CLOSE_RATE));
        }
      } else if (key !== 'sound.engine') buffers.set(key, bufferFor(renderSound(key)));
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
    nitroBuffer = bufferFor(renderNitro(), NITRO_RATE);
    nitroGain = context.createGain();
    nitroGain.gain.value = 0;
    nitroGain.connect(bus);
  }

  /** The nitro's shot from its start, at its level (spec 033 FR-005). */
  function startNitro(offsetS = 0): void {
    endNitroSound(0);
    if (!deps.audible() || nitroBuffer === null || nitroGain === null) return;
    const now = context.currentTime;
    nitroGain.gain.cancelScheduledValues(now);
    nitroGain.gain.setValueAtTime(NITRO_LEVEL, now);
    const node = context.createBufferSource();
    node.buffer = nitroBuffer;
    node.connect(nitroGain);
    node.onended = () => {
      node.disconnect();
      if (nitroSource === node) nitroSource = null;
    };
    node.start(now, offsetS);
    nitroSource = node;
  }

  /** Ends the shot under way, faded over `fade` seconds (0: at once). */
  function endNitroSound(fade: number): void {
    const node = nitroSource;
    if (node === null || nitroGain === null) return;
    nitroSource = null;
    const now = context.currentTime;
    if (fade > 0) {
      nitroGain.gain.cancelScheduledValues(now);
      // Down by 99 % within the fade (five time constants), then stopped.
      nitroGain.gain.setTargetAtTime(0, now, fade / 5);
    }
    try {
      node.stop(now + fade);
    } catch {
      node.disconnect();
    }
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
    // A second release, at the next begin, keeps the voice already fading for `dropFading`.
    if (voice === null) return;
    voice.stop(at);
    fadingVoice?.cut();
    fadingVoice = voice;
    voice = null;
  }

  /** Ends at once what `release` left fading. */
  function dropFading(): void {
    drop(fading);
    fadingVoice?.cut();
    fadingVoice = null;
  }

  /** A looping source from now on. */
  function startLoop(buffer: AudioBuffer, target: AudioNode): void {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(target);
    source.start(context.currentTime);
    sources.push(source);
  }

  /** The race's engine joins its other sounds as soon as it is ready. */
  function startEngine(): void {
    engines.want(chosen, (ready) => {
      if (!on || voice !== null || engine === null) return;
      voice = startEngineVoice(
        context,
        deps.params,
        ready,
        files.get('sound.engine') ?? null,
        gains.get('sound.engine')!,
        context.currentTime + START_AHEAD_S,
        engine,
      );
    });
  }

  /** The engine's level at the last tick: silent while the race is watched and after its end. */
  function engineLevel(): number {
    if (voice === null || engine === null || watched) return 0;
    if (latest?.result !== null) {
      return sceneTick === null
        ? 0
        : voice.level(engine) * sceneDriveShare(sceneTick.k, sceneTick.stop);
    }
    return voice.level(engine);
  }

  function targets(mix: RaceMix): Map<RaceSoundKey, number> {
    const out = new Map<RaceSoundKey, number>([
      ['sound.engine', engineLevel()],
      ['sound.wind', mix.wind],
      ['sound.barrier', mix.scrape],
      ['sound.tyres.snow', mix.tyres.snow],
      ['sound.siren', mix.siren],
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
    if (kind === 'closePass') {
      if (closeAsk === null) return;
      // A file on the key is one buffer for every step; else the step's own.
      node.buffer = files.get(key) ?? closeBuffers.get(closeAsk.step)!;
      // One close-pass voice at a time: a new one stops the one still playing (plan D6).
      if (closeVoice !== null) {
        try {
          closeVoice.stop();
        } catch {
          closeVoice.disconnect();
        }
      }
      closeVoice = node;
      lastClose = closeAsk;
    } else {
      node.buffer = bufferOf(key);
    }
    node.connect(gains.get(key)!);
    cues.add(node);
    node.onended = () => {
      node.disconnect();
      cues.delete(node);
      if (closeVoice === node) closeVoice = null;
    };
    node.start();
    played[kind] += 1;
  }

  return {
    setEngine(key) {
      chosen = key;
    },

    prepare() {
      engines.want(chosen, () => {});
    },

    begin(state) {
      if (on) return;
      build();
      release(context.currentTime);
      // Loops still fading out share the gains that rise again now.
      dropFading();
      silenceCues(false);
      character = characterOf(chosen);
      if (!held || engine === null) engine = settledEngine(character, state.car.speed);
      put(gains.get('sound.engine')!.gain, 0);
      for (const key of LOOPS) {
        const gain = gains.get(key)!;
        put(gain.gain, 0);
        startLoop(bufferOf(key), gain);
      }
      latest = state;
      on = true;
      watched = false;
      startEngine();
      queued.clear();
      closeAsk = null;
      nitroAsk = null;
      nitroResumeS = null;
      if (held) {
        // The paused race goes on: its counts too, the engine as it was, and a nitro still running.
        held = false;
        if (nitroUnderWay(state.nitro, state.tick) && state.nitro?.start != null)
          nitroResumeS = (state.tick - state.nitro.start) / TICKS_PER_SECOND;
        return;
      }
      events = zeroCounts<EventKind>(EVENT_KINDS);
      played = zeroCounts<CueKind>(CUE_KINDS);
      lastEvent = null;
      lastClose = null;
      collectDue = null;
    },

    tick(before, after) {
      latest = after;
      engine = stepEngine(
        character,
        engine ?? settledEngine(character, before.car.speed),
        before.car.speed,
        after.car.speed,
      );
      const was = before.nitro;
      const now = after.nitro;
      // A press on the brake's tick spends a nitro that never runs (`end` = `start`): no whoosh.
      if (now !== null && now.start !== null && now.start !== was?.start && now.end !== now.start)
        nitroAsk = 'start';
      else if (
        now !== null &&
        now.start !== null &&
        now.end !== null &&
        now.end !== was?.end &&
        now.end < now.start + NITRO_TICKS
      ) {
        nitroAsk = 'fade';
      }
      const found = raceEvents(before, after);
      // The fifth mark's collect cue, due 9 race ticks after its close pass; the end cancels it.
      if (collectDue !== null && after.result !== null) collectDue = null;
      if (collectDue !== null && after.tick >= collectDue) {
        queued.add('closeNitro');
        collectDue = null;
      }
      for (const kind of EVENT_KINDS) {
        if (!found[kind]) continue;
        events[kind] += 1;
        lastEvent = { kind, tick: after.tick };
        // A watched race plays no cue (spec 014 FR-002, spec 052 FR-003).
        if (kind === 'barrier' || watched) continue;
        if (kind === 'closeNitro') {
          collectDue = after.tick + COLLECT_DELAY_TICKS;
          continue;
        }
        if (kind === 'closePass') {
          const chain = after.close === null ? 0 : linkOnTick(after.close, after.tick);
          closeAsk = { tick: after.tick, step: found.closeStep, chain };
        }
        queued.add(kind);
      }
    },

    watch(state) {
      latest = state;
      watched = true;
      queued.clear();
      closeAsk = null;
      collectDue = null;
      nitroAsk = null;
      endNitroSound(NITRO_FADE_S);
    },

    scene(scene) {
      sceneTick = scene;
    },

    frame(offset) {
      dayOffset = offset;
      if (!on || latest === null) return;
      const mix = raceMix(latest, dayOffset, watched, sceneTick);
      const ended = watched || (latest.result !== null && sceneTick === null);
      for (const [key, level] of targets(mix)) {
        write(gains.get(key)!.gain, level, ended ? FADE_S : FOLLOW_S);
      }
      if (engine !== null) voice?.set(engine);
      for (const kind of queued) playCue(kind);
      queued.clear();
      closeAsk = null;
      if (nitroResumeS !== null && !watched) startNitro(nitroResumeS);
      else if (nitroAsk === 'start' && !watched) startNitro();
      else if (nitroAsk === 'fade') endNitroSound(NITRO_FADE_S);
      nitroAsk = null;
      nitroResumeS = null;
    },

    hold(cut) {
      if (!on) return;
      this.stop();
      held = true;
      silenceCues(true);
      endNitroSound(cut ? 0 : NITRO_FADE_S);
      if (cut) {
        dropFading();
        drop(cues);
      }
    },

    stop() {
      held = false;
      if (!on) return;
      on = false;
      queued.clear();
      closeAsk = null;
      nitroAsk = null;
      endNitroSound(NITRO_FADE_S);
      for (const key of ['sound.engine', ...LOOPS] as const) write(gains.get(key)!.gain, 0, FADE_S);
      release(context.currentTime + STOP_AFTER_S);
    },

    view(running, volume, muted) {
      if (latest === null || engine === null) return null;
      const live = on && (watched || latest.result === null || sceneTick !== null);
      const mix = raceMix(latest, dayOffset, watched, sceneTick);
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
        siren: voice(mix.siren),
        nitro: voice(nitroSource !== null ? NITRO_LEVEL : 0),
        ambience: { inForce: mix.ambience.inForce, ...ambience },
        events: { ...events },
        played: { ...played },
        closeSound: {
          last: lastClose && { ...lastClose, level: reportedLevel(CLOSE_GAIN, volume, muted) },
          played: played.closePass,
        },
        lastEvent: lastEvent && { ...lastEvent },
        sources: Object.fromEntries(
          RACE_SOUND_KEYS.map((key) => [key, files.has(key) ? 'file' : 'generated']),
        ) as Record<RaceSoundKey, 'file' | 'generated'>,
      };
    },
  };
}
