# Data model: the start screen

Plain data only (constitution III). Core types (`src/core/`) follow every core rule; `src/ui/` pure types hold no DOM, Three.js or clock; adapters (`src/input/`, `src/audio/`, `src/save/`, `src/render/`, `src/loop.ts`, `src/main.ts`) hold the rest. Times given to pure functions are milliseconds measured by the loop.

## Core (`src/core/`)

### RoadPath (changed: `road-path.ts`)

Unchanged fields (spec 002). New function:

- `dropRoadBefore(path, s)`: removes leading segments with `start + length < s`, keeping at least the segment holding `s` and the last segment. Does not touch `rng` or `recentSides`. Afterwards every query at `s' ≥ s` gives the same result as on the unpruned path, and later segments are generated identically (research R2). Queries before the first remaining segment are not supported (only the title drive prunes, and it never asks behind its window).

### Autopilot (new: `autopilot.ts`)

- `autopilotCommand(car: CarState, path: RoadPath): InputCommand`: the road-following driver of research R13; `steer` an integer within ±`STEER_MAX`, `brake` always false; `{ steer: 0, brake: false }` while the car is at rest. Pure.

### TitleDrive (new: `title-drive.ts`)

| Field | Type | Rule |
|---|---|---|
| `race` | `RaceState` | `createRace(seed)` at the title screen's opening; stepped with `stepRace(race, autopilotCommand(race.car, path), path)` |
| `path` | `RoadPath` | its own `createRoadPath(seed)`, never the race's |
| `PRUNE_EVERY` | 600 ticks | constant |
| `PRUNE_BEHIND` | 300 m | constant: `dropRoadBefore(path, car.distance − 300)` every `PRUNE_EVERY` ticks |

