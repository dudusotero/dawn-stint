# Feature Specification: Race sounds after a reload in an online race

**Feature Branch**: `dudusotero/spec-69-reload-sounds`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #69, "Online: no race sounds after a page reload during a race". After a page reload during an online race, the race's sounds do not play for the rest of that race, even after a click or a key press. Done when: after a reload in an online race, the first press brings back the sounds of the race for a player who is driving, and the ambience for one who is watching.

**Context** (for the plan, not a requirement): the issue puts the cause in `src/main.ts`, where the race's sounds count as started although no press had created them yet, so they are not asked for again during that race; reading the code confirms it. **Measured** (Code Reviewer, PR #68): the watching view after a reload and a click, with the audio context running and all four ambience levels at 0. **Read in the code, not played**: the same silence for a player who reloads while driving, and for a player whose first press on the page comes after an online race has begun, with no reload.

## Clarifications

### Session 2026-12-18

- Q: How soon after the first press must the sounds be back? → A: Within 1 s, the time spec 003 (SC-001) already gives from a page's first press to its audio running. (auto-answered by agent)
- Q: Does this cover only a reload, or every page whose first press comes after an online race has begun? → A: Both, because the cause is the same and an invited player with a saved nickname reaches the race with no press at all: the room's link opens the lobby directly and the host starts the race (FR-001). (auto-answered by agent; read in the code, not played)
- Q: Which input counts as the first press? → A: The one that lets sound start today: a click, a lifted finger, or a key other than Esc or a modifier on its own. This fix does not change it. (auto-answered by agent)
- Q: From when do the debug view's event counts run on a page that had no press at the race's first tick? → A: From the first press, since the race's sounds start there; on every other page they run from the race's first tick, as spec 012 FR-008 says (FR-002). (auto-answered by agent; assumption)
- Q: How many pages does the watching check need? → A: Three, since a race with a single player left is over (spec 014, FR-005) and nobody watches a race of two. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The driver hears the race again (Priority: P1)

A player reloads the page in the middle of an online race and comes back to their own car (spec 013, User Story 3, scenario 4). The browser keeps the page silent until they press something; with that first press the engine, the wind, the tyres and the ambience are back, as they should sound at that moment of the race. The same holds for an invited player whose nickname is already saved: the room's link takes them straight to the lobby, and if they press nothing until the race is on, their first press brings its sounds.

**Why this priority**: the engine and the wind are heard every second of a race; without them the player drives the rest of the race, possibly several minutes, in silence.

**Independent test**: two pages race in a room; reload one, let some seconds of the race pass, press once, and compare its sounds with its car's speed, the hour and the other page.

**Acceptance Scenarios**:

1. **Given** a player driving in an online race, **When** they reload the page and then press once, **Then** the page is silent until the press, and within 1 s of it the race's sounds play at the levels of that moment.
2. **Given** a crash that happened after the reload and before the first press, **When** the player presses, **Then** the crash is not played late; the next event of the race plays its sound once, also when the player has pressed several more times.
3. **Given** an invited player with a saved nickname who opens the room's link and presses nothing before the race begins, **When** they make their first press during the race, **Then** the race's sounds play within 1 s as in scenario 1.

---

### User Story 2 - The watcher hears the hour again (Priority: P2)

An eliminated player who is watching the race reloads the page and comes back to the watching view (spec 014). Their first press brings back the ambience of the hour, and only that: a watching player has no engine, wind, tyres or cues (spec 014, FR-002).

**Why this priority**: it is the case that was measured, but a watcher misses only the ambience, so it comes after the driver's sounds.

**Independent test**: three pages race in a room (a watcher needs two players still racing); once one player is out and watching, reload their page, press once, and compare the ambience with a racing page's.

**Acceptance Scenarios**:

1. **Given** an eliminated player watching the race, **When** they reload the page and then press once, **Then** within 1 s the ambience of the hour plays at its level of that moment and no other race sound plays.
2. **Given** players whose sounds came back this way, **When** the race ends and a rematch begins, **Then** the race's sounds stop on the standings and start again at the new race's first tick, as for a player who never reloaded.

### Edge Cases

