# Feature Specification: Full screen on phones

**Feature Branch**: `dudusotero/spec-168-full-screen`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #168, "Full screen on phones, from the options and from the home screen", with the decisions the owner approved on 2026-12-30 ("What the owner approved" and "Details to keep" are decided and copied here exactly). It is presentation, input and static files only: no rule, race state, message or relay check changes, and nothing in `src/core/` changes.

**Context** (read in the code of `main` at `934f54e`): on an upright 390 × 844 phone the browser's bars leave about 390 × 664 for the game, and the photo of the fine did not fit there (#165, spec 038). `index.html:5` already asks for the whole display (`viewport-fit=cover`) and `index.html:6` sets `theme-color` `#1d2550`, but the page has no web manifest and no Safari tags (`index.html:12` links only `favicon.svg`), so the game put on the home screen opens with the same bars. The icon art is `public/favicon.svg` (a 16 × 16 rounded square `#1d2550`, a sun `#ffb347` over a road `#14161c` with a grey `#8a8f9c` lane). The settings are plain data parsed field by field with a fallback for each (`src/ui/settings.ts:11-24`, `:62-88`) and stored under `dawn-stint.settings` with every access caught (`src/save/settings-store.ts`). The options screen today has the language, the volume, the mute, the effects, the sides (touch only) and Back (`src/ui/screens.ts:167`, `src/ui/menu-layout.ts:331-335`), every button at least `MIN_BUTTON_PX` 48 (`src/ui/menu-layout.ts:51`), split into two columns in landscape when one does not fit; it also opens from the pause (spec 017). The page already reads the device's safe-area insets (`src/style.css:408-416`) and the touch controls keep inside them (`src/ui/touch-layout.ts:40-41`). Esc is not a press that lets the sound start (`src/input/menu-input.ts:118`), because a browser does not count it as a gesture. `docs/game-design.md:268` (FR-034) lists what is saved "and nothing else" and `docs/game-design.md:290` (FR-054) says a phone browser works "without installing anything"; the owner's decision in this issue changes both (FR-008). Constitution 1.3.1 line 83 already covers a new setting in local storage.

## Clarifications

### Session 2026-12-30

