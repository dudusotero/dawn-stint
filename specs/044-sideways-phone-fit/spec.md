# Feature Specification: Every screen fits a phone held sideways

**Feature Branch**: `dudusotero/spec-190-sideways-fit`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #190, "Every screen fits a phone held sideways under the browser's bar". Its table, its six points ("What should happen"), "Details to keep", "Acceptance" and "Out of scope" are the source of truth and their numbers are copied here exactly. It is a layout fix over merged specs (the upright phone sizes of spec 038, the options and the safe area of spec 040, the race of the day's result of spec 043, the radar warning and the fine's photo of specs 037 and 038, the achievements list of spec 021): presentation only, with no rule, no new text and no new dependency.

**Context** (measured by touch on v0.32.0, as the issue records): an Android phone 360 px wide held sideways with Chrome's bar on leaves the game a window of about 800 × 280. The screens were checked down to a height of about 330 px; below it several lose something:

| Screen | Windows | What happens today |
|---|---|---|
| Scoreboard | 800 × 280, 640 × 280, 568 × 250 | It stands under the car with its lower half outside the window: the overtakes left, the speed, the distance and the nitro cannot be read |
| Pause | 800 × 280, 640 × 280 | "Give up" goes 10 px past the bottom edge |
| Options | 800 × 280, 640 × 280 | The highlighted language button covers the logo |
| Result | landscape under about 345 px high | "New best!" and the achievement's name are cut off |
| First tip | 640 × 280, 568 × 250 | It crosses the pause and the nitro buttons |
| Achievements | 360 × 640 and 320 × 568 upright, 640 × 280 | In Portuguese, a condition that takes two lines is drawn over the next row |

## Clarifications

### Session 2026-12-30

- Q: Where does the result's shared row of buttons stand, and in which order? → A: Under the panel, at the bottom of the safe area, in today's order (Race again, then Menu; on the race of the day's result Race again, Share, Menu), each taking an equal share of the panel's width less the gaps; the panel grows upward into the room the column of buttons left. (auto-answered by agent)
- Q: On which side of the touch buttons' column does the tip stand, and may it narrow? → A: On the middle side of the column (towards the screen's centre), narrowed to the room between the column and the other side's edge margin, its text wrapping onto more lines; its size stays 18 px. (auto-answered by agent)
- Q: Which bottom corner does the scoreboard take with touch off (a short desktop or keyboard window)? → A: The same order as today's rule, bottom left first, then bottom right, the first one clear of the car's sweep; with touch on, the corner away from the touch buttons' column. (auto-answered by agent)
- Q: Does the two-row pause also apply on a portrait window? → A: Yes, wherever the three rows do not fit under the horizon line; no upright size the issue lists reaches it, so upright phones keep today's pause. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Racing on a phone held sideways (Priority: P1)

A player holds a phone sideways with the browser's bar on and races. The scoreboard (the overtakes left, the speed, the distance and the nitro) is whole and readable, and the first race's tip does not cross the touch buttons.

**Why this priority**: the scoreboard is the race's one readout; without it the player cannot tell how many overtakes are left before sunrise.

**Independent Test**: start a race at 800 × 280 and at 640 × 280 by touch, brake on the left and then on the right, and read the scoreboard and the tip from the snapshot and the screenshot.

**Acceptance Scenarios**:

1. **Given** a race by touch at 800 × 280, 740 × 280 or 640 × 280 (English and Portuguese, brake on either side), **When** the race is on screen, **Then** the scoreboard's box is wholly inside the window and the safe area, in the bottom corner beside the car, and overlaps neither the car's sweep nor any touch button at a fixed place (brake, pause, nitro); the joystick ring keeps appearing under the thumb (spec 006).
2. **Given** a race by touch at 667 × 331, **When** the race is on screen, **Then** the scoreboard's box is wholly inside the window and clear of the car's sweep and the touch buttons.
3. **Given** a first race (no best kept) by touch at 640 × 280 in Portuguese, **When** the controls tip and then the target tip show, **Then** each tip's box is wholly inside the window, below the horizon band, and overlaps neither the pause button nor the nitro button nor the scoreboard.
4. **Given** a race at 640 × 280 that reaches a speed trap and a fine (e.g. `?debug=1&day=2&seed=9`, no key), **When** the radar warning, the fine's photo or its written notice, "Radar: OK" and an achievement's notice show, **Then** none of them overlaps the scoreboard's box.

