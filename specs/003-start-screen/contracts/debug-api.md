# Contract: `window.__dawn` for the start screen

Installed only with `?debug=1`; the API object and every snapshot are frozen and read-only (constitution III). This contract extends [spec 002's contract](../../002-winding-road/contracts/debug-api.md): every field there keeps its meaning once the race is on top. Rectangles are in CSS px from the viewport's top left; times in milliseconds; angles in degrees; distances in metres.

## Controls

```ts
interface DebugApi {
  snapshot(): DebugSnapshot;
  /**
   * Pauses the drive that runs now (the title drive on the first, title and options screens, the
   * race after Play) and stays on across screens: a race created by Play while paused starts
   * paused at tick 0 and stays there after the camera reaches the race's view. Menu animations,
   * Play's cross-fade and camera move and the music are never paused.
   */
  pause(): void;
  /** Turns the pause off; the drive continues from the same state with the clock restarted. */
  resume(): void;
  /**
   * While paused: advances the running drive by exactly `ticks` ticks (a whole number ≥ 0), then
   * draws once. Does nothing while running, during Play's cross-fade and camera move
   * (`transition.phase !== 'none'`), and on the first screen (nothing drives there).
   */
  step(ticks: number): void;
}
```

With `?race=1` the controls behave exactly as in spec 002.

## Snapshot

```ts
interface DebugSnapshot {
  /** The screen on top. During Play's cross-fade and camera move it is already 'race'. */
  scene: 'first' | 'title' | 'options' | 'race' | 'no-webgl';
  seed: number;
  language: 'en' | 'pt';
  ready: boolean;
  settings?: { language: 'en' | 'pt'; volume: number; muted: boolean };
  menu?: {
    /** The buttons drawn now, in their order; [] on the race. */
    buttons: Array<{
      id: 'start' | 'play' | 'options' | 'language' | 'volumeDown' | 'volumeUp' | 'mute' | 'back';
      label: string;                                    // as drawn, in the current language
      rect: { x: number; y: number; width: number; height: number };   // getBoundingClientRect, transforms included
      highlighted: boolean;
      settled: boolean;
    }>;
    /** The logo's rectangle, or null when it is not drawn. */
    logo: { x: number; y: number; width: number; height: number } | null;
    reducedMotion: boolean;
    /** Ms since the screen on top opened (menu clock). */
    sinceOpenMs: number;
  };
  audio?: {
    context: 'none' | 'suspended' | 'running';
    music: 'off' | 'playing' | 'fading';
    theme: 'not-fetched' | 'loading' | 'ready' | 'missing' | 'failed';
    lastCue: { key: 'sound.theme' | 'sound.highlight' | 'sound.press'; hasFile: boolean } | null;
    /** Cues asked for since load; a new highlight or press raises it even when `lastCue` is unchanged. */
    cueCount: number;
  };
  /** On the first, title and options screens: the car driving behind the menu (absent on the first screen until it opens the title). */
  titleDrive?: { tick: number; distance: number; speed: number; offset: number; surface: 'road' | 'shoulder' | 'barrier' };
  /** Play's handover; phase 'none' outside it. */
  transition?: { phase: 'none' | 'crossfade' | 'camera'; sinceActionMs: number; overlayOpacity: number; cameraT: number };
  /** Present when `scene` is 'race'; tick 0 and the car at rest from Play until the race's first tick. */
  core?: CoreSnapshot;
  race?: RaceSnapshot;
  /** The camera drawn now: the title's, the race's, or between them during Play. Gains `horizonShare`. */
  camera?: CameraSnapshot & { horizonShare: number };
  viewport?: ViewportSnapshot;
  renderer?: RendererSnapshot;
  /** Spec 001/002's measured view of the picture last drawn, on every screen with WebGL (around the title car on the title screens). */
  view?: ViewSnapshot;
}
```

`CoreSnapshot`, `RaceSnapshot`, `CameraSnapshot`, `ViewportSnapshot`, `RendererSnapshot` and `ViewSnapshot` are spec 002's. On `no-webgl` only `scene`, `seed`, `language` and `ready` are present, as today.

## Which blocks each screen has

| `scene` | settings | menu | audio | titleDrive | transition | core, race | camera, viewport, renderer, view |
|---|---|---|---|---|---|---|---|
| `first` | yes | yes (start) | yes (`context: 'none'`) | no | yes (`none`) | no | yes (title camera, car at rest) |
| `title`, `options` | yes | yes | yes | yes | yes (`none`) | no | yes (title camera) |
| `race` after Play | yes | yes (`buttons: []`) | yes | no | yes | yes | yes |
| `race` with `?race=1` | yes | yes (`buttons: []`) | yes (`context: 'none'`, `theme: 'not-fetched'`) | no | yes (`none`) | yes | yes |

## How values are measured

- `menu.buttons[].rect`: `getBoundingClientRect()` of the drawn element, so the lift and the tilt change it; `settled` comes from the pure pose (`menu-anim.ts`).
- `view.horizonShare` and `view.carBox`: as in spec 001, computed with the camera drawn now; on the title screen they let Web QA check the 25% to 40% band and the car's box against `menu.buttons[].rect` (SC-005).
- `audio.music`: `playing` from the source's start until Play's action; `fading` for the 0.8 s ramp; `off` otherwise, also whenever the context is not running.
- `renderer`: `renderer.info.memory`, as today.
