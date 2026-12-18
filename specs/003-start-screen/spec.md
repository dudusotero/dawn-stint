# Feature Specification: The start screen, with a first button, a living title screen, music and animated buttons

**Feature Branch**: `dudusotero/spec-22-start-screen`

**Created**: 2026-12-17

**Status**: Draft

**Input**: GitHub issue #22, "The start screen: a first button, a living title screen with music and animated buttons" (roadmap slice 2b of `docs/game-design.md`, section 12, built right after driving at the owner's request). The page opens on a first screen with the game's name and one Start button; nothing plays until that press, which turns the sound on. The press opens the title screen with the title theme playing and the car driving by itself on the winding road behind the menu, seen from a camera made for this screen. The menu is a few big low-poly buttons (Play, Options, the language selector) that come in one after the other and answer the highlight and the press with short animations and sounds. Play makes the menu leave, moves the camera to the race's view without a cut while the music fades out, and starts the drive of slice 2. Options holds the language, the volume and a mute, saved on the device. Every screen works at 1280 × 720, 390 × 844 and 844 × 390 with a keyboard, a mouse and touch, and fades instead of moving with reduced motion. With `?debug=1`, `window.__dawn.snapshot()` reports the screen on top, the buttons as drawn, the language, the volume and mute, the audio context and the music; a debug flag opens straight on the race. Out of scope: Play together (#12), the result screen and its music (#5), the race's sounds (#11), the sky changing through the day (#3), touch controls for the race (#6).

## Clarifications

### Session 2026-12-17

Every answer below was chosen by the agent from the issue, `docs/game-design.md`, the constitution, specs 001 and 002 and the code on `main`, with no one asked; each is an assumption the Code Reviewer or the owner may overturn.

