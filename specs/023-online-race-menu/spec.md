# Feature Specification: A menu during an online race, while the race goes on

**Feature Branch**: `dudusotero/spec-023-online-race-menu`

**Created**: 2026-12-21

**Status**: Draft

**Input**: GitHub issue #104, "A menu during an online race, while the race goes on". A player in an online race can open a small menu while the race goes on for everyone, to change the sound or the language, or to leave the race. Today a player still racing online has no way out other than closing the page and no way to change the volume: Esc and P do nothing there (spec 017), and Menu comes only with the watching view and the standings (spec 014). The owner approved this scope on 2026-12-18.

**Context** (read in the code of 2026-12-21 and measured with a prototype in rooms of two to six pages on the local relay, for the plan): the relay already tells a page that leaves from a page that drops. A leave releases the seat at once, the player out on that day at the last distance received, and the host passes by join order; a drop holds the seat for 360 s. Only the page has no way to send a leave while it races. Nothing in the rules, the relay or the protocol changes.

## Clarifications

### Session 2026-12-21

Decided with the task, from the issue, the study's notes and the constitution:

- Q: Does leaving save the race? → A: Yes, as the single-player give up of spec 017 does: the race counts for the best result as a race that ended at that moment, and the achievements earned on the way stay (FR-004).
- Q: Where is the panel on a portrait phone, where no place clears both the players' rows and the car? → A: At the top, just below the horizon, over the players' rows, which are hidden while it is open; the car and the road in front of it stay in view. At 1280 × 720 and 844 × 390 it covers nothing (FR-006).
- Q: How big is the Menu button? → A: At least 48 × 48 CSS px, as the design asks of every touch button, not the issue's 44 (FR-006).
- Q: How does the volume change without the arrow keys, which steer? → A: Two buttons, − and +, with the value between them, reached by Tab and pressed by Enter, a click or a tap, in Options' steps (FR-003).
- Q: What if Leave race is confirmed while the connection is down? → A: It behaves as a drop on the relay's side (the seat is held as today) and the page opens the title screen; no relay work is added (Later).
- Q: Must the design document change? → A: Yes, the build brings it up to date: the online race has this menu and still no pause (FR-007).

Answered while clarifying the spec:

- Q: Does Esc or P in the question go back to the menu or close it? → A: It closes the whole menu, so the player stays in the race; Back returns to the menu. Two levels of Esc add nothing, and the issue says the same keys close it (FR-004). (auto-answered by agent)
- Q: Where does Tab go while the menu is open? → A: Round the panel's buttons only, Shift+Tab backwards; it never reaches the buttons behind the panel. Opening by key puts the highlight on Continue, opening by touch or mouse puts it nowhere, and closing drops it, so a later Enter or Space presses nothing hidden (FR-002). (auto-answered by agent)
- Q: What closes the menu without the player? → A: The player's own elimination (so the out notice shows) and the standings. A drop, a reconnection, a hidden page and a turn of the screen leave it open (FR-005). (auto-answered by agent)
- Q: Can it open during the countdown? → A: Yes, the countdown is the race screen; leaving then releases the seat at 0 m (FR-001, FR-004). (auto-answered by agent)
- Q: What happens to the quick message panel? → A: Opening the menu closes it; the keys 1 to 8 still send messages with the menu open (FR-002). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Turn the sound down without stopping (Priority: P1)

Three friends race online. One finds the engine too loud, presses Esc and a small panel opens beside the road: "Menu", "The race goes on". Still steering with the arrow keys, they press Tab to the − button and Enter twice, then Esc. On a phone the same player taps the Menu button above the brake while the thumb on the joystick keeps steering. The other two never notice.

**Why this priority**: it is what the issue asks for first, and the online race must never stop for anyone.

**Independent test**: a room of three pages; open, use and close the menu on one or two pages by keyboard and by touch while all keep racing, and read the snapshots.

