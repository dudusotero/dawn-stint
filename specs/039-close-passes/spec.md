# Feature Specification: Close passes charge the nitro

**Feature Branch**: `dudusotero/spec-166-close-passes`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #166, "Close passes charge the nitro", with the decisions the owner approved on 2026-12-30 ("What the owner approved" and "Details to keep" are decided and not reopened here). It adds a third source of nitro to spec 033 (`specs/033-nitro/`), next to the canisters and spec 036's radar reward, five marks to spec 035's tanks, and three achievements after spec 036's twentieth.

**Context** (read in the code of `main` at `a7640b7`): the overtake count is `src/core/overtakes.ts`: for each vehicle near the car it keeps the last side the vehicle was wholly on (`ahead` when its rear is at or beyond the car's nose, `behind` when its nose is at or behind the car's tail, else `alongside`, which keeps the known side); an overtake is the tick a vehicle goes from `ahead` to `behind`, and the reverse is being overtaken. It runs once per tick in `stepRace` on the car after the contact's push, over the traffic within 200 m without the police cars out of the race (`withoutOutOfRace`); the parked trap car is given only to the contact, the officer is not a vehicle, and ghosts are not in the core, so none of them is ever counted. The footprints: the player's car 1.95 × 3.83 m; a car 2.1 × 4.2, a van 2.25 × 4.6, a truck 2.4 × 6.0; lanes 3.5 m wide. Two footprints centred in next lanes leave 1.475 m (car), 1.40 m (van) or 1.325 m (truck) between their sides, so a pass at 0.5 m needs the player about 0.83 to 0.98 m off the lane centre toward the vehicle, or a vehicle in the middle of a lane change (spec 025, whose place across is `vehicleOffset`). A side contact pushes the car back to exactly 0.3 m clear (`SIDE_BUMP`), and within spec 005's 60 ticks of protection a contact still pushes but is no crash. The nitro is `RaceState.nitro` (`count` 0 to `NITRO_MAX` 2, null in a race with no target); a radar's nitro fills its tank on the scoreboard over `REWARD_FILL_TICKS` (30 race ticks, `src/ui/nitro-tanks.ts`) and plays `sound.canister` at 0.45 (`raceEvents.radarNitro`). The scoreboard's nitro row is 3 tank spans and "FULL" / "CHEIO" (`nitroFull`), shown only with 2 kept. The race's wind is `raceMix`'s `wind`, 0.35 × the square of the speed's share of the top speed, from the last tick's state. The game runs at 60 ticks a second (0.7 s is 42 ticks, 0.3 s is 18, 6 s is 360). A study of this build with spec 033's balance driver, which does not look for close passes (seeds 1 to 20, days 1 and 2), found about 9.6 overtakes a day at 0.5 m or less, the same order as the owner's 15.

## Clarifications

### Session 2026-12-30

- Q: What counts as touching the vehicle being passed? → A: Any tick of the side-by-side stretch on which the car's stepped footprint overlaps that vehicle's before any push, with or without spec 005's protection; a touch of another vehicle (even a crash) does not spoil this one (FR-001). (auto-answered by agent)
- Q: How is "20 close passes in a day without a crash" counted? → A: Per race day from its sunrise (or from where the tracking starts), and, as "Not a scratch" reads "a day without a crash", a crash outside protection spoils the rest of that day, so no close pass of a day with an earlier crash earns it; the count starts again at 0 at the next sunrise, and the sunrise tick's close passes count for the day that ends (FR-007). (auto-answered by agent)
- Q: With both tanks full, does a close pass still show the word and count for achievements? → A: Yes: it lights no mark and adds nothing, but the word, the streak and the swell show and it counts for "Weaving through" and "Nerves of steel"; marks already lit stay hidden behind "FULL" and show again once a nitro is used (FR-002, FR-007). (auto-answered by agent)
- Q: Does overtaking again a vehicle that overtook the player count? → A: Yes, as an ordinary overtake of spec 005, which can be a close pass; only the overtaking by that vehicle never counts (FR-001, Edge Cases). (auto-answered by agent)
- Q: Where does the word go when the passed vehicle's side has no clear place? → A: At the seven listed sizes the passed side must always fit (SC-003); on another screen it takes the other side, and with neither it is not drawn, the mark and the swell still telling (FR-004). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A brave pass pays (Priority: P1)

