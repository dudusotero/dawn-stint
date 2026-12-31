/**
 * The sound adapter (research R5, data-model.md AudioState): one `AudioContext`, the title theme
 * looping between its manifest loop points, the menu cues by manifest key, the volume and the mute.
 * Never imported by the core. Nothing here is created, fetched or resumed until `unlock()` is called
 * from an input listener (research R1, rule 4); a sound that cannot be fetched or decoded leaves the
 * game silent, with one warning and nothing thrown.
 */
import { SOUNDS, type EngineKey, type SoundKey, type SoundSource } from '../assets/manifest';
import type { RaceState } from '../core/race';
import { createEnginePreview, type EnginePreview } from './engine-preview';
import { createParamWriter } from './engine-voice';
import { createEngines, type Later } from './engines';
import { createRaceAudio, type RaceAudio, type RaceSoundView } from './race-audio';
import { createRaceSamples } from './race-samples';
import { masterGainFor, reportedLevel, type SceneTick } from './race-mix';

/** The music's fade at Play's action, in seconds. */
export const MUSIC_FADE_S = 0.8;
/** The source is stopped this long after the fade starts (a little after the ramp ends). */
export const MUSIC_STOP_S = 0.85;
/** The music's share of its level while an engine is heard on the car screen (spec 022 FR-003). */
export const MUSIC_DUCKED = 0.25;
/** How fast it goes there and back (time constant): within 0.5 s. */
const DUCK_S = 0.1;

export type ContextStatus = 'none' | 'suspended' | 'running';
/** The sounds of the menus, which `cue()` and `lastCue` deal with. */
export type MenuSoundKey = 'sound.theme' | 'sound.highlight' | 'sound.press';

export type MusicStatus = 'off' | 'playing' | 'fading';
export type ThemeStatus = 'not-fetched' | 'loading' | 'ready' | 'missing' | 'failed';

export interface AudioState {
  readonly context: ContextStatus;
  readonly music: MusicStatus;
  readonly theme: ThemeStatus;
  readonly lastCue: { readonly key: MenuSoundKey; readonly hasFile: boolean } | null;
  /** Cues asked for since load; a repeated cue raises it even when `lastCue` is unchanged. */
  readonly cueCount: number;
  /** The master output measured now (spec 012 research R6); null with no context. */
  readonly output: { readonly rms: number } | null;
  /** The race's sounds (spec 012); null before the page's first race. */
  readonly race: RaceSoundView | null;
  /** The engine heard on the car screen (spec 022), or null. */
  readonly preview: EnginePreviewView | null;
  /** The music's share of its own level as last set: 1, or `MUSIC_DUCKED` during a preview. */
  readonly musicLevel: number;
}

/** The snapshot's `audio.preview` (specs/022-choose-car/contracts/debug-api.md). */
export interface EnginePreviewView {
  readonly engine: EngineKey;
  readonly seconds: number;
  readonly revs: number;
  readonly gear: number;
  readonly playing: boolean;
  readonly level: number;
}

