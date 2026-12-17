# Feature Specification: Touch controls with a joystick, a brake button, portrait and landscape

**Feature Branch**: `dudusotero/spec-6-touch`

**Created**: 2026-12-17

**Status**: Draft

**Input**: GitHub issue #6, "Touch controls: joystick, brake button, portrait and landscape" (roadmap slice 6 of `docs/game-design.md`, section 12: User Story 5, playing on a phone). By the owner's decision of 2026-12-17 this slice is built right after slice 4 and before slice 5, so the game can be driven on a phone sooner; the slices keep their numbers. The joystick appears where the finger touches the right half of the screen and only steers; the brake is a fixed button in the bottom left corner, under the left thumb; steering and braking work at the same time (design FR-055). An option swaps the sides, saved on the device. Portrait and landscape, readable at 390 × 844 and 844 × 390 in both languages (design FR-056); the screens that exist when this slice is built (the first screen, the title screen, the options and the race) work by touch. With `?debug=1`, `window.__dawn` reports the joystick and the brake button as drawn. Out of scope: the result screen and its touch use (slice 5, #5), the pause (slice 5), the night (slice 7).

## Clarifications

### Session 2026-12-17

Every answer below was chosen by the agent from the issue, `docs/game-design.md`, the constitution, specs 001 to 005 and the code on `main`, with no one asked; each is an assumption the Code Reviewer or the owner may overturn.

- Q: Do the touch controls show only on touch devices or always, and how is a touch device recognised? → A: Only after the page's first touch of a finger (not a mouse or a pen), on any screen, until a reload; never before it, so a computer driven by the keyboard and the mouse never shows them (constitution VII: "Touch controls never show on desktop"). On a phone the first screen's Start tap turns them on. The keyboard keeps working in every case; with both in use the brake is on while either brake is held and the joystick's steering wins while it is shown (FR-001). (auto-answered by agent)
- Q: How far does the finger move for full steering, how large is the dead zone and how does the distance become the steering amount? → A: The joystick's ring has a radius of 56 CSS px and its knob 24 CSS px; no steering within 8 CSS px of the centre, full steering (±15, the core's full value, as the keyboard's) at 56 CSS px or beyond, linear in between and rounded to a whole number, with no ramp; only the horizontal distance counts (FR-002). (auto-answered by agent)
- Q: What happens when the joystick's finger lifts, is cancelled, slides into the other half, or a second finger lands on the joystick's half? → A: Lifted or cancelled, the joystick disappears and the next tick's steering is 0; sliding into the other half (or over the brake button) keeps steering and never brakes; a second finger on the joystick's half does nothing while the first holds it (FR-002, Edge Cases). (auto-answered by agent)
- Q: How large is the brake button, where exactly, and what if the thumb slips off it while still down? → A: A round button of 88 CSS px across, 16 CSS px from the safe area's side and bottom edges, labelled "Brake" / "Freio"; it brakes until the finger that pressed it lifts, even if the thumb slips off, because a thumb that slips has not meant to let go (FR-003). (auto-answered by agent)
- Q: What does the sides option look like, where is it, and is it shown on a computer? → A: One more button on the options screen, labelled with the brake's side ("Brake: left" / "Brake: right", "Freio: esquerda" / "Freio: direita"), switching on each press, saved with the other settings (default: brake on the left), and shown only once the touch controls are on, so a computer never shows an option that does nothing there (FR-004). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Steer with a joystick under the right thumb and brake with the left (Priority: P1)

On a phone the player taps through the first screen and Play, and the race begins. A brake button sits in the bottom left corner. The player puts the right thumb anywhere on the right half of the road and a joystick appears under it; sliding the thumb a little or a lot to one side steers the car a little or a lot to that side, and sliding up or down does nothing. Holding the brake with the left thumb slows the car while the right thumb keeps steering. Lifting both thumbs lets the car go straight on, accelerating.

**Why this priority**: it is the slice: without it the game cannot be driven on a phone, one of the game's two targets (design User Story 5, constitution VII).

**Independent test**: with Playwright touch emulation at 390 × 844, tap Start and Play, then touch, drag and lift on the race while reading the snapshot's joystick, brake button and the race's last input command, paused and stepped.

**Acceptance scenarios**:

