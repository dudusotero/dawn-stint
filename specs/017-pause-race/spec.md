# Feature Specification: Pause a single-player race

**Feature Branch**: `dudusotero/spec-46-pause`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #46, "Pause a single-player race, by keyboard and by touch". The player can pause a single-player race, go on from where it stopped, or give it up (`docs/game-design.md`, FR-035), with a pause button on the race screen for touch. While paused the car, the traffic, the day clock and the weather stop, and the race goes on from the same tick, so a pause never changes a race's result. The tab or the app going to the background pauses the race, and it comes back paused. Changing the language during a pause changes all texts at once without interrupting the paused race. Online there is no pause (design FR-087). It works by keyboard and by touch, in portrait and in landscape, readable at 390 × 844 and 844 × 390 in English and in Portuguese, and the pause button does not get in the way of the joystick, the brake button or the race's numbers.

**Context** (read in the code of 2026-12-18, for the plan): the game has only the debug `pause()`, `resume()` and `step()`; Esc and P do nothing in a single-player race, and a player can leave one only by its end or by closing the page. A race whose page was in the background goes on by itself as soon as the page is shown, up to 0.75 s ahead, before the player has their hands back on the controls.

## Clarifications

### Session 2026-12-18

Decided by the Spec Analyst with the task, checked against the design, the merged specs and the code:

- Q: Which keys pause and resume? → A: Esc and P, both free in a race today (Esc is Menu only while watching an online race, spec 014); spec 003 kept Esc for this screen (FR-001, FR-004).
- Q: What does the pause screen offer? → A: Resume, Options (the existing screen, which is how the language changes during a pause) and Give up, opening with Resume highlighted (FR-004).
- Q: Is there a countdown before the race goes on? → A: No, it goes on at once from the same tick (FR-003).
- Q: What does giving up save, since neither the design nor a merged spec says? → A: What a race that ended at that tick would save: its days completed, distance and overtakes, kept when better than the saved best. It is asked for once more first, and leads to the title screen (FR-005). This is a product choice the owner may change.
- Q: Does any music play during a pause? → A: No. The race's sounds fall silent and nothing takes their place, also on Options (FR-007).
- Q: What does the background do during Play's opening camera move and after the race has ended? → A: No pause screen in either; a race that has not begun does not begin while the page is hidden (FR-006).

Answered while clarifying the spec:

- Q: Which input counts right after a resume? → A: Only what is pressed after it. A key or a finger held since before the pause, or pressed on the pause screen and still held, counts again only once it is lifted and pressed anew, also while a held key keeps repeating (FR-003). (auto-answered by agent)
- Q: Are the race's numbers shown on the pause screen? → A: No. The scoreboard, the tip and the touch controls are hidden on every screen over the race, as on the result screen today, so nothing overlaps at 844 × 390 (FR-004). (auto-answered by agent)
- Q: What does a touch that starts on the pause button do? → A: It pauses when it lifts on the button and does nothing when it slides off and lifts elsewhere, as the menu's buttons do (spec 003, FR-003); it never steers or brakes (FR-002). (auto-answered by agent)
- Q: How does the debug view tell the player's pause from the debug `pause()`? → A: They are independent. `race.paused` keeps meaning the debug pause and `race.playerPaused` is new; while the player's pause is on, `step()` runs nothing (FR-008). (auto-answered by agent)
- Q: Is there a player's pause with the debug flag `?race=1`? → A: No. That flag opens the race with no menu and no sound, so no key, button or hidden page pauses there, and the checks that use it stay as they are (FR-001). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pause and go on at the keyboard (Priority: P1)

A player in the middle of a race needs a moment. They press Esc or P: the race stops where it is and a pause screen opens over it. They press Esc, P or Enter and the race goes on from that very moment, as if it had not stopped.

**Why this priority**: it is the core of the feature; a race can last a quarter of an hour and today it cannot be stopped without losing it.

**Independent test**: pause a seeded race with Esc, wait, resume, and compare the race at a later tick with the same race never paused.

**Acceptance Scenarios**:

1. **Given** a single-player race under way, **When** the player presses Esc or P, **Then** the car, the traffic, the sun and the weather stand still and the pause screen shows "Paused" with Resume highlighted, Options and Give up.
2. **Given** the pause screen, **When** the player presses Esc or P, or presses Resume, **Then** the race goes on at once from the same tick.
3. **Given** a steering or brake key held when the pause began and never lifted, **When** the race goes on, **Then** the car goes straight with no brake until a key is pressed anew.
4. **Given** the same seed and the same commands by tick, **When** one race is paused several times and another never, **Then** both are the same race tick for tick, with the same result.

---

### User Story 2 - Pause and go on by touch (Priority: P1)

A player on a phone taps a small pause button near the brake. The pause screen opens with buttons big enough for a thumb, upright or sideways; a tap on Resume brings the race back.