A player catches up with a truck in the right lane and, instead of moving a whole lane over, edges past it with a hand's breadth to spare. As the truck drops wholly behind, "Close!" flashes beside the rear of the car on the truck's side with a short white streak of wind along the car's side, the wind roars for a moment, and one of five marks beside the tanks lights with a small pop. Four more such passes and the five marks empty into a tank, which fills with the canister's chime.

**Why this priority**: it is the point of the issue: overtaking with nerve is worth something between one canister and the next.

**Independent Test**: seeded core tests of the rule (SC-001) and, in the browser, one close pass and one fifth mark in real time (SC-005).

**Acceptance Scenarios**:

1. **Given** a race with fewer than 2 nitros kept, **When** the car leaves a vehicle wholly behind after a side-by-side stretch whose smallest gap between the two sides was 0.49 m with no touch, **Then** one more mark is lit, the word shows on that vehicle's side and the wind swells.
2. **Given** the same pass at a smallest gap of 0.51 m, or one in which the car touched that vehicle while side by side, **Then** it is an ordinary overtake: no mark, no word, no swell.
3. **Given** 4 marks lit and 0 or 1 nitro kept, **When** a fifth close pass comes, **Then** one nitro is added, the marks go dark and the new tank fills with the collect cue.
4. **Given** 2 nitros kept, **When** a close pass comes, **Then** "FULL" / "CHEIO" stays where the marks would be and no nitro or mark is added.

---

### User Story 2 - Achievements for nerve (Priority: P2)

The player finds three new achievements in the list, which now counts 23: "Paint saver" for filling a nitro with close passes, "Weaving through" for 4 close passes within 6 seconds and "Nerves of steel" for 20 close passes in a day without a crash.

**Why this priority**: the first one explains the feature without a tip; the other two give a reason to drive close on purpose.

**Independent Test**: unit tests of each achievement at its limit and one short of it (SC-002).

**Acceptance Scenarios**:

1. **Given** 4 marks lit and 1 nitro kept, **When** the fifth close pass adds a nitro, **Then** "Paint saver" is earned on that tick.
2. **Given** close passes on ticks t, t + 100, t + 200 and t + 360, **Then** "Weaving through" is earned on tick t + 360; at t + 361 it is not.
3. **Given** a race day with no crash so far and 19 close passes since its sunrise, **When** the 20th comes, **Then** "Nerves of steel" is earned; after a crash earlier that day, no close pass of that day earns it.

---

### User Story 3 - Online, the marks come back with the page (Priority: P3)

In an online room each player charges their own nitro. A player hides or reloads the page with 3 marks lit; when the page comes back the race goes on with the same 3 marks, and the other players see nothing new on that player's ghost.

**Why this priority**: the marks are race state; losing them on a return would be a bug any phone player meets.

**Independent Test**: a JSON round trip of the state in a unit test, and one online race with two pages, one reloaded with marks lit (SC-006).

**Acceptance Scenarios**:

1. **Given** an online race where this player has 3 marks lit, **When** the page is reloaded and comes back to the room, **Then** its race resumes with 3 marks lit and the relay and the other page accepted the state.

### Edge Cases

