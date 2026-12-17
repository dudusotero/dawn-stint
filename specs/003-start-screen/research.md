# Research: the start screen

Decisions for `specs/003-start-screen/spec.md`, checked against the code on `main` at 2e5e4b1 (`src/core/road-path.ts`, `race.ts`, `car.ts`, `src/loop.ts`, `src/main.ts`, `src/render/stage.ts`, `framing.ts`, `src/debug/api.ts`, `src/input/keyboard.ts`, `src/assets/manifest.ts`, `src/ui/text.ts`), the PR #30 review (three inline notes), the issue #22 comments (PR #25 and PR #27 reviews) and `CLAUDE.md` (Assets). Each section gives the decision, the reason and what else was weighed.

## R1. One gesture does one thing (PR #30 review note on spec line 89)

**Decision**: every menu input goes through one pure state machine (`src/ui/screens.ts`, data-model.md `ScreenState`) that receives plain `MenuInput` values from one DOM adapter (`src/input/menu-input.ts`). Four rules make the press that opens the title screen end there:

1. **Keys act on `keydown` only, never on `keyup`, and never on a repeat.** The adapter passes `event.repeat`; the machine ignores a `keydown` with `repeat: true`. On top of that, every key that is down when a screen opens is recorded in `ScreenState.heldAtOpen`, and its `keydown` events are ignored until its `keyup` arrives (some browsers and remote desktops deliver repeats without the flag). So the `keyup` of the Enter that opened the title screen does nothing, and its auto-repeat does nothing.
2. **Pointers act on the lift, and only when the press started on the same button of the same screen.** A `pointerdown` on a button arms it: `ScreenState.armed = { pointerId, button, screen }`. A `pointerup` presses only when an arm with the same `pointerId`, the same button under the pointer and the same screen exists; any other `pointerup` does nothing. A screen change clears the arm. The first screen also acts on the lift (`pointerup` anywhere on it, after a `pointerdown` on it), for the mouse as for touch, so "a mouse released over Play after a Start that acted on `mousedown`" cannot happen: Start never acts on a down, and Play has no arm from the first screen.
3. **The adapter never listens to `click` (nor to the compatibility `mousedown`/`mouseup`/`touch*` events for presses).** The `click` a browser sends after a tap's `pointerup` therefore reaches nothing. Buttons are not native `<button>` elements and hit-testing uses the layout's rectangles (R7), not `event.target`, so implicit pointer capture on touch does not matter.
4. **Sound is unlocked inside the activating listener.** The audio adapter's `unlock()` (create or resume the one `AudioContext`, R5) is called synchronously from the `keydown` listener (any key except Esc and lone modifiers), from the `pointerup` listener and, for iOS Safari, also from a passive `touchend` listener that does nothing else. These are activation-triggering events in the HTML standard ("activation-triggering input event": `keydown` except Esc, `mousedown`, `pointerdown` for a mouse, `pointerup` for other pointers, `touchend`); `pointerdown` of a touch is not one, which is why the first screen acts on the lift. `unlock()` is idempotent, so calling it from both `pointerup` and `touchend` creates one context.

**Tests (one per case, `tests/ui/screens.test.ts` and `tests/input/menu-input.test.ts`)**: (a) Enter `keydown` on the first screen opens the title screen with Play highlighted; the same Enter's repeat `keydown` (with and without the flag) and its `keyup` leave the title screen on top with no press; a fresh Enter `keydown` after the `keyup` presses Play. (b) A tap (`pointerdown` + `pointerup`, `pointerType: 'touch'`) on the first screen opens the title screen; `translate()` of the following `click` event gives `null`, and a `pointerup` at Play's centre with no arm does nothing. (c) A mouse `pointerdown` on the first screen, then `pointerup` over Play's rectangle: the title screen opens (the lift is the Start press) and Play is not pressed; Play needs its own `pointerdown` and `pointerup`. (d) A `pointerdown` on Play, a `pointermove` off it and a `pointerup` elsewhere presses nothing (slide off cancels). Web QA repeats (a), (b) and (c) once on the build (quickstart scenario 3).