- Q: What does the button read while the page is not in full screen where the browser can go full screen? → A: "Full screen: off" / "Tela cheia: desligada", the pair of the owner's "Full screen: on" / "Tela cheia: ligada", in the form of the other options' labels ("Effects: reduced", "Brake: left"). (auto-answered by agent)
- Q: On an iPhone, is the line "Share, then Add to Home Screen" always the button's label, or shown on a press? → A: The button reads "Full screen" / "Tela cheia" with no state; a press shows the line with the share icon in the button's place until the player leaves the options screen. A short label keeps the options screen's rows as they are, and the press gives the button a purpose; it is still the same button showing how to get full screen (owner's point 2). (auto-answered by agent)
- Q: How large is the iPhone line? → A: It stays inside the button, its text at least 12 px (the smallest text the game draws elsewhere, as the trap sign's labels); it takes a second line inside the button only where one line does not fit, since a 48 px button holds two lines of 12 to 14 px. "One short line" is read as one short sentence. (auto-answered by agent)
- Q: What turns the saved choice off besides the button? → A: Leaving full screen by Esc, a gesture or the system while the page stays shown means the player left it, so the saved choice turns off with the label. Leaving because the page was hidden (another app, the lock screen, a closed tab) keeps it on. (auto-answered by agent)
- Q: When does a saved "on" come back? → A: On the first press of a visit and on the first press after the page is shown again, when the browser can go full screen and the page is not already in full screen or on the home screen; the press also does what it does today. Esc does not count, as no browser counts it as a gesture; on touch the press counts on the finger's lift, where the browser allows it. If the browser refuses that restore, nothing else happens: the label says off and the saved choice stays on for the next press. (auto-answered by agent)
- Q: What does the home-screen game ask for: the browser's bars gone, or the system's status bar too? → A: The whole screen (the manifest's display `fullscreen`; Safari, which does not support it there, opens the game without bars as `standalone`, with a translucent status bar the page draws under). Upright and landscape both stay allowed (no orientation in the manifest). (auto-answered by agent)
- Q: Which icon files? → A: PNG files of the game's own dawn (sky, sun, mountains, road and the car from behind) at 180 × 180 (the iPhone's home-screen icon), 192 × 192 and 512 × 512 (Android), each drawn to the edges of the square with the sun and the car inside the centre circle of 80 % of the side, so a round or any other mask cuts only sky, grass and road. (the favicon's sun and road clipped to that circle, the first answer, read as a black bowl at icon size)
- Q: Is the button also in the online race's menu (spec 023)? → A: No: the owner named the options screen and the pause; the online race menu is listed under Later. Leaving full screen during an online race (Esc, a gesture) must still keep the race as FR-003 says. (auto-answered by agent)
- Q: Which full-screen support counts? → A: The standard Fullscreen API, present and enabled for the page; a prefixed or missing one counts as "cannot". Current Safari on an iPad and on a Mac has the standard API, so it gets the switch; Safari and every browser on an iPhone do not, so they get the line. (auto-answered by agent)
- Q: How does Web QA stand in for an iPhone, and for its safe area? → A: WebKit with Playwright's iPhone profile; where that WebKit still reports the Fullscreen API (it is a desktop build), the test removes the API before the page loads, which is what an iPhone's Safari gives a page; the owner checks the real iPhone on the release candidate. The safe area is emulated in Chromium (47 px top, 34 px bottom at 390 × 844; 47 px left and right at 844 × 390); the plan names the means. (auto-answered by agent)
- Q: Where does the full-screen button sit on the options screen? → A: After the effects, before the sides (touch only) and Back, in the order the keys and the highlight go through; split in landscape, it is in the second column with the effects. (auto-answered by agent)
- Q: Does a press of the switch save "on" even when the browser refuses full screen? → A: No: the saved choice follows what the press gave, on only once the page is in full screen, so a refused press leaves both the label and the saved choice off. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Full screen from the options (Priority: P1)

A player on an Android phone opens Options, presses "Full screen: off" and the browser's bars go: the label reads "Full screen: on" / "Tela cheia: ligada". In the middle of a race they pause, open Options, press it again, resume, and the race goes on from the same place with the road, the scoreboard and the touch controls laid out for the new screen. On a computer the same button works, and Esc or the browser's own exit turns the label back to off.

**Why this priority**: it gives back the screen the browser's bars take (about 180 px on an upright phone) with one press, on every browser that allows it.

**Independent Test**: unit tests of what the button offers (SC-001); in a headed Chromium at 1280 × 720 and with touch at 390 × 664, the button enters and leaves full screen in the options and from the pause, and the race goes on (SC-004).

**Acceptance Scenarios**:

1. **Given** the options screen in a browser that can go full screen, **When** the player presses "Full screen: off", **Then** the page is in full screen and the label reads "Full screen: on" ("Tela cheia: ligada" in Portuguese); a second press leaves it and the label reads "Full screen: off" ("Tela cheia: desligada").
2. **Given** a race paused at tick t, **When** the player opens Options, turns full screen on, goes back and resumes, **Then** the race goes on from tick t with the same car, place and count, and the scoreboard and the touch controls stand where they stand on a screen of the new size.
3. **Given** full screen on, **When** the player leaves it by Esc, a gesture or the system, **Then** the label reads off by the next frame, and the race, if one is under way, goes on.

---

### User Story 2 - On an iPhone, the way to full screen (Priority: P2)

A player on an iPhone, whose browsers do not let a page go full screen, opens Options and presses "Full screen" / "Tela cheia": the button shows the share icon and "Share, then Add to Home Screen" / "Compartilhar e depois Adicionar à Tela de Início". The player does so, and the game opened from the home screen has no browser bars; there the button does not show.

**Why this priority**: the iPhone is the phone where the bars cannot be removed any other way, and the home screen is the way Apple gives.

**Independent Test**: unit tests of the "cannot" and "home screen" cases (SC-001) and of the manifest and the icons (SC-003); WebKit with an iPhone's profile at 390 × 664 shows the line (SC-005).

**Acceptance Scenarios**:

1. **Given** a browser with no full-screen support for the page, **When** the player presses "Full screen" on the options screen, **Then** the share icon and "Share, then Add to Home Screen" ("Compartilhar e depois Adicionar à Tela de Início") show in the button, inside it, and nothing else happens.
2. **Given** the game opened from the home screen, on an iPhone or on Android, **When** the options screen shows, **Then** it has no full-screen button and the game fills the screen without the browser's bars, upright and in landscape.

---

### User Story 3 - The choice is remembered (Priority: P3)

A player who left full screen on closes the game. On the next visit their first press (Play, a key, a tap) brings full screen back, since a browser allows it only after a press.

**Why this priority**: a player who wants full screen wants it every time, and should not hunt for the option again.

**Independent Test**: unit tests of the setting (SC-001); Web QA reloads the page with the choice saved and presses once (SC-004).

**Acceptance Scenarios**:

1. **Given** a saved "on" and a new visit in a browser that can go full screen, **When** the player makes the first press, **Then** the page goes full screen and the press also does what it does today.
2. **Given** settings saved before this feature (no full-screen field), **When** the page loads, **Then** the choice is off and every other setting is kept.

---

### Edge Cases

- On Android the back gesture or the system leaves full screen in the middle of a race while a finger holds the brake or the joystick: the race goes on, the label follows, and every held touch is released when full screen changes (as when the page loses focus), so nothing stays held; the player touches again.
- On a computer the player presses Esc in a race in full screen: the browser leaves full screen; whether the page also sees the key (and pauses) is the browser's choice, and both are fine (owner's decision).
- The player switches to another app and back: full screen is gone, the saved choice stays on, and the next press brings it back.
- The phone turns while in full screen: the layout follows as on any rotation and full screen stays as the browser keeps it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the button by what the browser supports; owner's points 1 and 2): The options screen, also when it opens from the pause, MUST hold one full-screen button chosen by what the browser really supports, never by the device's or the browser's name: (a) where the page can go full screen (the standard Fullscreen API present and enabled), a switch whose label tells the screen's state, "Full screen: on" / "Tela cheia: ligada" or "Full screen: off" / "Tela cheia: desligada", which enters or leaves full screen at once on a press; (b) where it cannot, a button "Full screen" / "Tela cheia" whose press shows, inside the button, the share icon and the one line "Share, then Add to Home Screen" / "Compartilhar e depois Adicionar à Tela de Início" until the player leaves the options screen; (c) when the game runs from the home screen without the browser's bars (the display mode `standalone` or `fullscreen` of an installed web app, or Safari's home-screen flag), no button. The button sits after the effects, before the sides (touch only) and Back, in the order the keys and the highlight go through. The page being in full screen by the switch is never taken for case (c). Every string is in `src/ui/text.ts` in English and Portuguese.
- **FR-002** (the label follows the real state; owner's details): The switch's label MUST follow the screen's real state by the next frame after every change, whether made by the button, by Esc, by a gesture, by the system or by the browser's own control.
- **FR-003** (transitions; owner's details): Entering or leaving full screen in the middle of a race, offline or online, MUST NOT pause, restart or end the race or move the car: the race goes on from the same tick (offline from the tick it was paused at, when the change was made from the pause's Options). The picture, the scoreboard, the touch controls and any notice on screen MUST move to their new places as on a rotation, and every touch held during the change MUST be released, so no steering or brake stays held. On a computer Esc keeps its race meaning; when the browser uses Esc to leave full screen, the game need not also act on it.
- **FR-004** (the choice remembered; owner's point 4): The settings MUST gain a full-screen choice, saved with the others under `dawn-stint.settings`, off by default and off when saved settings lack it or hold anything but a boolean, never changing another setting. The switch sets it to what its press gave (on only once the page is in full screen, so a refused press leaves it off); leaving full screen by Esc, a gesture or the system while the page stays shown sets it off; leaving because the page was hidden keeps it. While it is on, the browser can go full screen, and the page is neither in full screen nor on the home screen, the first press of a visit and the first press after the page is shown again (any key but Esc, or a pointer press, counted when the browser counts it as a gesture) MUST ask for full screen, and that press also does what it does today. A refusal of that restore changes nothing else: the label stays off and the saved choice stays on.
- **FR-005** (the home screen; owner's point 3 and details): The page MUST link a web manifest with the game's name "Dawn Stint", its colours (theme and background `#1d2550`), its icons and a display of the whole screen, with its start address and scope relative to the manifest so that it opens the game at a domain root and at a preview's root (`https://pr-<n>-dawn-stint.<account subdomain>.workers.dev/`), and no orientation, so upright and landscape both work. The page MUST also carry the tags Safari needs to open the home-screen game without bars (the home-screen capable flag, a translucent status bar, the title and the 180 × 180 icon). The icons MUST be the game's own art (its dawn: sky, sun, mountains, road and the car from behind) as PNG files at 180 × 180, 192 × 192 and 512 × 512, each drawn to the edges of the square with the sun and the car inside the centre circle of 80 % of the side. A room's link (`?room=<CODE>`) and `?debug=1` addresses MUST keep working from a browser as today. No service worker, offline mode, notification, install button of the game's own or new dependency is added; the game keeps working from a link with nothing installed.
- **FR-006** (the safe area; owner's details, constitution VII and VIII): With no bars the page reaches the screen's edges; every text and button the player reads or touches, on every screen (the first screen, the title, Options, Car, Achievements, the race with its scoreboard, touch controls, pause button, notices, warning and photo, the pause and its question, the result, the online screens), MUST stay inside the device's safe area at the top, at the bottom and at the sides, upright and in landscape. Only the picture (the sky, the horizon, the road, the scenery) reaches the edges, and the horizon stays on screen in a race.
- **FR-007** (the options screen still fits; owner's details): At 360 × 560, 360 × 640, 390 × 664, 740 × 360 and 844 × 390, in English and in Portuguese, with and without the touch controls' sides button, the options screen MUST show every button inside the safe area, each at least 48 × 48 px, overlapping no other, its label (either state of the switch, "Full screen" and the iPhone line at 12 px or more) not cut.
- **FR-008** (the snapshot and the documents): `?debug=1`'s snapshot MUST report the full-screen state (which case of FR-001 the page is in, whether the page is in full screen, the saved choice, and the button as drawn with its label, its rect and whether the line shows), so Web QA reads it; the plan fixes the names in a debug contract. The build PR MUST update `docs/game-design.md` (FR-034 gains the full-screen preference among what is saved; FR-054 says the game may also be put on the home screen, which installs nothing beyond the browser's own shortcut), the README (how to put the game on the home screen, and that on an iPhone the game opened from there may keep its record and achievements apart from the browser's) and the agent guide (`CLAUDE.md`).

### Key Entities

- **Full-screen choice**: one boolean in the saved settings, off by default; set by the switch, turned off when the player leaves full screen while the page is shown; read on the first press of a visit and after the page is shown again.
- **Full-screen offer**: what the options screen offers on this page: the switch, the line for the home screen, or nothing (on the home screen); found from the browser's features at the time, never stored.
- **Web manifest and icons**: static files beside the page (the manifest, three PNG icons) and the tags in `index.html` that point to them.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-004): Unit tests give the switch where the Fullscreen API is present and enabled, the line where it is missing or disabled, and no button when the display mode is `standalone` or `fullscreen` of an installed app or Safari's home-screen flag is set, also when the page is in full screen by the API (then the switch); and the settings parse to off without the field, with a non-boolean, and keep every other field, and round-trip both values.
- **SC-002** (FR-007): A unit test of the options layout at the five sizes of FR-007, both languages, with and without the sides button and with every label of the full-screen button (both states, "Full screen", the iPhone line), finds every button at least 48 × 48 px, inside the viewport's safe area, overlapping no other, and its label fitting by the layout's width rule (the line at 12 px or more).
- **SC-003** (FR-005): A unit test reads the manifest as valid JSON with the name, the colours, the display and no orientation; its start address and scope resolve to the page's directory both for a page at `https://example.com/` and for one at a preview's root; every icon it declares and the 180 × 180 icon of `index.html` exist with exactly the pixel size declared; and `index.html` links the manifest and carries Safari's tags.
- **SC-004** (US1, US3, FR-002, FR-003, FR-004): In a headed Chromium at 1280 × 720 with the keyboard, on the production build: the button enters and leaves full screen in Options; in a race paused at tick t, turning it on in the pause's Options and resuming gives the next ticks from t with the same distance and count; leaving by Esc, or by the browser's own exit where a synthetic key does not reach it, turns the label to off by the next frame, sets the saved choice off, and leaves the race under way; and a reload with the choice saved on is in full screen after its first press.
- **SC-005** (US1, US2, FR-001, FR-003): With a phone's touch at 390 × 664 in Chromium, the button enters and leaves full screen in Options and from the pause, the race goes on from the same tick, and a brake held while full screen is left by the system is released (the race's input shows no brake on the next tick without a new touch); in WebKit with an iPhone's profile at 390 × 664, the button reads "Full screen" and a press shows the share icon and the line inside the button, in English and in Portuguese, with no full screen asked for.
- **SC-006** (FR-006): In Chromium with touch, at 390 × 844 with a safe area of 47 px at the top and 34 px at the bottom and at 844 × 390 with 47 px at the left and the right, on the title, Options, the race (scoreboard, touch controls, pause button, a notice on screen), the pause and the result: every text and button rect of the snapshot lies inside the safe area, and the horizon line is on screen in the race.

## Assumptions

- The owner tries the release candidate on a real phone (issue Acceptance); that is the check of the real iPhone and Android home screens, which no headless browser opens.
- "Full screen" asks for the whole page (every layer the game draws), so the menus, the notices and the touch controls stay visible in full screen; the plan names the element.
- On touch a browser counts a press as a gesture on the finger's lift, not its landing; the restore of FR-004 and the switch act there where the browser requires it, as the sound's unlock already does (`src/input/menu-input.ts`, which calls `onActivate` inside the gestures where a browser lets audio start).
- Leaving full screen "because the page was hidden" means the page was hidden at any moment since it entered full screen, since a browser may report the exit only once the page is shown again (plan D5).
- The line "Share, then Add to Home Screen" names Safari's menu items as English and Portuguese iPhones show them; the share icon is drawn by the game (a square with an arrow up, in the button's text colour), not taken from Apple.
- The `fullscreen` display of the manifest hides Android's status bar too; Safari treats it as `standalone`, and with the translucent status bar the page draws under it, which is why FR-006 holds on the home screen.
- On an iPhone the home-screen game may keep its own storage apart from the browser's (record, achievements, settings): the README says so (FR-008) and the game does nothing about it.
- Risk is normal: the change is UI, input, settings and static files; `src/core/` is untouched and no rule, race state or relay message changes.

## Later

- The full-screen button in the online race's menu (spec 023) and on the title screen.
- An install prompt of the game's own, offline play or a service worker (excluded by the owner).
- Locking the orientation on the home screen.
- No button (instead of the home-screen line) where the Fullscreen API is present but disabled, as in an iframe without `allow="fullscreen"`.
- Sharing the record and achievements between the home-screen game and the browser on an iPhone.
