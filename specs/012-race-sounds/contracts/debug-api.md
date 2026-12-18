# Contract: `window.__dawn` for the race's sounds

Installed only with `?debug=1`; frozen and read-only. Extends [spec 011's contract](../../011-harder-days-trophy/contracts/debug-api.md) and the `audio` block of [spec 003's contract](../../003-start-screen/contracts/debug-api.md); every existing field keeps its meaning (`lastCue` and `cueCount` still count the menu cues only).

## Snapshot

```ts
type SoundSource = 'file' | 'generated';
type RaceSoundKey =
  | 'sound.engine' | 'sound.wind'
  | 'sound.tyres.asphalt' | 'sound.tyres.shoulder' | 'sound.tyres.snow'
  | 'sound.barrier' | 'sound.crash' | 'sound.target' | 'sound.dayTurn'
  | 'sound.ambience.sunrise' | 'sound.ambience.daylight' | 'sound.ambience.dusk' | 'sound.ambience.night';

interface Voice {
  /** The context runs, the race's sounds are on and `level > 0`. */
  readonly playing: boolean;
  /** The level the game sets, after the volume and the mute, 0 to 1. */
  readonly level: number;
}

interface Snapshot {
  readonly audio: {
    // … spec 003's context, music, theme, lastCue, cueCount …
    /** The master output measured when the snapshot is read; null with no context. */
    readonly output: { readonly rms: number } | null;
    /** Null until the page's first race begins (always null with `?race=1`). */
    readonly race: null | {
      /** True from the race's start until the race ends or its screen is left. */
      readonly on: boolean;
      /** The race tick these levels belong to (the last tick the race ran). */
      readonly tick: number;
      // Spec 020 replaced `pitch`: see ../../020-engine-sound/contracts/debug-api.md.
      readonly engine: Voice & { readonly revs: number; readonly gear: number; readonly load: number };
      readonly wind: Voice;
      readonly tyres: Voice & { readonly kind: 'asphalt' | 'shoulder' | 'snow' | 'none' };
      readonly scrape: Voice;
      readonly ambience: {
        /** The day clock's phase at the race's tick plus the debug day offset. */
        readonly inForce: 'sunrise' | 'daylight' | 'dusk' | 'night';
        readonly sunrise: Voice;
        readonly daylight: Voice;
        readonly dusk: Voice;
        readonly night: Voice;
      };
      /** Events of FR-004 since the race's first tick (they count also when muted). */
      readonly events: {
        readonly crash: number;
        readonly barrier: number;
        readonly target: number;
        readonly dayTurn: number;
      };
      /** Cues actually started on the output (context running, not muted), per event. */
      readonly played: {
        readonly crash: number;
        readonly target: number;
        readonly dayTurn: number;
      };
      /** The last event found: its kind and tick; null before the first. */
      readonly lastEvent: null | { readonly kind: 'crash' | 'barrier' | 'target' | 'dayTurn'; readonly tick: number };
      /** What each key plays now. */
      readonly sources: Readonly<Record<RaceSoundKey, SoundSource>>;
    };
  };
}
```

## How values are measured

- The levels follow the race's last tick, so after `pause()` and `step(n)` they belong to the stepped tick; they are computed when the snapshot is read, from that tick's race state, the debug day offset, the volume and the mute. The audio nodes follow them on the next animation frame (a time constant of 30 ms).
- With `on: false` (the race ended, the result or title screen) every level is 0; the block keeps its counts until the next race begins.
- `output.rms` is the root mean square of the last 2 048 output samples (the title theme included while it plays). With mute on, or the context not running, it is 0.
- `?race=1`: `context: 'none'`, `output: null`, `race: null`.