export interface Audio {
  /** Creates the one context, or resumes it; call synchronously inside `keydown`, `pointerup` or `touchend`. Idempotent. */
  unlock(): void;
  /** A menu screen (title or options) is on top: the theme plays from 0 once decoded, unless muted. */
  startTheme(): void;
  /** Play's action: the music ramps to silence over `MUSIC_FADE_S`, then stops. */
  fadeOutTheme(): void;
  /** 0 to 100; only moves the gain. */
  setVolume(volume: number): void;
  /** Mute stops the theme; unmute on a menu screen starts it again at its loop start. */
  setMuted(muted: boolean): void;
  /** Records the cue for the snapshot and plays it when its key has a decoded file. */
  cue(key: MenuSoundKey): void;
  /** The page was hidden: the context is suspended until the next `unlock()`. */
  suspendForHidden(): void;
  /**
   * A race is shown, at `state`: its sounds start unless they are on (spec 012). Called on every
   * frame, so the first press during a race brings them (spec 016); silent before that press.
   */
  raceBegin(state: RaceState): void;
  /** After every race tick, with the states before and after it: its events count. */
  raceTick(before: RaceState, after: RaceState): void;
  /** The race is only watched, at `state`: its ambience alone goes on (spec 014 FR-002). */
  raceWatch(state: RaceState): void;
  /** Once per frame while the race is shown, with the sky's debug day offset. */
  raceFrame(dayOffset: number): void;
  /** The arrest scene's tick and its car's stop after a bust, or null (spec 028 FR-005, spec 030). */
  raceScene(scene: SceneTick | null): void;
  /**
   * The race is paused: its sounds fall silent until `raceBegin`, and its counts stay (spec 017);
   * `cut` at once, on a page that is hidden.
   */
  raceHold(cut: boolean): void;
  /** The engine of the player's car, for the next race's sounds (spec 022 FR-006). */
  setEngine(key: EngineKey): void;
  /** A race is about to begin: its engine is made ready. */
  racePrepare(): void;
  /**
   * The first screen's picture is drawn: the race's sounds are rendered now, one per task, so that
   * the first race does not wait for them. Nothing is fetched or played. Called once.
   */
  renderAhead(): void;
  /** The car screen shows a car: its engine pulls away from rest, in place of the one before. */
  previewEngine(key: EngineKey): void;
  /** Once per frame on every menu screen: the preview goes on. */
  previewFrame(): void;
  /** The car screen is left. */
  stopPreview(): void;
  /** No race is shown (result, title): the race's sounds fade and stop. */
  raceStop(): void;
  state(): AudioState;
}

export interface AudioOptions {
  readonly volume: number;
  readonly muted: boolean;
  /** For tests or a later asset swap; defaults to the manifest. */
  readonly sounds?: Readonly<Record<SoundKey, SoundSource>>;
  /** The engine of the player's car, until `setEngine`. */
  readonly engine: EngineKey;
  /** For tests: how an engine's preparation gives way to the page between its loops. */
  readonly later?: Later;
}

export { masterGainFor };

/** The snapshot's music state: always `off` while the context is not running. */
export function musicStatusFor(
  context: ContextStatus,
  hasSource: boolean,
  fading: boolean,
): MusicStatus {
  if (context !== 'running' || !hasSource) return 'off';
  return fading ? 'fading' : 'playing';
}