- A crash with another vehicle while one is side by side: the marks already lit stay, and the vehicle alongside still gives a close pass if the car never touched it.
- The player brakes and the vehicle side by side gets wholly ahead again: that side-by-side stretch is forgotten, and a new one starts when the car comes alongside again.
- A vehicle that overtook the player is overtaken again: the new overtake is ordinary and can be a close pass; the player being overtaken never is.
- A close pass during a nitro, also at 280 km/h: it counts, and a nitro it adds is kept for later, as a canister's is (never above 2 kept).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the close pass, in the rules)**: A close pass MUST be an overtake (the tick a vehicle goes from wholly ahead of the car to wholly behind it, spec 005) whose side-by-side stretch had a smallest gap of at most `CLOSE_GAP` (0.5 m) and no touch of that vehicle. The side-by-side stretch is the run of ticks, after the vehicle was last wholly ahead, in which the two overlap along the road; on each of them the gap is the distance across between the two footprints' facing sides as the rules place them on that tick (the car after the contact's push, the vehicle at its own place across, so one changing lanes counts from its real place). A touch is any tick of the stretch on which the car's stepped footprint overlapped that vehicle's before any push, with or without spec 005's protection. A vehicle getting wholly ahead again forgets its stretch. The player being overtaken, the parked trap car, its officer, a police car out of the race and ghosts MUST never give a close pass; close passes during a nitro count. Everything MUST live in `src/core/` with deterministic arithmetic only, the open stretches (each vehicle's id, smallest gap so far and touched flag) and the last close pass (tick, vehicle, side, whether it charged) in `RaceState` as plain JSON-safe data (no `Infinity` or `NaN`), so the same seed and commands give the same race. `CLOSE_GAP` is one constant.
- **FR-002 (charging the nitro)**: Each close pass made while fewer than `NITRO_MAX` (2) nitros are kept MUST light one mark; the `CLOSE_PER_NITRO`th (5, one constant) adds one nitro and darkens all marks. With 2 kept a close pass MUST change neither the nitros nor the marks (the marks already lit stay, hidden, and show again once a nitro is used). Marks MUST start at 0 in every race, and no crash, contact, sunrise or nitro press changes them. Several close passes on one tick are taken in the order of their vehicle ids, and when a canister, the radar's reward and close passes land on one tick they are taken in that order (the canister, then the radar, as `stepRace` does today, then the close passes), each checking the room in turn, so the count never passes 2. A race with no target (the title drive) has no marks.
- **FR-003 (the marks on the scoreboard)**: Five marks MUST stand beside the tanks in the place "FULL" / "CHEIO" takes today, which shows there instead while 2 nitros are kept; the scoreboard MUST not grow at any size of SC-003 beyond the board as it is on `main` today with two tanks kept and "FULL" / "CHEIO" shown. A mark lights with a small pop (12 race ticks); on the fifth, the five stay lit for that pop and then empty over the next 12 race ticks, while the new tank fills as a radar's does (spec 036: over 30 race ticks from the close pass's tick) with the same collect cue (`sound.canister` at 0.45) on that tick; when that nitro makes 2 kept, "FULL" / "CHEIO" takes the marks' place once the emptying ends. The tanks' accessible text MUST add the marks while fewer than 2 are kept: ", {m} of 5 close passes" / ", {m} de 5 finos" (in `src/ui/text.ts`); with 2 kept it stays as today. The marks show only for the player's own race (never while watching another player).
- **FR-004 (the word and the streak at the car)**: On a close pass of the player's own race, "Close!" / "Fino!" (in `src/ui/text.ts`) MUST show beside the rear half of the car, on the side of the vehicle passed, at least 16 px, for 42 race ticks (about 0.7 s): whole at once, fading out over its last 18 ticks. A new close pass while it shows restarts it (on the new vehicle's side), never a second word. A short white streak of wind MUST be drawn along the car's side facing the vehicle passed (one strip on the road and one at the height of the doors, pointed at both ends and trailing back along the road), never a line that joins the two vehicles, fading over the first 18 race ticks; it is made once at load and reused. The word MUST never cover the road ahead of the car's nose (`stage.roadAheadBands()`), the scoreboard, a touch button or the photo of a fine (its live box, wherever spec 038 places it), nor stand above the horizon line, at 1280 × 720, 844 × 390, 390 × 664, 393 × 659, 360 × 640, 412 × 732 and 390 × 844, where the passed side always has room; on another screen with no clear place on that side it takes the other side, and with neither it is not drawn. It is placed from the boxes already drawn each frame, with nothing created per frame.
- **FR-005 (the wind swells)**: A close pass MUST make the race's existing wind louder for 18 race ticks (about 0.3 s): an added level that starts at `SWELL_LEVEL` (0.5, one constant) on the close pass's tick and falls evenly to 0, read from the race state like every other level, so it follows `step(n)`, the volume and the mute. No new sound file and no new sound; silent while watching another player and once the race has ended.
- **FR-006 (lifecycle and Reduce effects)**: The word, the streak, the pop, the emptying and the swell MUST be timed in race ticks, so the player's pause freezes them and they go on at the resume. A bust, the end of the race or the result MUST remove the word and the streak and end the transitions at once (the marks stand still at their state). While watching another player nothing of this feature shows or sounds, and ghosts and the status sent to other pages get nothing new. With Reduce effects there MUST be no streak and no movement: the word shows whole for its 42 ticks and goes at once, a mark lights at once, the fifth's marks go dark at once after 12 ticks and the tank is full at once (as spec 036). No tip and no tutorial are added.
- **FR-007 (three achievements)**: Three achievements MUST follow `goodDeal`, bringing the list to 23, earned only from the race's states on the ticks the player drives: "Paint saver" / "Sem riscar a pintura", "Fill a nitro with close passes" / "Encha um nitro com finos", on the tick a fifth close pass adds a nitro; "Weaving through" / "Costurando o trânsito", "Make 4 close passes within 6 seconds" / "Tire 4 finos em 6 segundos", on the tick of a close pass that is the 4th within 360 ticks (first to fourth at most 360 ticks apart); "Nerves of steel" / "Nervos de aço", "Make 20 close passes in a day without a crash" / "Tire 20 finos em um dia sem bater", on the tick of the 20th close pass of one race day counted from its sunrise (or from where the tracking starts) with no crash outside protection in that day before it (a crash spoils the rest of that day, as for "Not a scratch"), the sunrise tick's close passes counting for the day that ends. Close passes made with 2 nitros kept count for the last two. All names and conditions in `src/ui/text.ts` in both languages.
- **FR-008 (online, debug and docs)**: Online each player's close passes charge only their own nitro. The state a page sends when hidden and gets back on its return MUST carry the marks, the open stretches and the last close pass; the pages and the relay MUST accept it, checked with exact keys and bounds in the shared check (`isAwayState`, `src/net/protocol.ts`) and kept by the rebuild (`awayRace`, `src/net/ghost.ts`) within `AWAY_LIMIT`; statuses stay unchanged. With `?debug=1` the snapshot MUST expose the marks, the open stretches with their gaps and touches, the last close pass, each near vehicle's side gap, the marks as drawn (lit, pop, emptying), the word (shown, text, side, rect, ticks left, opacity) and the streak, the wind's swell, the counts of close passes and of nitros they added with the cue played, and the achievements' progress; and `?close=<0-4>` sets the start marks of every offline race of the page; the plan fixes the names in a debug contract. The build PR MUST update `docs/game-design.md` (FR-007's sources of nitro add five close passes; FR-037's count becomes twenty-three, citing this spec), the README (the count of achievements and the nitro's sources, marks and "FULL"), the agent guide (`CLAUDE.md`) and give quick addresses to see a close pass.

### Key Entities

- **Close passes state** (in `RaceState`, null where the nitro is null): the marks (0 to 4), the open side-by-side stretches (vehicle id, smallest gap so far, touched), the last close pass (tick, vehicle id, side left or right, whether it charged).
- **Close pass look** (beside the race, presentation only): the word's box, side and opacity, the streak, the marks' pop and emptying, all derived from the race state and the drawn tick.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002, FR-005; seeded unit tests): a smallest gap of 0.49 m gives a close pass and 0.51 m does not; a touch while side by side (with and without protection) spoils it; a vehicle passed while it changes lanes is measured from its real place; a pass at 280 km/h is caught; being overtaken, the trap car and a police car out of the race never count; the fifth mark with 0, 1 and 2 nitros kept gives 1, 2 and 2 nitros and 0, 0 and 4 marks; a crash with another vehicle and a sunrise keep the marks; the same seed and commands give the same state, also after a JSON round trip of the state mid-race; and, in the manner of `tests/audio/siren.test.ts`, the wind and the engine rendered at top speed are at least 1.5 dB louder over the first 9 ticks of the swell than without it, so a later change of levels cannot make the close pass silent again.
- **SC-002** (FR-007; unit tests): each achievement at its limit and one short: the 5th close pass that adds a nitro earns "Paint saver" and the 4th does not; 4 close passes in 360 ticks earn "Weaving through" and in 361 do not; 20 in a day earn "Nerves of steel", 19 do not, 20 with a crash after the 10th do not, and 20 after a crash earlier that day do not; the list has 23 entries.
- **SC-003** (FR-003, FR-004; layout tests): in English and Portuguese, with touch on and off, at the seven sizes of FR-004: the five marks fit where "FULL" / "CHEIO" stands and the scoreboard is no larger than on `main` today with two tanks kept and "FULL" / "CHEIO" shown; the word, on either side (at 844 × 390 with touch, checked on both sides of the car), never overlaps the road ahead bands, the scoreboard, a touch button or the photo's box (in the sky and below the horizon line), is at least 16 px and stays below the horizon line.
- **SC-004** (balance; reported in the build PR): on the real build, 2 roads, days 1 and 2, with a driver that does not look for close passes but changes lanes late and one that looks for them: close passes, nitros from close passes, overtakes and crashes per day, next to the issue's 15 and 44 close passes and 98 and 95 overtakes. If the first driver makes fewer than 5 close passes a day, or the two drivers' overtakes a day differ by more than 15 %, the build goes to the owner with the constants unchanged.
- **SC-005** (FR-003 to FR-006; Web QA, each once): in real time, not only with `step()`, at 1280 × 720 with the keyboard and at 390 × 664 and 360 × 640 by touch, by day, at night and in fog, with one screenshot at 844 × 390: a close pass shows the word on the passed vehicle's side with the streak and a mark's pop; the fifth empties into a tank with the cue; with 2 kept "FULL" shows and nothing is added; the pause freezes the word; with Reduce effects nothing moves; screenshots and console output of each.
- **SC-006** (FR-008; Web QA once): one online race with two pages, one of them reloaded with marks lit: it comes back with the same marks, the relay and the other page accepted its state, and the other page's ghost of it shows nothing new.

