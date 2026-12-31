# Feature Specification: Race sounds in a rematch after watching with the tab hidden

**Feature Branch**: `dudusotero/spec-78-rematch-sounds`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #78, "Online: only the ambience in a rematch after watching with the tab hidden". An eliminated player who is watching an online race, hides the tab before the race ends and comes back once the rematch is running drives that rematch with the ambience alone: no engine, wind, tyres or cues. Another press does not help. Done when: that player hears the engine, the wind, the tyres and the cues of their own car in that rematch.

**Context** (for the plan, not a requirement): **Measured** (Code Reviewer, PR #77, Chromium with an emulated hidden tab): at 40 m/s in the rematch the engine and the wind were at level 0 while the host's engine was at 0.32, and the same 3 s later. **Read in the code, not played**: the sounds of a race are stopped from a drawn frame (`src/main.ts`), and a hidden tab draws none, so when the race's end, the standings and the rematch's countdown all pass while the tab is hidden, the new race inherits the old one's sounds (`src/audio/race-audio.ts`), a watcher's ambience alone included; it was the same before PR #77. The issue suggests stopping the race's sounds where the page sets up an online race; nobody has tried it. Also read, not played: a player who was still **driving** when they hid the tab inherits the sounds too, so in the rematch they hear the right levels but the debug view's event counts go on from the old race; and a player who comes back on the standings or during the countdown already gets the new race's sounds, because the page draws frames there.

## Clarifications

### Session 2026-12-18

- Q: Does this cover only the watcher of the issue, or every way of reaching a new online race? → A: Every online race a page shows starts with its own sounds, whatever the page did in the race before and whether or not it was visible between the two; the issue's case is the one a player hears fail today (FR-001). (auto-answered by agent; decision of the Spec Analyst)
- Q: Which close variants fail today? → A: Read in the code, not played: a player who was still driving when they hid the tab hears the right levels, but the debug view's counts of the old race go on, so FR-002 and scenario 3 cover it; coming back on the standings or during the countdown already works and gets no check of its own. (auto-answered by agent)
- Q: What does the player hear on coming back, before any press? → A: Nothing, as today: a hidden page's sound resumes only with the next press, and then within 1 s, the time of spec 003's SC-001 that spec 016 also uses (FR-001). (auto-answered by agent; decision of the Spec Analyst)
- Q: What happens to the events of the new race that took place while the page was hidden? → A: They count, since the counts run from the race's first tick (spec 012, FR-008), and their cues are not played late. This differs from spec 016's FR-002, where a page with no press since it loaded counts from its first press (FR-002). (auto-answered by agent)
- Q: Must the check use a really hidden tab? → A: No. Web QA emulates it, and the emulation must also stop the page's animation frames, or the bug does not appear (Assumptions). A real phone is a check if available and blocks nothing. (auto-answered by agent; decision of the Spec Analyst)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The rematch sounds like the player's own race (Priority: P1)

A player is out of an online race and watching it. They switch to another tab or app while the others finish. The race ends, the host starts a rematch, and the player comes back to a car that is already on the road, running on without input since the rematch's first tick (spec 014). The browser keeps the page silent until they press something; with that press they hear their own car, as in any race: the engine, the wind, the tyres, the ambience of the hour and, from then on, the cues.

**Why this priority**: it is the whole bug. Without it the player drives the entire rematch, possibly several minutes, without hearing their car, and nothing they press brings it back.

**Independent test**: three pages race in a room (a watcher needs two players still racing); one player goes out, watches and hides their page; after the race's end and the rematch's start they come back and press once, and their sounds are compared with their car's speed and with another page.

**Acceptance Scenarios**:

1. **Given** an eliminated player who was watching and hid the tab before the race ended, **When** they come back while the rematch is running and press once, **Then** the page is silent until the press, and within 1 s of it their own car's engine, wind, tyres and the ambience play at the levels of that moment.
2. **Given** the same player, whose car crashed in the rematch while the tab was hidden, **When** they press and drive on, **Then** that crash is not played late, and the next event of the rematch plays its sound once.
3. **Given** a player who was still driving when they hid the tab and whose race ended while it was hidden, **When** they come back while the rematch is running and press once, **Then** their sounds are those of scenario 1 and the debug view counts the rematch's events alone, none of the race before.

### Edge Cases

- The player comes back on the standings or during the countdown: the race's sounds start at the rematch's first tick, as today (spec 014). *Replaced by spec 049 FR-006: there is no countdown; the race's sounds start at race tick 0.*
- The player is out of the rematch too when they come back: they watch it, and their press brings the ambience alone, as for any watcher (spec 014, FR-002).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (every online race starts with its own sounds; issue #78): Every online race a page shows MUST have that race's own sounds, whatever the page was doing in the race before it (driving, watching or on its standings) and whether or not the page was visible at any moment between the two. A player who is driving hears the engine, the wind, the tyres, the scrape and the ambience at the levels and pitch spec 012 (FR-002, FR-003, FR-005) gives for their car at the race's current tick; only a player who is out of this race hears the ambience alone (spec 014, FR-002). A player who comes back from a hidden page MUST hear them within 1 s of the press that lets sound resume, and the page MUST be silent until that press (spec 012, FR-006). *(The engine's pitch is replaced by [spec 020](../020-engine-sound/spec.md).)*
- **FR-002** (the events are the new race's): The event counts of the debug view MUST start from 0 at each online race's first tick (spec 012, FR-008), none carried over from the race before. Events of the new race that happen while the page is hidden count, and their cues MUST NOT be played when the player comes back; every later event counts and plays once.
- **FR-003** (once, and otherwise as today): Each continuous sound MUST play as a single copy in the new race, also after further presses. The sounds of a page that was never hidden, the stop of the sounds on the standings, the watcher's ambience, the volume and the mute (spec 012, FR-006), and the single-player race with its pause (spec 017) MUST stay as they are. No setting, screen, text, saved value or snapshot field is added, and no rule of the game changes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001 to FR-003; unit tests without a browser or a network, with the stand-in for the browser's audio that spec 016's SC-001 uses): One test per acceptance scenario. A race watched, then a new race with no drawn frame between them, gives at the new race's current tick the driver's levels and pitch, and exactly one copy of each of the 10 continuous sounds, also after three more presses; a crash of the new race before the press starts no sound and the target met after it starts its sound once; a race driven, with at least one crash counted, then a new race the same way, gives counts that hold the new race's events alone. The existing tests of specs 012, 016 and 017 pass unchanged. If the change lives where the page sets up an online race, which the unit tests do not load, these tests make the same calls as the page, and that the page makes them is checked by SC-002 alone. *(The engine's pitch and its one copy are replaced by [spec 020](../020-engine-sound/spec.md).)*
- **SC-002** (FR-001 to FR-003; Web QA on the PR preview, three pages in separate browser contexts at the default volume, one race and its rematch, about 8 minutes in real time): *(`engine.pitch` is replaced by [spec 020](../020-engine-sound/spec.md).)*
  1. A (host, 1280 × 720, `?debug=1&seed=41&target=3`), B (1280 × 720) and C (390 × 844, touch), both with `?debug=1&room=<code>`, are in a room, each after at least one press; A starts the race. No driving key is pressed on A or B in either race; C holds the brake button from the start, is out at tick 10 800 and releases it.
  2. Between ticks 11 100 and 20 000 (C's 4 s notice is over), C reports `online.watching` not null and the ambience as its only sound playing. Web QA then hides B, still driving, and C, and leaves A visible.
  3. At tick 21 600 A and B miss day 2's target and the race ends. A presses Rematch, whose race has seed 41 and target 3 again (spec 014, FR-007).
  4. Between ticks 2 200 and 3 300 of the rematch Web QA shows B and C again. Before any press both report `audio.context` `suspended` and no sound playing. One click on B's road and one short tap on C's, away from the brake button and without moving the finger: within 1 s of each, that page reports `online.watching` null, `audio.context` `running`, `audio.race.on` true, `audio.output.rms` above 0, `engine`, `wind`, `scrape` and the daylight ambience playing, `engine.pitch` equal to 1 + `race.car.speed` / 40 (±0.02), and the levels of those four equal to A's (±0.01), A's engine level being above 0.1.
  5. At that moment `events.crash` is 2 on A, B and C, and `played.crash` is 0 on B and C (B had counted more than 20 crashes in the first race).
  6. After three more presses on B and C, a reading between ticks 3 750 and 4 700 gives on both the `tyres.kind` A reports, with `tyres` playing. After tick 4 956, where the three cars meet the target, B and C report `events.target` 1 and `played.target` 1. No page's console shows an error.

## Assumptions

- **Hiding a page for SC-002**: Playwright pages cannot be hidden for real, so Web QA overrides `document.visibilityState` and fires `visibilitychange` as in spec 013's SC-004, and also holds back the page's animation frames until it is shown again, as a browser does with a hidden tab. Without the second part the page goes on drawing, the sounds stop on the standings and the bug does not appear. Unlike in spec 013's SC-004 the connection stays open, because a player whose connection is lost is not in the rematch (spec 014, FR-007).
- The PR that builds this carries the label `ui`, the only label that sends a change to Web QA in this repo. `pause()` and `step()` do nothing online, so the race runs in real time.
- Every field named in the criteria is in the snapshot today (the debug contracts of specs 012, 013 and 014). The number of copies of a sound is not, and is checked by SC-001 only.
- Seed 41 with a target of 3 comes from spec 016 and was run again for this spec on the rules of 2026-12-18 with no input: crashes at ticks 1125 and 1333 and none again until 6694; 8 m/s against the barrier from 2075 to 3659; snow from 3660 to 5040; the target met at 4956; day 2's target missed at 21 600. A car hidden from the first tick also runs with no input, so in the rematch the three cars are the same. If the rules change first (spec 018 changes the snow), Web QA picks the ticks, or another seed, the same way.
- If a real phone is available, the owner or Web QA may repeat the scenario with the tab really hidden; it blocks nothing.

## Later

- Bringing the sound back without a press when the player returns, if browsers allow it.
- Sounds or a notification that call a player back when the rematch starts.
