# Tasks: Controlled radar stretch and the radar's nitro

**Input**: design documents in `specs/036-radar-stretch/` (plan.md, spec.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: requested by SC-001 to SC-004 (seeded core tests, one per acceptance case), SC-006 (a by-hand balance test); the drawn scenarios are Web QA's.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Add `STRETCH_LENGTH` 100 and `TRAP_REWARD` 1, `TrapStretch`, `PoliceState.stretch` (null in `createPoliceState`) and `TrapPass.top`, `TrapPass.reward` in src/core/police.ts (`data-model.md`)

## Phase 2: Foundational (blocking prerequisites)

- [x] T002 Replace `fineTraps` with `passTraps(police, day, nitro, seed, from, to, speed, tick)` in src/core/police.ts per plan D2 (open, raise, close on the line tick; fine with `shown: top` on a day not met; reward with a free place on every day; record `lastPass` with `top` and `reward`; clear `stretch`)
- [x] T003 Call `passTraps` in `stepRace` at `fineTraps`' place with the nitro after the canister pickup, writing back police, day and nitro, in src/core/race.ts (plan D3)
- [x] T004 Accept `stretch` in `isPoliceState` and `top`, `reward` in `isTrapPass` with exact keys and ranges in src/net/protocol.ts (plan D6)

## Phase 3: User Story 1 - Hold the limit through the stretch, or pay at the line (P1) MVP

**Goal**: an over stretch fines once at the line with the stretch's top; braking late no longer saves the player; the row counts down the metres and stays red once over; the band marks the stretch's start.

**Independent test**: SC-001 cases 1 to 5, 8, 9 and the bust; quickstart's by-day and fog addresses.

- [x] T005 [P] [US1] Write tests/core/radar-stretch.test.ts: SC-001 (1) clean, (2) over only at the start with `lastFine.shown` the start's reading, (3) over only on the line tick, (4) braking from 200 km/h in the last 60 m, (5) a crash inside at 120 or less and the rear-end address (day 2 seed 1, brake script, line 17 382, shown 102, top 164, fined), (8) a met day, (9) over for more than 100 ticks fines +1 on the line tick, a bust inside records nothing, the quick addresses pinned (day 2 seed 9 fined at 15 130; day 3 seed 9 clean at 26 314, top 111; day 2 seed 17 over 13 797 and clean 13 980; day 3 seed 19 over 30 594; day 3 seed 23 clean 29 492, top 87), and SC-002's two identical runs through a fined and a rewarded stretch; day 1 keeps `stretch` null
- [x] T006 [US1] Update tests/core/traps.test.ts and tests/core/trap-seeds.ts for `passTraps` and the new `lastPass` keys; re-pin spec 031's "Radar: OK" address to day 3 seed 9
- [x] T007 [P] [US1] Give `radarWarning` the stretch and the metres (`toLine`, over while the stretch is over or the reading is above 120) in src/ui/radar.ts, `text.radarWarning` "Radar 120 · {n} m" in both languages in src/ui/text.ts, and fill it in `scoreboardTexts` from `race.police` in src/ui/format.ts; update tests/ui/radar.test.ts and tests/ui/format.test.ts
- [x] T008 [P] [US1] Make `okTicksLeft` read `pass.top` in src/ui/fine-layout.ts; update tests/ui/fine-layout.test.ts and tests/ui/getaway-layout.test.ts for the new pass keys
- [x] T009 [US1] Report the row's `metres` in src/ui/scoreboard-dom.ts's view and `ScoreboardSnapshot.radar.metres` in src/debug/api.ts; check that the row's changing length ("300 m" to "0 m") never moves the board (analyze finding C1: the review measured 131 px against the 153 px values line)
- [x] T010 [P] [US1] Create src/render/stretch-mark-mesh.ts: the band's geometry (12 alternating `player1` and `paper` blocks across `laneCount × laneWidth`, 1.2 m along, 0.02 m thick, top at 0.07 m) with `colouredPart` and `mergeParts` (plan D11)
- [x] T011 [US1] Draw the band in src/render/stage.ts with the trap material, placed in `placeTrap` at `trap.place − STRETCH_LENGTH` along the centre line and parked otherwise; report `police.stretchMark` (`shown`, `roadDay`, `place`, `ahead`, `rect`) in the stage's view and src/debug/api.ts
- [x] T012 [US1] Report `race.police.stretch` (`roadDay`, `start`, `top`, `over`, `toLine`) and `lastPass.top`, `lastPass.reward` in `policeRaceSnapshot` of src/main.ts and `PoliceRaceSnapshot` of src/debug/api.ts

## Phase 4: User Story 2 - A clean pass pays a nitro (P1)

**Goal**: a clean stretch adds 1 nitro with a free place on every day, seen filling and heard once.

**Independent test**: SC-001 cases 1, 5, 6, 7, 8; quickstart's clean and full-tank addresses.

- [x] T013 [P] [US2] Add to tests/core/radar-stretch.test.ts: (6) a nitro pressed early in the stretch is fined with no nitro, (7) start counts 0, 1, 2 give counts 1, 2, 2 and rewards 1, 1, 0, a canister on the line tick filling first, and a clean met day rewarding
- [x] T014 [P] [US2] Add `REWARD_FILL_TICKS` 30 and the `rewardTick` argument to `tanksView` in src/ui/nitro-tanks.ts (the tank at `count − 1` filling over 30 ticks, at once with Reduce effects), passed from `scoreboardTexts` in src/ui/format.ts; tests in tests/ui/nitro-tanks.test.ts
- [x] T015 [US2] Add the `radarNitro` event in `raceEvents` of src/audio/race-mix.ts and the cue kind `radarNitro` keyed to `sound.canister` (events and played counts) in src/audio/race-audio.ts and src/debug/api.ts; test in tests/audio/race-mix.test.ts

## Phase 5: User Story 3 - "Good deal" and "By the book" (P2)

**Goal**: three radar nitros in a race earn "Good deal"; "By the book" counts wholly clean stretches.

**Independent test**: SC-004.

- [x] T016 [US3] Add `goodDeal` after `sayCheese`, `RADAR_NITROS_NEEDED` 3, `Tracking.radarNitros`, and read the pass recorded on the tick for `byTheBook` (top ≤ 120), `sayCheese` (line reading > 250) and `goodDeal` in src/core/achievements.ts (plan D5); fix its header's count
- [x] T017 [P] [US3] Add the name and condition of `goodDeal` and the new `byTheBook` condition in both languages in src/ui/text.ts; update tests/ui/text.test.ts and any test listing nineteen achievements
- [x] T018 [US3] Write tests/core/achievements-radar.test.ts (US3-1 earned on the third rewarded line tick, US3-2 full tanks and canisters do not count, US3-3 an over stretch braked before the line does not count for `byTheBook`); update tests/core/achievements-more.test.ts (seed 16 from day 2 now fined at 19 042, `lastPass` with `top` and `reward`)
- [x] T019 [US3] Report `achievements.progress.radarNitros` in `progressSnapshot` of src/main.ts and src/debug/api.ts

## Phase 6: Polish and cross-cutting

- [x] T020 [P] Protocol tests in tests/net/protocol.test.ts: an away state with a stretch under way and a pass with top and reward accepted; an unknown key, a top above 280, a reward of 2, a stretch on road day 1 refused (SC-003)
- [x] T021 [P] Write the by-hand balance test tests/balance/trap-balance.test.ts (`TRAP_BALANCE=1`, plan D13) and run it for the PR's table (SC-006)
- [x] T022 [P] Update docs/game-design.md (trap row, FR-007's second source of nitro, FR-037's twenty achievements), README.md (trap paragraph, "nineteen" → "twenty" twice) and CLAUDE.md (trap lines, the seed 1 and seed 16 addresses, the snapshot fields, quick addresses)
- [x] T023 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` until green; check the day-one fingerprints are unchanged

## Dependencies

T001 → T002 → T003 → everything else. T004 after T001. US1 (T005 to T012) and US2 (T013 to T015) after T003; US3 (T016 to T019) after T003. T020 after T004. T022 and T023 last.

## Parallel opportunities

T005, T007, T008, T010 in parallel after T003; T013, T014 in parallel; T017, T020, T021, T022 in parallel.

## Implementation strategy

One slice, one pull request: the core first (T001 to T004), its tests (T005, T006), then the presentation, the achievements and the docs.
