# Tasks: A first race that teaches itself

**Input**: Design documents from `specs/049-first-race-teaches/` (plan.md, research.md, data-model.md, contracts/debug-api.md, contracts/relay-protocol.md, quickstart.md), and the owner-side correction on issue #210 (comment 8245156892), which this file follows where the merged spec differs (plan, "Spec statements this plan overrides").

**Tests**: the spec asks for them (SC-001 to SC-003 and SC-005, unit; SC-004, by-hand balance; SC-006, Web QA); one test per acceptance scenario (constitution VI). Write each story's tests first and see them fail.

**Slice**: one slice (plan: about 1 435 changed lines outside tests and docs), risk high. The relay's code changes with the shared `src/net/` modules and ships only in the owner-approved release (plan, "Save data and the relay").

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Re-read the owner-side correction on issue #210 (comment 8245156892 and the updated issue text) and check whether the spec amendment PR for it has merged; if it has, read `specs/049-first-race-teaches/spec.md` as amended and note any difference from plan.md's override table in the build PR; if it has not, build from plan.md's table (the nitro tip after 5 overtakes with "Nitro on a clear road", the brake tip first, the quick tip gone after 480 ticks, the size classes). No spec edit in the build branch.

## Phase 2: Foundational (blocks every story)

- [x] T002 Create `src/core/count.ts` (research R1; data-model.md `Count.COUNT_TICKS`, `Count.ROLL_SPEED`, `Count.inCount`): `COUNT_TICKS` 180, `ROLL_SPEED` 30, `inCount(day, tick)` (`day !== null && tick <= COUNT_TICKS`), with doc comments naming spec 049 FR-001.
- [x] T003 In `src/core/car.ts` add the optional argument `roadCap = TOP_SPEED` to `stepCar` and use it in `speedCap` for the road without a boost (the shoulder, the barrier and the nitro keep their own caps); `ACCELERATION`, `BRAKE_DECELERATION` and the ease above the cap unchanged.
- [x] T004 In `src/core/race.ts` (research R1, R4): `createRace` sets `car.speed = ROLL_SPEED` when the start day is 1 and `target !== false` (the title drive and a `?day` start unchanged); `stepBody` computes `counting = inCount(state.day, tick)`, passes `roadCap = ROLL_SPEED` to `stepCar` on a counting tick and drops `effective.nitro` before `pressNitro` on a counting tick; `stepRace` passes `counting` to `stepIdle`. Check that `src/core/achievements.ts` (`fullSend`, `pureEngine`, `turboGetaway`) reads nitros from `nitro.start` in the states, not from `lastCommand.nitro`, so a press dropped during the count earns and spoils nothing; T005 covers it. In `src/core/idle.ts` add the `counting` argument to `stepIdle` (data-model.md `Idle state`: the count stays 0, `ever` and the mark follow the command).
- [x] T005 [P] Write `tests/core/count.test.ts` (SC-001; US1 scenarios 1, 2, 3): speed 30 m/s on ticks 0 to 180 with no key, above 30 from tick 181, `speedShown` 200 first at tick 247; the brake held on ticks 1 to 60 slows the car and it never exceeds 30 before tick 181; a nitro press on tick 1, 90 and 180 keeps `nitro.count` 1 and `nitro.start` null, a press on tick 181 starts one; `trackRace`/`trackTick` over a press on tick 90 report no nitro used (`pureOpen` still open); no contact on ticks 1 to 180 on seeds 1 to 100 with no key and with the brake held from tick 1; `createRace(seed, { startDay: 2, path })` and `createRace(seed, { traffic: false, target: false })` give the same states over 300 ticks as before the change (speed, distance; compare with a copy of the old expectations); `tests/core/fixtures/day-one-main.json` still matches.
- [x] T006 [P] Extend `tests/core/idle.test.ts` (SC-003's idle part; US2 scenario 2): an online race (`idle: true`) with no command has `idle.count` 0 on ticks 1 to 180 and 1 on tick 181; seed 1 with no command ends `stopped` at tick 1 980; a command on tick 100 sets `ever` and moves the mark while the count stays 0.
- [x] T007 Run `pnpm test` and re-pin every day-1 address that moves with the rolling start (research R17): `tests/core/day-one-unchanged.test.ts` (seed 3's first crash), the police, pursuit, getaway, achievements (`beforeSunset`, `cleanGetaway`, `emergencyConvoy`), close-pass, carry-over and race-of-the-day tests, each re-measured on this build (search a new seed with the existing helpers, such as `tests/core/trap-seeds.ts`, where the old seed no longer shows the case); `?day` addresses keep their ticks. Keep a list of old → new addresses for the agent guide (T036).

**Checkpoint**: every race that starts at tick 0 rolls under the count; the suite is green.

## Phase 3: User Story 1 - A first race that explains itself (P1) 🎯 MVP

**Goal**: the count and the goal on screen, the race ticking from Play's press, and the steer, brake and nitro tips.

**Independent test**: `tests/ui/{count,tips,start-layout,handover,pause}.test.ts`; quickstart Web QA runs 1 and 2.

- [x] T008 [P] [US1] Write `tests/ui/count.test.ts` (US1 scenario 1, FR-002): `countLook` gives `3` on ticks 0 to 59, `2` on 60 to 119, `1` on 120 to 179, `go` on 180 to 239, null from 240, opacity ramps over the first and last 9 ticks of each second and is 1 with `reduced`; `goalLook` is `shown` on 0 to 179, `shrinking` with share 0 at 180 and 29/30 at 209, `gone` from 210 (from 180 with `reduced`); the goal's text "Day 1: overtake 40" / "Dia 1: ultrapasse 40" from the day and the target.
- [x] T009 [US1] Create `src/ui/count.ts` (research R8; data-model.md `Count look.CountLook.mark`, `CountLook.opacity`, `CountLook.ticksLeft`, `GoalLook.phase`, `GoalLook.share`, `GoalLook.text`) and add the strings to `src/ui/text.ts` in English and Portuguese: `countGo` "Go!" / "Já!", `goal` "Day {d}: overtake {n}" / "Dia {d}: ultrapasse {n}".
- [x] T010 [P] [US1] Write `tests/ui/start-layout.test.ts` (SC-005; research R9, R10): for the nine sizes of `tests/ui/fixtures/online-lines-screens.json` (horizon, road bands, sweep, boards, safe area), touch off and on with the brake on each side, both languages (text widths from a per-font width table as spec 047's layout tests do), with the sun's and moon's discs at tick 0 and at night, on the frames of the count (each mark, "Go!" at its widest), of the goal's shrink and of each tip in each form: every placed number, goal, tip and check inside the safe area, 4 px clear of each other, of the road bands, the sweep, the board, every touch button, the notice, the horizon line and the discs, and at least its size class's minimum (data-model.md `Size class`); at 800 × 280 the count and the goal are placed beside the road. If a size finds no place at the minimums, stop and escalate to the Coordinator with the numbers (no covering the road).
- [x] T011 [US1] Create `src/ui/start-layout.ts` (research R9, R10; data-model.md `Size class.computer`, `Size class.upright`, `Size class.sideways`): `sizeClass(viewport)`, the preferred and minimum sizes, `startLayout(area, sizes, show)` with the search order sky → beside the road → smaller → the steer tip waits; export `clearSpot` (and the `Rect`/`Box` helpers it needs) from `src/ui/online-layout.ts` or move them to a shared `src/ui/clear-spot.ts` imported by both.
- [x] T012 [US1] Create `src/ui/count-dom.ts` (research R8): the number element and the goal element, made once, `pointer-events: none`, `aria-live="polite"` on the goal; `set(look, goal, layout, numberRect)` writes text only when it changes and moves the goal toward the scoreboard's number box (from `scoreboard-dom.ts`'s view; add the number's rect to it if missing) by a CSS transform from `share`; `view()` for the snapshot. Move the `.online-countdown` look (Barlow Condensed 800 italic, `#ffd4a3`, `text-shadow: 0 4px 0 #1d2550`) to `.count-number` and `.count-goal` in `src/style.css`.
- [x] T013 [P] [US1] Write `tests/ui/handover.test.ts` and `tests/ui/pause.test.ts` changes (research R7): `transitionAt` has no `raceMayTick`; `mayPause` is true on a race on top from Play's press (no `mayTick` input), false online, with `?race=1` and on an ended race.
- [x] T014 [US1] In `src/ui/handover.ts` remove `raceMayTick`; in `src/ui/pause.ts` remove `mayTick`; in `src/main.ts` (research R7): `startHandover` no longer holds the loop; `raceShown()` is true for the race on top from Play's press; a pause during the handover ends it at once (title picture hidden, `stage.setFrame('race')`, `playAt` cleared) before the pause screen opens; the debug `step()` works during the handover; `updateRaceSound` starts the sounds on the first frame the race is shown (now Play's press) and drops the online `counting` exception; the count and the goal drawn each frame from the drawn tick (`pose.tick`) for a race that counts, never on the title drive, a `?day` start or while watching, laid out by `startLayout` with the avoid list built as for the online lines (`stage.roadAheadBands()`, `view.carSweep`, the scoreboard, the touch buttons, the notice, `stage.skyDiscsAt`).
- [x] T015 [P] [US1] Rewrite `tests/ui/tips.test.ts` (SC-003; US1 scenarios 4 to 8; research R11) with races driven by scripted commands on pinned seeds: steer from tick 0 until the car's centre is nearest another lane's centre, then a 30-tick check; nitro due only once steer is done, `overtakes.count` ≥ 5 and a nitro kept with none under way, done by a press that starts a nitro (and never shown if a nitro was started earlier in the page); brake on the first tick the closing test (a slower vehicle ahead overlapping the car across, bumper gap ÷ closing speed < 120 ticks) holds with the screen free or showing nitro (it steps back and returns after the brake's check), never over the steer tip or its check, done by the brake or a lane change, never again in the page; a crash hides the tip and control brings it back; a result clears the screen; a race created with a saved best shows none; a done tip never returns after Race again; each case for the keys form and the touch form (texts, keycaps, the control and its side from the brake setting).
- [x] T016 [US1] Rewrite `src/ui/tips.ts` (research R11; data-model.md `Tips.TipsState.done`, `TipsState.shown`, `TipsState.stepped`, `TipsState.quickTicks`, `TipsState.startLane`, `Tips.TipInputs.due`, `TipInputs.online`, `TipInputs.watching`, `TipInputs.quickSent`): `createTips`, `stepTips`, `tipOnScreen`, the constants `CHECK_TICKS` 30, `BRAKE_TIP_TICKS` 120, `NITRO_TIP_OVERTAKES` 5, `QUICK_TIP_TICKS` 480, `tipContent(id, form, language, brakeSide)` (text, keycaps, control, side). Strings in `src/ui/text.ts` in both languages: `tipSteer` "Steer" / "Virar", `tipSteerTouch` "Drag to steer" / "Arraste para virar", `tipBrake` "Brake" / "Frear", `tipBrakeTouch` "Hold to brake" / "Segure para frear", `tipNitro` "Nitro on a clear road" / "Nitro com a pista livre", `keySpace` "Space" / "Espaço"; remove `tipKeys`, `tipTouch`, `tipTarget`, `tipSideLeft`, `tipSideRight` and the old `tipAt`, `tipText`, `tipLayout`, `TIP_TICKS`.
- [x] T017 [US1] Rewrite `src/ui/tips-dom.ts` (research R12): one tip element made once with keycaps (`kbd`) or a small drawing of the control (joystick ring and knob on its side, the Nitro, Brake or speech bubble button reusing their classes at a reduced scale), the ✓ check, no pointer; touch mode turning on redraws the touch form on the next frame; no fade with Reduce effects; styles in `src/style.css`.
- [x] T018 [US1] In `src/main.ts`: keep a page-level `TipsState`, step it in `raceTick` for the player's own race (never a watched one) with `due = tipsDue` (no saved best at the race's creation, now also online), draw `tipOnScreen` with `tipsDom` placed by `startLayout` after the count and the goal; the tip stays clear of the achievement notice and is hidden while the notice shows where no place is clear of both (`hiddenBy: 'notice'`); in `awardPlace()` stop returning null for a tip and return null while the count or the goal shows (ticks 0 to 209) (research R13). Update `tests/ui/award.test.ts` or the main-side test that covers the notice's waiting if one exists.
- [x] T019 [US1] In `src/debug/api.ts` and `src/main.ts`'s snapshot: the `count` and `tips` blocks of contracts/debug-api.md; remove `tip` and `transition.raceMayTick`.

**Checkpoint**: a new player's first race shows the count, the goal and the three tips; pausing works from Play's press.

## Phase 4: User Story 2 - An invited player is taught too (P1)

**Goal**: the online race starts at the press under the same count; tips online; the quick messages tip.

**Independent test**: `tests/net/{room,protocol,session}.test.ts`, `tests/ui/tips.test.ts` (online cases); quickstart Web QA run 5.

- [x] T020 [P] [US2] Extend `tests/net/room.test.ts` (US2 scenario 1, FR-006; research R5, R6): `start` goes from `lobby` straight to `race` with `startAt` = now and `elapsedOf` 0 at the press; `earliestStop` refuses a proxy's `stopped` before tick 1 980 with no status, and with a status sent at tick 100 (idle 0) refuses before 1 980 (not 1 900); a status at tick 600 with idle 300 gives 2 100 as before; a host `?day=2` room keeps start tick + 1 800. Replace the countdown cases (`started.phase` `countdown`, "a race left to one player in the countdown") and `tests/net/open-rooms.test.ts`'s countdown step.
- [x] T021 [US2] In `src/net/room.ts` (data-model.md `Relay race.Phase`, `Relay race.countEnd`, `Relay race.earliestStop`): remove `COUNTDOWN_MS` and the `countdown` phase, `start` sets `phase: 'race'` and `startAt: now`, `advance` keeps only the back-to-lobby branch, add `countEnd(race)` and the two-branch `earliestStop`.
- [x] T022 [US2] In `src/net/protocol.ts` (contracts/relay-protocol.md): `PROTOCOL_VERSION` 49, the relay's `start` message without `in`, `roomFrom` accepting `lobby` and `race` only, `MIN_ELAPSED_MS` 0; in `worker/room-object.ts` send `start` without `in` and drop the countdown from the 1 s timer's condition; in `src/net/session.ts` start the race clock when `start` arrives (tick 0 there), remove `countdown()`; in `src/ui/online-dom.ts` remove the countdown element and its `setCountdown`, and its CSS; in `src/main.ts` remove `setCountdown` and `online.countdown` and the countdown that took pages off the standings (spec 014 FR-007: the race itself now does). Update `tests/net/protocol.test.ts` (a `start` with `in` is refused, a room view with phase `countdown` is refused, `hello` v 48 refused and 49 accepted) and `tests/net/session.test.ts`.
- [x] T023 [US2] Online tips (FR-003, FR-004; research R11): in `src/main.ts` stop clearing `tipsDue` for an online race (`main.ts:2298` today) and pass `online` and `watching`; record `quickSent` for the page whenever this page sends a quick message (lobby or race). In `src/ui/tips.ts` the quick tip: due online once steer and nitro are done, keycaps 1 and 8 with "Keys 1 to 8: quick messages" / "Teclas 1 a 8: mensagens rápidas", or the speech bubble button's look with "Quick messages" / "Mensagens rápidas" on touch (strings in `src/ui/text.ts`); done by a message or after `QUICK_TIP_TICKS` on screen (counted only while shown); the brake tip takes its place and it returns after.
- [x] T024 [P] [US2] Extend `tests/ui/tips.test.ts` (US2 scenarios 3 and 4): online with no best: steer, then nitro after 5 overtakes, then quick; quick goes at 480 ticks on screen and never returns; a message sent in the lobby means it never shows; the brake tip over the quick tip pauses its 480 ticks; a watching page shows none.

**Checkpoint**: two pages with empty storage start one rolling race at the press, each with the tips and the quick tip.

## Phase 5: User Story 3 - Gentler first days (P1)

**Goal**: the target table in the one place of the rule.

**Independent test**: `tests/core/days.test.ts`, `tests/core/race-start-day.test.ts`.

- [x] T025 [P] [US3] Extend `tests/core/days.test.ts` and `tests/core/race-start-day.test.ts` (SC-002; US3 scenarios 1 to 3): targets of days 1 to 8 are 40, 60, 80, 100, 120, 135, 150, 150; with 1 carried at each sunrise the overtakes left on days 2 to 8 are 59, 79, 99, 119, 134, 149, 149; `dayTarget(d, 1)` gives 1, 21, 41, 61, 81, 96, 111, 111; `createRace(seed, { startDay: 6, target: 100, path })` has day 6's target 100 and day 7's 115.
- [x] T026 [US3] In `src/core/days.ts` (research R3; data-model.md `Target table`): `TARGETS`, `DAY_ONE_TARGET` 40, `dayTarget` from the table with the debug shift, remove `TARGET_STEP`; in `src/core/race.ts` `firstDay` shifts by `dayTarget(first) − DAY_ONE_TARGET`; `TARGET_STEP` is imported only by `race.ts` today, so nothing else changes for it; and update `tests/core/places-race.test.ts`'s day 3 target (16 → 21) and every test reading a `?day` race's target or `left`; then run `pnpm test` again and re-pin, as in T007, every day-1 address the new targets move (carry-over, `beforeSunset` with `?target`, radar rewards capped by the target), adding them to T007's list.

**Checkpoint**: every race (alone, Race again, the race of the day, online, the ghosts and the watched race) reads the same table.

## Phase 6: User Story 4 - Every race starts the same way (P2)

**Goal**: Race again and the race of the day start under the count; the ghost leaves the line with the car; format 2.

**Independent test**: `tests/save/daily-store.test.ts`, `tests/core/daily.test.ts`; quickstart Web QA runs 3 and 4.

- [x] T027 [P] [US4] Extend `tests/save/daily-store.test.ts` (US4 scenario 3, FR-007; research R14): a stored record of format 1 reads as none; `serializeDaily` writes `v: 2` and round-trips; a format 2 record of another date reads as none (unchanged rule).
- [x] T028 [US4] In `src/save/daily-store.ts` (data-model.md `Race of the day record`): write `v: 2`, accept only `v === 2`.
- [x] T029 [P] [US4] Write a test in `tests/save/ghost-track.test.ts` or `tests/core/daily.test.ts` (US4 scenario 2): a race of the day recorded with `ghost-track.ts` from tick 0 and replayed with `trackAt` gives the car's place within 10 cm on every tick of the count when the same commands are replayed; a test that Race again's race (a second `createRace` of the page) starts at 30 m/s with the count (US4 scenario 1).

**Checkpoint**: Race again and the race of the day start like every race; an old record is dropped once.

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T030 Write `tests/balance/start-balance.test.ts` (SC-004; research R16), skipped unless `START_BALANCE=1`: the keep driver with its lane rule pinned in the file, on seeds 1 to 40: the tick of 200 km/h shown, the first and third overtakes' medians and worst over the roads with no crash before them (naming the count of roads), the overtakes by tick 1 080; the standard driver (spec 033's with the smart nitro, from `tests/balance/nitro-balance.test.ts`) on seeds 1 to 12 or more: the days completed, against `main`'s 23. Run it and put the table in the build PR; if a threshold is missed, report the figure and escalate to the Coordinator instead of tuning.
- [x] T031 [P] Update `docs/game-design.md` (FR-036 in spirit, FR-085, User Story 1 scenario 1, User Story 4 scenarios 3 and 7, User Story 10's text and scenario 5, sections 8 and 9).
- [x] T032 [P] Update `README.md` (the start, the tips, the "75 − 22" example) and add the superseded-by notes to the earlier specs the spec's "Changes to earlier specs" names (002, 003, 007, 013, 014, 016, 019, 021, 033, 041, 043, 047).
- [x] T033 Update `CLAUDE.md`: the core paragraph (the car at the start, `count.ts`, `days.ts`'s table, the idle hold), the handover, pause and `step()` lines, the tips, the online start (no countdown, protocol 49), the debug section (`count`, `tips`, removed fields) and every day-1 address from T007's list.
- [x] T034 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; all green.
- [ ] T035 Web QA (SC-006, quickstart.md): empty storage, production build, real time, at 1280 × 720 by keyboard and 390 × 664 and 360 × 640 by touch (and 800 × 280, 740 × 280, 640 × 280 by eye): the first race, Esc during the handover, Race again, the race of the day against its ghost, and an online race joined by link over `pnpm preview:online`; screenshots and console output in the PR, with `Web QA: PASS` naming the head SHA.
- [ ] T036 Write the build PR description: the slice (1/1), the SC-004 table, the two owner-visible choices (format 1 dropped once; "cue" is the look only), the spec statements overridden by the owner-side correction (plan's table) and, for the release notes, that the relay changes and tabs opened before the release must be reloaded to play online.

## Dependencies & Execution Order

- Phase 1 → Phase 2 (T002 → T003 → T004; T005 and T006 in parallel after T004; T007 last) → Phases 3 to 6.
- US1 (Phase 3) and US3 (Phase 5) depend only on Phase 2. US2 (Phase 4) needs US1's tips (T016) and count drawing (T014) for its pages; its relay tasks (T020 to T022) can start after Phase 2. US4 (Phase 6) needs Phase 2 only.
- T026 changes the targets after T007's re-pin, so it re-pins the target-dependent addresses itself (its last step).
- Polish after every story; T033 needs T007's and T026's lists; T035 after T034.

## Parallel Examples

- After T004: T005, T006 (different test files).
- US1: T008, T010, T013, T015 (test files) in parallel; then T009 → T011 → T012 → T014; T016 → T017 → T018 → T019.
- US2: T020 and T024 in parallel; T021 → T022; T023 after T016.
- US3 and US4 tasks run in parallel with US1 once Phase 2 is done.

## Implementation Strategy

One slice, one PR: build Phase 2 and US1 first (the MVP a new player notices), then US3 (a small core change), US2 (the relay and the online tips), US4, and the polish. Commit per phase so the reviewer can follow; CI must stay green on the head.
