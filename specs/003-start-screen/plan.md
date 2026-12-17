# Implementation Plan: The start screen, with a first button, a living title screen, music and animated buttons

**Branch**: `003-start-screen` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-start-screen/spec.md` (issue #22, roadmap slice 2b), the PR #30 review notes and the issue #22 comments.

## Summary

The page opens on a still first screen (the scene under the title camera, the logo, one Start button). The first key (not Esc), or the lift of a click or tap, opens the title screen and unlocks the one `AudioContext` inside that input listener; the title theme is fetched and decoded only then and loops between 7.555 s and 60.4526 s. Behind the menu the car drives by itself on its own copy of the race (`src/core/title-drive.ts`: its own road path, a road-following autopilot, segments far behind dropped so memory stays flat), under a title camera with more sky. The menu is DOM over the canvas: faceted, flat-coloured buttons in Barlow Condensed whose entrance, highlight, press and leave poses come from pure functions of time; one pure screen machine in `src/ui/screens.ts` takes keys and pointers so that one gesture does one thing. Play cross-fades a copy of the last title frame over the race's car at rest (0.25 s), glides the camera from the title's frame to the race's (1.0 s, eased) and fades the music out (0.8 s); the race's first tick comes when the camera arrives. Options hold the language, the volume and the mute, saved in `localStorage`. `?race=1` keeps today's behaviour, and `window.__dawn` reports every screen, button, sound and camera value, with a sticky `pause()` that holds the race at tick 0 for SC-006. Details in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already a dependency); Web Audio, `FontFace`, Pointer Events and `localStorage` from the browser; no new dependency

**Storage**: `localStorage`, key `dawn-stint.settings` (language, volume, mute); defaults and memory-only when blocked (research R10)

**Testing**: Vitest for pure modules: `src/core/road-path.ts` (`dropRoadBefore`), `autopilot.ts`, `title-drive.ts` (with the SC-006 handover test); `src/ui/screens.ts`, `menu-anim.ts`, `menu-layout.ts`, `settings.ts`, `handover.ts`, `text.ts`; `src/input/menu-input.ts`'s `translate`; `src/save/settings-store.ts` with fake storages; `src/render/framing.ts` (title camera and move); the published license file. Three.js, Web Audio and the DOM are never loaded in tests. Web QA with Playwright on the production build ([quickstart.md](./quickstart.md)).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS; WebGL2

**Project Type**: static browser game (Vite)

**Performance Goals**: the title screen costs what the race costs (one scene render per frame) plus at most four CSS transforms per frame while a button animates; 60 frames per second on a computer, 30 on a mid-range phone (design SC-005)

**Constraints**: deterministic core (no clock, randomness, `Math.sin` and the like in `src/core`); nothing fetched or ticking before the first press; audio context only from input listeners; feedback animations ≤ 0.3 s, menu settled ≤ 1 s, Play's camera move done ≤ 1.5 s after the press, music silent ≤ 1 s after it; no geometry, texture or DOM node added while the title screen stays open; buttons ≥ 48 CSS px

**Scale/Scope**: four screens (first, title, options, race), eight button kinds, one theme and two silent cues, two fonts, ten new strings per language

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | One Start press and one Play press reach a moving car in under 3 s (press → title at once, Play → race in 1.35 s); Options holds only the language, the volume and the mute the design asks for; no new dependency (Web Audio, `FontFace` and CSS do the work, research R5, R8, R9) | PASS |
| II. Original content | Logo, button shapes, layout and colours are the project's own; the theme and the fonts are already in the repository with their licenses in `CREDITS.md`; the font's `OFL.txt` is published unchanged at `fonts/barlow-condensed/OFL.txt` (issue #22 comment, PR #25 review); sounds, fonts and the theme are reached by manifest keys; no asset is downloaded | PASS |
| III. Deterministic core | The title drive, its autopilot and the road pruning are plain data in `src/core` with unit tests, stepped in fixed ticks, from the seed only; the title drive has its own road path and never touches the race (SC-006 unit test, research R2, R13); the screen machine, settings and animation are pure in `src/ui`; the clock is read only by the loop; `?debug=1` gains a read-only view of every screen and a pause that holds the race at tick 0 (research R3) | PASS |
| IV. Spec-driven | Issue #22 labeled `factory`; spec merged in #30; this plan and tasks follow it; the Play handover is built as the Clarifications record | PASS |
| V. Proof of Done | Unit tests for every pure module and one Web QA check per acceptance scenario (quickstart); slices that change what a player sees or hears carry `ui` | PASS |
| VI. Proportionate rigor | One test per input-consumption case of the PR #30 review and per acceptance scenario; no tests for the spec's Later items (rapid presses during the move, long-hidden tabs, Safari and Firefox decoding, audible seam) | PASS |
| VII. Desktop and touch | Keyboard, mouse and touch on every screen of this feature; touch acts on the lift and slide-off cancels; buttons ≥ 48 CSS px at 1280 × 720, 390 × 844 and 844 × 390, re-laid out on resize; work per frame bounded (research R2, R8). Race touch controls stay in roadmap slice 6 | PASS |
| VIII. Living horizon | The title camera keeps the race's fixed orientation (rotation 12°) and shows the horizon between 25% and 40% of the height; the move to the race's camera is continuous with no turn; the race screen is unchanged once the camera arrives; the menu never covers the horizon during a race (it has left) | PASS |

Post-design re-check (after research, data model, contract and quickstart): PASS.

## Answers to the review notes

- **One gesture, one action (PR #30, spec line 89)**: keys act on `keydown` only, never on repeats or on keys already down when the screen opened; pointers act on the lift only when the press started on the same button of the same screen; `click` is never listened to; the first screen acts on the lift for every pointer; the audio context is unlocked inside the `keydown`, `pointerup` and `touchend` listeners. One unit test per leak (Enter's keyup and repeat, the click after a tap, a mouse released over Play) and one for slide-off; Web QA plays the three leaks once (research R1, quickstart scenario 3).
- **Memory of the title drive (PR #30, spec line 95)**: bounded. `dropRoadBefore(path, s)` in `src/core/road-path.ts` drops segments ending more than 300 m behind the title car every 600 ticks, without touching the RNG, so later segments and every query ahead are identical; a determinism test compares a pruned and an unpruned path over 50 km. The race does not prune (research R2). Queries behind the first kept segment of a pruned path are unsupported, so the title renderer must not sample more than 300 m behind the title car.
- **How SC-006 compares the loads (PR #30, spec line 115)**: the debug API holds the race at tick 0: `pause()` is sticky across screens, so a race created by Play while paused starts and stays at tick 0 after the camera arrives, which Web QA waits for by polling. Three loads (`?race=1`, Play at once, Play after 30 s) are then stepped with the same keys and compared (research R3, quickstart scenario 9).
- **The font's license (issue #22, PR #25 review)**: `public/fonts/barlow-condensed/OFL.txt`, byte-identical to the file beside the fonts, guarded by a unit test and fetched by Web QA (research R9).
- **The theme (issue #22, PR #27 review)**: `decodeAudioData` with `loopStart` 7.555 s and `loopEnd` 60.4526 s from the manifest; a failed fetch or decode leaves a silent title screen with a warning (no error), music `off`, and everything else working; Safari and Firefox decoding goes to the owner's device check (research R5).
- **Play's look (Clarifications)**: built as written: a ≤ 0.3 s cross-fade (0.25 s) to the race's car at rest under the menu leaving, then the camera glides (research R4).

## Design

### Core (`src/core/`)

- `road-path.ts` (changed): `dropRoadBefore(path, s)` (data-model.md RoadPath).
- `autopilot.ts` (new): `autopilotCommand(car, path)`, moved from `tests/core/car.test.ts`'s steering driver, which then imports it (research R13).
- `title-drive.ts` (new): `TitleDrive`, `createTitleDrive(seed)`, `stepTitleDrive(drive)` with pruning (data-model.md).

### UI logic (`src/ui/`, pure)

- `screens.ts` (new): `ScreenState`, `MenuInput`, `reduceScreen`, `buttonsOf` (data-model.md, research R1). `pressed` carries `acted`, so a press gives its action once.
- `menu-anim.ts` (new): `buttonPose` (research R8).
- `menu-layout.ts` (new): `menuLayout`, `hitTest` (research R7).
- `handover.ts` (new): `transitionAt` and `ease` (smoothstep, the only easing of the camera move) (research R4).
- `settings.ts` (new): defaults, parse, serialize, `stepVolume` (research R10).
- `text.ts` (changed): the new strings in both languages.

### Adapters

- `src/input/menu-input.ts` (new): pointer and key listeners on `window` → `MenuInput`; pure `translate(event)` (gives `null` for `click`); calls `audio.unlock()` synchronously in `keydown` (not Esc or a lone modifier), `pointerup` and `touchend`; prevents the default of Tab, the arrows, Space and Enter while a menu screen is on top.
- `src/ui/menu-dom.ts` (new): creates the `#menu` layer once (logo, every button of every screen, hidden when not on top), writes labels on language change, positions from `menuLayout`, and per frame writes `transform`, `opacity` and `filter` from `buttonPose` only while unsettled; `rects()` for the snapshot. `setLabels(settings)` takes the `Settings` object, so the volume's value and the mute label follow it with the language. `src/style.css` gains the faceted button and logo styles.
- `src/ui/fonts.ts` (new): registers the two `FontFace`s from the manifest (research R9).
- `src/audio/audio.ts` (new): research R5.
- `src/save/settings-store.ts` (new): research R10.
- `src/assets/manifest.ts` (changed): sound and font keys (data-model.md).
- `public/fonts/barlow-condensed/OFL.txt` (new): the license, unchanged.
- `src/render/framing.ts` (changed): `CameraParams`, `RACE_CAMERA`, `TITLE_CAMERA`, `frameFor(aspect, params)`, `frameBetween(from, to, t)` without an aspect (both frames are already fitted to it) (research R6).
- `src/render/stage.ts` (changed): `setPath(path)` (the title drive's or the race's road), `setFrame(frame | 'race' | 'title')` used by the transition, `camera()` adds `horizonShare`, `copyTo(canvas2d)` draws the last frame into the handover overlay right after a render (research R4); the stage still allocates nothing per frame.
- `src/loop.ts` (changed): `setDrive`, `hold`, sticky `pause`, `onFrame` (research R12). A `Drive` is `{ state, path, step(state) }`, built with `raceDrive(race, path, keyboard)` or `titleDriveOf(createTitleDrive(seed))`; `stage.setPath(drive.path)` goes with every `setDrive`.
- `src/debug/flags.ts` (changed): `race`. `src/debug/api.ts` (changed): the contract's types; `step` ignored during the transition.
- `src/main.ts` (changed): with `?race=1` today's wiring; otherwise the first screen (draw once when ready and on resize, no loop), then on `openTitle`: start the loop with the title drive, start the theme; `openOptions`, `back`, `toggleLanguage` (labels, `document.documentElement.lang`, save), `volumeDown`/`volumeUp`/`toggleMute` (audio, save), `play` (research R4 timeline: overlay copy, `setDrive(race)` held, transition frames, music fade, `hold(false)` at the end). `index.html` gains `<div id="menu">` and `<canvas id="handover">`.

