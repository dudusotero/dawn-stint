# Tasks: Police pursuit and speed traps

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: requested by the spec (SC-001 to SC-003 and SC-006's unit part are unit tests; one test per acceptance scenario, constitution VI).

**Slices** (research R11): slice 1 is Phases 1 to 3 and the slice-1 tasks of Phase 5; slice 2 is Phase 4 and the rest of Phase 5. Both are Risk: high. Tasks marked **[risk]** touch the core's determinism, collisions or the overtakes left, the race's end (results and the saved best) or online play.

## Phase 1: Setup

- [x] T001 (done as lamp colours, research R12: the palette is full) Add the palette colours `policeRed`, `policeBlue`, `lightBarDark` and `signRed` (data-model.md Presentation `palette.*`) with their palette test entries in src/assets/palette.ts and tests/assets/palette.test.ts
- [x] T002 [P] Add the manifest keys `sound.siren` and `sound.fine` with `url: null` (plan D16) in src/assets/manifest.ts
- [x] T003 [P] Add the strings `busted` ("Busted!" / "Preso!"), `bustedNotice`, `bustedRow`, `bustedMark`, `speeding` ("+10 Speeding" / "+10 Excesso de velocidade") and `radarSign` ("Radar 120" in both) in src/ui/text.ts

## Phase 2: Foundational (blocking)

- [x] T004 [risk] Create src/core/police.ts with `CAR_MODEL_COUNT`, `POLICE_CAR_INDEX`, `carModelIndex` and `isPolice` (data-model.md Core `carModelIndex(id)`, `isPolice(vehicle)`; research R1), `PURSUIT_TICKS` and the `Pursuit` and `PoliceState` types (data-model.md `Pursuit.vehicleId`, `Pursuit.start`, `Pursuit.end`, `PoliceState.pursuit`, `PoliceState.fines`, `PoliceState.lastFine`, and the `Fine` type with `Fine.tick`, `Fine.roadDay`, `Fine.added`), and `speedShown` (data-model.md `speedShown(speed)`)
- [x] T005 [P] Make `modelIndex` call the core's `carModelIndex` for cars in src/render/vehicle-fit.ts, and `speedKmh` call `speedShown` in src/ui/format.ts
- [x] T006 [risk] Add `RaceResult.reason` and the `reason` parameter of `resultNow` (data-model.md `RaceResult.reason`) in src/core/days.ts; pass `'sunrise'` at the sunrise in src/core/race.ts and keep the give-up's call (spec 017) as `'sunrise'` in src/main.ts
- [x] T007 [risk] Add `RaceState.police` (data-model.md `RaceState.police`), initial in `createRace`, carried by `stepRace`, in src/core/race.ts; update hand-made race states in tests (tests/core/*.test.ts, tests/net/*.test.ts) to the new field
- [x] T008 [risk] Accept `police` in the away state's exact check and keep `AWAY_LIMIT` large enough (data-model.md Online "away state"; plan D13) in src/net/protocol.ts, with a test in tests/net/protocol.test.ts

## Phase 3: User Story 1 - The pursuit, and getting busted (P1, slice 1)

**Goal**: a crash with a police car starts a 15 s pursuit with lights, pursuer and siren; a crash during it busts the player, offline and online.
**Independent test**: quickstart.md steps 1 to 4 and 7.

- [x] T009 [US1] [risk] Implement the bust and the pursuit in `stepRace` in the order of research R2 (data-model.md "Transitions of one tick" steps 1 and 2; `Pursuit.start`, `Pursuit.end`) in src/core/race.ts
- [x] T010 [P] [US1] Unit test that the manifest's `vehicle.car` list has `CAR_MODEL_COUNT` models with `police` at `POLICE_CAR_INDEX`, and SC-001's agreement of the drawn model and `isPolice` for every vehicle of seeds 1 to 20 over days 1 to 5, in tests/core/police.test.ts
- [x] T011 [US1] Unit tests SC-001 and US1 scenarios 1 to 4 (seed 55: pursuit at 445, clean end at 1345, race running; seed 26: busted at 1004 with days 0, its distance and overtakes, `reason` `busted`; seed 35: 7640 to 8540; a scripted drive scraping the barrier and on the shoulder through a pursuit is not busted; a busting crash on a sunrise tick leaves that day uncounted; the traffic of seeds 1 to 20 is the same tick for tick with and without pursuits; spec 011's fingerprints unchanged) in tests/core/pursuit.test.ts
- [x] T012 [P] [US1] Light bar lamp places and colours (research R5; data-model.md Presentation `FLASH_TICKS`) in src/render/lamps.ts, with tests in tests/render/police-lamps.test.ts
- [x] T013 [US1] `lightBar()` adding the two bar lamps to the instanced mesh and the lit half's glow to the signals' glow `Points` in src/render/lamp-meshes.ts
- [x] T014 [US1] Reserve two police clones, draw the pursuer (data-model.md Presentation `PURSUER_GAP`, `DROP_BACK_TICKS`; research R6), flash the hit car's bar while `start ≤ tick < end`, and carry `lightBar` in `DrawnVehicle` in src/render/vehicles.ts
- [x] T015 [US1] Raise the lamp capacity (research R5), pass the pursuit to the vehicles, hide the pursuer with `setCarShown(false)`, report the drawn police (pursuer rect and gap, flashing ids) in src/render/stage.ts
- [x] T016 [P] [US1] Render the siren loop (research R8; data-model.md Presentation `SIREN_RATE`) in src/audio/siren.ts
- [x] T017 [US1] `sirenLevel` and `SIREN_LEVEL` (data-model.md Presentation `sirenLevel(state)`, `SIREN_LEVEL`) in src/audio/race-mix.ts; the siren's looping source and gain, stopped by `raceHold`, `raceWatch` and at the end, in src/audio/race-audio.ts
- [x] T018 [US1] Unit tests SC-003 for the siren (740 Hz and 990 Hz ±5 in their halves, 3rd and 5th harmonics, no step at the loop point larger than inside, loudness at least the engine's alone at top speed, setting `SIREN_LEVEL`; levels on seed 55 from 445 to 1345 and 0 by 1465; 0 muted, paused, ended and watching; the busting crash's tick plays the crash cue once) in tests/audio/siren.test.ts; update the loop counts of specs 012, 016 and 019's audio tests (one more loop)
- [x] T019 [US1] Show the "Busted!" heading for `result.reason === 'busted'` (plan D14) in src/ui/result-dom.ts and src/main.ts; the result is saved as the best through the existing path (SC-001's saving is checked by SC-004's Web QA on the title's best line)
- [x] T020 [US1] [risk] Online: `EndKind` `busted`, `daysOf`, `outOf`, `ownMove` and `onlineEarned` (research R9; data-model.md Online `EndKind`, `daysOf(end)`, `onlineEarned`) in src/net/standings.ts; the `e` message's kind 2 and the table's kind text (data-model.md Online `e message`, `table message`) in src/net/protocol.ts; busted ends handled as out ends in src/net/room.ts (the relay `worker/room-object.ts` uses it unchanged)
- [x] T021 [US1] Online texts: the notice "Busted on day {n}", the row "Busted · day {n}" and the standings' mark (research R9) in src/ui/format.ts and src/ui/standings-dom.ts
- [x] T022 [US1] [risk] Unit tests SC-006's unit part (the busted kind in the `e` message's parse and the table's, the days counted for a mid-day and a sunrise-tick bust, the winner when a bust leaves one player racing, no `onlineFinish` for a bust, a proxy's busted report overturned by the player's own page) in tests/net/standings.test.ts, tests/net/protocol.test.ts and tests/net/room.test.ts
- [x] T023 [US1] Snapshot fields of contracts/debug-api.md for the pursuit (`race.police.pursuit`, `race.result.reason`, `police.pursuer`, `police.flashing`, `drawnVehicles[].lightBar`, `audio.race.siren`, the online `endKind`, `status` and `mark`) in src/debug/api.ts and src/main.ts

## Phase 4: User Story 2 - Speed traps from day 2 (P2, slice 2)

**Goal**: one trap per road day from day 2 with its sign; a passing shown above 120 km/h adds 10 overtakes left.
**Independent test**: quickstart.md steps 5 and 6.

- [x] T024 [US2] [risk] `trapHash`, `trapPlace`, `trapsBetween` and `trapVehicle` (research R3, R4; data-model.md Core `trapHash(seed, N)`, `trapPlace(seed, N)`, `Trap.roadDay`, `Trap.place`, `Trap.signPlace`, `Trap.limit`, `TRAP_FIRST_DAY`, `trapVehicle(seed, N)`, `TRAP_ID`, `TRAP_OFFSET`, `TRAP_WINDOW`, `SIGN_BEFORE`), and `isPolice` true for trap ids, in src/core/police.ts
- [x] T025 [US2] [risk] Pass the trap cars within `CONTACT_WINDOW` to `resolveContact` only, and apply the fine (data-model.md "Transitions of one tick" step 4; `Fine.tick`, `Fine.roadDay`, `Fine.added`, `PoliceState.fines`, `PoliceState.lastFine`, `SPEED_LIMIT_SHOWN`, `FINE`) in src/core/race.ts
- [x] T026 [US2] Unit tests SC-002 and US2 scenarios 1, 3, 4 and 5 (seeds 1 to 100 × road days 1 to 20: none on road day 1, exactly one after, 600 to 4 200 m in, sign 300 m before, the same for two drives; 120 shown fines nothing, 121 adds 10; never above the target; a met day never fined; each trap at most once; passing the trap car never changes the overtake count; touching it starts a pursuit; no traffic vehicle of seeds 1 to 20 ever overlaps a trap car) in tests/core/traps.test.ts
- [x] T027 [P] [US2] Leave room for the sign in `landscapeBetween` (research R7) in src/core/scenery.ts, with `overlaps` 0 tested in tests/core/scenery.test.ts
- [x] T028 [US2] Draw the trap car with the second reserved police clone, headlights on and its bar dark, in src/render/vehicles.ts and src/render/stage.ts
- [x] T029 [US2] The sign's board as one more `road-sign-empty` instance (research R7) in src/render/landscape.ts, and its projected face for the label in src/render/stage.ts
- [x] T030 [P] [US2] The sign's DOM label (research R7: at least 12 CSS px, `signRed` plate, opacity `1 − 0.5 × fog`) in src/ui/trap-sign-dom.ts and src/style.css
- [x] T031 [P] [US2] The fine notice's layout (plan D9; data-model.md Presentation `FINE_NOTICE_TICKS`) in src/ui/fine-layout.ts, with tests at 1280 × 720, 390 × 844 and 844 × 390 in both languages clear of the car's sweep, the touch controls, the pause button and the award notice, in tests/ui/fine-layout.test.ts
- [x] T032 [US2] The fine notice's DOM in src/ui/fine-dom.ts and src/style.css, driven by the drawn race tick in src/main.ts
- [x] T033 [US2] The fine cue in src/audio/synth.ts, `raceEvents.fine` in src/audio/race-mix.ts, its playing in src/audio/race-audio.ts, and a test that each fine plays it once in tests/audio/siren.test.ts
- [x] T034 [US2] Snapshot fields of contracts/debug-api.md for the traps (`race.police.nextTrap`, `fines`, `lastFine`, `police.trapCar`, `police.sign`, `fineNotice`, `audio.race.events.fine`, `played.fine`) in src/debug/api.ts and src/main.ts

## Phase 5: Polish

- [x] T035 Slice 1: update docs/game-design.md as FR-008 says for the pursuit (FR-004, section 2, User Story 1 scenario 4, section 9, FR-088, User Story 10 scenario 12, section 8's pursuit line)
- [x] T036 Slice 2: add section 8's speed trap line in docs/game-design.md
- [x] T037 [P] Describe the police in CLAUDE.md (architecture and debug) and the README's roadmap, in each slice for its part
- [x] T038 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, all green, in each slice

## Dependencies

T001 to T003 first. T004 → T005, T006 → T007 → T008. Slice 1: T009 (after T007) → T010, T011; T012 → T013 → T014 → T015; T016 → T017 → T018; T019 after T006; T020 → T021 → T022 (after T006); T023 last. Slice 2 (after slice 1): T024 → T025 → T026; T027 → T029 → T030; T028 after T015; T031 → T032; T033; T034 last. T035, T037, T038 close slice 1; T036 to T038 close slice 2.

## Parallel examples

Slice 1: T010 with T012 and T016 (different files); T020 alongside the render tasks. Slice 2: T027, T030 and T031 together.

## Implementation strategy

Two slices (research R10, R11), each playable alone: slice 1 (User Story 1, about 950 lines) first, as the MVP, checked against SC-001, SC-003, SC-004 and SC-006; then slice 2 (User Story 2, about 500 lines) against SC-002 and SC-005. Each slice's PR carries its own part of the design document.
