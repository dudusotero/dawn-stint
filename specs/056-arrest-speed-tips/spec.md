# Feature Specification: The speed falls to zero in the arrest scene, and the first race's tips stay off the screen's sides

**Feature Branch**: `056-arrest-speed-tips`

**Created**: 2026-12-31

**Status**: Draft

**Input**: GitHub issue #249, "The speed falls to zero in the arrest scene, and the first race's tips stay off the screen's sides" (promoted to the factory from the owner-approved feature queue). Its "What should happen", "Out of scope" and "Acceptance" sections are the owner's decisions and are carried here as written: (1) while the arrest scene runs, the scoreboard shows the drawn car's speed, down to "0 km/h", and only what is drawn changes; (2) a tip shown alone keeps at least 8 px from both sides of the safe area wherever one of its sizes or shapes finds such a place; (3) a tip on screen stays where it is, at its size, while that place is clear, and when the sun, the moon or a notice takes the place it goes at once to one that stays clear for a while.

**Context** (read on `main` at `b435612`, v0.40.0; the speeds measured with a throwaway script that is not part of the repository): the arrest scene (specs 028, 030 and 054) is drawn beside a race whose state stays the busting tick's; the scoreboard is written from that race state, so its speed stays the busting tick's. At `?debug=1&seed=55` with no key the race is busted at tick 999 and the board reads "60 km/h" (the crash's 12 m/s) for the whole scene, while the scene's car rolls on from its speed before the crash, 175 km/h shown, and stops at scene tick 120 (scene length 180). At `?debug=1&day=2&seed=5` the officer's bust at tick 12 999 leaves "100 km/h" on the board while the scene's car goes from 100 to 0 km/h shown, stopping at scene tick 120. The first race's tip shown alone is placed nearest the top centre of the safe area on a 4 px grid, 8 px under the safe area's top where it fits (spec 050's research R14), with no margin from the safe area's sides, 4 px clear of the sun's and moon's discs; a tip on screen keeps its place only while its size is the first size that finds a place, so as the sun crosses the sky the tip is pushed aside 4 px at a time, against the side of the screen. The issue's measure, from tick 1 216 to 5 401 of a first day with the nitro never used:

| Screen | Closest to the side | Samples closer than 8 px | Changes of place | Changes of size |
|---|---|---|---|---|
| 390x664, seed 7 | 0 px | 129 of 238 | 19 | 6 |
| 412x732, seed 21 | 1 px | 176 of 240 | 11 | 0 |

## Clarifications

### Session 2026-12-31

- Q: From which frame does the board show the scene car's speed, given that on seed 55 the busting tick reads 60 km/h and the scene's car starts at 175 km/h? → A: From the scene's first drawn frame (scene tick 0), as the issue says ("from the speed the scene's car starts at down to 0 km/h"): on seed 55 the board goes from "60 km/h" on the busting tick to "175 km/h" on the scene's first frame, then falls; the scene's start speed is spec 028's and spec 054 FR-002's (the speed before the crash, or the higher of before and after when a vehicle hit the car from behind) and is not changed here (FR-001). (auto-answered by agent)
- Q: Must the speed never rise during a scene? → A: Only the two named scenes are promised to fall without rising (175 → 0 and 100 → 0, at most 2 km/h a tick, as measured). Spec 030's roll past lets the scene's car's speed rise by a small bump (at most the car's own acceleration), and the board then follows the drawn car, rising with it; the requirement is that the board equals the drawn car's speed, not that it falls (FR-001, SC-001). (auto-answered by agent)
- Q: What does the board show after a skip (a fresh key or a tap) and with `?race=1`? → A: A skip ends the scene and the result fades in over the scene's last picture as today; until the result covers it the board keeps the speed of the last frame drawn and never goes back to the busting tick's. With `?race=1` the last picture stays with "0 km/h" once the car has stopped (FR-004). (auto-answered by agent)
- Q: Which tip is "a tip shown alone"? → A: Any tip shown while neither the count nor the day's goal is on screen (spec 049 FR-002: from race tick 240 on a race from tick 0), the steer, brake, nitro and quick messages tips and their checks. While the count or the goal shows, the tip is placed with them as spec 049 sets, which the issue leaves out of scope (FR-005). (auto-answered by agent)
- Q: When a place 8 px in is found only at a smaller size or another shape, does it win over a larger size nearer the side? → A: Yes: every size and shape is tried with the 8 px before any place nearer the side is taken, as the issue's tested version does ("at last without the sides' 8 px"); spec 049 FR-008's minimum sizes still hold, since no size below them is ever tried (FR-005). (auto-answered by agent)
- Q: How are the changes of place and size counted? → A: As in the issue's table: over the samples of one run, a change of place is a sample whose tip rectangle (same tip shown) differs from the previous sample's, a change of size one whose tip text size differs; the build PR states its sampling, about 240 samples over ticks 1 216 to 5 401 as the issue's runs (SC-003). (auto-answered by agent)
- Q: The issue names seeds only for 390 × 664 (7) and 412 × 732 (21). Which seeds for the five other sizes? → A: Seed 7 at 360 × 640, 393 × 659, 390 × 844, 844 × 390 and 1280 × 720 (the same road as the first row of the table, so the sun's path is the same); their changes of place and size are reported, with no limit beyond 0 samples closer than 8 px, since the issue gives no tested-version count for them (SC-003). (auto-answered by agent)
- Q: How is the online run with a bust reached, when an online room's seed cannot be chosen? → A: As spec 054's online run: two pages on `pnpm preview:online` (port 8788), the busted player running into a police car during the room's race and then crashing in the pursuit, any seed the room gets; the build PR names what it did (SC-004). (auto-answered by agent)
- Q: A tip placed nearer a side than 8 px because no place 8 px in existed then: is it kept there while clear, or moved as soon as a place 8 px in appears? → A: Moved: only a place 8 px in from both sides is kept (the issue's tested version keeps the tip "while its place is clear and off the sides"); a place nearer a side is searched again whenever the layout is redone and left for a place 8 px in as soon as one exists (FR-006). (auto-answered by agent)
- Q: The scene's car is drawn between two scene ticks; which speed does the board read on a frame? → A: The scene's car at its latest stepped scene tick (the `police.scene.car` of the debug snapshot), so the board shows one whole speedometer value per scene tick, the same on every frame of that tick, and unit tests and Web QA can compare it exactly (FR-001). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The speed falls to zero when the player is busted (Priority: P1)

The player crashes during a pursuit and is busted. In the arrest scene the car rolls on, brakes and stops on the shoulder with the police car behind it; the scoreboard's speed falls with the car, from the speed the scene starts at to "0 km/h" as it stops, and stays at 0 until the result. The day, the overtakes left, the distance and the nitro tanks stay as the race ended, and the result, the best and the achievements are exactly as before.

**Why this priority**: every busted player watches this scene, and a board that reads "60 km/h" under a stopped car looks broken.

**Independent Test**: unit tests on the scene of seed 55 and of `day=2&seed=5` (SC-001); in real time on the production build (SC-004).

**Acceptance Scenarios**:

1. **Given** `?debug=1&seed=55`, Play and no key, **When** the race is busted at tick 999 and the scene plays, **Then** the board's speed reads "175 km/h" on the scene's first frame and falls, never rising and by at most 2 km/h a tick, to "0 km/h" at the car's stop, and reads "0 km/h" until the scene's end; the day, "Overtakes left" with its number, the distance and the tanks read as on the busting tick.
2. **Given** `?debug=1&day=2&seed=5`, Play and no key, **When** the officer is hit at tick 12 999, **Then** the board's speed goes from "100 km/h" to "0 km/h" in the same way.
3. **Given** a busted race, **When** the result shows, **Then** its rows, the saved best, the achievements and (online) the end reported are those of the busting tick, the same as without this feature.
4. **Given** an online race, **When** a player is busted, **Then** their page plays the scene with the falling speed, then goes on to watch as today and the board shows the watched player's speed.

---

### User Story 2 - The tip stays off the screen's sides and stays put (Priority: P1)

A new player on an upright phone plays the first race. The tip "Nitro on a clear road" shows near the top of the screen and stays until the nitro is used. It keeps at least 8 px from both sides of the screen's safe area, as it already keeps 8 px from the top, and it stays where it is, at its size, while the sun climbs; when the sun's disc or a notice reaches it, it moves once to a place that stays clear for a while, instead of creeping aside 4 px at a time against the screen's edge.

**Why this priority**: a tip against the edge of a phone, moving in small steps, looks unfinished on the very first race a player sees.

**Independent Test**: unit tests of the layout (SC-002), the issue's measure at seven sizes (SC-003) and a real-time first race (SC-005).

**Acceptance Scenarios**:

1. **Given** a first race on empty storage at 390 × 664 on seed 7, **When** the nitro tip shows from tick 1 216 and the nitro is not used up to tick 5 401, **Then** no sample of the tip is closer than 8 px to a side of the safe area and the tip changes place at most 6 times.
2. **Given** the same at 412 × 732 on seed 21, **When** the same run is made, **Then** no sample is closer than 8 px to a side and the tip changes place at most 3 times.
3. **Given** a tip on screen whose place is still clear, **When** the frames go on, **Then** the tip keeps its rectangle and its text size, also when a larger size would now fit elsewhere.
4. **Given** a tip on screen, **When** the sun's or the moon's disc or a notice comes within reach of its place, **Then** the tip moves on that frame, in one step, to a clear place, never over the disc, the notice, the road ahead, the car's sweep, the scoreboard, a touch button or the horizon line.

---

### Edge Cases

- A skip with a tap or a fresh key in the middle of the scene: the board never goes back to the busting tick's speed before the result covers it (FR-004).
- A player online who is busted and goes on to watch: the scene's speed on their own page, then the watched player's speed as today (FR-004).
- A notice (an achievement's, the pursuit's, "Radar: OK") appears over the tip's place: the tip moves once, and then stays where it moved while that place is clear (FR-006, FR-007).
- The brake tip steps in over the nitro tip and the nitro tip comes back: each is placed afresh when it shows, then kept as FR-006 says.
- The phone turns or the browser's bar comes or goes: the tip is placed again for the new window on the next frame (spec 044 FR-008), then kept.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the speed in the arrest scene; issue point 1): On the busted player's own page, on every frame the arrest scene draws (scene tick 0 to its last tick, specs 028, 030 and 054), the scoreboard's speed MUST be the speedometer's reading of the scene's drawn car (its speed in metres per second times 5, rounded, spec 007 FR-003) at the scene's latest stepped tick: from the speed the scene's car starts at (spec 054 FR-002) down to "0 km/h" when it stops at `stop`, and "0 km/h" from there to the scene's end. The board follows the drawn car exactly, so on seed 55 it reads "175 km/h" on the scene's first frame after "60 km/h" on the busting tick.
- **FR-002** (the rest of the board; issue point 1): Everything else on the board during the scene MUST stay as the race ended: the day, the overtakes left or "Target met" with its lines, the distance, the nitro tanks and the close-pass marks; the board's place follows today's rules.
- **FR-003** (only what is drawn; issue point 1, constitution III): Only the drawn speed changes. The race state (frozen at the busting tick, spec 028 FR-005), the result, the result screen's rows, the statistics, the achievements, the saved best, the race of the day's record and its ghost, and everything sent online (statuses, the end report, the away state) MUST keep the race's own numbers, identical to today's; nothing in `src/core/` reads or stores the scene's speed.
- **FR-004** (watching, skip, Reduce effects; issue point 1): Online, the busted page plays FR-001's scene and then goes on to watch as today; while it watches another player, the board shows the watched player's speed as today (spec 014), never a scene's. A skip (a fresh key or a press, spec 028) ends the scene as today and the board never shows the busting tick's speed again before the result covers it; with `?race=1` the last picture stays with the speed of the last frame drawn. Reduce effects changes nothing of this, and a hidden page or the debug `pause()` freezes the board with the scene.
- **FR-005** (8 px from both sides; issue point 2): A tip shown alone (a tip and its check while neither the count nor the goal is on screen, spec 049 FR-002 to FR-004) MUST keep at least 8 px between its box and the left and the right sides of the safe area, as it keeps 8 px under the safe area's top today, wherever one of its sizes or shapes (spec 049 FR-008's sizes, spec 044 FR-005's shapes) finds a place that does so under FR-008's rules; every size and shape is tried with the 8 px before a place nearer a side is taken, and only where none finds one may the tip come nearer a side.
- **FR-006** (a tip stays; issue point 3): A tip on screen MUST keep its place and its size (the same rectangle and text size) on every frame while that place stays clear under FR-008's rules and keeps FR-005's 8 px from both sides, also when a larger size or a place nearer the top centre would now fit. A place nearer a side (taken where no place 8 px in existed) is not kept: whenever the layout is redone, the tip goes to a place 8 px in as soon as one exists.
- **FR-007** (a tip moves once, to a lasting place; issue point 3): When the sun's or the moon's disc, a notice or anything else of FR-008's list takes the tip's place, the tip MUST go on that frame to a new clear place chosen so that it stays clear for a while, instead of to the nearest place that is clear on that frame only, so it does not follow the moving sun in small steps: over the issue's runs (SC-003) at most 6 changes of place at 390 × 664 on seed 7 and at most 3 at 412 × 732 on seed 21, as the tested version.
- **FR-008** (today's rules stay; issue, constitution VII and VIII): The tip MUST still stand inside the safe area and never over the sun's or the moon's disc, the road ahead (`stage.roadAheadBands()`), the car's sweep, the scoreboard, any touch button, the online rows, a notice or the horizon line, at spec 049 FR-008's sizes and above its minimums, as near the top centre as these rules and FR-005 to FR-007 let it, in English and Portuguese, at every size of spec 049 FR-008, with the horizon on screen. The count, the goal, the tips' texts and timing, the arrest scene itself, the rules, the online protocol, the saved data, the achievements and the strings of `src/ui/text.ts` MUST NOT change (no string is added or removed). The build PR updates `CLAUDE.md`'s sentences on the tips' place (`start-layout.ts`) and on the arrest scene's board, and the README if it describes them.

### Key Entities

- **Scene car's speed**: presentation only; the speed of the car the arrest scene draws, at its latest stepped scene tick, which the board reads in place of the frozen race's speed during the scene; never stored in the race state, saved or sent.
- **Tip place**: presentation only; the rectangle, text size and shape of the tip on screen, kept from frame to frame while clear (FR-006) and chosen afresh when taken (FR-007).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001 to FR-004; unit tests): on the scenes of `seed=55` (busted at 999) and `day=2&seed=5` (busted by the officer at 12 999), the speed the board is given equals the speedometer's reading of the scene's car on every scene tick: 175 → 0 km/h and 100 → 0 km/h, never rising, by at most 2 km/h a tick, "0 km/h" from `stop` (120) to the scene's last tick (180); the board's other rows equal those of the busting tick's race state; the race state, the result and the best are equal with and without the scene's speed; while another player is watched, the board's speed is the watched player's.
- **SC-002** (FR-005 to FR-008; unit tests): at spec 049 FR-008's nine sizes, in both languages, with the brake on each side and the sun's and moon's discs over a day: a placed tip shown alone keeps at least 8 px from both sides of the safe area in every case where any of its sizes or shapes allows it; a tip whose kept place is still clear keeps its rectangle and text size, also where a larger size would fit; a taken place gives a new place clear of every rectangle and disc of FR-008; and every layout test of spec 049 (SC-005), spec 044 (SC-004, tips) and spec 050 (R14) still passes.
- **SC-003** (FR-005, FR-007; by-hand runs, numbers in the build PR): the issue's table repeated for 390 × 664 (seed 7) and 412 × 732 (seed 21), and added for 360 × 640, 393 × 659, 390 × 844, 844 × 390 and 1280 × 720 (seed 7): a first race on empty storage, the nitro tip on screen from tick 1 216 to 5 401 with the nitro never used, about 240 samples, every achievement's notice left to go away as in real play (real time, or steps no faster than the notice's 4 s, since a run stepped fast keeps it on screen and pushes the tip). Every row: the closest to a side 8 px or more and 0 samples closer than 8 px; at most 6 changes of place at 390 × 664 and at most 3 at 412 × 732; the changes of place and size of every row reported.
- **SC-004** (US1; Web QA on the production build, in real time and not only with `step()`, screenshots and console output): an arrest after a crash (`?debug=1&seed=55`, busted at 999, 1280 × 720, keyboard, English), one after hitting the officer (`?debug=1&day=2&seed=5`, busted at 12 999, 390 × 844, touch, Portuguese), one skipped with a tap (390 × 664, touch), one with Reduce effects, and one online on `pnpm preview:online` (port 8788, two pages) where the busted page goes on to watch; one of these in WebKit. In each: the board's speed equals the scene's car's (`police.scene.car.speed` × 5, rounded) on every frame sampled and reads "0 km/h" from the stop to the scene's end; the board's other rows read as on the busting tick; the result's rows equal `race.result`; after the skip the busting tick's speed never shows again; once watching, the board's speed is the watched player's; the horizon is on screen; no console error.
- **SC-005** (US2; Web QA on the production build, in real time, screenshots and console output): a first race on empty storage at 390 × 664 and 360 × 640 by touch, one in English and one in Portuguese, plus one look at 390 × 664 in WebKit, the nitro not used until the tip has had to move (a disc or a notice reached it): `tips.shown.rect` is at least 8 px inside both sides of `touch.safeArea` on every frame sampled, keeps its rectangle and `px` while its place is clear, moves in one step when its place is taken, and never overlaps the discs, the road ahead, the car's sweep, the scoreboard, the touch buttons, a notice or the horizon line; the horizon is on screen; no console error.
- **SC-006** (FR-003, FR-008; review and CI): the build PR changes nothing under `src/core/`, `src/net/protocol.ts`, `src/save/` or the achievements' rules, adds or removes no string in `src/ui/text.ts`, and passes lint, typecheck, test and build; the arrest tests of specs 028, 030 and 054 pass unchanged.

## Assumptions

- The issue's numbers are carried as written. The speeds were measured again on `main` at `b435612` (v0.40.0) with a throwaway script: seed 55, busted at tick 999, board 60 km/h, scene 175 → 0 km/h, at most 2 km/h a tick, no rise, stop 120, length 180; `day=2&seed=5`, busted at 12 999, board 100 km/h, scene 100 → 0 km/h, at most 1 km/h a tick, no rise, stop 120, length 180. All match the issue. The tips table needs the drawn sky and road in a browser and was not measured again here; the code on `main` matches its description (no margin from the safe area's sides in the tip's search, a 4 px grid, a 4 px clearance from the discs, a kept place only at the first size that finds a place).
- The issue does not name the driver of its tip runs (it must steer, make 5 overtakes with a nitro kept so the nitro tip shows by tick 1 216, and never press the nitro); the build PR names its script and keeps it the same for the tested version's comparison.
- "Stays clear for a while" is measured by the changes of place of SC-003, the issue's own measure; no new threshold of time is set. Notes for the plan (the issue's "Work already done", a hint, not a requirement): in `layoutIn`, the branch without the count first keeps the tip on screen at its size while its place is clear and off the sides; else it searches with the sides and the top 8 px in and the discs' clearance larger by 40, then 20, then 10 px (one line only), then with today's clearance, and at last without the sides' 8 px. The speed: `updateScoreboard` gives `scoreboardTexts` the race state with the scene car's speed while `loop.arrest()` is not null and nobody is watched.
- The 8 px from the sides applies to the safe area's sides (`touch.safeArea`), the same box the 8 px from the top is measured in; against the touch buttons' column (spec 044 FR-005) the tip keeps today's 4 px clearance.
- The ten questions of the Clarifications session were answered by the agent from the issue, the constitution, the earlier specs and the code on `main`, with no answer from the owner; each answer is an assumption of this spec: the board shows the scene's speed from the scene's first frame, also when that is higher than the busting tick's (seed 55: 60 then 175 km/h); only the two named scenes are promised never to rise; after a skip the busting tick's speed never shows again; "alone" means with neither the count nor the goal on screen; a place 8 px in at any size or shape wins over a larger size nearer a side, and only such a place is kept; changes of place and size are counted between samples as in the issue's table; seed 7 for the five sizes the issue gives no seed for; any room's seed for the online bust; the board reads the scene's latest stepped tick.
- Release: a version of its own, a small one; nothing waits for it to be published (issue's "Release").

### Out of scope

- The texts of the tips and when they show; the count and the day's goal (and the tip's place while they show); the arrest scene itself (its paths, length, caption and sounds). No new achievement. Nothing in the rules, the online protocol or the saved data changes (issue's "Out of scope").

### Replaces or extends

No line of a merged spec becomes false except as listed:

- Spec 007 FR-003 ("the speed as the speedometer reads it, the car's speed in metres per second times 5, rounded"): extended; during the arrest scene "the car" is the scene's drawn car (FR-001). Spec 014's watching board (the watched player's speed) unchanged (FR-004).
- Spec 028 FR-005 ("The race state MUST not change after the busting tick") and its Assumption "Presentation only" ("the result, the best result, the achievements and the online end are fixed at the crash tick"), spec 030 FR-004 ("the race state frozen at the busting tick, the result, the best result, the achievements and the online end report fixed at the busting tick"): unchanged and kept by FR-003; the scoreboard's speed is the one thing drawn from the scene in place of the frozen state.
- Spec 054 FR-002 (the scene's start speed, `max(speedBefore, speedAfter)` after a hit from behind) and FR-005/FR-006: unchanged; the board reads the speed they give (FR-001).
- Spec 049 FR-008 ("The numbers, the goal, the tips with their check MUST stand inside the safe area, clear of each other, of the road ahead …"): extended for a tip shown alone by the 8 px from both sides (FR-005), the kept place and size (FR-006) and the lasting new place (FR-007); its sizes, minimums, nine screen sizes and list of what the tip never covers stay (FR-008). Spec 050's research R14 (8 px under the safe area's top, `TOP_GAP_PX`) stays.
- Spec 044 FR-005 ("the tip MUST stand beside that column on the side towards the screen's centre, clear of it, narrowed to the room left and wrapping onto more lines at its usual size"): kept; the side away from the column also keeps FR-005's 8 px. Spec 044 SC-004 ("every layout tested today gives the same rects as before this change") stays a test of spec 044's own change and keeps passing (SC-002).
- Spec 046 (the highlighted menu button's room above, its 2 px): no line replaced; it concerns the menus, which this spec does not touch.

## Later

- A rule for the tip's place while the count or the goal shows (out of scope by the issue).
- The same 8 px from the sides for the other texts placed with the same grid (the Still there warning, the missing-km line), if play shows them against the edge.