/** A fetch failure's theme status: `missing` when there is no file (404), `failed` otherwise. */
export function themeStatusForHttp(status: number): 'missing' | 'failed' {
  return status === 404 ? 'missing' : 'failed';
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

type AudioContextConstructor = new () => AudioContext;

function contextConstructor(): AudioContextConstructor | undefined {
  const scope = globalThis as typeof globalThis & { webkitAudioContext?: AudioContextConstructor };
  return scope.AudioContext ?? scope.webkitAudioContext;
}

async function fetchAndDecode(context: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new HttpError(response.status);
  return context.decodeAudioData(await response.arrayBuffer());
}

export function createAudio(options: AudioOptions): Audio {
  const sounds = options.sounds ?? SOUNDS;
  const theme = sounds['sound.theme'];
  let volume = options.volume;
  let muted = options.muted;

  const raceSamples = createRaceSamples(options.later);

  let context: AudioContext | null = null;
  /** Set when Web Audio is missing or refused: the game stays silent, with no retry. */
  let unavailable = false;
  let musicGain: GainNode | null = null;
  let cueGain: GainNode | null = null;
  let masterGain: GainNode | null = null;
  let analyser: AnalyserNode | null = null;
  let samples: Float32Array<ArrayBuffer> | null = null;
  let race: RaceAudio | null = null;
  let preview: EnginePreview | null = null;
  let engine = options.engine;
  let musicLevel = 1;

  let themeStatus: ThemeStatus = 'not-fetched';
  let themeBuffer: AudioBuffer | null = null;
  let source: AudioBufferSourceNode | null = null;
  let fading = false;
  let fadeTimer: ReturnType<typeof setTimeout> | null = null;
  /** True while the title or options screen is on top (from `startTheme` to `fadeOutTheme`). */
  let onMenu = false;

  const cueBuffers = new Map<MenuSoundKey, AudioBuffer>();
  let lastCue: AudioState['lastCue'] = null;
  let cueCount = 0;
  const warned = new Set<string>();

  function warnOnce(topic: string, error: unknown): void {
    if (warned.has(topic)) return;
    warned.add(topic);
    console.warn(`dawn-stint: ${topic}; continuing without it.`, error);
  }

  function contextStatus(): ContextStatus {
    if (context === null) return 'none';
    return context.state === 'running' ? 'running' : 'suspended';
  }

  function applyMasterGain(): void {
    if (context === null || masterGain === null) return;
    masterGain.gain.cancelScheduledValues(context.currentTime);
    masterGain.gain.setValueAtTime(masterGainFor(volume, muted), context.currentTime);
  }

  /** The RMS of the last output samples; 0 while the context does not run. */
  function outputLevel(): AudioState['output'] {
    if (context === null || analyser === null || samples === null) return null;
    if (context.state !== 'running') return { rms: 0 };
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const v of samples) sum += v * v;
    return { rms: Math.sqrt(sum / samples.length) };
  }

  function clearFade(): void {
    if (fadeTimer !== null) clearTimeout(fadeTimer);
    fadeTimer = null;
    fading = false;
  }

  function stopTheme(): void {
    clearFade();
    if (source !== null) {
      const playing = source;
      source = null;
      try {
        playing.stop();
      } catch {
        // Already stopped.
      }
      playing.disconnect();
    }
    // Ready for the next title screen.
    if (context !== null && musicGain !== null) {
      musicGain.gain.cancelScheduledValues(context.currentTime);
      musicGain.gain.setValueAtTime(1, context.currentTime);
    }
  }

  /** Plays the theme from `offset` when everything allows it; does nothing otherwise. */
  function playTheme(offset: number): void {
    if (context === null || musicGain === null || themeBuffer === null) return;
    if (!onMenu || muted || source !== null) return;
    const node = context.createBufferSource();
    node.buffer = themeBuffer;
    node.loop = true;
    node.loopStart = theme.loopStart ?? 0;
    node.loopEnd = theme.loopEnd ?? themeBuffer.duration;
    node.connect(musicGain);
    node.start(0, offset);
    source = node;
  }

  function loadTheme(ctx: AudioContext): void {
    if (theme.url === null) {
      themeStatus = 'missing';
      return;
    }
    themeStatus = 'loading';
    fetchAndDecode(ctx, theme.url).then(
      (buffer) => {
        themeBuffer = buffer;
        themeStatus = 'ready';
        playTheme(0);
      },
      (error: unknown) => {
        themeStatus = error instanceof HttpError ? themeStatusForHttp(error.status) : 'failed';
        warnOnce('the title theme could not be loaded', error);
      },
    );
  }

  function loadCues(ctx: AudioContext): void {
    for (const key of ['sound.highlight', 'sound.press'] as const) {
      const url = sounds[key].url;
      if (url === null) continue;
      fetchAndDecode(ctx, url).then(
        (buffer) => cueBuffers.set(key, buffer),
        (error: unknown) => warnOnce(`the sound ${key} could not be loaded`, error),
      );
    }
  }

  function createGraph(): boolean {
    const Constructor = contextConstructor();
    if (Constructor === undefined) {
      warnOnce('Web Audio is not available', undefined);
      return false;
    }
    try {
      context = new Constructor();
    } catch (error) {
      warnOnce('the audio context could not be created', error);
      return false;
    }
    masterGain = context.createGain();
    musicGain = context.createGain();
    cueGain = context.createGain();
    // The music's own gain is its fade at Play; this one turns it down under a preview.
    const duckGain = context.createGain();
    musicGain.connect(duckGain);
    duckGain.connect(masterGain);
    cueGain.connect(masterGain);
    // The analyser passes the output through and measures it for the snapshot.
    analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    samples = new Float32Array(analyser.fftSize);
    masterGain.connect(analyser);
    analyser.connect(context.destination);
    applyMasterGain();
    const ctx = context;
    const engines = createEngines(ctx, options.later, (key) => raceSamples.takeEngine(key));
    const params = createParamWriter(ctx);
    preview = createEnginePreview({
      context: ctx,
      bus: masterGain,
      engines,
      params,
      sounding(on) {
        musicLevel = on ? MUSIC_DUCKED : 1;
        params.write(duckGain.gain, musicLevel, DUCK_S);
      },
    });
    race = createRaceAudio({
      context: ctx,
      bus: masterGain,
      sounds,
      engine,
      engines,
      samples: raceSamples,
      params,
      audible: () => ctx.state === 'running' && masterGainFor(volume, muted) > 0,
      decode: (url) => fetchAndDecode(ctx, url),
      warn: warnOnce,
    });
    return true;
  }

  return {
    unlock() {
      if (context === null) {
        if (unavailable) return;
        if (!createGraph() || context === null) {
          unavailable = true;
          return;
        }
        loadTheme(context);
        loadCues(context);
      }
      if (context.state !== 'running') {
        context.resume().catch((error: unknown) => warnOnce('audio could not resume', error));
      }
    },

    startTheme() {
      if (onMenu && !fading) return;
      stopTheme();
      onMenu = true;
      playTheme(0);
    },

    fadeOutTheme() {
      onMenu = false;
      if (context === null || musicGain === null || source === null || fading) return;
      const now = context.currentTime;
      musicGain.gain.cancelScheduledValues(now);
      musicGain.gain.setValueAtTime(musicGain.gain.value, now);
      musicGain.gain.linearRampToValueAtTime(0, now + MUSIC_FADE_S);
      fading = true;
      fadeTimer = setTimeout(stopTheme, MUSIC_STOP_S * 1000);
    },

    setVolume(next) {
      volume = next;
      applyMasterGain();
    },

    setMuted(next) {
      if (next === muted) return;
      muted = next;
      applyMasterGain();
      if (muted) stopTheme();
      else playTheme(theme.loopStart ?? 0);
    },

    cue(key) {
      const hasFile = sounds[key].url !== null;
      lastCue = { key, hasFile };
      cueCount += 1;
      const buffer = cueBuffers.get(key);
      if (context === null || cueGain === null || buffer === undefined || muted) return;
      const node = context.createBufferSource();
      node.buffer = buffer;
      node.connect(cueGain);
      node.onended = () => node.disconnect();
      node.start();
    },

    setEngine(key) {
      engine = key;
      race?.setEngine(key);
    },

    racePrepare() {
      race?.prepare();
    },

    renderAhead() {
      if (contextConstructor() !== undefined) raceSamples.ahead(engine);
    },

    previewEngine(key) {
      preview?.play(key);
    },

    previewFrame() {
      preview?.frame();
    },

    stopPreview() {
      preview?.stop(false);
    },

    suspendForHidden() {
      // The context stops before a fade could pass, and goes on from there at the next press.
      preview?.stop(true);
      if (context === null || context.state !== 'running') return;
      context.suspend().catch((error: unknown) => warnOnce('audio could not be suspended', error));
    },

    raceBegin(state) {
      race?.begin(state);
    },

    raceTick(before, after) {
      race?.tick(before, after);
    },

    raceWatch(state) {
      race?.watch(state);
    },

    raceFrame(dayOffset) {
      race?.frame(dayOffset);
    },

    raceScene(scene) {
      race?.scene(scene);
    },

    raceHold(cut) {
      race?.hold(cut);
    },

    raceStop() {
      race?.stop();
    },

    state() {
      const ctx = contextStatus();
      const heard = preview?.view() ?? null;
      const level = heard ? reportedLevel(heard.level, volume, muted) : 0;
      return {
        context: ctx,
        music: musicStatusFor(ctx, source !== null, fading),
        theme: themeStatus,
        lastCue,
        cueCount,
        output: outputLevel(),
        race: race?.view(ctx === 'running', volume, muted) ?? null,
        preview: heard && {
          engine: heard.engine,
          seconds: heard.seconds,
          revs: heard.state.revs,
          gear: heard.state.gear,
          playing: ctx === 'running' && level > 0,
          level,
        },
        musicLevel,
      };
    },
  };
}