**Acceptance scenarios**:

1. **Given** a page racing online, **When** the player presses Esc or P, or taps the Menu button, **Then** the panel opens with its heading, the line saying the race goes on, and its buttons, and the race goes on, the player's own car included.
2. **Given** the panel open, **When** the player holds the driving keys, or the joystick and the brake button, **Then** the car steers and brakes as with the panel closed.
3. **Given** the panel open, **When** the player changes the volume, the mute or the language, **Then** the change is heard or seen at once, and a reload keeps it.
4. **Given** the panel open, **When** the player presses Esc, P, the Menu button or Continue, **Then** it closes and the race is as it would have been.
5. **Given** two of three pages with the panel open, **When** the race runs, **Then** every page keeps the room's pace and draws the others' ghosts as before.

### User Story 2 - Leave the race (Priority: P1)

A player has to go. They open the menu, press Leave race, read "Leave the race?" while their car still runs, and confirm. Their page opens the title screen. On the other pages their ghost and marker are gone, and the standings will list them, out, with the distance they covered. If they hosted the room, the next player hosts it.

**Why this priority**: today the only way out of an online race is closing the page, which holds the seat for six minutes and leaves a ghost behind.

**Independent test**: a room of three pages, then of two; leave from the host and from another page, and read every page's snapshot.

**Acceptance scenarios**:

1. **Given** the menu open, **When** the player presses Leave race, **Then** the question shows with Back and Leave race, and the race goes on.
2. **Given** the question, **When** the player presses Back, **Then** the menu shows again; **When** they press Esc or P, **Then** the panel closes and they race on.
3. **Given** the question, **When** the player confirms, **Then** their page shows the title screen, their best result counts this race, and on the other pages their ghost and marker are gone and their row says they are out.
4. **Given** the host leaves, **When** the others look at the room, **Then** the player who joined next after them hosts it.
5. **Given** a race of two players, **When** one leaves, **Then** the other's race ends at once with them as the winner, as when the last rival is eliminated.

### User Story 3 - The menu while watching (Priority: P2)

A player out at sunrise watches the others. They press Esc to look for the volume, and the menu opens instead of taking them out of the room. While it is open they still switch between the players they follow. Leave race, with its question, takes them to the title screen.

**Why this priority**: it removes an accidental way out, but it needs an elimination, which comes later in a race.

**Independent test**: a room of three pages where one misses the day's target; use the menu on that page while it watches.

**Acceptance scenarios**:

1. **Given** a page watching, **When** the player presses Esc or the watching view's Menu button, **Then** the menu opens and the page stays in the room.
2. **Given** the menu open while watching, **When** the player presses the keys or the buttons that choose whom to follow, **Then** the followed player changes.
3. **Given** the menu open while watching, **When** the player confirms Leave race, **Then** they leave the room for the title screen, and they keep their place in the standings.

### Edge Cases