**Why this priority**: the phone is where a player is interrupted most, and it has no keys.

**Independent test**: at 390 × 844 and 844 × 390 with touch, pause and resume by tapping, with a finger on the joystick and without one, and read where the button lies against the other controls and the numbers.

**Acceptance Scenarios**:

1. **Given** a single-player race with the touch controls on, **When** the player taps the pause button, **Then** the race stops and the pause screen opens.
2. **Given** a finger holding the joystick, **When** another finger taps the pause button, **Then** the steering does not change before the pause, and after Resume nothing steers until a finger lands again.
3. **Given** a touch that starts on the pause button, **When** it slides off and lifts elsewhere, **Then** the race goes on and the touch neither steered nor braked.
4. **Given** either language, orientation and side of the brake, **When** the race or the pause screen shows, **Then** every text and button is whole and readable and nothing overlaps.

---

### User Story 3 - The phone rings (Priority: P1)

A call comes in, or the player switches tab or locks the phone. The race pauses by itself, and when they are back it waits for them on the pause screen.

**Why this priority**: it is in the design's edge cases, and without it an interruption costs the player a crash or the race.

**Independent test**: hide the page during a race, show it again later and read the race's tick and the screen on top.

**Acceptance Scenarios**:

1. **Given** a single-player race under way, **When** the page goes to the background and comes back, **Then** the pause screen is on top and the race is on the tick it had when the page was hidden.
2. **Given** that pause screen, **When** the player taps or presses Resume, **Then** the race goes on and its sounds are back.

---

### User Story 4 - Options or giving up from the pause (Priority: P2)

From the pause the player can open the Options they know, change the language or the volume and come back to the same paused race. Or they can give the race up: the game asks once, and then shows the title screen.

**Why this priority**: the race can be paused without it, but FR-035 of the design asks for giving up, and the language scenario needs Options.

**Independent test**: from a paused race, open Options, change the language and go back; then give up and read the title screen and the saved best.

**Acceptance Scenarios**:

1. **Given** a paused race in English, **When** the player opens Options, changes the language and goes back, **Then** every text is in Portuguese at once, the page was not reloaded and the race is still paused on the same tick.
2. **Given** the pause screen, **When** the player presses Give up, **Then** the game asks "Give up this race?" with Back highlighted; Back or Esc returns to the pause screen with the race untouched.
3. **Given** that question, **When** the player presses Give up there, **Then** the title screen opens, and the race counts for the best result as if it had ended at that tick.

### Edge Cases

