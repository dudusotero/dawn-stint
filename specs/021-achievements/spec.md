# Feature Specification: Achievements, kept on the device

**Feature Branch**: `dudusotero/spec-86-achievements`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #86, "Achievements, kept on the device", with the list the owner approved on 2026-12-18. Eleven achievements, kept on the device like the best result, with no login and no server; a short notice when one is earned, which never covers the road; a screen that lists them all, the missing ones with what they ask for. Today's trophy of 5 days becomes one of them. Earning them changes no rule of the race.

**Context** (read in the code of 2026-12-18, for the plan): the game keeps on the device the best result and the settings, each under its own key. The trophy is a line on the result screen and on the online standings for a race of 5 days or more, and a mark beside the title's best line while the saved best has 5 days or more. At 390 × 844 the title screen has four full-width buttons, and with two more rows they would cover most of its car.

## Clarifications

### Session 2026-12-18

Decided by the Spec Analyst with the task, checked against the design, the merged specs and the code:

- Q: When is an achievement earned? → A: On the tick its condition is met, not at the race's end, so giving up or closing the page later loses nothing (FR-001, FR-003).
- Q: Which races count? → A: Those the player drives, online races for all eleven. Not the title screen's drive, not an online race watched after going out, and not a race with no menu (`?race=1`), which saves no best either (FR-002).
- Q: What happens to today's trophy? → A: It becomes the achievement of 5 days, with one name and one mark, announced once (FR-006).
- Q: What is saved? → A: Only which achievements are earned, under a key of their own, with no date and no counter (FR-003).
- Q: Does this spec change the constitution? → A: No. The owner merged that amendment in a PR of its own, before the plan (Assumptions).

Answered while clarifying the spec:

- Q: Which ticks are "the whole stretch" of snow or fog? → A: All those with any snow on the road or any fog in the air, the gradual build-up and the melting of spec 018 included: that is what the player sees, and a crash in visible snow that still counted would look like a mistake (FR-001). (auto-answered by agent)
- Q: Does standing still through a stretch earn it? → A: No, with no extra condition. Every lane has traffic and no place on the road is clear of all three lanes, so a stopped car is hit: over seeds 1 to 40, at nine places across the road, a car at rest never got through either stretch. Driving slowly behind a vehicle does earn it, which is driving (FR-001). (auto-answered by agent)
- Q: Which tick is the sunset? → A: Tick 7020 of the day (117 s), where spec 004 FR-002 puts the sun's centre on the horizon line and the night begins; the last tick that counts is 7019. The start of dusk (tick 5400) would be impossible on day 1 (FR-001, Assumptions). (auto-answered by agent)
- Q: Where does the notice go on a phone held upright, where the road fills the width ahead of the car? → A: Behind the car, just under the scoreboard; on a screen wider than high, under the horizon to the right of the road, away from the online rows on the left (FR-005). (auto-answered by agent)
- Q: Do eleven rows need pages or scrolling? → A: Not at the three sizes: one column upright, two columns on a wide screen. On a smaller screen the list scrolls (FR-007). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Earn one while driving (Priority: P1)

A player meets the day's target while the sun is still up. A small notice with a mark and "Done by sunset" appears beside the road for a few seconds and goes away. The race goes on as if nothing had happened.

**Why this priority**: it is the feature: a goal besides the record, recognised at the moment it happens.

**Independent test**: play a seeded race with a low target, meet it before sunset and look at the notice, the snapshot and the race.

**Acceptance Scenarios**:

1. **Given** an achievement not earned yet, **When** its condition is met during a race, **Then** it is earned on that tick and its notice shows for 4 s, off the road ahead and under the horizon.
2. **Given** several earned at once, as at a sunrise, **When** they are announced, **Then** their notices come one after the other.
3. **Given** an achievement already earned, **When** its condition is met again, **Then** nothing is announced.
4. **Given** the same seed and the same commands, **When** one race earns achievements and another has them already, **Then** both races are the same tick for tick.

### User Story 2 - See them all (Priority: P1)

From the title screen the player opens Achievements and sees the eleven, how many they have, and what each one asks for. Back or Esc returns to the title screen.

**Why this priority**: without the list nobody knows what there is to earn.

**Independent test**: open the screen by keyboard, mouse and touch, with none and with some earned, at the three sizes in both languages.