**Alternatives**: acting on `click` (the browser's own "same element" rule) was rejected: the `click` that follows a tap lands on whatever is under the finger after the screen changed, which is the leak the review describes, and `click` on a non-focusable element gives no repeat or arming control. A time guard ("ignore input for 300 ms after a screen opens") was rejected: it is timing-dependent, makes the player wait (FR-003) and cannot be unit-tested as a rule.

## R2. The title drive's memory (PR #30 review note on spec line 95)

**Decision**: the title drive bounds its road. `src/core/road-path.ts` gains `dropRoadBefore(path, s)`, which removes the leading segments that end before `s`, always keeping at least the segment holding `s` and the last one. The RNG state (`path.rng`) and `recentSides` are untouched, so every segment generated later is exactly the one an unpruned path would generate; `segmentAt`'s binary search works on the remaining array unchanged. The title drive (`src/core/title-drive.ts`) calls it every 600 ticks with `s = car.distance − 300 m` (the render samples from 30 m behind and the view from 1 m behind, so 300 m leaves a wide margin). The race does not prune: its snapshot lists `curvesUntil(path, 2000)` from the start, a race is at most about 36 km (about 400 segments of a few hundred bytes), and changing the race's path is out of scope.

A determinism test (`tests/core/road-path.test.ts`) builds two paths from one seed, prunes one every 1000 m while extending both to 50 km, and checks that `segmentAt`, `headingAt`, `curvatureAt`, `roadAt` and `sampleCentreLine` agree for every `s` at or after the cut, and that the segments added after each prune are deep-equal. `tests/core/title-drive.test.ts` checks that after 216 000 ticks (one hour at 60 ticks per second) the title drive's path holds no more than 10 segments.

**Why**: the review measured +2.35% heap over 150 s with the race running and the spec says "nothing piles up in memory" (US1 scenario 3) and "memory … does not grow while it stays open" (FR-007). SC-005 (≤ 10% in 3 minutes) would pass without pruning, but a title screen left open for an hour would not keep the promise. The change is ten lines of pure code with its own test and keeps every `src/core` rule (no clock, no randomness beyond the seeded RNG, plain data).

**Other per-frame allocations**: FR-007's "nothing is allocated per frame" is read as "nothing is retained per frame and no GPU resource is created per frame". The core returns new plain states each tick by design (constitution III) and `sampleCentreLine` returns fresh arrays; those are short-lived garbage collected every few seconds, and SC-005 measures the heap after a forced collection. The title screen adds no geometry, texture or DOM node after it opens (R7, R8): the menu's elements are created once at load and only restyled.

**Alternatives**: restarting the title drive from the start every few kilometres would bound memory without a core change, but it is a visible cut behind the menu. Pruning the race too was rejected (scope, and the snapshot's curve list).

## R3. SC-006: comparing the two loads at the race's first tick (PR #30 review note on spec line 115)

**Decision**: the debug API holds the race at tick 0. `__dawn.pause()` is sticky across screens: called on the first, title or options screen it pauses the title drive and stays on, so when Play hands over, the race is created paused at tick 0 and stays there after the camera reaches the race's view (the camera move is presentation and runs on its own time; it is never paused). `snapshot().race.tick === 0 && race.paused === true && transition.phase === 'none'` is the state Web QA waits for, by polling; nothing can slip past it because nothing ticks while paused. `step(n)` then advances the race exactly as it does today. During the camera move `step` does nothing and the race block reports tick 0 (FR-008).

Web QA runs three loads with `?debug=1&seed=7` (quickstart scenario 9): **A** `?race=1&debug=1&seed=7`, `pause()` at once (spec 002's existing rule: a pause before `ready` keeps tick 0); **B** press Start, call `pause()`, press Play at once; **C** press Start, wait 30 s on the title screen, call `pause()`, press Play. Each waits for the state above, then steps 300 ticks with no key, 120 with the right arrow held, 120 with the down arrow and the left arrow held, 300 with none; the three `race` blocks are deep-equal after each group. This covers both the spec's comparison (B against C) and the coordinator's (title-then-Play against `?race=1`).

**Alternatives**: the review's first option (pause each load as soon as it ticks, step the one behind to the other's tick) works, but the keyboard is read during those catch-up ticks and the two loads would differ in how many no-key ticks they ran before the comparison starts, which needs extra bookkeeping in the QA script. A snapshot taken by the game at the handover (a `handoverRace` field) was rejected: it shows tick 0 is equal but not that the stepped races stay equal.

## R4. Play's handover: cross-fade, then camera glide

**Decision**, as the spec's Clarifications record (an owner look question, built as written):

- t = 0: the press. The button's press animation starts (R8) and the press cue is asked for.
- t = 0.10 s: the action. The menu's leave animation starts (0.25 s), the music starts its fade (R5), the title drive's last picture is copied into an overlay `<canvas id="handover">` with `drawImage(stageCanvas)` in the same task as the last title render (the WebGL drawing buffer is still valid then, so `preserveDrawingBuffer` is not needed), the overlay is shown at opacity 1, the title drive is dropped and the race is created (`createRace(seed)` on a fresh `createRoadPath(seed)`), drawn at rest at its start place under the title camera.
- t = 0.10 to 0.35 s: the overlay fades from 1 to 0 (cross-fade, ≤ 0.3 s), then is hidden. The overlay is one 2D canvas created at load, resized only on `resize`; no allocation at Play beyond the 2D canvas's backing store being drawn into.
- t = 0.35 to 1.35 s: the camera moves from the title's frame to the race's frame (R6) with smoothstep easing; ends 1.35 s after the press (≤ 1.5 s).
- t = 1.35 s: `transition.phase` turns `none` and the race's first tick may come (unless the debug pause holds it, R3).

With reduced motion the menu fades instead of moving, the overlay cross-fade is the same, and the camera's values go straight to the race's at the action (under the overlay), so the race may tick from 0.35 s.

**Why**: the race must start from its own first tick with its car at rest at the start place, while the title drive has driven kilometres away; a cut between two different road places is hidden best by a short cross-fade under the menu leaving. A screen-space copy of one frame is the cheapest cross-fade: no second render target, no second scene.

**Alternatives**: rendering both worlds into two render targets and blending them costs a second full render for 0.25 s and a render target allocation; driving the title car back to the start place would take seconds; starting the race where the title car is would break "begins from its seed and its first tick".

## R5. Audio: one context, the theme with its loop points, cues by key, decoding failure

**Decision**: `src/audio/audio.ts` (adapter, no unit test of Web Audio):

- One `AudioContext` created on the first `unlock()` call (R1, rule 4) and resumed by later calls; never created or resumed by a timer or by `visibilitychange`.
- Graph: `musicGain` and `cueGain` → `masterGain` → destination. `masterGain.gain = muted ? 0 : (volume / 100)²` (a squared curve so 50% sounds about half as loud), applied at once with `setValueAtTime`.
- The theme: after the first `unlock()`, `fetch(manifest['sound.theme'].url)` → `arrayBuffer()` → `context.decodeAudioData(buffer)` (promise form, available in every supported browser). When decoded and the screen is title or options and mute is off, an `AudioBufferSourceNode` plays it from 0 with `loop = true`, `loopStart = 7.555`, `loopEnd = 60.4526` (the values `CLAUDE.md` records, held as data in the manifest entry).
- **Decoding or fetching fails** (a browser that cannot decode the mp3, a network error, a missing file): the promise's rejection is caught, `console.warn` records it once (a warning, not an error), the theme's status becomes `failed` (`missing` for a 404 or no URL), the music stays `off`, and every screen, button, cue and the race work as with mute on. No retry. The snapshot reports the status (contract).
- Mute on: the source is stopped and dropped (music `off`). Mute off on the title or options screen: a new source starts at `loopStart` (7.555 s; the spec leaves the resume point to the plan) within one frame. Volume changes only move the gain.
- Play: `musicGain.gain` ramps linearly to 0 over 0.8 s from the action (`linearRampToValueAtTime`); music `fading`; at 0.85 s the source is stopped and music is `off` (≤ 1 s after the press, which is 0.10 s earlier). `musicGain` is reset for the next title screen.
- A hidden page (`visibilitychange` to hidden): `context.suspend()`. Visible again: nothing; the next `unlock()` from an input listener resumes it. While the context is not running the snapshot's music state is `off`.
- Cues: `cue(key)` records `{ key, hasFile, count }` for the snapshot; a key whose manifest entry has no URL plays nothing. A key with a URL is fetched and decoded once after unlock and played through `cueGain` (no file exists today; the code path is there so an owner's file "plays with no change to the screens").

**Safari and Firefox**: the mp3 was decoded only in Chromium (PR #27 review). `decodeAudioData` of MPEG-1 Layer III is supported by Safari and Firefox; if one fails on a real device, the failure path above leaves a silent title screen. The owner's device check (quickstart "Owner's check") and a later WebKit run (spec Later) cover it.

**Alternatives**: an `<audio>` element with `loop` cannot loop between two inner points seamlessly; `HTMLMediaElement` with `timeupdate` jumps would click. A library (Howler.js) is a new dependency for three nodes (constitution I).

## R6. The title camera and the move to the race's

**Decision**: `src/render/framing.ts` generalizes `frameFor(aspect)` to `frameFor(aspect, params = RACE_CAMERA)` where `CameraParams` holds `tiltDeg`, `rotationDeg`, `baseDistance`, `aimAhead`, `aimSide` and `horizonShare`; the race's values are today's constants (58°, 12°, 52 m, 6 m, 0 m, 0.175), so `frameFor(aspect)` gives exactly today's frame. `TITLE_CAMERA` starts at tilt 34°, rotation 12° (the race's: the orientation is fixed and the same, so the move has no turn), base distance 34 m, aim 10 m ahead, aim side chosen per aspect so the car sits clear of the menu (R7), horizon share 0.32: starting values to tune by eye within the spec's 0.25 to 0.40 band.

`frameBetween(from, to, t, aspect)` interpolates `tiltDeg`, `distance`, `fovDeg`, `aimAhead` and `aimSide` linearly in an eased `t` (smoothstep, monotone) and rebuilds the position and the horizon share from them, so each of tilt, distance and field of view moves in one direction and `t = 1` gives the race's frame exactly. With 100 ms samples over a 1.0 s smoothstep the largest step is at most 0.15 of the whole change, below SC-003's one third.

**Tests** (`tests/render/framing.test.ts`): `frameFor(aspect)` unchanged for the existing aspects; `TITLE_CAMERA` at 1280 × 720, 390 × 844 and 844 × 390 puts the horizon in [0.25, 0.40]; `frameBetween` is monotone in tilt, distance and fov over 11 steps and equals the race's frame at 1; the car's box (with `projectShare`) is inside the viewport and at least half clear of every rectangle of `menuLayout` (R7) at the three sizes.

## R7. Menu layout and hit-testing

**Decision**: `src/ui/menu-layout.ts` (pure) gives, for a screen and a viewport in CSS px, the settled rectangles of the logo and each button, and `hitTest(layout, x, y)`. Landscape (aspect ≥ 1): the logo and the buttons in a column over the left 40% of the width, below the horizon band; the title camera's aim side places the car right of centre. Portrait: the logo in the sky under the top edge, the buttons stacked in the bottom 40%, the car in the middle band. Buttons are at least 56 × 48 CSS px at the smallest size (above the 48 px minimum), at most 360 px wide, with 12 px gaps. The DOM adapter draws each button at its rectangle and adds the animation transform (R8); hit-testing uses the settled rectangles, so a lifted button is hit where it rests.

**Tests** (`tests/ui/menu-layout.test.ts`): at 1280 × 720, 390 × 844 and 844 × 390 (and 320 × 568 as a narrow phone), for the title and options screens, every rectangle inside the viewport, at least 48 × 48, none overlapping; the longest label of both languages fits its button at the font size the layout gives, estimated at 0.68 em per character, the width of a heavy system sans-serif, which is wider than Barlow Condensed, so a label fits in the fallback while the font loads as well as in the font (spec edge case; Web QA checks the real fit, FR-006).

## R8. Buttons: DOM shapes with flat facets, animations from pure time

**Decision**: buttons and the logo are DOM elements over the canvas (`#menu` layer), not WebGL meshes: each button is a `div` with a faceted outline (`clip-path: polygon(...)` with cut corners) and two or three flat-coloured facet layers (`linear-gradient` with hard stops) in the game's palette (the sky's indigo `#1d2550`, the sunrise amber and a pale road grey), its label in Barlow Condensed 800 italic. The logo is the game's name in the same face with a faceted plate behind it, original to the project. Text in DOM is sharp at every pixel ratio, needs no text rendering in WebGL and costs nothing per frame beyond a transform.

Animation is pure: `src/ui/menu-anim.ts` gives, for a button's times (since the screen opened, its entrance delay, since highlighted, since pressed) and the reduced-motion flag, a `ButtonPose { opacity, liftPx, tiltDeg, scale, brightness, settled }`. Entrance: 0.12 s apart, each 0.30 s (ease-out from 24 px below and opacity 0), three buttons settled by 0.54 s, the options screen's five by 0.78 s (≤ 1 s). Highlight: 0.15 s to a lift of 6 px, a tilt of −3° and brightness 1.15. Press: 0.12 s down to scale 0.96 and lift −2 px, then back; the action at 0.10 s. Leave (Play): 0.25 s fade and drop. Reduced motion: lift, tilt and scale stay 0/0/1 and only opacity and brightness change. The adapter writes `transform` and `filter: brightness()` on each frame only while a pose is unsettled. Presses during the entrance work (the machine does not look at animation phases).

**Tests** (`tests/ui/menu-anim.test.ts`): settled at ≤ 1000 ms after open for every button of both screens; highlight and press reach their end pose at ≤ 300 ms; with reduced motion the lift, tilt and scale are neutral at every time.

**Alternatives**: Three.js meshes with canvas-texture labels would look more 3D, but text textures per language and size, hit-testing in 3D and extra draw calls on the title screen cost more and give blurrier text; the spec asks for faceted flat-shaded shapes, which CSS facets give.

## R9. Fonts and the published license

**Decision**: the manifest gains `font.display` (`barlow-condensed-800-italic.woff2`) and `font.text` (`barlow-condensed-600.woff2`), imported with Vite's `?url` so the build hashes them. `src/ui/fonts.ts` (adapter) registers them with the `FontFace` API (`display: 'swap'`) at load and calls `document.fonts.add`; CSS names `font-family: 'Barlow Condensed', system-ui, sans-serif` with `font-weight: 800` and `font-style: italic` (the heavy system sans-serif is the fallback while loading and if a file is missing; a failed load is caught and warned). No font is fetched from another site.

The license: `public/fonts/barlow-condensed/OFL.txt`, a byte-identical copy of `src/assets/fonts/barlow-condensed/OFL.txt` (which stays beside the font files, `CLAUDE.md`), served at `fonts/barlow-condensed/OFL.txt` relative to the site's base (it works at a root and under a sub-path). `tests/assets/fonts-license.test.ts` reads both files and checks they are byte-identical, so they cannot drift. Web QA fetches `/fonts/barlow-condensed/OFL.txt` from `pnpm preview` and compares its bytes with the repository's (SC-006).

**Alternatives**: a Vite plugin that copies the file at build time avoids the duplicate but adds build configuration for one file; a credits screen is not in this slice (spec Later).

## R10. Settings on the device

**Decision**: `src/ui/settings.ts` (pure): `Settings { language, volume, muted }`, `defaultSettings(browserLanguages)` (language by `pickLanguage`, volume 80, mute off), `parseSettings(raw, browserLanguages)` (accepts only a JSON object with a known language, an integer volume 0 to 100 in steps of 10 and a boolean mute; anything else falls back field by field to the default) and `stepVolume(volume, ±1)`. `src/save/settings-store.ts` (adapter) reads and writes the key `dawn-stint.settings` in `localStorage`, given as a `Pick<Storage, 'getItem' | 'setItem'>` so a test can pass one that throws; every access is in `try`/`catch`, and on failure the visit's settings live in memory only, with no error shown and nothing written to the console (FR-006). Saved on every change.

## R11. `?race=1`

**Decision**: `readUrlFlags` gains `race: params.get('race') === '1'`. With it, `main.ts` runs today's path: no first screen, no title screen, no menu listeners, no audio module created, the race loop started at once and ticking when the scene is ready; the debug API is today's plus the new fields with `scene: 'race'`. Specs 001 and 002's quickstarts add `race=1` to their URLs (a one-line note in each).

## R12. The game loop with screens

**Decision**: `src/loop.ts` keeps one `requestAnimationFrame` loop and the tick clock, and gains a swappable drive and a frame hook: `setDrive(drive | undefined)` where a `Drive` is `{ state, path, command(state, path) }` (the title drive's command is the autopilot, the race's is the keyboard), `hold(boolean)` (no ticks while the camera moves), and `onFrame(elapsedMs)` called each frame before drawing (menu animation times, handover progress, camera frame). `pause()` sets a sticky flag that applies to whatever drive runs, also one set later (R3). The first screen does not start the loop: it draws once when the car is ready and on resize (FR-001: nothing moves, no timer runs); the loop starts on the first press.

## R13. The title drive's driver

**Decision**: the steering controller of `tests/core/car.test.ts` ("a driver that only steers", proved there to keep the car on the road at top speed over 20 km of seeds 1 to 20) moves to `src/core/autopilot.ts` as `autopilotCommand(car, path)`, and the test imports it. It gives integer steering within ±15 and never brakes, so it produces the same kind of command as the keyboard (spec Assumptions). It lives in the core because it is deterministic, reads only core state and is unit-tested there.