## Assumptions

- The owner's decisions of 2026-12-30 in issue #166 (0.5 m, 5 per nitro, five marks in "FULL"'s place, the fill and cue of spec 036, the word for about 0.7 s, the white streak, the wind swell of about 0.3 s with no new file, the three achievements and 23 in all, the exclusions, the transitions, Reduce effects, the sizes, no tip) are taken as written and not reopened.
- A touch is any overlap of the car's stepped footprint with that vehicle on a tick they are side by side, before any push, with or without protection: without it every scrape (pushed back to 0.3 m) would read as a close pass. (auto-answered by agent)
- "Nerves of steel" is counted per race day and a crash (outside protection, any vehicle, as `cleanDay` reads it) spoils the rest of that day, so 20 close passes after a crash that day do not earn it; a race whose tracking starts mid-day counts from there. (auto-answered by agent)
- With both tanks full a close pass lights no mark and adds nothing, as the owner said, but the word, the streak and the swell still show and it still counts for "Weaving through" and "Nerves of steel"; the marks already lit stay and show again once a nitro is used. (auto-answered by agent)
- A vehicle that overtook the player and is overtaken again gives an ordinary overtake (spec 005), which can be a close pass; the owner's exclusion is the overtaking by that vehicle. (auto-answered by agent)
- The pop is 12 race ticks, the emptying the 12 after it, the streak 18 ticks and the word's fade its last 18 of 42. The swell's height is 0.5 of full level, additive so it is heard at every speed: measured on the game's own generators, 0.15 made the race only 0.5 to 0.6 dB louder under the engine and 0.5 makes it about 2 dB louder on the whole mix with no clipping (peak 0.92 at volume 100 %), so the owner set 0.5 ([issue #166 comment](https://github.com/dudusotero/dawn-stint/issues/166#issuecomment-8211705935)). The other numbers are look numbers the plan may tune within the owner's "about 0.7 s" and "about 0.3 s". (auto-answered by agent; swell height set by the owner)
- When a canister, the radar's reward and close passes land on one tick, the close passes come last, after the canister and the radar in the order `stepRace` already takes them (FR-002). (auto-answered by agent)
- The cue plays on the close pass's tick, as a radar's plays on its line tick, and the tank's 30-tick fill starts there too. (auto-answered by agent)
- The achievements' conditions take a capital first letter, as every condition in the list does; the words are the issue's. (auto-answered by agent)
- The word keeps to the passed vehicle's side; on a screen not in the list where that side has no clear place, it takes the other side, and with neither it is not drawn (the mark and the swell still tell). At the seven sizes the passed side always fits (SC-003). (auto-answered by agent)
- The word's no-cover rule uses the photo's real box as spec 038 (issue #165) places it, in the sky on upright phones and below the horizon line elsewhere; 038's code is not on `main` yet, and the plan waits for the build of #165 to end. (auto-answered by agent)
- A new required part of the hidden page's state is refused by a page loaded before the release, as spec 033's `nitro` was; pages and relay ship together, so a room runs one version. (auto-answered by agent)
- Release: the owner approved working through this and the next issues of the queue overnight (2026-12-30); this issue gets a version of its own and nothing waits for it to be published. (from the issue)

## Changes to earlier specs

- Spec 033 FR-003 (the canisters and the count) and `docs/game-design.md` FR-007: five close passes are a third source of nitro, next to the canisters and spec 036's radar.
- Spec 035 FR-002 and FR-005: five marks stand in "FULL"'s place while fewer than 2 nitros are kept, and the accessible text adds them.
- Spec 021 / 027 / 033 / 036 and `docs/game-design.md` FR-037: 23 achievements instead of 20.

## Notes for the plan

- Hooks: `updateOvertakes` and `relationOf` (`src/core/overtakes.ts`) and the `near` list in `stepRace` (`src/core/race.ts`); `resolveContact` reports only the first touched vehicle (`src/core/contact.ts`), so the touch needs every overlapped id or a recheck of the open stretches; `NitroState` and `collectCanisters` (`src/core/nitro.ts`); `tanksView` and `rewardFillTick` (`src/ui/nitro-tanks.ts`, which today knows only the radar's nitro); `scoreboard-dom.ts`, `scoreboard-layout.ts`, `nitroAria` (`src/ui/format.ts`); `raceMix` and `raceEvents` (`src/audio/race-mix.ts`); `trackTick` and `Tracking` (`src/core/achievements.ts`, whose comment says "twenty", and the two tests pinning 20); `isAwayState`, `awayRace`; `stage.carRect`, `stage.roadAheadBands()`, the photo's box after spec 038.
- Quick addresses for the build to pin with the real rule (found by the study with no key held, gap at 0.5 m or less and no crash with that vehicle): day 1 seed 15, a truck at tick 1914 (right); day 1 seed 48, a truck at 1037 (left); day 1 seed 21, a van at 462 (left); `?day=2` seed 9, a van at 11 713 (right); `?day=2` seed 31, a van in a lane change at 13 506 (left); `?day=2` seed 5, a car at 12 612 (0.46 m, just under the limit).
- Risk: normal; labels `ui` and `core`; one slice.

## Later

- Reading a hidden page's state from before the release (a missing part taken as 0 marks).
- Keeping the word clear of "Radar: OK", "You got away!", an achievement's notice and the first race's tips.
- Two close passes on one tick on both sides showing two words.
- A sound of its own for a close pass (the owner chose the wind only).
- Close passes shown on ghosts or in the online standings.
- Retuning the two constants after play.