1. **Given** the race on a touch screen, **When** the player touches the right half of the play area, **Then** the joystick appears under the finger.
2. **Given** the joystick on screen, **When** the player drags a little or a lot to one side, **Then** the car steers a little or a lot to that side; dragging up or down does not steer.
3. **Given** the brake button, **When** the player holds it while dragging the joystick, **Then** the car brakes and steers at the same time.
4. **Given** the fingers lifted, **When** nothing touches the screen, **Then** the joystick is gone and the car goes straight on, accelerating, without steering.
5. **Given** a computer with a keyboard and a mouse, **When** the player starts and drives a race, **Then** no joystick or brake button is ever drawn and the keys drive exactly as before.

---

### User Story 2 - Swap the sides (Priority: P2)

A left-handed player, or one who prefers it, opens Options and swaps the sides: the joystick moves to the left half and the brake button to the bottom right corner. The choice is still there the next time the game opens on that phone.

**Why this priority**: the design asks for it (FR-055, FR-034), but the default sides already let every player drive.

**Independent test**: at 390 × 844 with touch, press the sides option in Options, start a race, check the mirrored controls, reload and check the option kept.

**Acceptance scenarios**:

1. **Given** the option to swap the sides turned on, **When** the player plays, **Then** the joystick appears only on the left half and the brake button is in the bottom right corner.
2. **Given** the sides swapped, **When** the page is reloaded, **Then** the option is still on.

---

### User Story 3 - Portrait and landscape (Priority: P1)

The player holds the phone upright or sideways. In both orientations the first screen, the title screen, the options and the race fit the screen, every text is readable in English and in Portuguese, the controls stay under the thumbs and inside the part of the screen the phone shows, and the horizon stays at the top. Turning the phone during a race rearranges the screen and the race goes on.

**Why this priority**: a phone is held both ways (design User Story 5 scenario 6, constitution VII); a control under a notch or over the scoreboard makes the game unplayable.

**Independent test**: at 390 × 844 and at 844 × 390, in both languages, read the rectangles of the buttons, the brake button, the scoreboard and the car's sweep from the snapshot; then turn the viewport from one size to the other during a race.

**Acceptance scenarios**:

1. **Given** the phone in portrait or landscape, **When** any screen of the game is on top, **Then** every button is inside the screen, large enough for a thumb and readable in both languages.
2. **Given** the race in either orientation, **When** the player looks at the screen, **Then** the brake button covers neither the car, the scoreboard nor the horizon.
3. **Given** a race, **When** the phone turns, **Then** the road, the car, the horizon, the scoreboard and the controls are rearranged and usable, and the race is not lost.

---

### Edge Cases