### Numbers fixed by this plan

Title camera: tilt 34°, rotation 12°, base distance 34 m, aim 3 m ahead (tuned down from R6's 10 m by T011's framing test), horizon at 0.32 (starting values to tune within 0.25 to 0.40). Press action 100 ms after the press; entrance 120 ms apart, 300 ms each; highlight 150 ms; press 120 ms; leave 250 ms; cross-fade 250 ms; camera move 1000 ms with smoothstep, applied once in `transitionAt`'s `cameraT` (`frameBetween` does not ease again); music fade 0.8 s; title-drive pruning every 600 ticks, 300 m behind; volume steps of 10, gain `(v/100)²`; buttons ≥ 56 × 48 CSS px.

## Project Structure

### Documentation (this feature)

```text
specs/003-start-screen/
├── spec.md
├── plan.md              # this file
├── research.md          # decisions and the review notes
├── data-model.md        # core, UI and adapter data
├── quickstart.md        # local checks and Web QA scenarios
├── contracts/
│   └── debug-api.md     # window.__dawn: every screen, sticky pause
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
index.html                     # #menu layer and #handover canvas (modified)
public/fonts/barlow-condensed/OFL.txt   # the font's license, published (new)
src/
├── main.ts                    # screens, title drive, Play, ?race=1 (modified)
├── loop.ts                    # swappable drive, hold, sticky pause, frame hook (modified)
├── style.css                  # menu, buttons, logo, overlay (modified)
├── assets/manifest.ts         # sound and font keys (modified)
├── core/
│   ├── road-path.ts           # dropRoadBefore (modified)
│   ├── autopilot.ts           # the road-following driver (new)
│   └── title-drive.ts         # the drive behind the menu (new)
├── ui/
│   ├── text.ts                # new strings (modified)
│   ├── screens.ts             # screen machine, input consumption (new)
│   ├── menu-anim.ts           # button poses (new)
│   ├── menu-layout.ts         # rectangles and hit-testing (new)
│   ├── handover.ts            # Play's timeline (new)
│   ├── settings.ts            # settings data (new)
│   ├── menu-dom.ts            # DOM adapter of the menu (new)
│   └── fonts.ts               # FontFace registration (new)
├── input/menu-input.ts        # keys and pointers → MenuInput (new)
├── audio/audio.ts             # context, theme, cues, volume (new)
├── save/settings-store.ts     # localStorage adapter (new)
├── render/
│   ├── framing.ts             # camera params, title camera, move (modified)
│   └── stage.ts               # setPath, setFrame, overlay copy (modified)
└── debug/
    ├── flags.ts               # ?race=1 (modified)
    └── api.ts                 # snapshot of every screen, sticky pause (modified)

tests/
├── core/road-path.test.ts     # dropRoadBefore determinism (modified)
├── core/autopilot.test.ts     # new (and car.test.ts imports the driver)
├── core/title-drive.test.ts   # new (SC-006 core, bounded path)
├── ui/screens.test.ts         # new (keys, pointers, leaks, back, time)
├── ui/menu-anim.test.ts       # new
├── ui/menu-layout.test.ts     # new
├── ui/handover.test.ts        # new
├── ui/settings.test.ts        # new
├── ui/text.test.ts            # new keys (modified)
├── input/menu-input.test.ts   # new (translate)
├── save/settings-store.test.ts   # new
├── render/framing.test.ts     # title camera, move, car clear of the menu (modified)
├── debug/flags.test.ts        # race flag (modified)
└── assets/fonts-license.test.ts  # new
```