- The page is hidden on the pause screen, on Options or on the question: the same screen is there when it comes back.
- The phone is turned or the window resized during a pause: the screen is arranged again within 1 s and the race stays paused.
- A pause during the first race's tips: the tip's time is counted in race ticks (spec 007), so the tip is back for the rest of its time.
- The player comes back from the background and resumes with Esc: browsers do not take Esc as permission for sound, so the sounds return with the next press of another kind, usually the first steering key.
- An online race: Esc, P and a hidden page do there what they do today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (pausing, and where there is no pause; design FR-035, FR-087, User Story 10 scenario 10): While a single-player race is running, a fresh press of Esc or P, or the pause button (FR-002), MUST pause it and open the pause screen within 0.3 s. One press does one thing: a key kept down never pauses and resumes in turn, and P with Ctrl, Alt or Cmd does nothing. There is no pause during Play's opening camera move, when the race stands on its first tick, nor once the race has ended. In an online race, from its countdown to its standings, racing or watching, there MUST be no pause button, no pause screen, and no key or hidden page that pauses; Esc while watching and a hidden page keep doing what specs 013 and 014 say. With `?race=1` there is no player's pause.
- **FR-002** (the pause button; constitution VII, issue #46): With the touch controls on (spec 006), a single-player race MUST show a pause button of at least 48 × 48 CSS px, marked with two upright bars and named "Pause" / "Pausar". It lies on the brake's half of the screen, on either side, inside the safe area and wholly below the horizon line; at least 12 CSS px from the brake button and at least 6 from the scoreboard, the tips and the car's sweep. A touch that starts on it pauses when it lifts on it and does nothing when it lifts elsewhere; it never steers or brakes, and a joystick or a brake held by another finger goes on working until the pause. A joystick finger that slides over the button does nothing to it. Without touch there is no button.
- **FR-003** (the race stands still and goes on; constitution III, design FR-080): While the pause screen or any screen opened from it is on top, no tick of the race MUST run: the car, the traffic, the day, the weather, the tips and the overtakes stay as they were, and the picture of that moment stays on screen. On resuming, the race MUST go on at once from the same tick, with no countdown and none of the paused time caught up. Only input that begins after the resume counts: a key or a finger held since before it, pressed before or during the pause, steers and brakes nothing until it is lifted and pressed again. A paused race MUST be the same race, tick for tick, as one with the same seed and commands that was never paused. The pause is not part of the rules' state.
- **FR-004** (the pause screen and Options; design User Story 7 scenario 2, FR-056, constitution VIII): The pause screen MUST show "Paused" / "Em pausa" and three buttons, "Resume" / "Continuar", "Options" / "Opções" and "Give up" / "Desistir", opening with Resume highlighted, in the shape, size, animations and controls of spec 003's FR-003 (arrows or Tab, Enter or Space, mouse and touch). Esc and P there resume. Options opens the existing options screen over the paused race; its Back and Esc return to the pause screen, and everything changed there (the language, the volume, the mute, the effects, the brake's side) applies at once and to the race when it goes on, with no reload and the race still paused. On all these screens the scoreboard, the tip and the touch controls are hidden. The texts and buttons of the pause screen and of FR-005's question MUST lie inside the safe area and wholly below the horizon line, the texts at no less than 16 CSS px, at 1280 × 720, 390 × 844 and 844 × 390 in both languages.
- **FR-005** (giving up; design FR-033, FR-034, FR-035): Give up MUST ask once, "Give up this race?" / "Desistir desta corrida?", with the buttons "Back" / "Voltar", highlighted, and "Give up" / "Desistir"; the latter MUST NOT lie where the pause screen's Give up was, so a double tap never gives up. Back and Esc return to the pause screen; P does nothing there. Confirming MUST open the title screen within 1 s, as Menu does after a race (its drive, its music unless muted, its buttons), with no result screen, and the race cannot be taken up again. The race MUST count for the best result by spec 007's rule (FR-006) as a race that ended at that tick: the days completed before the current one (a target already met on the day under way does not count yet), the distance and the total overtakes. Nothing else is saved.
- **FR-006** (the background; design's edge case): When the page of a running single-player race becomes hidden (another tab, another app, a locked phone), the race MUST pause at that moment and, when the page is shown again, be on the pause screen at that same tick with Resume highlighted. A page hidden on the pause screen, Options or the question stays there. A page hidden during Play's opening camera move opens no pause screen, and the race MUST stay on its first tick until the page is shown again and the camera has arrived. An ended race and the menu screens behave as today.
- **FR-007** (the sounds; spec 012 left them to this feature): While the race is paused, every race sound MUST fall silent within 1 s, a sound cue under way included, and no music plays, also on Options and when the mute is turned off there. On resuming, the engine, the wind, the tyres, the scrape and the ambience MUST be back within 1 s at the levels and pitch spec 012 gives for that tick, at the volume and mute set by then; no crash, target or turn-of-day cue from before is played or counted again, and the counts of the race's events go on from where they were. After the background the sounds return with the first press a browser takes as permission, as today: a click, a lifted finger or a key other than Esc or a modifier on its own. *(The engine's pitch is replaced by [spec 020](../020-engine-sound/spec.md).)*
- **FR-008** (the debug view; constitution III): With `?debug=1`, `scene` MUST report `pause` on the pause screen, `giveUp` on the question and `options` on Options; on all three the `core` and `race` blocks are present and `titleDrive` is absent. `race.playerPaused` is new: true on those screens, false while the race is on top. `race.paused` keeps its meaning, the debug `pause()`, and the two are independent: `resume()` does not end the player's pause, and the player's Resume does not end the debug one. `step(ticks)` MUST do nothing while the player's pause is on. `touch.pause` is new: the button as drawn (`rect`, `label`) or null; `pauseText` is new: the heading or the question as drawn (`text`, `rect`, `fontPx`) on `pause` and `giveUp`, else null. `menu.buttons` reports the new screens' buttons, with the new ids `resume` and `giveUp`. Every other field keeps its meaning.

### Key Entities

