---
description: "Task list for the start screen, with a first button, a living title screen, music and animated buttons"
---

# Tasks: The start screen, with a first button, a living title screen, music and animated buttons

**Input**: Design documents from `specs/003-start-screen/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: proportionate (constitution VI): unit tests for the core (autopilot, road pruning, title drive and the SC-006 handover), for the pure UI logic (screens with one test per input leak of the PR #30 review, animation, layout, handover timeline, settings, text), for the settings store with fake storages, the camera math and the published license; one Web QA check per acceptance scenario (quickstart.md). Three.js, Web Audio and the DOM are never loaded in unit tests. Nothing is built or tested for the spec's "Later" items.

**Order**: the pure logic first (Foundational), then the screens on the page with the title drive and Play (US1, US2), then the options and the language in memory (US3), then sound and saved settings across the three stories, then polish.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 (the first press opens a living title screen with music), US2 (animated buttons start a race), US3 (options and the language, kept on the device)

---

## Phase 1: Setup

Nothing to set up: no new dependency, tool or configuration (plan.md Technical Context). `src/audio/` and `src/save/` are created by T026 and T027.

---

## Phase 2: Foundational (blocking prerequisites): core and pure UI logic

**Purpose**: every rule and every pure helper of the feature with its unit tests. No visible change; the page still opens on the race.

- [x] T001 [P] Move the steering driver of `tests/core/car.test.ts` to `src/core/autopilot.ts` as `autopilotCommand(car, path)` per data-model.md Autopilot (research R13); `tests/core/car.test.ts` imports it and its 20 km test stays green; add `tests/core/autopilot.test.ts`: integer steering within ±`STEER_MAX`, never brakes, `{ steer: 0, brake: false }` at rest, same output for the same inputs
- [x] T002 [P] Add `dropRoadBefore(path, s)` to `src/core/road-path.ts` per data-model.md RoadPath (fields defined in `specs/002-winding-road/data-model.md`; `RoadPath.segments` pruned, `RoadPath.rng` and `RoadPath.recentSides` untouched; research R2) and extend `tests/core/road-path.test.ts`: two paths from one seed extended to 50 km, one pruned every 1000 m; `segmentAt`, `headingAt`, `curvatureAt`, `roadAt` and `sampleCentreLine` agree at every 10 m at or after the cut, segments added after each prune deep-equal, at least the segment holding `s` and the last one kept
- [x] T003 Implement `src/core/title-drive.ts` (depends on T001, T002) per data-model.md TitleDrive (`TitleDrive.race`, `TitleDrive.path`, `TitleDrive.PRUNE_EVERY`, `TitleDrive.PRUNE_BEHIND`): `createTitleDrive(seed)` with its own `createRoadPath(seed)`, `stepTitleDrive(drive)` stepping `stepRace` with `autopilotCommand` and pruning every 600 ticks 300 m behind
- [x] T004 Unit test `tests/core/title-drive.test.ts` (depends on T003): SC-006's core part (10 000 title-drive ticks, then `createRace(seed)` on a fresh `createRoadPath(seed)` stepped 840 ticks with a fixed command sequence is deep-equal tick for tick to the same race with no title drive before it); the title drive stays on the road (`surface === 'road'` every tick) and its distance grows over 3 minutes of ticks for seeds 1 to 5; after 216 000 ticks its path holds at most 10 segments
- [x] T005 [P] Implement `src/ui/screens.ts` per data-model.md "Screen and MenuInput" (`ScreenState.screen`, `ScreenState.openedAt`, `ScreenState.highlighted`, `ScreenState.highlightedAt`, `ScreenState.pressed`, `ScreenState.armed`, `ScreenState.heldAtOpen`, `ScreenState.down`, `ScreenState.now`; research R1): `buttonsOf`, `reduceScreen` with the key, pointer and time rules, `PRESS_ACTION_MS = 100`, title opening with Play highlighted
- [x] T006 Unit test `tests/ui/screens.test.ts` (depends on T005): the first screen changes on a key (not Esc, not a lone modifier) and on a pointer lift after a down, never on `time` inputs alone (SC-001); leak (a): Enter's repeat `keydown` (with and without `repeat`) and its `keyup` never press Play, a fresh Enter after the `keyup` does; leak (b): a tap opens the title and a `pointerup` at Play with no arm does nothing; leak (c): a mouse down on the first screen and up over Play opens the title only; slide-off cancels; the highlight's movement with ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Tab and Shift+Tab on both menu screens (wrapping, cue `highlight`); a press of every button gives its action after 100 ms with cue `press`; Escape on options gives `back`; the race screen ignores input
- [x] T007 [P] Implement `src/ui/menu-anim.ts` (`buttonPose`, data-model.md "Button poses": `ButtonPose.opacity`, `ButtonPose.liftPx`, `ButtonPose.tiltDeg`, `ButtonPose.scale`, `ButtonPose.brightness`, `ButtonPose.settled`; research R8) and `tests/ui/menu-anim.test.ts`: every button of both screens settled ≤ 1000 ms after open; highlight and press at their end pose ≤ 300 ms; reduced motion keeps lift 0, tilt 0 and scale 1 at every time
- [x] T008 [P] Implement `src/ui/menu-layout.ts` (`menuLayout`, `hitTest`, data-model.md Layout: `Rect`, `MenuLayout.logo`, `MenuLayout.buttons`, `MenuLayout.fontPx`; research R7) and `tests/ui/menu-layout.test.ts`: at 1280 × 720, 390 × 844, 844 × 390 and 320 × 568, for the first, title and options screens, every rectangle inside the viewport, ≥ 48 × 48, none overlapping; the longest label of both languages fits at 0.68 em per character (the heavy system sans-serif fallback is the wider face, research R7); `hitTest` finds each button at its centre and nothing between buttons
- [x] T009 [P] Implement `src/ui/handover.ts` (`transitionAt`, data-model.md Transition: `Transition.phase`, `Transition.sinceActionMs`, `Transition.reducedMotion`; research R4) and `tests/ui/handover.test.ts`: overlay 1 → 0 over 250 ms, `cameraT` eased 0 → 1 from 250 to 1250 ms and monotone, `raceMayTick` only at `none`, reduced motion `cameraT = 1` from 0 and the race may tick from 250 ms
- [x] T010 [P] Generalize `src/render/framing.ts` per data-model.md CameraParams (`CameraParams.tiltDeg`, `CameraParams.rotationDeg`, `CameraParams.baseDistance`, `CameraParams.aimAhead`, `CameraParams.aimSide`, `CameraParams.horizonShare`; research R6): `RACE_CAMERA` with today's constants, `TITLE_CAMERA`, `titleAimSide(aspect)`, `frameFor(aspect, params = RACE_CAMERA)`, `frameBetween(from, to, t, aspect)`, `ease(t)`; `frameFor(aspect)` gives exactly today's frame
- [x] T011 Extend `tests/render/framing.test.ts` (depends on T008, T010): existing checks unchanged; title camera at 1280 × 720, 390 × 844 and 844 × 390 with the horizon share in [0.25, 0.40]; `frameBetween` monotone in tilt, distance and fov over 11 steps, no step above a third of the change at 100 ms samples of the 1 s move, equal to the race's frame at 1; the car's box with `projectShare` inside the viewport and at least half outside every button rectangle of `menuLayout('title', …)` at the three sizes (FR-002); tune `TITLE_CAMERA` and the layout until it passes
- [x] T012 [P] Add the strings of data-model.md Text (`start`, `play`, `options`, `back`, `volume`, `volumeDown`, `volumeUp`, `soundOn`, `soundOff`, `languageName`) to `src/ui/text.ts` in English and Portuguese; `tests/ui/text.test.ts` already checks every key in both languages, add that `languageName` is "English" and "Português"
- [x] T013 [P] Implement `src/ui/settings.ts` per data-model.md Settings (`Settings.language`, `Settings.volume`, `Settings.muted`; research R10) and `tests/ui/settings.test.ts`: defaults from the browser languages (pt-BR → pt, en-US → en), volume 80, mute off; `parseSettings` of valid JSON, of `null`, of broken JSON and of each bad field (falls back field by field); `stepVolume` clamps at 0 and 100 in steps of 10
- [x] T014 [P] Add `race` to `src/debug/flags.ts` per data-model.md "URL flags" (`UrlFlags.race`; research R11) and extend `tests/debug/flags.test.ts`: `?race=1` true, `?race=0`, `?race` and no flag false

**Checkpoint**: `pnpm lint && pnpm typecheck && pnpm test` green; the page still opens on the race as on `main`.

---

## Phase 3: User Story 1 - The first press opens a living title screen (Priority: P1)

**Goal**: the page opens on the still first screen; the first press opens the title screen with the car driving by itself behind the logo under the title camera; `?race=1` keeps today's behaviour. No sound yet (the audio adapter comes in Phase 6; the press calls a no-op `unlock` until then).

**Independent test**: quickstart scenarios 1, 2 (without the audio checks), 10 and 11.

- [ ] T015 [P] [US1] Add the font and sound keys to `src/assets/manifest.ts` per data-model.md "Asset manifest" (`SoundSource.url`, `SoundSource.loopStart`, `SoundSource.loopEnd`, `FontSource.url`, `FontSource.weight`, `FontSource.style`; URLs through Vite `?url` imports so nothing is fetched at import); copy `src/assets/fonts/barlow-condensed/OFL.txt` unchanged to `public/fonts/barlow-condensed/OFL.txt`; add `tests/assets/fonts-license.test.ts` (the two files byte-identical) and extend `tests/assets/manifest.test.ts` (the theme's loop times 7.555 and 60.4526, cues without a file)
- [ ] T016 [P] [US1] Create `src/ui/fonts.ts` (register the two `FontFace`s from the manifest with `display: 'swap'`, a failed load caught and warned; research R9); in `index.html` add `<div id="menu">` and `<canvas id="handover" hidden>`; in `src/style.css` add the menu layer, the logo and the faceted button styles (`clip-path` cut corners, flat facet layers in the palette, `font-family: 'Barlow Condensed', system-ui, sans-serif`, weight 800 italic, `touch-action: none`) and the overlay canvas
- [ ] T017 [P] [US1] Change `src/render/stage.ts` per plan.md "Adapters": `setPath(path)`, `setFrame(frame | 'race' | 'title')` (default `title` unless `?race=1`), `camera()` with `horizonShare`, `copyTo(context2d)` drawing the canvas right after a render; `view()` and `resize()` use the current path and frame; no allocation per frame and `renderer.info.memory` unchanged by `setPath`/`setFrame`
- [ ] T018 [US1] Change `src/loop.ts` per data-model.md Loop (`Drive.state`, `Drive.path`, `Drive.command`; research R12): `setDrive`, `hold`, sticky `pause` that also applies to a drive set later (research R3), `onFrame(elapsedMs)`; the interpolated pose as today; with no drive set the loop only calls `onFrame` and draws
- [ ] T019 [US1] Wire US1 in `src/main.ts` (depends on T003, T014–T018, T021, T022): without WebGL the no-WebGL message exactly as today (no first screen, no menu); with `?race=1` today's wiring (race loop started at once, stage on the race frame); otherwise the first screen: stage on the title frame drawing the race's start pose once when the car is ready and on resize, no loop and no timer; feed `createMenuInput` into `reduceScreen` (first screen only at this step) and `menuDom` for the logo and the Start button; on `openTitle` start the loop with the title drive (`setPath(drive.path)`), and show the logo
- [ ] T020 [US1] Extend `src/debug/api.ts` and `src/main.ts`'s `read` to contracts/debug-api.md for US1 (depends on T019): `scene` with `first`, `title`, `options`; `titleDrive`; `camera.horizonShare`; `view` on the title screens; the "which blocks each screen has" table; `step` and `pause` per the contract's Controls (sticky pause, `step` ignored on the first screen)

**Checkpoint**: quickstart scenarios 1, 10 and 11 pass; scenario 2 passes except its audio checks.

---

## Phase 4: User Story 2 - Animated buttons start a race (Priority: P1)

**Goal**: the menu's buttons come in, answer the highlight and the press, and Play hands over to the race with the cross-fade and the camera glide.

**Independent test**: quickstart scenarios 3, 4, 5 (without the music checks), 6, 9 and 13.

- [x] T021 [P] [US2] Create `src/input/menu-input.ts` per research R1 and plan.md "Adapters": `translate(event)` from `keydown`, `keyup`, `pointerdown`, `pointermove`, `pointerup`, `pointercancel` to data-model.md MenuInput (`MenuInput.kind`, `MenuInput.phase`, `MenuInput.code`, `MenuInput.repeat`, `MenuInput.pointerId`, `MenuInput.pointerType`, `MenuInput.button`), `null` for `click` and every other event; listeners on `window` (pointer position hit-tested with `hitTest` of the current layout); an `onActivate` hook called synchronously in `keydown` (not Esc or a lone modifier), `pointerup` and a passive `touchend`; defaults of Tab, the arrows, Space and Enter prevented while a menu screen is on top; `dispose()`. Add `tests/input/menu-input.test.ts` for `translate` with plain event-like objects: `click` gives `null`, `repeat` passed through, pointer types mapped
- [ ] T022 [P] [US2] Create `src/ui/menu-dom.ts` per research R8 and plan.md "Adapters": the `#menu` elements created once for every button of every screen and the logo; `layout(screen, width, height)` from `menuLayout`; `update(screenState, nowMs, reducedMotion)` writing `transform`, `opacity` and `filter` from `buttonPose` only while unsettled, and the leave animation; `setLabels(text)`; `rects()` (`getBoundingClientRect`) and `settled()` for the snapshot; nothing created after load
- [ ] T023 [US2] Wire the menu and Play in `src/main.ts` (depends on T009, T019, T021, T022): feed `reduceScreen` on every screen with the inputs and the loop's `onFrame` time; read `prefers-reduced-motion` with its change event; on `play` run research R4's timeline with `transitionAt`: copy the last title frame to `#handover` with `stage.copyTo`, `setDrive(race)` on a fresh `createRace(seed)` and `createRoadPath(seed)` with `hold(true)`, `setPath(race path)`, the overlay opacity and `frameBetween(title, race, cameraT)` per frame, `hold(false)` and the race frame at `none`; the race's keyboard as on `main`; on `resize` call `menuDom.layout` and `stage.resize` so the screens rearrange within 1 s (FR-003)
- [ ] T024 [US2] Extend the snapshot in `src/debug/api.ts` and `src/main.ts` (depends on T020, T023): `menu` (buttons with label, rect, highlighted, settled; logo; reducedMotion; sinceOpenMs), `transition`, the `race` block at tick 0 from Play to the race's first tick, `step` ignored while `transition.phase !== 'none'`