**Structure Decision**: the single-project layout of `CLAUDE.md`. `src/audio/` and `src/save/` are created here, as `CLAUDE.md` foresees for the feature that needs them. The menu's DOM adapter sits in `src/ui/` beside its pure helpers because it draws no 3D and holds no rule; `src/render/` stays Three.js only.

## Complexity Tracking

No deviation from the constitution. The one core change outside the spec's list (pruning the title drive's road) is justified in research R2 by FR-007 and the PR #30 review.

## Deviations found while building

- `tests/audio/audio.test.ts` covers the audio adapter's pure helpers (`masterGainFor`, `musicStatusFor`, `themeStatusForHttp`); Web Audio itself is still never loaded in tests.
- The audio is created only with WebGL and without `?race=1`; on the no-WebGL screen and with `?race=1` the snapshot's `audio` block is the fixed `context: 'none'`, `theme: 'not-fetched'` one.
- `createAudio` is created at load with the loaded settings but fetches the theme and the cue files only on the first `unlock()`; a browser without `AudioContext` warns once and keeps `context: 'none'`.
- The fade's stop is a `setTimeout` of 0.85 s after the 0.8 s ramp starts (`MUSIC_STOP_S`), not a scheduled `stop()`.
- `loadSettings` and `saveSettings` accept an `undefined` storage; `main.ts` reads `localStorage` itself inside `try`/`catch` and passes `undefined` when that access throws.
- `src/loop.ts` does not catch up the time spent without ticking after `setDrive`, `hold(false)` or `resume()`, so the race starts at tick 0 after Play's handover (PR #32 review).
