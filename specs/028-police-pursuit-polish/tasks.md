# Tasks: Police pursuit polish

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: requested by the spec (SC-001 to SC-003 and SC-006's unit part are unit tests; one test per acceptance scenario, constitution VI).

**Slice** (research R12): one slice, `Risk: high`, about 1 400 lines outside tests and docs. If the build runs clearly past 1 500 lines, split at the spec's line: slice 1 = Phases 1 to 3 and the slice-1 tasks of Phase 5, slice 2 = Phase 4 and the rest. Tasks marked **[risk]** touch the core's collisions or overtake count, the away state, the saved best or the online end.

## Phase 1: Setup

- [x] T001 [P] Add the string `gotAway` ("You got away!" / "Escapou!", data-model.md UI `text.gotAway`) in src/ui/text.ts
- [x] T002 [P] Update the nine tests of research R10 to the new outcomes (seed 26 no longer busted at 1004 and earning `cleanGetaway` at 1828; the siren's busting cue and the own bust on seed 121 at 1438; the four squeezed/straddling contact tests) and make `overlapsAny` skip `state.police.outOfRace` in tests/core/race-helpers.ts, tests/core/pursuit.test.ts, tests/core/achievements-more.test.ts, tests/audio/siren.test.ts, tests/net/standings.test.ts, tests/net/ghost.test.ts, tests/core/contact.test.ts (they fail until T003 to T005)

## Phase 2: Foundational (blocking)

- [x] T003 [risk] Add `outOfRace` to `PoliceState` and `createPoliceState`, `MAX_OUT_OF_RACE`, `isOutOfRace`, and append the hit id in `afterCrash` when it starts a pursuit (data-model.md Core `PoliceState.outOfRace`, `MAX_OUT_OF_RACE`, `afterCrash`, `isOutOfRace`) in src/core/police.ts
- [x] T004 [risk] Filter the contact's `before`/`now` lists (traffic and trap cars) by the list before the tick and the count's `near` by the list after `afterCrash` (data-model.md "Transitions of one tick"; research R1) in src/core/race.ts
- [x] T005 [risk] Accept `outOfRace` in `isPoliceState` (at most `MAX_OUT_OF_RACE` distinct integers, the pursuit's `vehicleId` last when a pursuit is set; research R2) in src/net/protocol.ts; confirm `awayRace` carries it in src/net/ghost.ts
- [x] T006 [risk] Unit tests SC-001 and User Story 1 scenario 3: seed 26 (hit 928, no crash at 1004, clean at 1828 with `cleanGetaway`), seed 5 (no crash at 1365, busted at 1579), seed 55 (clean at 1345 and 2446), seed 35 (clean at 8540), seed 42 from `?day=2` (busted at 11 050, overtakes 0); the hit id never in a contact from the hit + 1 nor in `overtakes.sides` from the hit tick; the traffic of seeds 1 to 20 over days 1 to 5 tick for tick against `trafficBetween` alone; spec 011's fingerprints and spec 027's seeds unchanged (existing tests pass); an away state with ids round-trips through `parse`/`awayRace`, one with 257 is refused, in tests/core/out-of-race.test.ts and tests/net/protocol.test.ts

**Checkpoint**: `pnpm test` green; the rule is done and no drawing changed yet.

## Phase 3: User Story 1 - The car you hit gives chase (P1)

**Goal**: one police car, from its place at the hit to its place behind the player, a chase with a lag and a lean, a getaway with a notice.
**Independent test**: quickstart.md Web QA steps 1 to 5.

- [x] T007 [US1] Create the pure pursuer stepper `startPursuer`/`stepPursuer` with the hit kinds, the start by kind, the braking case, the chase gap and lag, the lean, the getaway and the per-tick clamps and footprint guard (data-model.md `PursuerState.id`, `PursuerState.kind`, `PursuerState.stage`, `PursuerState.place`, `PursuerState.offset`, `PursuerState.speed`, `PursuerState.lean`, `PursuerState.lateralAccel`, `PursuerState.laggedOffset`, `PursuerState.settleTick`, `PursuerState.passedTick`, `PursuerState.previous` and its constants; research R3 to R6) in src/render/pursuer.ts
- [x] T008 [US1] Unit tests SC-002 and User Story 1 scenarios 1, 2 and 5: replay every hit of the spec's table with no key (driving the real `stepRace`), from the hit − 1 to the end + 120 (to the bust for busted rows): FR-002's per-tick limits, no footprint overlap after the hit, settled 7 to 9 m behind and within 0.5 m of the lagged offset by the hit + 150 (trap + 180), the chase's span ≥ 0.5 m over every 300 ticks, out of the drawn stretch (−26 m) within 120 ticks of a clean end; scenario 4 as a scripted 3.5 m lane change (within 0.3 m between 0.3 s and 1.5 s, lean ≤ 3°); the brake held from seed 21's hit (research R5: no reversing, no overlap, settled within 150 ticks of the pass) in tests/render/pursuer.test.ts
- [x] T009 [US1] Step the pursuer in the loop's `tick()` beside `stepLively` (start on the hit tick from `vehicleAt`/`trapVehicle`, reset with the drive, nothing while watched) and carry its previous and current values in the pose in src/loop.ts
- [x] T010 [US1] Replace `pursuerGap` by the stepper's state: flashing for the pursuer's own id while `start ≤ tick < end` (and in stage `arrest`), dark from the clean end; keep `pursuerOffset` as the narrow-screen easing the stepper calls, in src/render/police-look.ts and tests/render/police-look.test.ts (or the existing police-look tests)
- [x] T011 [US1] Skip the ids of the own race's `outOfRace` in the drawn traffic and `drawnVehicles`, draw the pursuer from the interpolated pose with its lean and the 30-tick shake (`shake.ts`), hide the trap car once it is the pursuer, in src/render/vehicles.ts
- [x] T012 [US1] Pass `outOfRace` (gated by `carShown`) and the pursuer pose to the vehicles, report the pursuer's id, stage, place, offset, speed, lean, gap and rect and the flashing ids (contract `police.pursuer`, `police.flashing`) in src/render/stage.ts
- [x] T013 [P] [US1] `sirenShare`'s 60-tick fade-in (data-model.md Audio `sirenShare`) in src/audio/race-mix.ts, with the share 1/60 at the hit and 1 from the hit + 59 in tests/audio/siren.test.ts
- [x] T014 [US1] The getaway notice in the fine notice's slot: 180 race ticks from a clean end, the newer of it and a fine, not while watching (data-model.md UI getaway notice; research R9) in src/ui/fine-dom.ts and src/main.ts; layout test at 1280 × 720, 390 × 844 and 844 × 390 in both languages clear of the sweep, touch controls, pause button and award notice in tests/ui/getaway-layout.test.ts
- [x] T015 [US1] Snapshot: `race.police.outOfRace`, `race.traffic.vehicles` without those ids, `police.pursuer`'s new fields, `getaway` (contracts/debug-api.md) in src/main.ts and src/debug/api.ts

**Checkpoint**: quickstart Web QA steps 1, 3, 4 (to the hit + 230) and 5 pass.

## Phase 4: User Story 2 - The arrest scene (P2)

**Goal**: a bust plays 3 s of the car rolling to the shoulder and the police car stopping behind it, then the result; skippable; online after the scene.
**Independent test**: quickstart.md Web QA steps 2, 4 (the bust), 6, 7 and 8.

- [x] T016 [US2] Create the pure arrest scene `startArrest`/`stepArrest` with the car's closed forms, the pursuer in stage `arrest`, the forward-only aim, the caption's opacity, the scene's audio shares (data-model.md `ArrestState.bustTick`, `ArrestState.k`, `ArrestState.skipped`, `ArrestState.over`, `ArrestState.from`, `ArrestState.side`, `ArrestState.pursuer`, `ArrestState.aim` and its constants; research R7) in src/render/arrest.ts
- [x] T017 [US2] Unit tests SC-003 and User Story 2 scenario 1: on seed 121 from the bust at 1438, 180 scene ticks and none while frozen; the race state equal to the bust tick's at every scene tick; the car stopped at |offset| 6.5 by 120; the pursuer 6 to 8 m behind and stopped from 120 within FR-002's limits; caption opacity 0 before 60, 1 from 90; the aim forward only and ≤ 1.0 m per tick; seed 76's bust during its start (3082) continuous from the start into the scene, in tests/render/arrest.test.ts
- [x] T018 [US2] Advance the scene in the loop: one `k` per tick after an offline busting tick (frozen by `pause()` and a hidden page, advanced by `step(n)`), `k = roomTick − bustTick` online; the pose's car from the scene and the pose's `tick` at `bustTick + k` for the traffic, sky and weather, in src/loop.ts and src/render/stage.ts (camera aim)
- [x] T019 [US2] The scene's audio: the siren from its share at the bust to 0 by scene tick 90, the engine, wind and tyres to 0 by 120, the ambience on (data-model.md Audio `sirenShare`) in src/audio/race-mix.ts and src/audio/race-audio.ts, tested in tests/audio/siren.test.ts (levels at scene ticks 0, 90, 120)
- [x] T020 [P] [US2] Caption layout and DOM: "Busted!" / "Preso!" ≥ 32 px over the road ahead of the car, in the safe area, below the horizon line, clear of both cars' rects, at 1280 × 720, 390 × 844 and 844 × 390 in both languages (data-model.md UI caption) in src/ui/arrest-layout.ts, src/ui/arrest-dom.ts, src/style.css, with tests in tests/ui/arrest-layout.test.ts
- [x] T021 [US2] [risk] Offline flow: `checkRaceEnd` saves the best at once (once), then for a bust starts the scene instead of the result; at scene tick 180 or a skip, `raceEnded`, `showResult()` and the 300 ms fade over the last picture; `?race=1` keeps the last picture; a race ended by a sunrise (reason `sunrise`, also during a pursuit) opens the result as today with no scene, the pursuer left drawn as the stepper last placed it (spec Edge Cases); the skip (fresh key not held at the bust, or any pointer press, stopped there; the tap guard after a pointer skip; held keys ignored), Esc and P skip instead of pausing, in src/main.ts and src/style.css
- [x] T022 [US2] Unit test User Story 2 scenario 2 and SC-003's skip: a skip at scene ticks 0, 30 and 179 gives the same result content and best as no skip, the best saved once before scene tick 1, nothing earned during the scene (the pure parts of the flow, extracted as needed into src/ui/arrest-flow.ts) in tests/ui/arrest-flow.test.ts
- [x] T023 [US2] [risk] Online flow: the bust's end reported on its tick as today; `onOwnEnd` for the own `busted` end waits for the scene (or its skip), then the 4 s notice and the watching view, or the standings when the race is over; a hidden page shown after the scene goes straight on; the race menu not opened during the scene; a room `start` during the scene ends it and `setUpOnlineRace` runs as today (research R8) in src/main.ts
- [x] T024 [US2] Unit test User Story 2 scenario 3 / SC-006's unit part: the end message on the busting tick, the watching only after the scene, in tests/net/standings.test.ts (or tests/ui/arrest-flow.test.ts)
- [x] T025 [US2] Snapshot `police.scene` (tick, bustTick, skipped, over, car, aim, caption) per contracts/debug-api.md in src/main.ts and src/debug/api.ts

## Phase 5: Polish and cross-cutting

Build part 1 (2026-12-23) did T001 to T025 and ran `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` (all pass); left for part 2: T026, T027, the Web QA runs of T028 and T029. Build part 2 (2026-12-23) did T026 to T028: the design document, CLAUDE.md and the plan text; two fixes from the self-review of part 1 (the pursuer settles only within 4 m/s of the car's speed, `SETTLE_SPEED`; the pointer that skipped the scene is cleared at its own release or cancel), each with a test; quickstart's Web QA steps 1 to 7 on `pnpm preview` and step 8 on `pnpm preview:online`, all passing. T029 (the PR) is left to the Coordinator.

- [x] T026 [P] Update docs/game-design.md: User Story 10's introduction (line 192: the copies identical except the police car that chases a player), scenario 12 (line 209: the busted player watches after a short arrest scene), section 8's "Police pursuit" row (the hit car gives chase; a bust plays a 3 s arrest scene) and FR-081 (as constitution 1.3.1: a player's own race may take the police car that chases them out of their contacts and overtake count while every other player keeps it) (FR-008, plan D17)
- [x] T027 [P] Update CLAUDE.md's architecture and debug lines for `outOfRace`, `pursuer.ts`, `arrest.ts`, the getaway notice and spec 028's contract and seeds (seed 121 for a bust, seed 26 now a clean getaway), and README.md if it describes the pursuit
- [x] T028 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; then quickstart.md's Web QA steps 1 to 7 on `pnpm preview` and step 8 on `pnpm preview:online` once each
- [ ] T029 The PR description says the owner wants to play this version before approving the release and repeats quickstart.md's "Play it on the PR preview" table, so the release's approval request carries it (FR-008)

## Dependencies

- Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5. T002's tests turn green with T003 to T005.
- US2 depends on US1's stepper (T007, T009): the scene steps the same pursuer.
- Within US1: T007 → T008, T009 → T010 → T011 → T012; T013 and T014 are independent of the stepper.
- Within US2: T016 → T017, T018 → T021 → T022, T023 → T024.

## Parallel examples

- Phase 1: T001 and T002.
- US1: T013 (audio) and T014 (notice) beside T007 (stepper).
- US2: T020 (caption) beside T016 (scene); T019 after T016.
- Phase 5: T026 and T027.

## Implementation strategy

MVP is Phases 1 to 3: the rule and the chase, playable alone (a bust then opens the result at once, as today). Phase 4 adds the scene. Commit per phase; run the replays of T008 and T017 before any Web QA.