**Checkpoint**: quickstart scenarios 3, 4, 6, 9 and 13 pass; scenario 5 passes except its music checks.

---

## Phase 5: User Story 3 - Options and the language (Priority: P2), in memory

**Goal**: Options, Back and the language selector work for the visit; persistence and sound come in Phase 6.

**Independent test**: quickstart scenario 7 and scenario 8 without the reload and music checks.

- [ ] T025 [US3] Wire the options in `src/main.ts` and `src/ui/menu-dom.ts` (depends on T013, T023): settings start from `defaultSettings(navigator.languages)`; `openOptions`, `back` (and Escape) switch screens with the entrance; `toggleLanguage` on the title and options screens changes `document.documentElement.lang` and every label at once (`setLabels`), the volume button text (`volume` with the value) and the mute label (`soundOn`/`soundOff`); `volumeDown`/`volumeUp` use `stepVolume`, `toggleMute` flips; the snapshot's `settings` block and `language` follow

**Checkpoint**: quickstart scenario 7 passes; scenario 8's in-visit part passes.

---

## Phase 6: Sound and saved settings (US1, US2, US3)

**Goal**: the theme plays from the first press and loops, fades at Play, pauses with a hidden page; cues are asked for; volume and mute apply; settings survive a reload.

**Independent test**: quickstart scenarios 2, 5, 8 and 12 in full.