- The player's own car misses the target at sunrise while the menu is open: the menu closes, the out notice shows, then the watching view (FR-005).
- The race ends while the menu or the question is open: it closes and the standings show (FR-005).
- The page is hidden, the connection drops and returns, or the screen turns while the menu is open: it stays open and is placed again for the new screen; the race catches up as today (FR-005, FR-006).
- The quick message panel is open when the menu opens: it closes (FR-002).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (a menu, not a pause; issue #104, design FR-087, constitution III): On the race screen of an online race, the countdown included, a fresh press of Esc or P, or a press of the Menu button (FR-006), MUST open the menu, and the same keys, the Menu button or Continue MUST close it. The menu is a small panel headed "Menu" / "Menu" with the line "The race goes on" / "A corrida continua". While it is open nothing of the race waits: the page's race keeps the room's race time, the player's own car included, and the page goes on sending its status, so every other page's race goes on as if no menu were open. The single-player pause of spec 017 and the standings' Menu button of spec 014 stay as they are.

- **FR-002** (driving with it open; constitution VII): With the menu open, the driving keys (the left and right arrows, A, D, the down arrow, S) MUST drive as with it closed, and the joystick and the brake button MUST work by touch, also while another finger presses a button of the panel. The panel is used with Tab and Shift+Tab, which go round its buttons only, Enter or Space, which press the highlighted button, the mouse and touch; no arrow key and no driving key moves in it. Opening by key highlights Continue, opening by touch or mouse highlights nothing, and closing drops the highlight. A touch that starts on the panel never steers or brakes. The quick messages' keys 1 to 8 work with the menu open, and opening the menu closes the quick message panel.

- **FR-003** (what it holds; design User Story 7, the start screen's Options): The menu MUST hold Continue ("Continue" / "Continuar"), the volume as two buttons − and + with "Volume {value}%" between them, the mute as Options shows it ("Sound on" / "Som ligado", "Sound off" / "Som desligado"), the language as one button naming the other language ("Português" / "English"), and Leave race ("Leave race" / "Sair da corrida"). They are the settings of Options, in its steps, saved on the device and applied at once: the sound at once, every text of the race screen and of the panel in the new language from the next frame. Every string is in English and Portuguese, in the game's one table of strings (`src/ui/text.ts`).

- **FR-004** (leaving; issue #104, design FR-085, FR-088): Leave race MUST ask once, "Leave the race?" / "Sair da corrida?", with the line of FR-001 and the buttons "Back" / "Voltar" and "Leave race" / "Sair da corrida"; the question's Leave race MUST NOT lie where the menu's Leave race was, so a double tap never leaves. The race goes on during the question. Back returns to the menu; Esc, P and the Menu button close the whole panel and the player races on. Confirming MUST, within 1 s: count the race for the best result by spec 007's rule as a race that ended at that moment, as spec 017's give up does (the achievements already earned stay; a leave earns neither online achievement); leave the room for good, so a reload does not return to it; and show the title screen. On the other pages, within 1 s, the leaver's ghost and marker are gone and the leaver stays in that race's table and rows, out on that day, with the distance of their last status. The host passes as it does today; when one player is left racing, the race ends with them as the winner (design FR-088).

- **FR-005** (watching, and what closes the menu; spec 014 FR-003): While the page watches after its own elimination (and during the out notice before it), Esc, P and the watching view's Menu button MUST open this same menu instead of leaving the room, and Esc and P close it again; Leave race and its question then take the player out of the room to the title screen, keeping their place in the standings. With the menu open the keys and buttons that choose whom to follow work as before. The player's own elimination and the standings close the menu or the question; a hidden page, a drop and a reconnection, and a turn of the screen leave it open.

- **FR-006** (the place on screen; constitution VII and VIII, design FR-056 and the start screen's 48 px buttons): The Menu button MUST show with the touch controls on, during the online race screen and the countdown, and never while watching (the watching view has its own Menu button) or without touch. It is at least 48 × 48 CSS px, marked with three short horizontal bars and named "Menu", on the brake's side (mirrored when the brake is on the right), inside the safe area, wholly below the horizon line, and at least 8 CSS px from the brake button, the quick message button, the scoreboard, the players' rows and the car's sweep; a touch that starts on it acts when it lifts on it and does nothing when it lifts elsewhere, and a joystick finger that slides over it does nothing to it, as spec 017's pause button. The panel lies wholly below the horizon line and inside the safe area, its buttons 48 CSS px high, and no text of the panel or the question is cut in either language. At 1280 × 720 and 844 × 390 it overlaps none of the car's sweep, the scoreboard, the players' rows, the brake button, the quick message button, the Menu button and the watching view's buttons. At 390 × 844 it is at the top and overlaps only the players' rows, which are hidden while it is open, and ends above y = 300, clear of the car's sweep and of everything else. The panel and the button are placed again on every turn of the screen, and the work per frame does not grow while the menu is open or each time it opens (constitution VII).

- **FR-007** (the design document; constitution IV): The build's PR MUST bring `docs/game-design.md` up to date with the owner's decision in issue #104, saying that the online race has this menu and still no pause: User Story 10's scenario 10, its scenario 12 (Esc and Menu open the menu while watching instead of leaving at once), FR-087, and the online section of the summary ("No pause; a menu over the race that goes on, with Leave race").

- **FR-008** (the debug view; constitution III): With `?debug=1` the snapshot MUST report, on the race screen and while watching, the menu as drawn or its absence: which view is on (the menu or the question), its rectangle, the heading and the line, and each button with its id, text, rectangle and whether it is highlighted, plus the volume, the mute and the language it shows; and, with touch on, the Menu button's rectangle. Everything else it reads already exists (`scene`, `settings`, `best`, `touch` with `horizonY`, `brake` and `joystick`, `view.carSweep`, `scoreboard`, and `online` with `room`, `raceTick`, `pageTick`, `ghosts`, `race`, `rows`, `watching`, `standings`, `quickButton` and `quickChoice`). The plan fixes the names in the snapshot contract.

### Key Entities

- **Online race menu**: a view of the page beside the race, open or closed, showing the menu or the question; never part of the rules' state, the status sent or the room.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002, FR-005, FR-006; unit tests): Unit tests cover what each key and press does with the menu closed and open, in the race, the countdown, the question and while watching (Esc and P open and close, the arrows and A and D drive or follow and never move the highlight, Tab and Shift+Tab go round the panel's buttons only, Enter and Space press the highlighted one, the watching view's Menu opens the menu), what closes it (the own elimination and the standings, not a hidden page, a drop or a turn), and the places of the panel and the Menu button at 1280 × 720, 390 × 844 and 844 × 390, with 2 to 8 players, the brake on either side and both languages, against every rule of FR-006. The rules' modules are untouched.

- **SC-002** (US1, FR-001 to FR-003, FR-008; Web QA, a room of three pages on the local relay, A the host at 1280 × 720 with the keyboard in English, B at 390 × 844 by touch in Portuguese, C at 844 × 390 by touch in English, real time): On A, Esc opens the panel with Continue highlighted, Tab goes round its buttons and back to Continue, and while the left arrow is held the car's place across the road keeps changing; Enter on − lowers the volume by one step at once, and the saved settings (`dawn-stint.settings`) hold it. P closes it; P opens it again; Continue closes it. On B and C, a tap on the Menu button opens the panel; with the joystick held by one finger, a tap on + raises the volume by one step while the joystick's steering stays as it was and the car keeps moving across the road; the brake button lowers the car's speed with the panel open; a finger put down on the panel's heading starts neither the joystick nor the brake. The language button switches every text of the panel and the scoreboard on the next frame and back. With the panels of A and B open for 10 s, every page's `pageTick` advances 60 ticks a second (± 1; the prototype measured 60.03) and no ghost is `stale` on any page.

- **SC-003** (FR-006; Web QA on the pages of SC-002, with the menu open and with the question shown, in both languages at each size): The snapshot's rectangles meet FR-006 at each size: the Menu button at least 48 × 48 and at least 8 px from the brake button, the quick message button, the scoreboard, the players' rows and the car's sweep; the panel below `touch.horizonY`; at 1280 × 720 and 844 × 390 no overlap with the car's sweep, the scoreboard, the rows, the brake, the quick message button or the Menu button; at 390 × 844 the rows hidden and the panel's bottom above y = 300. No button text is cut. A screenshot of each size and language with the menu open.

- **SC-004** (US2, FR-004; Web QA, a room of three pages, then a room of two, real time): In the room of three, the host A opens the menu, presses Leave race, and its race still advances during the question; Back shows the menu again; Leave race and confirm. Within 1 s A shows the title screen, its `best` counts the race if it beats the one before, and on B and C A's ghost and marker are gone, B hosts the room, and A's row and table entry say out with the distance of A's last status, at most 5 m less than A's own at the moment it left and never more (a page sends its status 10 times a second, 4 m apart at top speed); B and C race on. A reload of A opens the first screen, not the room. In the room of two, one page leaves during the race: within 1 s the other shows the standings as the winner, the leaver second.

- **SC-005** (US3, FR-005; Web QA, a room of three pages in real time, reaching an elimination as spec 014's SC-003 does: the host's `?debug=1&target=12`, two pages overtake until the target is met and the third holds the brake): If the menu is open on the braking page at sunrise, it closes and the out notice shows. While that page watches, Esc opens the menu and it stays in the room; with the menu open, the right arrow and the watching view's next button change the followed player; Leave race and confirm take it to the title screen, and the other two pages keep it in their rows as out on day 1. Once at 1280 × 720 with the keyboard and once at 390 × 844 by touch with the watching view's Menu button.

- **SC-006** (FR-001, FR-007): A single-player race still pauses with Esc and P as spec 017 has it, and the standings' Menu still leaves the room at once. The build's PR changes the four places of `docs/game-design.md` that FR-007 names and nothing else of its decisions. The console shows no errors on any page in SC-002 to SC-005.

## Assumptions

- **Nothing of the rules, the relay, the protocol or the constitution changes.** The relay already releases a seat that sends a leave while racing (out on that day at the last distance received, the host passed by join order) and holds one that drops. The constitution's principle I bars menus that do not serve playing; this one serves the sound, the language and leaving a race.
- What this spec changes in merged specs: spec 017 FR-001 (Esc and P during an online race now open this menu) and FR-002 (the touch button of an online race is the Menu button), spec 014's User Story 4 scenario 3 and its watching Menu (now opening this menu; the standings' Menu stays), and spec 015's quick message panel, which the menu closes. Everything else of them stands.
- **The places** come from a prototype measured on 2026-12-21 with seed 3, six players, early in day 1, in both languages (English and Portuguese give the same rectangles): a panel of 300 × 136 CSS px (the heading and two rows of 48 px buttons) at 968,134 at 1280 × 720, right of the road; at 532,76 at 844 × 390, above the scoreboard; at 45,156 at 390 × 844, over the rows. The Menu button at 16,620 in portrait and 116,266 in landscape, 12 px above the quick message button; the horizon at y 126 at 1280 × 720, 68 at 844 × 390 and 148 at 390 × 844. "Sair da corrida" fits a 106 px button and "Português" 84 px. With eight players in portrait the rows end at y 304, all under the panel; no place of that size clears both eight rows and the car's sweep, which starts at y 430.
- The prototype measured with two of three pages' menus open: 60.03 ticks a second on every page, the others' statuses 31 to 48 ms old; a leaver's ghost gone 15 ms after the press and the title screen 17 ms after it; the leaver in the table at 290.02 m where its own car was at 290.36 m (the last status received, rounded down).
- The Menu button is the touch pause button of spec 017 in its online use, with a menu's mark instead of the pause's two bars, so nobody takes it for a pause. Without touch the keys open the menu; a desktop has no button, as the issue asks.
- There is no key for the mute; the issue asks for none.
- Safe areas of real phones (notches), the brake on the right side and WebKit's Tab were read in the prototype's code, not measured; the plan checks them against FR-006.
- **The owner judges the look** of the panel and the Menu button on the PR's preview. This is not a criterion the bots can pass or fail.

## Later

- Leave race while the connection is down: nothing reaches the relay, so the seat is held up to 360 s as for a drop; telling the relay later is not built.
- A double tap on the Menu button (open, then close at once).
- A key for the mute; a slider for the volume.
- Options' other settings (Reduce effects, the brake's side) in this menu.
- A menu button for the mouse on a desktop.