- A finger that started the joystick slides into the other half or over the brake button: it keeps steering; it never brakes.
- A second finger touches the joystick's half while the joystick is held: it does nothing; the first finger keeps the joystick.
- A finger touches the brake's half outside the brake button: nothing happens.
- The thumb on the brake button slips off it while still down: the car keeps braking until that finger lifts.
- The browser cancels the touches (the phone turns, a system gesture, a call): each cancelled touch ends as if lifted.
- The tab is hidden or the window loses focus during a race: every touch is released, as the keyboard's keys are today.
- A crash takes control away for an instant (spec 005): the joystick and the brake button keep showing the fingers, and the rules ignore the steering as they do with the keyboard.
- The browser's storage is blocked: the side setting works for the visit and is not kept, as the other settings (spec 003).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (when touch controls show; constitution VII): The touch controls MUST show only after the page has received its first touch (a touch of a finger, not a mouse or a pen), on any screen of that page load; from then on, until the page is reloaded, the race shows the brake button and answers touches with the joystick. Before the first touch, and on a computer driven by the keyboard and the mouse, no joystick or brake button is drawn and the race does not answer pointer presses. The keyboard keeps working exactly as in spec 002 in every case: when both are used at once, the car brakes while either the brake key or the brake button is held, and steers by the joystick while one is shown, otherwise by the keys. The touch controls are drawn only while the race is on top.
- **FR-002** (the joystick; design FR-055, US5 scenarios 1, 2 and 4): A finger that lands on the joystick's half of the screen (the right half, or the left one with the sides swapped) MUST make the joystick appear under it: a ring of radius 56 CSS px with a knob of radius 24 CSS px. Its centre is where the finger landed, moved only as much as needed to keep the whole ring inside the safe area (FR-006) and wholly below the horizon line; the centre then stays put until the finger lifts, so a finger that lands near an edge starts with some steering toward that edge. The knob follows the finger's horizontal distance from the centre, up to the ring's radius, and stays on the centre's horizontal line; vertical movement never steers. The steering MUST be proportional to that distance: no steering within 8 CSS px of the centre (the dead zone), full steering (±15, the same full value as the keyboard's) at 56 CSS px or beyond, and in between 15 × (distance − 8) / 48 rounded to the nearest whole number (halves away from zero), to the side of the finger (right is positive). Each tick takes the joystick's steering at that moment, with no ramp. When the finger lifts or its touch is cancelled, the joystick MUST disappear and the next tick's steering is 0.
- **FR-003** (the brake button; design FR-055, FR-003, US5 scenario 3, SC-007): The brake MUST be a fixed round button of 88 CSS px across in the bottom left corner (bottom right with the sides swapped), 16 CSS px from the safe area's side and bottom edges, labelled "Brake" in English and "Freio" in Portuguese in the game's text typeface at no less than 16 CSS px. A finger that lands on it presses it: the button is drawn pressed and every tick brakes until that finger lifts or its touch is cancelled, even if it slides off the button. A finger on the brake's half outside the button does nothing. The brake and the joystick MUST work at the same time, one finger each.
- **FR-004** (the sides option; design FR-055, FR-034, US5 scenario 5): The options screen MUST hold one more button, shown only once the touch controls are on (FR-001), that swaps the sides; its label says where the brake is ("Brake: left" or "Brake: right" in English, "Freio: esquerda" or "Freio: direita" in Portuguese) and a press switches it. With the sides swapped the joystick answers only on the left half and the brake button sits in the bottom right corner, mirrored, with every number of FR-002 and FR-003 unchanged. The choice MUST be saved on the device with the other settings as soon as it changes (the storage and fallbacks of spec 003's FR-006); the default, and the value read from settings saved before this feature, is the brake on the left.
- **FR-005** (portrait, landscape and the screens by touch; design FR-054, FR-056, US5 scenario 6, constitution VIII): At 390 × 844 and at 844 × 390, in English and in Portuguese, every screen of the game MUST be usable by touch alone: the first screen, the title screen and the options screen with every button (the new sides button included) inside the safe area, at least 48 CSS px in each direction, not overlapping another button, with its label fitting it; and the race with the brake button, the joystick and the scoreboard. In the race, the brake button MUST overlap neither the car's sweep (the car's on-screen boxes from barrier to barrier, spec 005) nor the scoreboard, and no control may cover the horizon: the scoreboard moves to the corner away from the brake button where it shared that corner (in landscape today). After the phone turns or the window changes size, every screen MUST be laid out again within 1 second; a race goes on, the joystick held at that moment is dropped as a cancelled touch is (FR-002), and the horizon stays in its band of spec 001.
- **FR-006** (safe areas and browser bars; constitution VII): The brake button and the joystick's ring MUST lie inside the part of the screen the browser shows and outside the device's safe-area insets (notches, rounded corners, the home bar), and follow the visible area when the browser's bars show or hide. Where the browser reports no insets (a computer, Playwright's emulation) the safe area is the whole viewport.
- **FR-007** (determinism and cost; constitution III, `CLAUDE.md` One world for every player): Touch MUST only produce the same per-tick input commands as the keyboard (a whole-number steering from −15 to 15 and the brake on or off), one per tick; the game rules get no new input, no new source of randomness and nothing that depends on the screen, the orientation or the touches' timing beyond the commands. The joystick and the brake button are created once and only moved, shown or hidden afterwards; nothing is allocated per frame or per touch that grows with the race's length.
- **FR-008** (the debug view; constitution III): With `?debug=1`, the read-only snapshot MUST also report, on every screen: whether the touch controls are on; the side setting (also in the settings block); the viewport's orientation (portrait or landscape) beside its width and height; the safe-area insets in CSS px; while the race is on top, the brake button as drawn (its rectangle in CSS px from the viewport's top left, as spec 003 reports the menu's buttons, its label and whether it is pressed) or nothing when it is not shown; and the joystick as drawn (its centre and its knob's position in CSS px, the ring's and the knob's radius, and the steering it gives) or nothing when no finger holds it. The race block's last input command (spec 002) keeps its meaning and shows what the joystick and the brake button sent. The plan fixes the field names in the snapshot contract.