- [ ] T026 [P] [US1] Create `src/audio/audio.ts` per research R5 and data-model.md AudioState (`AudioState.context`, `AudioState.music`, `AudioState.theme`, `AudioState.lastCue`, `AudioState.cueCount`): `unlock()` creating or resuming the one `AudioContext`; the gain graph with `(volume / 100)²` and 0 when muted; `startTheme()` fetching and decoding the manifest's `sound.theme` after the first unlock and looping it between its `SoundSource.loopStart` and `SoundSource.loopEnd`; a failed fetch or decode warned once, theme `failed` or `missing`, music `off`, nothing thrown; `fadeOutTheme()` (0.8 s ramp, then stop); `setVolume`, `setMuted` (stop, and restart at `loopStart` on unmute on a menu screen); `cue(key)` recording `lastCue` and `cueCount` and playing only a key with a file; `suspendForHidden()`; `state()`
- [ ] T027 [P] [US3] Create `src/save/settings-store.ts` (`loadSettings(storage, languages)`, `saveSettings(storage, settings)`, key `dawn-stint.settings`, every access in `try`/`catch`, research R10) and `tests/save/settings-store.test.ts`: a round trip through a fake storage; a storage whose `getItem` throws gives the defaults; one whose `setItem` throws neither throws nor logs
- [ ] T028 [US1] Wire the audio in `src/main.ts` (depends on T023, T026): `onActivate` of `createMenuInput` calls `audio.unlock()`; `openTitle` calls `startTheme()`; `play` calls `fadeOutTheme()` at the action; `visibilitychange` to hidden calls `suspendForHidden()` (nothing on visible); never created with `?race=1`
- [ ] T029 [US2] Wire the cues and the sound settings in `src/main.ts` (depends on T025, T028): the `cue` of each `reduceScreen` result goes to `audio.cue('sound.highlight' | 'sound.press')`; volume and mute changes go to `setVolume` and `setMuted` at once, the music back within 1 s on unmute on the title or options screen
- [ ] T030 [US3] Load and save the settings in `src/main.ts` (depends on T025, T027): `loadSettings(localStorage, navigator.languages)` at startup before the first screen is drawn (language, volume and mute applied, `localStorage` itself read inside `try` for browsers that throw on access); `saveSettings` on every change
- [ ] T031 Fill the snapshot's `audio` block in `src/debug/api.ts` and `src/main.ts` from `audio.state()` (depends on T024, T026, T028): `context: 'none'` and `theme: 'not-fetched'` before the first press and with `?race=1`; music `off` whenever the context is not running