---

### User Story 2 - Pausing and opening the options sideways (Priority: P2)

The player pauses on a short landscape window, reaches every button of the pause and of its question, and opens the options from the pause; nothing passes the window's edges and nothing covers the logo.

**Why this priority**: a Give up past the bottom edge cannot be pressed, and a pause is the most frequent screen after the race itself.

**Independent Test**: pause a race at 800 × 280 and 640 × 280 by touch, press Give up, press Back, open Options; compare every button's rect with the window and with each other.

**Acceptance Scenarios**:

1. **Given** a race paused by touch at 800 × 280, 740 × 280 or 640 × 280 (English and Portuguese), **When** the pause shows, **Then** Resume fills the first row, Options and Give up share the second row, every button is wholly inside the window and below the horizon line, at least 48 px high, with its label whole.
2. **Given** that pause, **When** the player presses Give up, **Then** the question shows Back and Give up sharing the first row, and no button of the question overlaps the rect where the pause's Give up stood.
3. **Given** a race paused at 667 × 331, **When** the pause and then the question show, **Then** every button is inside the window, below the horizon line and at least 48 px high, and the question's buttons stay clear of the pause's Give up rect.
4. **Given** the options opened from the pause at 800 × 280 or 640 × 280 (English and Portuguese, touch on, so the brake's sides button shows), **When** any button is highlighted (the language button included), **Then** the logo is either not drawn or drawn at least 32 px high and clear of every button at its highlighted size, and every button is inside the window and at least 48 px high.

---

### User Story 3 - The result and the achievements whole (Priority: P3)

At the end of a race on a short landscape window the player reads every line of the result, "New best!" and the achievement's name included, and the achievements list shows every condition whole, in one column and in two.

**Why this priority**: the result is read once per race; it matters, but less than the race and the pause.

**Independent Test**: end a race at a sunrise (e.g. `?debug=1&seed=9&day=6`, Play, `pause()`, `step(10800)` gives "New best!" and an achievement's line; a give-up opens the title, spec 017) at 800 × 280 and 667 × 331, also a race of the day; open the achievements at 640 × 280, 360 × 640 and 320 × 568 in Portuguese and scroll to the end.

**Acceptance Scenarios**:

1. **Given** a result at 800 × 280, 740 × 280, 640 × 280 or 667 × 331 (English and Portuguese) with "New best!" and an achievement's line, **When** the result shows, **Then** every line of the panel is wholly inside the window and the panel's box, the two buttons share one row as wide as the panel, each at least 48 px high with its label whole, and no line overlaps a button.
2. **Given** the result of a race of the day at the same sizes, **When** it shows, **Then** its three buttons share one row as wide as the panel, at least 48 px high with labels whole, and every line of its panel is whole.
3. **Given** the achievements list at 360 × 640, 320 × 568 (one column) or 640 × 280 (Portuguese), **When** the player scrolls to the end, **Then** every row whose condition takes two lines is tall enough to hold both, and no row's text overlaps the next row's.

---

### User Story 4 - Turning the phone mid-race (Priority: P2)

The player turns the phone, or the browser's bar slides in or out, in the middle of a race or on the pause; each screen takes its other layout at once and the race goes on from the same place.

**Why this priority**: on a phone the window changes often in normal play; a layout change must never cost the race.

**Independent Test**: during a race at 390 × 664 change the window to 800 × 280 and back, then pause and do the same; read the race's tick and status before and after.

**Acceptance Scenarios**:

1. **Given** an offline race running at 390 × 664 by touch, **When** the window becomes 800 × 280 and then 390 × 664 again, **Then** the race's tick keeps advancing from where it was, its status (`race.status`) stays `running`, it is neither paused nor restarted, and on the next frame the scoreboard is laid out for the new window as User Story 1 says.
2. **Given** a race paused at 844 × 390 with Give up highlighted, **When** the window becomes 800 × 280, **Then** the pause takes its two-row layout on the next frame, Give up stays highlighted, the race's tick is unchanged and it stays paused until Resume.

### Edge Cases

- The browser's bar coming and going changes only the window's height (e.g. 800 × 280 to 800 × 360): each screen moves to the layout its new size gives at once, as when the phone turns (FR-008).
- With the brake on the right, the touch buttons' column and the joystick swap sides; the scoreboard and the tip follow the same rules with the sides swapped.
- Portuguese labels are the longest ("Desistir", "Tela cheia: desligada", the achievements' conditions): every size above is checked in both languages.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the scoreboard; issue point 1)**: On a landscape window, when no place for the scoreboard is both clear of the car's sweep and no higher than the top of the car's sweep (today's rule, spec 005), the scoreboard MUST go to the bottom corner beside the car, whole (all of its rows: the day, the label, the number, the speed, the distance and the nitro), inside the safe area, 12 px from the edges, clear of the car's sweep and of every touch button. The radar's warning, the fine's photo, the fine's written notice ("Radar: OK", the getaway, the written fine), and an achievement's notice MUST keep clear of the scoreboard in that corner.
- **FR-002 (the pause and its question; issue point 2)**: When the pause's three rows (Resume, Options, Give up) do not fit under the horizon line inside the safe area, Options and Give up MUST share the second row, and the question's Back and Give up MUST share the first row. On the question, the place where the pause's Give up stood MUST stay empty, so a double tap on the pause's Give up never gives up. The keys and the highlight go through the buttons in today's order (Resume, Options, Give up; Back, Give up).
- **FR-003 (the options; issue point 3)**: When the options' rows leave the logo less than its smallest height (32 px), the logo MUST be left out. Wherever the logo is drawn, no button, at its highlighted size, MAY overlap it.
- **FR-004 (the result; issue point 4)**: On a landscape window, when the result panel's texts have less room than they need, the result's buttons MUST share one row as wide as the panel, under it, in today's order (Race again, Menu), and the panel MUST take the room they leave, so every line ("New best!" and the achievement's name included) shows whole. The race of the day's result MUST do the same with its three buttons (Race again, Share, Menu).
- **FR-005 (the first tip; issue point 5)**: When the column of the touch buttons (the brake with the nitro and pause buttons above it) reaches as high as the first race's tip, the tip MUST stand beside that column on the side towards the screen's centre, clear of it, narrowed to the room left and wrapping onto more lines at its usual size, still under the horizon band and inside the safe area, with its text whole.
- **FR-006 (the achievements; issue point 6)**: A row of the achievements list MUST grow to hold its condition when the condition takes a second line, in the one-column and the two-column list alike, so no row's text is drawn over another row.
- **FR-007 (every screen whole; details to keep)**: At every window from 280 px high up, on every screen from the first one to the result (the options opened from the pause included), every text and button MUST be wholly inside the window and the safe area and MUST NOT overlap another (inside a panel or list that scrolls, as the achievements and the online screen do today, each one counts as inside when it can be scrolled wholly into view); every button MUST keep at least 48 px of height and its label whole in English and Portuguese; the horizon stays on the race screen as constitution VIII requires. Where everything already fits — 1280 × 720, 844 × 390, 740 × 360 and the upright phones (390 × 664, 360 × 640, 320 × 568) — every screen MUST keep today's layout, except the achievements' rows of two lines (FR-006). No new text, no new dependency and no rule change (nothing in the core) is allowed.
- **FR-008 (transitions; details to keep)**: Turning the phone, or the browser's bar coming and going, MUST move each screen to the layout of its new window at once (by the next frame), without pausing, resuming, restarting or ending the race or moving the car, and a highlighted button MUST stay highlighted.

### Key Entities

- **Window**: the CSS px size the browser leaves the game, landscape when its width is at least its height; the layouts above depend on it, on the safe area and on the language only, never on the rules.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: By touch at 800 × 280, 640 × 280, 667 × 331, 360 × 640 and 390 × 664, in English and Portuguese, with the brake on each side, playing every screen from the first one to the result (the options opened from the pause included) and the achievements scrolled to the end: 0 texts or buttons outside the window or over another (inside a scrolling panel or list, 0 that cannot be scrolled wholly into view).
- **SC-002**: At 800 × 280, 740 × 280, 640 × 280 and 667 × 331 the scoreboard's box is 100 % inside the window, so the overtakes left, the speed, the distance and the nitro can be read, with 0 px of overlap with the car's sweep, the touch buttons at fixed places (brake, pause, nitro), the radar warning, the photo, the fine's notice and an achievement's notice.
- **SC-003**: At every size of SC-001 and at 740 × 280, every button of the pause, the question, the options and the two results is at least 48 px high with its label whole in both languages.
- **SC-004**: At 1280 × 720, 844 × 390, 740 × 360, 390 × 664, 360 × 640 and 320 × 568, every layout tested today gives the same rects as before this change (the achievements' two-line rows excepted).
- **SC-005**: Turning the phone in the middle of a race and on the pause, the race goes on from the same tick: 0 restarts, 0 pauses or resumes caused by the turn, the highlight kept, the new layout on the next frame.
- **SC-006**: On the question, 0 pressable buttons overlap the rect of the pause's Give up at any size of SC-001 or SC-003.

## Assumptions

- "As high as the car's rear" in issue point 1 is read as today's scoreboard rule: a place no higher than the top of the car's sweep (the car's on-screen box from barrier to barrier at every heading and steering angle). The new corner is the bottom corner on the side of the car not taken by the touch buttons' column (with touch off, bottom left first, then bottom right, as today), and the board may stand higher there than the sweep's top.
- "The fine's counter" in the issue's details is read as the fine's written notice beside the scoreboard ("Radar: OK", "You got away!" and the written fine notice of spec 038), the one notice of that kind laid out near the board.
- The touch buttons' column of issue point 5 is the brake with the nitro and pause buttons stacked above it, on the brake's side (specs 017 and 033); none of the touch buttons moves, and the joystick still appears under the thumb (spec 006).
- The two-row pause applies wherever the three rows do not fit, landscape or portrait; every size the issue lists as unchanged fits three rows today, so they keep today's pause.
- The question's buttons keep the pause's key order (Back first, then Give up) in their shared row; the 400 ms tap guard of spec 017 stays as it is and the empty place is the second guard.
- The result's shared row applies to the offline result and the race of the day's result; the online standings are not part of this issue (see Later).
- Windows lower than 280 px are not measured (Out of scope); FR-007's "from 280 px high up" is where the guarantee starts.
- Web QA plays the offline flow and the race of the day; it starts from empty storage for a first race with tips and fills the result's achievement line with a first earned achievement.
- Verification (issue's Acceptance): unit tests for the scoreboard, the pause and its question, the options, the result, the race of the day's result and the tip at 800 × 280, 740 × 280, 640 × 280 and 667 × 331, and tests that keep today's layouts at 740 × 360, 844 × 390 and 1280 × 720; Web QA by touch at 800 × 280, 640 × 280, 667 × 331, 360 × 640 and 390 × 664 in both languages, plus the turn of the phone in the middle of a race and on the pause, each scenario run once.
- Delivery note: the build PR (not this spec PR) updates `docs/game-design.md` and the agent guide (`CLAUDE.md`) where they give the smallest sizes the game is checked at.

## Out of Scope

- Windows lower than 280 px. At 568 × 250 the scoreboard, the tip, the pause and the result fit with this change, but the highlighted language button of the options passes the top edge by a few pixels and the highlighted Play covers the title's line of the best result; both stay as they are.

## Later

- The online screens (the players' rows, the distance strips, the watching view, the online race's menu and the standings) measured at heights under 330 px.
- Windows lower than 280 px (568 × 250 and smaller), including the options' language button and the title's best line listed above.