### Key Entities

- **Touch mode**: whether the page has received its first touch; on for the rest of the page load.
- **Joystick**: the finger that holds it, its centre, its knob's position and the steering it gives; exists only while that finger is down.
- **Brake button**: its rectangle, the side it is on and whether a finger presses it.
- **Side setting**: the brake on the left (default) or on the right; saved with the language, the volume and the mute.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (US1 scenario 5, FR-001; keyboard unchanged): At 1280 × 720 with the keyboard and the mouse, `?debug=1&seed=3`, from the first screen through Play to a race of 10 seconds, the snapshot reports the touch controls off, no brake button and no joystick at every sample, and a mouse press on the race's right half changes nothing; the keyboard checks of spec 002 (steering ramp, brake) pass unchanged. At 390 × 844 with touch, after tapping Start and Play, the snapshot reports the touch controls on and the brake button shown once the race is on top.
- **SC-002** (US1 scenarios 1, 2 and 4, FR-002): At 390 × 844 with touch, `?debug=1&seed=3`, the race paused: a touch at (290, 500) CSS px shows the joystick with its centre within 1 CSS px of the touch point and radius 56; dragging the finger 0, 8, 20, 44, 56 and 80 CSS px right and then left of the centre gives steering 0, 0, ±4, ±11, ±15 and ±15, and after one step the race's last input command has that steering; dragging 60 CSS px straight up or down gives 0; a touch 10 CSS px from the right edge, or above the horizon line, shows the whole ring inside the viewport and below the horizon line; lifting the finger removes the joystick and the next step's command has steering 0. Unit tests in `src/ui` cover the distance-to-steering mapping (dead zone, range, rounding, vertical movement), the centre's clamping, and the lift, cancel, slide-into-the-other-half and second-finger cases.
- **SC-003** (US1 scenario 3, FR-003; design SC-007): At 390 × 844 and 844 × 390 with touch, the brake button's rectangle is 88 × 88 CSS px in the bottom left corner, 16 CSS px from the edges; with the race running at speed, one finger held on the brake button and another dragged 56 CSS px right on the joystick for 2 seconds, the race's last input command, read at every frame, has the brake on and steering 15, the button is reported pressed and the car's speed falls; sliding the brake finger off the button keeps the brake on until it lifts; lifting it turns the brake off within one tick and the speed rises again.
- **SC-004** (US2, FR-004): At 390 × 844 with touch, in English and in Portuguese, the options screen shows the sides button with the label of the current side; a press switches the label; in the next race the brake button sits 16 CSS px from the bottom right corner, a touch on the left half shows the joystick and a touch on the right half outside the brake button shows nothing; after a reload the option is still swapped. At 1280 × 720 with the mouse and the keyboard only, the options screen has no sides button. A unit test shows that settings saved without the side, or with an invalid one, read as the brake on the left, and that the mirrored layout is the default one reflected across the screen's vertical middle.
- **SC-005** (US3, FR-005, FR-006): At 390 × 844 and at 844 × 390, in English and in Portuguese, with the sides as default and swapped: every button of the first, title and options screens lies inside the viewport, is at least 48 × 48 CSS px, overlaps no other button and its label is not cut (the drawn text no wider than the button); in the race the brake button lies inside the viewport, overlaps neither `view.carSweep` nor the scoreboard and lies wholly below the horizon line, the scoreboard lies inside the viewport, and the horizon share stays between 0.15 and 0.20. Changing the viewport from 390 × 844 to 844 × 390 and back during a running race, the race's tick keeps advancing, the brake button and the scoreboard meet the same checks within 1 second of each change, and the console shows no errors.
- **SC-006** (FR-007, smoke): A unit test feeds the touch mapping a sequence of touch events and checks that every command it gives has a whole-number steering within ±15 and a brake that is true or false, and that the touch adapter adds nothing to the race beyond those commands: a race stepped live from a recorded touch sequence is deep-equal, tick for tick, to the same race stepped from that sequence's commands replayed as plain values. In Web QA, a 60-second race at 390 × 844 driven by touch alone (repeated drags and brake presses) shows no console errors, and the renderer's geometry and texture counts at the end are no higher than the highest seen in the first 10 seconds.