**Acceptance Scenarios**:

1. **Given** the title screen, **When** the player presses Achievements, **Then** a screen lists all eleven with name, condition and whether it is earned, and the count earned.
2. **Given** that screen, **When** the player presses Back or Esc, **Then** the title screen is back.

### User Story 3 - Kept, and given to who already earned them (Priority: P1)

A player whose record is already 6 days opens the new version and finds the achievements of 1 and 5 days earned. What they earn from now on is still there tomorrow.

**Why this priority**: the owner's condition for done; an achievement that vanishes is worth nothing.

**Independent test**: load the game with saved bests of 0, 1, 5 and 10 days, with blocked storage and with unreadable data, and read what is earned.

**Acceptance Scenarios**:

1. **Given** a saved best of 5 days and no saved achievements, **When** the game loads, **Then** the achievements of 1 and 5 days are earned, with no notice.
2. **Given** an achievement just earned in the middle of a race, **When** the page is reloaded at once, **Then** it is still earned.
3. **Given** a browser that blocks storage, **When** the player plays, **Then** the game plays as before and the achievements last for the visit.

### User Story 4 - Online (Priority: P2)

Two friends race online. One goes out at a sunrise and earns "In good company"; the other is the last one left and earns that one and "Last car rolling". *Spec 047: the winner is whoever went furthest, and the achievement is now "Furthest of all".*

**Why this priority**: two of the eleven need it; the others work without it.

**Independent test**: one online race of two pages played to its end.

**Acceptance Scenarios**:

1. **Given** an online race, **When** a player goes out at a sunrise, **Then** they earn "In good company", announced once the out notice is gone.
2. **Given** the end of the race, **When** the standings show, **Then** the winner has "Last car rolling" and nobody else does. *Spec 047: named "Furthest of all".*

### Edge Cases

- A player gives up or closes the page just after earning one: it is kept (FR-003).
- The race ends on the tick an achievement is earned, or while its notice is on screen: the notice shows on the result screen or on the standings (FR-004, FR-005).
- The phone is locked, or the page reloaded, in the middle of an online race (FR-002).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the eleven and their rules; issue #86, constitution III): The game MUST have exactly these achievements, in this order, with these texts, each earned on the first tick its rule holds. *D* is the tick of the day under way, 1 after its first tick and 10 800 on the sunrise that ends it, whose passes still count for that day (spec 007). A crash is spec 005's: a contact while protected is none.