**Checkpoint**: quickstart scenarios 1 to 13 pass.

---

## Phase 7: Polish and cross-cutting

- [ ] T032 [P] Add `race=1` to the Web QA URLs of `specs/001-base-scene/quickstart.md` and `specs/002-winding-road/quickstart.md` (one note line each, research R11)
- [ ] T033 [P] Update `README.md` (what the game does now: the first screen, the title screen with music, Options; roadmap slice 2b to Done) and `CLAUDE.md` (Architecture: `src/audio/`, `src/save/`, `src/ui/` screens and menu, `src/core/title-drive.ts` and `autopilot.ts`, `?race=1`; Assets: the fonts and the theme are now loaded through the manifest, the license published at `fonts/barlow-condensed/OFL.txt`; Debug: the new snapshot blocks and the sticky pause)
- [ ] T034 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, then quickstart.md scenarios 1 to 13 once each on `pnpm preview`; fix what fails

---

## Dependencies and execution order

### Phase dependencies

- Foundational (T001–T014): T001, T002, T005, T007, T008, T009, T010, T012, T013, T014 start at once; T003 after T001 and T002; T004 after T003; T006 after T005; T011 after T008 and T010.
- US1 (T015–T020): needs Foundational. T015, T016, T017, T018 in parallel with T021 and T022; T019 after T003, T014, T015–T018, T021, T022; T020 after T019.
- US2 (T021–T024): T021 and T022 in parallel with US1's T015–T018; T023 after T009, T019, T021, T022; T024 after T020 and T023.
- US3 in memory (T025): after T013 and T023.
- Sound and saved settings (T026–T031): T026 and T027 any time after Foundational; T028 after T023 and T026; T029 after T025 and T028; T030 after T025 and T027; T031 after T024, T026 and T028.
- Polish (T032–T034): T032 and T033 any time; T034 last.