- A phone player's first touch after the reload is a finger held on the joystick or the brake: the sounds start when a finger is lifted, because a browser lets sound start from the end of a touch, not from its beginning. Nothing changes here.
- The first press comes while the page is still returning to the race, or during the countdown: the sounds start when the race is on screen and running, as today. *Replaced by spec 049 FR-006: there is no countdown; the race's sounds start at race tick 0.*

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the first press brings the race's sounds; issue #69): When an online race is already running on a page that has had no press since it was loaded, the first press (a click, a tap, or a key other than Esc or a modifier on its own) MUST bring the race's sounds within 1 s. A player who is driving hears the engine, the wind, the tyres, the scrape and the ambience at the levels and pitch spec 012 (FR-002, FR-003, FR-005) gives for the race's current tick; a player who is watching hears the ambience alone (spec 014, FR-002). This holds after a reload and equally when the page was opened before the race and its first press comes after the race's first tick. *(The engine's pitch is replaced by [spec 020](../020-engine-sound/spec.md).)*
- **FR-002** (silence before the press, nothing played late): Before that first press the page MUST play nothing (spec 012, FR-006). An event of spec 012 FR-004 (a crash, the barrier reached, the target met, the turn of the day) that happened before the press MUST NOT be played or counted afterwards; events after it play and count once each, as spec 012 says. A car rubbing against the barrier at the moment of the press is heard from then on, since the scrape follows the car's present state.
- **FR-003** (once, and otherwise as today): Later presses MUST NOT start the sounds again, add a second copy of any of them or reset the events' counts. The saved volume and mute (spec 003, spec 012 FR-006) MUST apply: with mute on the press brings nothing audible. The sounds MUST stop at the race's end and start at the next race's first tick as specs 012 and 014 say, and a race met by a page that already had a press MUST sound exactly as before this fix. No setting, screen, text or saved value is added, and no rule of the game changes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (US1, US2, FR-001 to FR-003; unit tests without a browser or a network, with a stand-in for the browser's audio that counts what is started): One test per acceptance scenario: a race already running, then the first press, gives the levels and pitch of the race's current tick for a driver, and the ambience alone for a watcher; nothing is started before the press; a crash before the press starts no sound and leaves its count at 0, and an event after it starts its sound once; after three more presses each of the 10 continuous sounds still has exactly one copy; the end of the race leaves none playing and the next race starts 10 again. A race begun after the first press starts its sounds at its first tick, as before. With mute on every reported level is 0. *(The engine's pitch and its one copy are replaced by [spec 020](../020-engine-sound/spec.md).)*
- **SC-002** (US1; Web QA on the PR preview, two pages in separate browser contexts at the default volume, with no driving key pressed on either): A (host, 1280 × 720, `?debug=1&seed=41&target=3`) creates a room; B (1280 × 720, `?debug=1&room=<code>`, with a nickname already saved) opens its link and gets no press until the race runs. Until then, and after the reload below until its click, B's snapshot reports `audio.context` `none` and `audio.race` null while `race.tick` advances. First a click on B's road at about tick 120, then a reload of B at about tick 300 and, once B reports `race.crash.tick` 1333, another click on the road before tick 4700. Within 1 s of each click B reports `audio.context` `running`, `audio.music` `off`, `audio.race.on` true, `audio.output.rms` above 0, `engine.playing` and `wind.playing` true, `engine.pitch` equal to 1 + `race.car.speed` / 40 (±0.02), and `ambience.inForce` (sunrise at the first click, daylight at the second) as the only ambience playing, its level equal to A's (±0.01). After the second click B's `events.crash` and `played.crash` are 0 while A's `events.crash` is 2. After three more clicks, B meets its target at tick 4956 and reports `events.target` and `played.target` 1. *(`engine.pitch` is replaced by [spec 020](../020-engine-sound/spec.md).)*
- **SC-003** (US2; Web QA on the PR preview, three pages at the default volume): In a race as in SC-002 with a third player C (390 × 844, touch) who holds the brake button from the start, C is out at tick 10 800 and watches. After C's 4 s notice Web QA reloads C and, between ticks 11 900 and 15 800, taps C's road once: before the tap `audio.context` is `none` and `audio.race` null; within 1 s after it `online.watching` is not null, `audio.context` is `running`, `audio.output.rms` is above 0, daylight is the only ambience playing with its level equal to A's (±0.01), and the engine, the wind, the tyres and the scrape report `playing` false and level 0. At tick 21 600 A and B miss day 2's target and the race ends: within 1 s every page reports `audio.race.on` false. A presses Rematch, and within 1 s of the new race's tick 0 every page reports `audio.race.on` true with the engine and the sunrise ambience playing. No page's console shows an error.

## Assumptions

- The PR that builds this carries the label `ui`, the only label that sends a change to Web QA in this repo. SC-002 and SC-003 can be played in one race of three pages (about 6 minutes in real time, since `pause()` and `step()` do nothing online), each scenario once.
- Every field named in the criteria is in the snapshot today (`specs/012-race-sounds/contracts/debug-api.md`, `specs/013-online-rooms-ghosts/contracts/debug-api.md`, `specs/014-online-elimination-rematch/contracts/debug-api.md`), so this feature adds none. The number of copies of a sound is not in the snapshot and is checked by SC-001's unit test only.
- Seed 41 with a target of 3 was chosen by running the game's rules of 2026-12-18 with no input: the car crashes at ticks 1125 and 1333 and not again until 6694, meets the target at 4956, turns the day at 10 800 and misses day 2's target at 21 600, while a car that brakes from any of the first 240 ticks never counts more than one overtake and is out at 10 800. If a later change of the rules moves these ticks, Web QA picks another seed the same way.
- Daylight is alone at its full level between ticks 1080 and 5040 of a day (spec 012, FR-005), so a few ticks between the reads of two pages do not change it.

## Later

- Sounds that start while a finger is still held down after a reload, if a browser ever allows it.
- A hint on screen that a press brings the sound back.
- Keeping the race's event counts of the debug view across a reload.