- **The player's pause**: on or off for the single-player race on top; lives beside the race, never in its state, and is not saved. It is the design's race status "paused" (section 5).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (US1 scenarios 3 and 4, FR-001, FR-003; unit tests): One race of more than 10 800 ticks, its first day's target met, is stepped by the game's loop with a fixed list of commands by tick; the same race with the same list is paused and resumed at five ticks, with 10 s of frames during each pause: its first tick, one without control after a crash, one in the snow, one in the fog and the last before the sunrise. The two are deep-equal tick for tick and have the same result. Further tests: a key and a finger held through a pause, the key repeating, give steering 0 and no brake after it until pressed anew; Esc kept down pauses once; Esc, P and a hidden page open no pause screen in an online race, during Play's camera move or after the end.
- **SC-002** (US1; Web QA by keyboard at 1280 × 720, `?debug=1&seed=3`, after Start and Play, no driving key held): Esc during the race gives, within 0.3 s, `scene` `pause`, `race.playerPaused` true, `race.paused` false and `resume` highlighted. `race.tick`, `race.car` and `day` are unchanged after 5 s and after `step(60)`, with the debug `pause()` on and off. Esc again gives `scene` `race` and a rising tick within 0.3 s; the same holds for P. With the debug pause on, stepped to tick 1200, the race block, apart from `paused`, deep-equals that of a second load stepped to tick 1200 with no player's pause. After a pause begun and ended with ArrowRight held, `race.input.steer` stays 0 until the key is pressed anew.
- **SC-003** (US2, FR-002, FR-004; Web QA by touch at 390 × 844 and 844 × 390, in English and Portuguese, the brake on either side): During the first race's tips and after them, `touch.pause.rect` is at least 48 × 48, inside the safe area, below `touch.horizonY`, on the brake's half, at least 12 CSS px from `touch.brake.rect`, at least 6 from `scoreboard.rect`, `tip.rect` and `view.carSweep`, and clear of the joystick's ring drawn for a touch at the inner edge of the joystick's half. With one finger holding the joystick turned, a second one that lands on the button and slides off changes neither `race.input.steer` nor the brake and does not pause; one that lifts on it pauses. The pause screen's and the question's texts and buttons keep FR-004's bounds, overlap nothing, and no label is cut; turned to the other size while paused, they do so again within 1 s on the same tick. A tap on Resume continues the race. At 1280 × 720 without touch `touch.pause` is null and the two screens pass the same checks.
- **SC-004** (US4, FR-004, FR-005; Web QA with empty storage, `?debug=1&seed=3&day=3`): From a paused race, Options, the language button and Back give `language` `pt`, every label and text in Portuguese and the same `race.tick`, with `race.playerPaused` true throughout. Give up and then Esc lead back to `pause` on the same tick, and a double tap or double click on the pause screen's Give up never reaches `title`. Give up and the question's Give up open `title` within 1 s, with `best` holding 2 days and the distance and total overtakes the paused race had, shown by `titleBest` and again after a reload. A second race given up at an earlier tick leaves `best` unchanged.
- **SC-005** (US3, FR-006, FR-007; Web QA at the default volume, `?debug=1&seed=3`, the page hidden by overriding `document.visibilityState` and firing `visibilitychange`, as spec 013's SC-004 does): Hidden for 5 s during the race, `race.tick` does not move; shown again, `scene` is `pause` on that tick. Enter resumes: within 1 s the tick rises, `audio.context` is `running` and `audio.race.on` true. Hidden during Play's camera move, `race.tick` stays 0 and `scene` is never `pause`; shown again, the race starts. Stepped to tick 921, where the car crashes with no key held, and paused with Esc: within 1 s `audio.race.on` is false, every level 0, `audio.output.rms` below 0.001 and `audio.music` `off`, also after turning the mute on and off in Options; after the resume the engine's pitch is 1 + `race.car.speed` / 40 (±0.02) and `events.crash` and `played.crash` are still 1. *(`engine.pitch` is replaced by [spec 020](../020-engine-sound/spec.md).)*
- **SC-006** (FR-001; Web QA on the PR preview, one online race of two pages, A at 1280 × 720 by keyboard and B at 390 × 844 by touch): After Esc and P on A, and with B hidden for 5 s and shown again, both pages' `online.raceTick` keep rising, `scene` stays `race` on both and B's `touch.pause` is null. No console error appears in any run of SC-002 to SC-006.

## Assumptions

- "Background" is the page reported as hidden by the browser. A window that only loses the keyboard's focus and stays visible does not pause; its keys are released, as today.
- The place the messages button of spec 015 takes in an online race (48 × 48, 12 px above the brake, or beside it) is free in a single-player race and meets FR-002 by the measurements in `specs/014-online-elimination-rematch/research.md` and `specs/015-open-rooms-messages/research.md`; the plan may choose another that does.
- A given-up race counts as a race that has ended on the device, so the first race's tips do not come back after it (spec 007, FR-004).
- The existing options screen keeps its layout, with the game's name in the sky; constitution VIII protects the race screen, and the race is not running there.
- Seed 3 with no key held crashes at tick 921 (spec 005, SC-005). With `?day=3` a race starts with 2 days counted (spec 011, FR-007).
- Spec 016 (issue #69) changes when an online race's sounds start, in the same part of the code; whichever is built second keeps the other's behaviour.
- The PR that completes this feature updates the game's `README.md` (the controls).

## Later

- Keeping a race, paused or not, across a page reload or a closed tab: it is lost, as today.
- The race's numbers or the result so far on the pause screen, and a restart button there.
- A pause button for the mouse, or a hint on a computer that Esc pauses.
- A countdown on resuming, and a pause when the window only loses focus.
- A gamepad's pause button.