## Assumptions

- Decided by the owner in the issue and the design document, and kept as written: the joystick appears where the finger touches the right half and only steers; the brake is a fixed button in the bottom left corner; braking and steering together; an option swaps the sides, saved on the device; portrait and landscape at 390 × 844 and 844 × 390 in both languages; the first screen, the title, the options and the race work by touch; the result screen is slice 5's; the snapshot reports the joystick and the brake button as drawn.
- The sizes: design FR-056 names 390 × 844 and 1280 × 720, the issue 390 × 844 and 844 × 390; they do not conflict, and this spec checks all three (1280 × 720 for the keyboard, which must not change).
- "The right half of the play area" (design US5 scenario 1) and "the right half of the screen" (FR-055) are read together: the touch may land anywhere on that half, and the ring is moved just below the horizon line when the finger lands higher, so the horizon is never covered (constitution VIII).
- The joystick's numbers (ring 56 CSS px, dead zone 8 CSS px, knob 24 CSS px, linear steering rounded to the core's 31 steering values) and the brake button's (88 CSS px, 16 CSS px from the edges, label at 16 CSS px or more) are this spec's: the design document has none. They are starting values to tune by playing, like section 8's; 88 CSS px is well above the 48 CSS px minimum spec 003 uses, so a thumb finds the button without looking.
- The steering from the joystick has no ramp: the keyboard's ramp (spec 002) exists because a key is only on or off, while the joystick's distance already gives the amount (design FR-002, "proportional to the input").
- Touch mode starts at the first touch and lasts until a reload; a computer with a touch screen that is touched shows the controls from then on, which does no harm because the keyboard still drives. On a phone the first screen's Start tap turns it on, so the sides option and the brake button are there from the first race.
- Safe areas: the page already asks the browser to draw edge to edge (`viewport-fit=cover` in `index.html`), so the controls are placed inside the browser's safe-area insets; the visible area is the window's inner size, laid out again on every resize, which also follows the browser's bars. Playwright reports no insets, so Web QA checks the controls against the viewport.
- The scoreboard of spec 005 is already on `main` (PR #40) and sits in the bottom left corner on a landscape screen; measured on `main` at 844 × 390 it covers x 12 to 103 and y 316 to 378 CSS px, exactly where the brake button goes, so it moves to the other bottom corner (FR-005). In portrait it sits under the car (x 167 to 257, y 604 to 666 at 390 × 844), clear of both corners. The car's sweep measured on `main` is x 53 to 387 and y 430 to 598 at 390 × 844 and x 345 to 526 and y 200 to 291 at 844 × 390, clear of an 88 CSS px button 16 CSS px from either bottom corner. Nothing else in this spec depends on traffic.
- The options screen at 844 × 390 has room for four rows of 48 CSS px buttons today; the sides button is a fifth, so the plan rearranges that screen (for example two columns or a shared row) within FR-005.
- Web QA holds two fingers at once (the brake and the joystick) through Chromium's own touch-event dispatch, since Playwright's touchscreen helper taps one finger only; one-finger checks use the helper or the web-qa-kit's `touchDrag`.
- Verification: unit tests in `src/ui` for the touch-to-steering mapping, the centre's clamping, the side swap and the settings; Web QA plays each success criterion once on the production build with Playwright touch emulation at 390 × 844 and 844 × 390 and with the keyboard at 1280 × 720, in both languages where the criterion says so (label `ui`, the only label PROJECTS.md routes to Web QA for this repo).

## Later

Not in normal use on a real device, so neither built nor tested here:

- Three or more fingers at once, and a second finger taking over the joystick.
- Turning the phone many times during one race, and split-screen or resizable windows on tablets.
- Tablets and screens beyond the three named sizes; Safari on iOS (WebKit) until a QA run or the owner's device shows a problem.
- Gamepads, vibration (haptics), and remapping or resizing the controls for accessibility.
- Hiding the touch controls again when a touch-screen computer goes back to the keyboard.
- A joystick that follows the finger when it goes beyond the ring, and an on-screen pause button (the pause comes with slice 5).
- The result screen by touch (slice 5, #5).