- Q: The race of slice 2 starts with the car at rest at the road's start place, while the car behind the menu has driven on; how does Play move "without a cut" and still start the race from its own first tick? → A: The title drive runs on the race's own road (the same seed) from the start place; at Play the picture hands over to the race's car at rest at its start place in a cross-fade of at most 0.3 s, hidden under the menu leaving, and the camera move that follows is continuous, from the title's view to the race's view around the race's car; the race's first tick comes when the camera reaches the race's view. The plan may find a handover that needs no cross-fade, as long as the race state is untouched. (auto-answered by agent)
- Q: What is the debug flag that opens the page straight on the race called, and does it need `?debug=1`? → A: `?race=1`; it works with or without `?debug=1` and gives exactly the behaviour of `main` before this feature (no first screen, no title screen, no audio context, the race starting when the scene is ready); the Web QA scenarios of specs 001 and 002 add it from now on. (auto-answered by agent)
- Q: Does mute stop the music or keep it running silently, and what does the snapshot report while muted? → A: With mute on nothing plays and the snapshot reports the music off; turning mute off on the title or options screen brings the theme back within 1 second (where in the theme it resumes is the plan's choice). (auto-answered by agent)
- Q: What does the language selector look like with two languages? → A: One button labelled with the other language's name in that language ("Português" while in English, "English" while in Portuguese); pressing it switches. The volume is two buttons, − and +, around its value in percent, and the mute is one button that shows whether the sound is on. (auto-answered by agent)
- Q: Where are the settings kept, with which defaults, and what happens when storage is blocked? → A: In the browser's local storage, which the constitution names for saved data (nothing is stored on the device today); defaults are the browser's language (FR-061), volume 80% and mute off; when storage cannot be read or written the game uses the defaults and keeps the visit's choices in memory only, with no error shown. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The first press opens a living title screen with music (Priority: P1)

The player opens the game's link. The page shows the game's scene, still, with the game's name and one Start button, and nothing moves or plays. A click, a tap or a key press opens the title screen: the title theme starts, the car pulls away by itself and drives along the winding road toward the horizon behind the menu, under a camera that shows more sky than the race's, and the game's name stands as a logo above the menu.

**Why this priority**: it is what every player sees first and most often (the owner's reason for building it now); it also gives the browser the press it needs before any sound may play.

**Independent test**: open the production build with `?debug=1&seed=1` at 1280 × 720 and read the snapshot before and after one press.

**Acceptance scenarios**:

1. **Given** a fresh page load, **When** the player does nothing, **Then** the first screen stays on top, the scene does not move, the audio context does not run, no music has been fetched and nothing plays.
2. **Given** the first screen, **When** the player clicks, taps or presses a key, **Then** the title screen is on top, the theme plays (or nothing plays when mute is on or the repository holds no theme), and the car drives by itself behind the menu.
3. **Given** the title screen left open, **When** minutes pass, **Then** the car keeps driving on the road, the music keeps looping and nothing piles up in memory.

---

### User Story 2 - Animated buttons start a race (Priority: P1)

The menu's buttons are part of the game's look: faceted, flat-shaded shapes in the game's palette, with the display typeface. They come in one after the other when the title screen opens. The button under the pointer, under a resting finger or holding the keyboard's focus lifts, tilts and brightens; a press pushes it down with a sound and then does its action. Play makes the menu leave, the camera glides from the title's view down to the race's view and the music fades out, and the drive of slice 2 begins.

**Why this priority**: it is how every race starts from now on, and the owner asked for buttons that feel like the game, not like a web page.

**Independent test**: at each of the three sizes, watch the entrance, move the highlight and press Play with the keyboard and with the pointer of that size (mouse or touch), reading the buttons and the camera from the snapshot.

**Acceptance scenarios**:

1. **Given** the title screen just opened, **When** the player watches, **Then** the buttons come in one after the other and the whole menu has settled within 1 second; a press during the entrance works.
2. **Given** the menu, **When** the player moves the highlight (arrows or Tab, the mouse, or a finger resting on a button), **Then** the highlighted button lifts, tilts and brightens within 0.3 s and the highlight sound is asked for.
3. **Given** the menu, **When** the player presses a button (Enter or Space, a click, or lifting the finger on it), **Then** it is pushed down, the press sound is asked for and its action follows within 0.3 s.
4. **Given** the title screen, **When** the player presses Play, **Then** the menu leaves, the camera moves without a cut from the title's view to the race's view, the music is silent within 1 second, and the race begins from its seed and its first tick, as in slice 2.
5. **Given** the system's reduced-motion setting, **When** the buttons come in, are highlighted or pressed, and Play is pressed, **Then** they fade or brighten in place instead of moving, and the camera cross-fades from the title's view to the race's view instead of moving.

---

### User Story 3 - Options and the language, kept on the device (Priority: P2)

From the title screen the player switches between English and Portuguese with the language selector, or opens Options to set the language, the volume and a mute. Every change applies at once and is still there the next time the game is opened. A first visit follows the browser's language.

**Why this priority**: the owner wants both languages and a quiet option from the first screen a player meets (design FR-061, FR-062, FR-074); the title screen is where they belong now.

**Independent test**: open the game with the browser in Portuguese and in English, change each setting, reload and read the snapshot.

**Acceptance scenarios**:

1. **Given** a first visit with the browser in Portuguese, **When** the game opens, **Then** every text is in Portuguese; with any other browser language, in English.
2. **Given** the title or the options screen, **When** the player presses the language selector, **Then** every text on screen changes to the other language at once, without a reload, and the music does not stop.
3. **Given** the options screen, **When** the player changes the volume or turns mute on or off, **Then** the music and the button sounds follow at once; Back or Esc returns to the title screen.
4. **Given** a language, a volume and a mute chosen, **When** the page is reloaded, **Then** they are the same.

---

### Edge Cases

- The theme is still downloading after the first press (a slow phone connection): the title screen opens at once and the music starts when the file is ready; pressing Play before that simply never starts it.
- The display typeface is still downloading: the texts show in the system's heavy sans-serif and switch to the typeface when it arrives, with nothing cut off.
- The player switches tab or locks the phone on the title screen: the music pauses; when the page is shown again it stays paused until the player's next click, tap or key, which resumes it (and the drive behind the menu goes on).
- The phone rotates or the window is resized on any of these screens: the screens rearrange within 1 second with every button still inside the screen and at least 48 CSS px in each direction.
- The browser's storage is blocked (some private modes): the settings work for the visit and are simply not kept (design edge case).
- The browser has no 3D graphics (WebGL): the message of spec 001 shows instead, as today, and no screen of this feature appears.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the first screen and the sound): Every page load MUST open on a first screen: the game's scene, still, with the game's name and one Start button. Until the player's first click, tap or key press (any key except Esc, which browsers do not count as permission for sound), nothing moves, no timer runs, the title theme is not fetched, the audio context does not exist or does not run, and nothing plays. That press MUST open the title screen and create or resume the one audio context of the game. The audio context is created or resumed only by the game's input listeners, never by a timer or by the page being shown again. The first screen appears once per page load; anything that returns to the menu later (the end of a race, from slice 5 on) opens the title screen.
- **FR-002** (the living title screen; constitution III, design FR-050, FR-051): The title screen MUST show the car driving by itself, accelerating from rest and then along the winding road toward the horizon, by the rules of slice 2, with steering commands made by a driver of the game that keeps the car on the road (never on the shoulder or at the barrier), for as long as the screen stays open. It is seen from a camera made for this screen, which, like the race camera, keeps a fixed orientation (it does not turn with the curves), with a tilt, distance and field of view of its own, and puts the horizon between 25% and 40% of the screen height from the top, so it shows more sky than the race's 15% to 20%. The game's name is drawn as a logo of its own. At 1280 × 720, 390 × 844 and 844 × 390 the car's on-screen box lies inside the screen and at least half of it is clear of every button. The drive behind the menu uses its own copy of the game rules' state and never changes a race: a race started from Play MUST begin from its own seed and its first tick, exactly as a race that never had a title screen before it.
- **FR-003** (the menu, its animations and its sounds; constitution VII, design FR-073): The title screen's menu MUST hold Play, Options and the language selector; the options screen holds the language selector, the volume, the mute and Back. Every button is a big faceted, flat-shaded shape in the game's palette with its label in the display typeface, never a plain web button, and at least 48 × 48 CSS px. When a screen opens its buttons MUST come in one after the other, all settled within 1 second; the highlighted button (pointer over it, a finger resting on it, or the keyboard's focus) lifts, tilts and brightens; a press pushes it down, asks for the press sound and does its action within 0.3 s; moving the highlight asks for the highlight sound. Every feedback animation lasts 0.3 s or less and no animation makes the player wait to press again. The title screen opens with Play highlighted, so Enter or Space starts a race. Keyboard: arrows or Tab move the highlight, Enter or Space press, Esc goes back (from Options to the title screen); mouse: hover highlights, a click presses; touch: a finger on a button highlights it, lifting the finger on it presses, sliding off cancels. With the system's reduced-motion setting, the buttons fade in and brighten in place instead of moving or tilting, and the camera cross-fades instead of moving (FR-004). The screens rearrange for 1280 × 720, 390 × 844 and 844 × 390 and after a resize or rotation within 1 second. *(The title screen's buttons, the left and right arrows on the car screen, and a pointer press within 400 ms of the opening of Options, or of the title screen after it, are changed by [spec 022](../022-choose-car/spec.md), FR-002.)*
- **FR-004** (Play): Pressing Play MUST make the menu leave and take the screen to the race: the drive behind the menu gives way to the race's car at rest at its start place while the menu leaves (a cross-fade of at most 0.3 s), then the camera moves from the title's view to the race's view along a continuous path with no jump, ending within 1.5 s of the press, while the music fades to silence within 1 second of the press (no music in the race, design FR-074). The race's first tick comes when the camera reaches the race's view; from then on the race is the drive of slice 2 (`specs/002-winding-road`), with the same keyboard controls and every value of spec 001 and spec 002 holding.
- **FR-005** (music and sounds): The title theme MUST be played from its start and then looped between the two loop times the repository records beside the file (7.555 s and 60.4526 s, `CLAUDE.md`, Assets), on the title and options screens, without stopping when the player moves between them or changes the language. It is fetched only after the first press. A hidden page pauses the music; it resumes only with the player's next input (FR-001). The volume (0% to 100% in steps of 10%) and the mute apply at once to the music and to the button sounds; with mute on nothing plays and the music counts as off, and turning mute off on the title or options screen brings the theme back within 1 second. The highlight and the press each have a sound cue of their own, reached by key like the theme: while the repository holds no file for a cue (the case today), the cue is asked for and plays nothing, and a file the owner adds later plays with no change to the screens; the same holds for the theme.
- **FR-006** (options, language and saved settings; design FR-034, FR-060 to FR-062): The language selector (on the title screen and in Options) MUST switch between English and Portuguese and change every text on screen at once, without a reload. A first visit follows the browser's language (Portuguese for a browser in Portuguese, English otherwise). The language, the volume and the mute MUST be saved on the device as soon as they change and used on the next page load; the defaults are the browser's language, volume 80% and mute off; when the browser's storage cannot be read or written the game works with the defaults (or the choices of the visit) and shows no error. Every text these screens add (Start, Play, Options, Back, the volume, the mute and the language names) MUST exist in English and in Portuguese in the game's text table, and fit its button in both languages at every size.
- **FR-007** (assets, originality and the screen's cost; constitution II, VII, design FR-073): The title theme, the two sound cues and the display typeface MUST be reached through the asset manifest by key, as the vehicle model is today, so a file can be replaced or added without changing the screens. While the typeface loads, and if it is missing, the texts use the system's sans-serif in a heavy weight. The built game MUST publish the typeface's license (`OFL.txt`, unchanged) at a fixed address of its own, since the build ships the font files under new hashed names. Nothing on these screens is taken from another game: no logo, layout, colour scheme, typeface, button shape, sound or music of an existing game. The title screen reuses the race's renderer and scene; nothing is allocated per frame, and the geometries, textures and memory it holds do not grow while it stays open.
- **FR-008** (the debug view and the race flag; constitution III): With `?debug=1`, the read-only snapshot MUST also report, on every screen: the screen on top (first screen, title, options or race; the existing `no-webgl` stays); the buttons as drawn, each with its label, its rectangle in CSS px, whether it is highlighted and whether its animations have settled; the language, the volume and the mute; whether the audio context exists and runs; what the music does (off, playing or fading); the last sound cue asked for and whether it had a file; the camera's values and the measured view of spec 001 (horizon share, car box), also on the title screen and during Play's camera move; the renderer's geometry and texture counts; and, on the title and options screens, the distance and road surface of the car driving behind the menu. Every field of spec 001 and spec 002 keeps its meaning once the race is on top; between Play and the race's first tick the race block reports tick 0. A URL flag `?race=1` MUST open the page straight on the race exactly as before this feature (no first screen, no title screen, no audio context, the race starting when the scene is ready), with or without `?debug=1`, so the Web QA scenarios of spec 001 and spec 002 keep working by adding it. The plan fixes the field names in the snapshot contract.

### Key Entities

- **Screen state** (pure logic in `src/ui`): the screen on top (first, title, options, race), the highlighted button and each button's animation phase; advanced by input events and elapsed time, with no Three.js.
- **Settings**: language, volume (0 to 100 in steps of 10) and mute; read at load and saved on change on the device.
- **Title drive**: a copy of the race's state of slice 2 driven by the game's own steering commands, used only for the picture behind the menu and dropped at Play.
- **Sound cue**: a key of the asset manifest (the theme, the highlight, the press) with an optional file; the theme also carries its two loop times.
- **Music state**: off, playing or fading.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (US1 scenarios 1 and 2, FR-001, FR-005; issue "Done when" 1): With `?debug=1&seed=1` at 1280 × 720, a fresh load with no input for 5 seconds reports the first screen on top, the audio context absent or not running, music off, no request for the theme in the network log, and a picture that does not change between two screenshots 2 seconds apart. One key press makes the snapshot report the title screen on top and the audio context running within 1 second, and music playing within 5 seconds; a load with mute saved on reports music off after the press. A unit test of the screen logic shows that the first screen changes only on an input event, never on elapsed time alone.
- **SC-002** (US2 scenarios 1 to 3 and 5, FR-003; "Done when" 2): At 1280 × 720 with the keyboard and the mouse, and at 390 × 844 and 844 × 390 with touch and the keyboard, the snapshot shows the buttons' rectangles settled within 1 second of the title screen opening, each inside the viewport and at least 48 × 48 CSS px, with no two overlapping; moving the highlight with each input marks exactly one button highlighted, changes its drawn rectangle from its settled one (the lift and tilt) and asks for the highlight cue, and a press asks for the press cue and does its action (the next screen on top, or the other language) within 0.3 s (read as at most 0.35 s between the input and the snapshot's change). With Playwright's `reducedMotion: 'reduce'` emulation, each button's rectangle stays the same from its first appearance to its settling and while highlighted. Unit tests in `src/ui` cover the highlight's movement with each key, the press and the back action of every screen.
- **SC-003** (US2 scenario 4, FR-004; "Done when" 3, first part): Pressing Play at each of the three sizes, the snapshot sampled every 100 ms shows the music fading and then off within 1 second of the press, the camera's tilt, distance and field of view each moving in one direction from the title's values to the race's values (a value equal in both views stays put) with no step between two samples larger than a third of its whole change, the race camera's values and spec 001's horizon band reached within 1.5 s, and then the race's tick advancing; screenshots during the move show the scene drawn, never a blank canvas. With reduced motion the camera's values go straight to the race's while the picture cross-fades.
- **SC-004** (US3, FR-006; "Done when" 3, second part, and 5): With the browser language set to `pt-BR` a first visit shows every text in Portuguese, and with `en-US` in English; pressing the language selector on the title screen and in Options changes every button label to the other language in the same snapshot, the music staying on; after setting Portuguese, volume 30% and mute on, a reload reports the same three values. A unit test shows that every key of the text table exists, non-empty, in both languages, and that the settings logic falls back to the defaults when storage throws.
- **SC-005** (US1 scenario 3, FR-002, FR-007; "Done when" 4): With the title screen open for 3 minutes in Chromium at 1280 × 720, the drive behind the menu's distance increases at every 10-second sample and its surface is always the road; the console has no errors; the renderer's geometry and texture counts at the end are no higher than the highest seen in the first 10 seconds; and the JS heap used, read after a forced garbage collection, is no more than 10% above its value at 30 seconds. The horizon share on the title screen is between 0.25 and 0.40 and at least half of the car's box is clear of every button, at the three sizes. Frame rates measured in headless Chromium are information only.
- **SC-006** (determinism and the race flag, FR-002, FR-007, FR-008): A unit test drives the title drive for 10 000 ticks, then creates and steps a race from the same seed with a fixed sequence of input commands, and gets race states deep-equal, tick for tick, to the same race run with no title drive before it. In Web QA, two loads with `?debug=1&seed=7`, one pressing Play at once and one after 30 seconds on the title screen, paused at the race's first tick and stepped the same ticks with the same keys, report deep-equal race states. `?race=1&debug=1&seed=1` opens on the race with the audio context absent, and the smoke checks of spec 002 pass with it. The production build serves the typeface's `OFL.txt`, identical to the repository's, at the address the plan names.

## Assumptions

- Decided by the owner in the issue and kept as written: the first screen and its single Start button, nothing before the first press, the title screen with the car driving behind the menu and a camera of its own, the logo, Play, Options and the language selector, the low-poly button look, the entrance, highlight and press animations, feedback animations of about 0.3 s or less, the music fading out at Play and gone within one second, no music in the race, a hidden page pausing the music, volume and mute in Options, the three sizes, the inputs, buttons of at least 48 CSS px, reduced motion fading instead of moving, the first screen once per page load, and the snapshot's contents.
- "Within 0.3 s" is checked with a small allowance for the snapshot's polling (0.35 s); "the menu settles within 1 second" and "the camera move ends within 1.5 s" are this spec's numbers, chosen so the whole path from the first press to a moving car stays under 3 seconds (constitution I).
- The title camera's horizon band (25% to 40% of the height from the top) is this spec's reading of "shows more of the horizon than the race camera does"; the exact pose is the plan's, starting values to tune by eye.
- Saved settings, the language selector's form, the mute's meaning, the `?race=1` flag and Play's handover from the title drive to the race are the five choices recorded under Clarifications.
- The first screen's "any key" excludes Esc, because browsers do not count it as the interaction that allows sound; modifier keys alone (Shift, Ctrl, Alt, Meta) also do nothing.
- The title drive is steered by a simple road-following driver that produces the same kind of input commands as the keyboard; where it lives and how it steers is the plan's choice, within FR-002.
- The press and highlight sounds: the repository holds no sound effect today (`CREDITS.md`, "There are no sound effects yet"), so the cues are built with their keys and play nothing until the owner adds files through his own pull request; agents download nothing. Web QA checks the cue asked for, not what is heard.
- The theme's playback is checked in Chromium. It decoded cleanly there (PR #27 review); Safari and Firefox decoding was not tried, which the plan notes for the owner's own device checks and for a later WebKit run.
- The typeface's license: the build publishes `OFL.txt` at a fixed address (for example `fonts/OFL.txt`) rather than a credits screen, which this slice does not have; `CREDITS.md` already records the typeface.
- While Play's camera move runs, the screen on top is the race and the race's tick stays 0 until the camera reaches the race's view; Esc in the race does nothing until the pause screen (slice 5).
- The no-WebGL message of spec 001 is unchanged; a browser without 3D graphics sees no first screen or title screen.
- The sky stays in the fixed sunrise of spec 001 behind the menu; the day cycle (slice 3) reaches it by itself later.
- Verification: unit tests in `src/ui` for the screen, highlight and settings logic and for the text table, and one core-level determinism test (SC-006); Web QA plays each "Done when" item of the issue once on the production build (label `ui`, the only label PROJECTS.md routes to Web QA for this repo), at the sizes named in each criterion, with reduced motion through Playwright's `reducedMotion` emulation.

## Later

Not in normal use on a real device, so neither built nor tested here:

- Switching the language during Play's camera move or during the buttons' entrance, and many rapid presses during the camera move.
- The tab hidden for a very long time on the title screen, and devices that suspend audio on their own (phone calls, other apps taking the audio).
- Decoding of the theme in Safari and Firefox, and a Web QA run in WebKit, until a QA run or the owner's device shows a problem.
- An audible check of the loop's seam and of the fade's curve (the snapshot's music state stands in).
- Screen readers and focus outlines beyond the highlight described here; gamepads.
- A credits screen, Play together (#12), the result screen and its music (#5), the race's sounds and their volume (#11), the touch controls of the race (#6).
- Frame-rate gates on a real mid-range phone or in a browser with GPU flags.
