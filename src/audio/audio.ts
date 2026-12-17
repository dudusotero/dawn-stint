/**
 * The sound adapter (research R5, data-model.md AudioState): one `AudioContext`, the title theme
 * looping between its manifest loop points, the menu cues by manifest key, the volume and the mute.
 * Never imported by the core. Nothing here is created, fetched or resumed until `unlock()` is called
 * from an input listener (research R1, rule 4); a sound that cannot be fetched or decoded leaves the
 * game silent, with one warning and nothing thrown.
 */
import { SOUNDS, type SoundKey, type SoundSource } from '../assets/manifest';

/** The music's fade at Play's action, in seconds. */
export const MUSIC_FADE_S = 0.8;
/** The source is stopped this long after the fade starts (a little after the ramp ends). */
export const MUSIC_STOP_S = 0.85;

export type ContextStatus = 'none' | 'suspended' | 'running';
export type MusicStatus = 'off' | 'playing' | 'fading';
export type ThemeStatus = 'not-fetched' | 'loading' | 'ready' | 'missing' | 'failed';

export interface AudioState {
  readonly context: ContextStatus;
  readonly music: MusicStatus;
  readonly theme: ThemeStatus;
  readonly lastCue: { readonly key: SoundKey; readonly hasFile: boolean } | null;
  /** Cues asked for since load; a repeated cue raises it even when `lastCue` is unchanged. */
  readonly cueCount: number;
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
  cue(key: SoundKey): void;
  /** The page was hidden: the context is suspended until the next `unlock()`. */
  suspendForHidden(): void;
  state(): AudioState;
}

export interface AudioOptions {
  readonly volume: number;
  readonly muted: boolean;
  /** For tests or a later asset swap; defaults to the manifest. */
  readonly sounds?: Readonly<Record<SoundKey, SoundSource>>;
}

/** The master gain for a volume of 0 to 100: squared, so 50 sounds about half as loud; 0 when muted. */
export function masterGainFor(volume: number, muted: boolean): number {
  if (muted) return 0;
  const share = Math.min(Math.max(volume, 0), 100) / 100;
  return share * share;
}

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

  let context: AudioContext | null = null;
  /** Set when Web Audio is missing or refused: the game stays silent, with no retry. */
  let unavailable = false;
  let musicGain: GainNode | null = null;
  let cueGain: GainNode | null = null;
  let masterGain: GainNode | null = null;

  let themeStatus: ThemeStatus = 'not-fetched';
  let themeBuffer: AudioBuffer | null = null;
  let source: AudioBufferSourceNode | null = null;
  let fading = false;
  let fadeTimer: ReturnType<typeof setTimeout> | null = null;
  /** True while the title or options screen is on top (from `startTheme` to `fadeOutTheme`). */
  let onMenu = false;

  const cueBuffers = new Map<SoundKey, AudioBuffer>();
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
    musicGain.connect(masterGain);
    cueGain.connect(masterGain);
    masterGain.connect(context.destination);
    applyMasterGain();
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

    suspendForHidden() {
      if (context === null || context.state !== 'running') return;
      context.suspend().catch((error: unknown) => warnOnce('audio could not be suspended', error));
    },

    state() {
      const ctx = contextStatus();
      return {
        context: ctx,
        music: musicStatusFor(ctx, source !== null, fading),
        theme: themeStatus,
        lastCue,
        cueCount,
      };
    },
  };
}