### Within each story

- US1: T015, T016, T017, T018 (with US2's T021, T022) in parallel → T019 → T020.
- US2: T021, T022 in parallel → T023 → T024.
- US3: T025; then T027 → T030.

## Parallel example: Foundational

```text
T001 autopilot | T002 dropRoadBefore | T005 screens | T007 menu-anim | T008 menu-layout | T009 handover | T010 framing | T012 text | T013 settings | T014 flags
then T003 title-drive → T004, T006 screens test, T011 framing test
```

## Parallel example: User Stories 1 and 2

```text
T015 manifest + OFL | T016 fonts + css + index.html | T017 stage | T018 loop | T021 menu-input | T022 menu-dom
then T019 main (first and title screens) → T020 snapshot, T023 main (menu and Play) → T024 snapshot
```

## Implementation strategy

### MVP first

US1 and US2 together are the MVP: the first screen, the title screen with the car driving behind the menu, the buttons and Play into the race. Stop after Phase 4 to let the owner see the screens and Play's handover before the sound and Options arrive.

### Incremental delivery: proposed slices (one PR each)

| Slice | Name | Tasks | Risk tier | `ui` label | Prerequisites | Parallel workers inside the slice |
|---|---|---|---|---|---|---|
| 1/3 | Core and pure logic: title drive, autopilot, road pruning, screens, animation, layout, handover timeline, camera math, settings, text, race flag (with the plan documents) | T001–T014 (14) | high (determinism of `src/core`, input logic, camera) | no (nothing a player sees changes; the page still opens on the race) | spec merged (#30) | group A at once: T001, T002, T005, T007, T008, T009, T010, T012, T013, T014; then T003 → T004, T006, T011 |
| 2/3 | The first screen, the title screen with the drive behind the menu, the animated buttons, Options and the language for the visit, and Play's handover into the race | T015–T025, T032 (12) | high (game loop and timing, input, camera) | yes (new screens, buttons, logo, camera move) | slice 1 | group A at once: T015, T016, T017, T018, T021, T022, T032; then T019 → T020; T023 → T024 → T025 |
| 3/3 | Sound and saved settings: the theme with its loop and fade, cues, hidden-page pause, volume and mute, settings kept on the device; docs; the full Web QA run | T026–T031, T033, T034 (8) | high (audio timing and the first-press unlock, save data) | yes (music and saved settings a player hears and sees) | slice 2 | group A at once: T026, T027, T033; then T028 → T029, T030 (parallel after T028/T027), T031 → T034 |

Each slice leaves the game playable: after slice 1 the page opens on the race as on `main`; after slice 2 it opens on the first screen and Play starts the race, silently, with settings for the visit; after slice 3 the theme plays and the settings are kept. The plan documents (`plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `tasks.md`) ship in slice 1's PR.

## Notes

- The camera orientation (rotation 12°) is the same on both cameras and never turns; only tilt, distance, field of view and aim change. If FR-002's "half of the car clear of every button" turns out unreachable at a size with a horizon in [0.25, 0.40], stop and report to the Coordinator.
- The numbers in plan.md "Numbers fixed by this plan" are starting values to tune by eye within the spec's bounds, which the unit tests guard.
- Not built (spec "Later"): language switches or rapid presses during Play's camera move or the entrance, long-hidden tabs and devices that suspend audio on their own, Safari and Firefox decoding checks and a WebKit run, an audible check of the loop seam and fade, screen readers and gamepads, a credits screen.