| Identifier | Name | Condition text | Exact rule |
|---|---|---|---|
| `day1` | First sunrise / Primeiro amanhecer | Complete 1 day / Complete 1 dia | The sunrise that brings the race to 1 day completed |
| `days5` | Dawn trophy / Troféu da alvorada | Complete 5 days in one race / Complete 5 dias em uma corrida | The same with 5 days |
| `days10` | Endless road / Estrada sem fim | Complete 10 days in one race / Complete 10 dias em uma corrida | The same with 10 days |
| `cleanDay` | Not a scratch / Nem um arranhão | Complete a day without a crash / Complete um dia sem bater | A sunrise that completes a day with no crash on any tick *D* from 1 to 10 800 |
| `snow` | Steady on snow / Firme na neve | Cross the snow without a crash or the shoulder / Atravesse a neve sem bater nem ir ao acostamento | On every tick of the day with a snow cover above 0 (spec 018: *D* from 60 × start − 299 to 60 × end + 299, with the stretch's start and end in seconds) there is no crash and the car is on the road, not on the shoulder or at the barrier; earned on the last of them |
| `fog` | Eyes in the fog / Olhos na neblina | Cross the fog without a crash or the shoulder / Atravesse a neblina sem bater nem ir ao acostamento | The same on every tick with any fog (spec 018: *D* from 60 × start − 479 to 60 × end − 1); a fog that ends at the sunrise is therefore earned one tick before it, also when the race ends there |
| `overtakes100` | A hundred behind / Cem para trás | Make 100 overtakes in one race / Faça 100 ultrapassagens em uma corrida | The race's total overtakes, as the result screen counts them, reaches 100 |
| `beforeSunset` | Done by sunset / Antes do pôr do sol | Meet the day's target before sunset / Cumpra a meta do dia antes do pôr do sol | The day's target is met at *D* ≤ 7019 |
| `lastSeconds` | Just in time / Em cima da hora | Meet the target in the last 10 s before sunrise / Cumpra a meta nos últimos 10 s antes do amanhecer | The day's target is met at *D* from 10 200 to 10 800, both included |
| `onlineFinish` | In good company / Em boa companhia | Finish an online race / Termine uma corrida online | The player's own online race ends by going out at a sunrise or by winning *Spec 047: a busted winner also earns it; a player who stopped driving or left earns no online achievement.* |
| `onlineWin` | Last car rolling / Último carro rodando | Win an online race / Vença uma corrida online | The player is the winner by spec 014 FR-005, also when everyone goes out at the same sunrise *Spec 047: named "Furthest of all" / "Mais longe de todos", the winner by spec 047 FR-001, a busted winner included.* |

- **FR-002** (what counts and how it is decided; constitution I, III): The nine achievements of the race MUST be decided from the race's states alone, by pure rules, with the same outcome at any frame rate and when many ticks run in one frame; the two online ones from how the room's table says the race ended. They change no rule and no rule reads them. Every race the player drives counts, single-player or online, also the ticks an online race caught up with after its page was hidden. The title screen's drive, the race of a player being watched and a race opened with `?race=1` earn nothing. Leaving the room, or a seat released after spec 013's 360 s, is neither finishing nor winning; a player who comes back to the room and learns from its table that their race ended at a sunrise, or that they won, earns it then. A page reloaded in the middle of an online race takes up its car but not what happened before: the day and the weather stretch already begun cannot earn `cleanDay`, `snow` or `fog`, and everything else counts as usual. *Spec 047: a seat is released after 30 s (40 s away), not 360 s.*
- **FR-003** (kept on the device; design FR-034): An achievement MUST be saved at the moment it is earned, in the browser's local storage under a key of its own, which holds only the identifiers earned. It is earned once and never removed, and saving one drops none already saved. At load, and whenever a new best result is saved, the player also has `day1`, `days5` and `days10` for every one of those numbers of days the best result has reached. Data that cannot be read counts as none and then takes what the best result gives. Where storage is blocked they are kept for the visit, with no error, as spec 007 FR-006 does with the best. Nothing is sent anywhere, the online room included.
- **FR-004** (the notice): Earning an achievement MUST show a notice with the achievement mark and its name, in the player's language, for 4 s on screen, starting within 0.5 s unless it has to wait. Several come one after the other, in the order earned and, for the same tick, in FR-001's order. A notice waits while a first-race tip (spec 007) or the out notice (spec 014) is on screen. One that a screen interrupts (a pause, the race's end) shows again, whole, when there is a place for it; opening the title screen or starting another race drops those still waiting, which the list shows anyway. The notice takes no input, stops none, and has no sound of its own. Achievements given by a saved best at load show no notice. *Replaced in part by spec 049 FR-003: a notice no longer waits for a first-race tip; the tip stands clear of it, or is hidden while it shows.*
- **FR-005** (the notice's place; issue #86 "never covers the road", constitution VII, VIII): While the player drives, the notice MUST lie inside the safe area, wholly below the horizon line, and cover neither the road ahead, which is the road between its barriers from the car to the horizon on any curve, nor the car's sweep, the scoreboard, the brake, pause and messages buttons or the online rows and messages. On a screen at least as wide as high it goes just under the horizon against the right edge; on a higher one, just under the scoreboard, behind the car. Online, the ghosts' labels and the edge markers may pass under it. While the player watches an online race, where they drive nothing, it takes the place of spec 014's out notice once that is gone. On the result screen and on the standings it takes the place of today's trophy line (FR-006). On the pause screens it is hidden. Its name is at least 16 CSS px, cut off nowhere, in both languages at 1280 × 720, 390 × 844 and 844 × 390, and it is laid out again within 1 s of a resize or a turn of the phone.
- **FR-006** (the trophy becomes an achievement; changes spec 011 FR-005 and FR-007 and spec 014 FR-006): Today's trophy MUST become `days5`: one name, "Dawn trophy" / "Troféu da alvorada", and one mark, today's cup, which is the mark of every achievement. The line "Trophy! 5 days completed" / "Troféu! 5 dias completos" goes away from the result screen and from the standings; its place there belongs to the notices of FR-004, so a race that completes 5 days announces it once, at that sunrise. Spec 011 FR-006 stays as it is: the mark stands beside the title's best line while the saved best has 5 days or more. The steps of spec 011's SC-004 and SC-005 that look for the line on the result screen give way to SC-003 and SC-004 here.
- **FR-007** (the screen; constitution I, VII, spec 003 FR-003): The title screen MUST have one more button, "Achievements" / "Conquistas", in spec 003's shape, size, animations and controls, which opens a screen over the title drive with that heading, the count "{n} of 11" / "{n} de 11", one row per achievement in FR-001's order (mark, name, condition text, and earned or missing told by the mark's shape as well as its colour) and Back. Back and Esc return to the title screen. At 1280 × 720, 390 × 844 and 844 × 390, in both languages, the eleven rows, the heading and Back show at once inside the screen, in one column on a screen higher than wide and two otherwise, with names at least 16 CSS px, conditions at least 14, nothing cut off or overlapping. On a screen too small for that the list scrolls by finger, by wheel and with the up and down arrows, and Back stays in sight. On the title screen the buttons take at most four rows at 390 × 844 and three at 844 × 390, two to a row where needed, so that one more button (issue #85) still has a place; spec 003 FR-002's rule for the car and spec 007's best line hold.
- **FR-008** (the debug view; constitution III): With `?debug=1` the snapshot MUST report, on every screen, the identifiers earned; the notice as drawn (identifier, text, rectangle) or none, and how many wait; and on the new screen its count and rows as drawn (identifier, earned, name, condition, rectangle). What spec 011 FR-007 reports of the trophy on the result screen goes with that line. Nothing in the debug view gives or takes an achievement. The plan fixes the names in the snapshot contract.

### Key Entities

- **Achievement**: an identifier, a name and a condition text in two languages, and a rule. The eleven are fixed.
- **Earned achievements**: the set of identifiers earned on this device; it only grows.
- **Notice**: an earned achievement waiting to be shown or on screen; never saved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002; unit tests): Over states made by the game's rules, each of the eleven is earned on the exact tick of its rule and not when it is just missed: 0 and 1, 4 and 5, 9 and 10 days completed; a crash on ticks *D* 1 and 10 800 of a day, and a contact while protected; a crash or a shoulder tick on the first and last tick of each weather stretch, and one tick outside it; a fog that ends at the sunrise where the race ends; 99 and 100 overtakes; a target met at *D* 7019 and 7020, and 10 199, 10 200 and 10 800; an online end by going out, by winning, by everyone out at one sunrise as first and as second, by a released seat and by leaving, and an end learned only from the table. One race gives the same achievements on the same ticks when it is run one tick or 600 ticks at a time, and is deep-equal tick for tick with and without them. The title drive gives none.
- **SC-002** (FR-003; unit tests): With no saved achievements, a best of 0, 1, 5 and 10 days gives none, one, two and three of them; data that is missing, not readable or holds unknown identifiers never throws, and gives the known ones plus the best's; storage that throws on reading or writing keeps them for the visit; one earned twice is saved and announced once; saving one keeps those another page has saved meanwhile; losing the saved best removes none.
- **SC-003** (US1, US3, FR-001 to FR-006; Web QA by keyboard at 1280 × 720, empty storage, the race paused at tick 0 with the debug `pause()`): With `?debug=1&seed=2&target=1`, 420 ticks with no key and then ArrowRight held to tick 10 800 earn `beforeSunset` at tick 493, `day1` and `cleanDay` at 10 800, announced one after the other for 4 s (± 0.3 s) each; every notice has its left edge at 760 or more, its top below the horizon line and its bottom at 200 or less. A reload keeps the three and shows no notice. Then with `?debug=1&seed=3&target=1`, ArrowRight held for 10 100 ticks, ArrowLeft for 60 and no key for 640 earn only `lastSeconds`, at tick 10 604, with no second notice for `day1` or `cleanDay`. With empty storage and `?debug=1&seed=7&day=6`, 10 800 ticks with no key end the race with 5 days: the result screen announces `day1` and then `days5` in the trophy line's place, overlapping nothing, with no "Trophy!" line; the title's best line has the mark.
- **SC-004** (FR-004, FR-005; Web QA with touch on, at 390 × 844 in Portuguese and at 844 × 390 in English): With empty storage and `?debug=1&seed=3&day=10&target=1`, 10 800 ticks with no input announce `beforeSunset`, `day1`, `days5` and `days10` in that order, whole, in the right language. At 390 × 844 every notice's top is below the car's sweep; at 844 × 390 its left edge is at 500 or more, its top below the horizon line and its bottom at 140 or less; at both it overlaps no scoreboard, brake or pause button, with the brake on either side. Esc while one shows hides it and it shows again after the resume; a finger that steers over it goes on steering. Unit tests of the layout cover the same bounds with eight online rows, the messages button and the out notice.
- **SC-005** (US2, FR-003, FR-007; Web QA at the three sizes, by keyboard at 1280 × 720 and by touch at the other two, in both languages): With a saved best of 5 days and no saved achievements, the title screen's buttons, at least 48 × 48 CSS px, lie inside the screen, overlap nothing and take at most FR-007's rows. Achievements opens a screen with "2 of 11" / "2 de 11", the eleven rows of FR-001's table with `day1` and `days5` earned, no notice, every text inside the screen, at FR-007's sizes and not cut; Back, and Esc by keyboard, return to the title screen. At 375 × 480 by touch, and once with the arrow keys, the last row can be brought into view with Back in sight. With storage blocked, one earned as in SC-003 shows in the list until the reload and the console has no errors.
- **SC-006** (US4, FR-001, FR-002, FR-004; Web QA, one online race of two pages with separate empty storage, at 1280 × 720 and 390 × 844, on the PR preview or the local relay): With no key or finger on either page, both go out at the first sunrise, at tick 10 800, at the same distance, and the player with the lower number wins (spec 014 FR-005): on the standings that page announces and lists `onlineFinish` and then `onlineWin`, the other only `onlineFinish`, in the trophy line's place, overlapping nothing. Both are still earned after a reload. *Replaced by spec 047: two untouched pages now stop driving at tick 1 800.*

## Assumptions

- **The constitution came first.** Its sentence on saved data names achievements since version 1.1.0, merged by the owner in PR #96 before the plan: "Saved data (best result, achievements, language, settings, nickname) stays in the browser's local storage and nothing personal is sent anywhere".
- The build's PR carries the matching changes of `docs/game-design.md`, which follow from the owner's decision in issue #86: FR-034 names the achievements among what is saved; in FR-037 and in User Story 8 scenario 4 completing 5 days earns the trophy as an achievement, announced when it happens, in place of "a trophy on the result screen".
- Principle I asks every screen to justify itself: the list is the only place where the missing achievements say what they ask for, and it adds one button and one screen.
- The target before sunset is possible and hard. A car that nothing slows down, going from rest to top speed, leaves behind by tick 7019 of day 1 between 57 and 73 vehicles, half the time 64 or more (seeds 1 to 100); over seeds 1 to 200 it reaches day 1's 60 on 91%, day 2's 75 on 64% and day 3's 90 on 9%, and no seed allows it on day 4 or 5. By the start of dusk it has passed 56 at most. These come from running the game's rules outside the repository, without contacts.
- The ticks and seeds of SC-003, SC-004 and the online distance tie were found the same way, with the keyboard's steering ramp, at commit 85765b7. If a later change of the rules moves them, Web QA picks others with the same outcome.
- `snow`, `fog` and `overtakes100` need real driving for a minute or more, so the unit tests alone cover them. A driver that holds the middle lane behind the next vehicle crosses day 1's snow and fog cleanly on every seed from 1 to 20 (on seed 1 it earns them at ticks 4199 and 8399), which the tests can use.
- FR-005's numbers at the two wide sizes were computed from the race camera's formulas, not measured: with the road turned by up to 7° either way, the right barrier stays left of 755 CSS px in the top 200 at 1280 × 720 and left of 497 in the top 140 at 844 × 390.
- Races started with the debug flags `?day` and `?target` earn achievements as any other, as they set the best result today.
- Verification: unit tests for SC-001 and SC-002 and the layouts; Web QA plays SC-003 to SC-006 once each.

## Later

- More achievements, progress bars, dates, counters and sharing.
- A sound for the notice, and a different mark for each achievement.
- Showing the other players' achievements online.
- A button that clears the achievements.
- Moving them to another device.