- `createTitleDrive(seed)`, `stepTitleDrive(drive)` (returns the next drive; the path object is shared between consecutive drives, as the race's is). Dropped at Play (research R4).

## UI logic (`src/ui/`, pure)

### Screen and MenuInput (`screens.ts`)

```ts
type ScreenId = 'first' | 'title' | 'options' | 'race';
type ButtonId = 'start' | 'play' | 'options' | 'language' | 'volumeDown' | 'volumeUp' | 'mute' | 'back';

type MenuInput =
  | { kind: 'key'; phase: 'down' | 'up'; code: string; repeat: boolean }
  | { kind: 'pointer'; phase: 'down' | 'move' | 'up' | 'cancel'; pointerId: number; pointerType: 'mouse' | 'touch' | 'pen'; button: ButtonId | null }
  | { kind: 'time'; ms: number };                 // elapsed time; never changes the screen

interface ScreenState {
  screen: ScreenId;
  openedAt: number;                               // ms of the menu clock when the screen opened
  highlighted: ButtonId | null;
  highlightedAt: number;
  pressed: { button: ButtonId; at: number; acted: boolean } | null;   // acted: the action was given, so it is given once
  armed: { pointerId: number; button: ButtonId | null; screen: ScreenId } | null;
  heldAtOpen: string[];                           // key codes down when the screen opened
  down: string[];                                 // key codes down now
  now: number;                                    // menu clock, ms
}

type MenuAction = 'openTitle' | 'play' | 'openOptions' | 'toggleLanguage' | 'volumeDown' | 'volumeUp' | 'toggleMute' | 'back';
```

- `buttonsOf(screen)`: first → `[start]` (the whole first screen is the Start button's press area); title → `[play, options, language]`; options → `[language, volumeDown, volumeUp, mute, back]`; race → `[]`.
- `reduceScreen(state, input) → { state, action: MenuAction | null, cue: 'highlight' | 'press' | null }`:
  - First screen: a key `down` that is not a repeat, not `Escape` and not a lone modifier (`Shift*`, `Control*`, `Alt*`, `Meta*`, `OS*`), or a pointer `up` after a pointer `down` on the first screen with the same `pointerId`, gives `openTitle`; the title screen opens with `play` highlighted and every key then down in `heldAtOpen`.
  - Keys on title and options: `ArrowUp`/`ArrowLeft`/`Shift+Tab` move the highlight to the previous button, `ArrowDown`/`ArrowRight`/`Tab` to the next (wrapping), cue `highlight`; `Enter`/`Space`/`NumpadEnter` press the highlighted button (cue `press`, `pressed` set; the action is returned once the press reaches `PRESS_ACTION_MS` through a `time` input); `Escape` on options gives `back`. Shift+Tab is a `Tab` down while `down` holds `ShiftLeft` or `ShiftRight`. A key `down` with `repeat` or in `heldAtOpen` is ignored; its `up` removes it from `heldAtOpen`.
  - Pointers: `move` with a `mouse` over a button highlights it (cue `highlight` when it changes); `down` on a button highlights and arms it; `move` of the armed pointer off its button clears the arm (slide off cancels); `up` presses only when `armed` matches the pointer, the button and the screen. `cancel` clears the arm. A screen change clears `armed` and `pressed`.
  - `time` inputs only advance `now` and release a pending press's action; they never change `screen` on their own (SC-001's unit test).
  - The race screen ignores every input (Esc does nothing until the pause screen of slice 5).
- `PRESS_ACTION_MS = 100`.

### Button poses (`menu-anim.ts`)

```ts
interface ButtonPose { opacity: number; liftPx: number; tiltDeg: number; scale: number; brightness: number; settled: boolean }
```

`buttonPose({ index, sinceOpenMs, sinceHighlightMs | null, sincePressMs | null, leavingMs | null, reducedMotion })` with the numbers of research R8 (`ENTRANCE_STAGGER_MS = 120`, `ENTRANCE_MS = 300`, `HIGHLIGHT_MS = 150`, `PRESS_MS = 120`, `LEAVE_MS = 250`). `settled` is true when every running animation has reached its end pose. With `reducedMotion` the lift, tilt and scale stay 0, 0 and 1.

### Layout (`menu-layout.ts`)

```ts
interface Rect { x: number; y: number; width: number; height: number }   // CSS px, from the top left
interface MenuLayout { logo: Rect | null; buttons: Partial<Record<ButtonId, Rect>>; volume: Rect | null; fontPx: number }   // volume: the value between − and + on options, null elsewhere
```

`ButtonId` and the screen type come from `screens.ts` (`MenuScreen = Exclude<ScreenId, 'race'>`). `menuLayout(screen, width, height)` per research R7; `hitTest(layout, x, y): ButtonId | null`. The first screen's layout is the logo and one Start button centred in the lower half; its press area is the whole screen.

### Settings (`settings.ts`)

| Field | Type | Rule |
|---|---|---|
| `language` | `'en' \| 'pt'` | default `pickLanguage(navigator.languages)` |
| `volume` | integer 0 to 100, multiple of 10 | default 80; `stepVolume` clamps |
| `muted` | boolean | default false |

`defaultSettings(languages)`, `parseSettings(raw: string \| null, languages)` (field-by-field fallback), `serializeSettings(settings)`, `stepVolume(volume, direction)`. Storage key `dawn-stint.settings` (adapter `src/save/settings-store.ts`: `loadSettings(storage, languages)` and `saveSettings(storage, settings)`, both never throw; both accept an `undefined` storage, which `main.ts` passes when reading `localStorage` itself throws).

### Text (`text.ts`, changed)

New keys in both languages: `start`, `play`, `options`, `back`, `volume` (label with the value, e.g. "Volume 80%"), `volumeDown`, `volumeUp` (the − and + labels, for screen readers later; drawn as − and +), `soundOn`, `soundOff` (the mute button's two labels), `languageName` (each language's own name: "English", "Português"). The language button shows `TEXT[other].languageName`.

## Presentation and adapters

### CameraParams and transition (`src/render/framing.ts`)

```ts
interface CameraParams { tiltDeg: number; rotationDeg: number; baseDistance: number; aimAhead: number; aimSide: number; horizonShare: number }
```

`RACE_CAMERA` (today's constants, `aimSide` 0), `TITLE_CAMERA` (research R6, `aimSide` per aspect from `titleAimSide(aspect)`), `frameFor(aspect, params = RACE_CAMERA)`, `frameBetween(from: Frame, to: Frame, t)` (no aspect: both frames are already fitted to it). `ease(t)` (smoothstep) lives in `src/ui/handover.ts`.

`Frame` gains `aimSide` (metres to the road's left of the aim point, 0 for the race). `TITLE_CAMERA.aimAhead` is 3 m, not research R6's 10 m, so the car's box stays in the middle band at every size. `frameBetween` takes `t` already eased and does not ease again: the loop passes `transitionAt(…).cameraT`, which is smoothstep-eased once in `handover.ts`.

### Transition (`src/ui/handover.ts`, pure timeline)

```ts
type TransitionPhase = 'none' | 'crossfade' | 'camera';
interface Transition { phase: TransitionPhase; sinceActionMs: number; reducedMotion: boolean }
```

`transitionAt(sinceActionMs, reducedMotion) → { phase, overlayOpacity, cameraT, raceMayTick }`: crossfade from 0 to `CROSSFADE_MS = 250` (overlay 1 → 0), camera from 250 to 1250 ms (`cameraT` eased 0 → 1; with reduced motion `cameraT = 1` from 0), then `none` with `raceMayTick`. Times are from the action, which comes 100 ms after the press. `ease(t)` is exported here, the camera move's only easing.

### AudioState (`src/audio/audio.ts`)

| Field | Values |
|---|---|
| `AudioState.context` | `'none' \| 'suspended' \| 'running'` |
| `AudioState.music` | `'off' \| 'playing' \| 'fading'` (off whenever the context is not running) |
| `AudioState.theme` | `'not-fetched' \| 'loading' \| 'ready' \| 'missing' \| 'failed'` |
| `AudioState.lastCue` | `{ key: SoundKey; hasFile: boolean } \| null` |
| `AudioState.cueCount` | number of cues asked for since load |

API: `createAudio({ volume, muted })` with `unlock()`, `startTheme()`, `fadeOutTheme()`, `setVolume(v)`, `setMuted(m)`, `cue(key)`, `suspendForHidden()`, `state()`. Gain: `(volume / 100)²`, 0 when muted. Constants: `MUSIC_FADE_S = 0.8`, `MUSIC_STOP_S = 0.85` (the source's stop, by timer), loop times from the manifest. Unmute restarts the theme at `loopStart` only between `startTheme()` and `fadeOutTheme()`.

### Asset manifest (`src/assets/manifest.ts`, changed)

```ts
type SoundKey = 'sound.theme' | 'sound.highlight' | 'sound.press';
type FontKey = 'font.display' | 'font.text';
interface SoundSource { kind: 'audio'; url: string | null; loopStart?: number; loopEnd?: number }
interface FontSource { kind: 'font'; url: string; family: 'Barlow Condensed'; weight: 600 | 800; style: 'normal' | 'italic' }
```

`sound.theme`: the hashed URL of `src/assets/audio/title-theme.mp3`, `loopStart: 7.555`, `loopEnd: 60.4526`. `sound.highlight`, `sound.press`: `url: null` until the owner adds files. Fonts per research R9.

### Loop (`src/loop.ts`, changed)

```ts
interface Drive { state: RaceState; path: RoadPath; step(state: RaceState): RaceState }  // raceDrive(race, path, keyboard), titleDriveOf(createTitleDrive(seed))
```

`createLoop({ stage, onFrame })` with `start()`, `setDrive(drive | undefined)`, `hold(on)`, `pause()`, `resume()`, `step(ticks)`, `state()`, `isPaused()`; `pause` is sticky across `setDrive` (research R3, R12). No catch-up of the time spent without ticking after `setDrive`, `hold(false)` or `resume()`. Interpolated pose as today.

### URL flags (`src/debug/flags.ts`, changed)

`UrlFlags.race: boolean` (`?race=1`).
