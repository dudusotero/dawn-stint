# Tasks: Nitro: collect canisters and go over the top speed for a moment

**Input**: `specs/033-nitro/` (plan.md, spec.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: the constitution asks for unit tests of the core logic and one test per acceptance scenario (principle VI); they are listed with their stories.

**Slices** (plan.md, size estimate): tasks marked **[S2]** belong to slice 2 (the look and the nitro sound); every other task is slice 1.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Pin the feature directory (`SPECIFY_FEATURE_DIRECTORY=specs/033-nitro`) and check `pnpm install`, `pnpm test` pass on the branch before any change

## Phase 2: Foundational (the rule every story needs)

- [x] T002 Create `src/core/nitro.ts`: the constants of plan D1 and D5, `NitroState` (data-model.md `NitroState.count`, `NitroState.start`, `NitroState.end`, `NitroState.lastTaken`), `createNitro()`, `nitroUnderWay(nitro, tick)`, `ticksLeft`, the canister hash and `canisterOf`/`canistersBetween` (data-model.md `Canister.id`, `Canister.roadDay`, `Canister.k`, `Canister.place`, `Canister.lane`, `Canister.offset`), and `touchesCanister(previousCar, car, canister)` (the swept box of plan D6)
- [x] T003 Add the `boost` parameter to `stepCar` in `src/core/car.ts` (road cap `NITRO_SPEED`, gain `NITRO_ACCELERATION`; shoulder and barrier unchanged)
- [x] T004 Add `nitro?: boolean` to `InputCommand` and `normalizeCommand` (data-model.md `InputCommand.nitro`), `RaceState.nitro` (null when `target: false`), and the tick order of plan D4 in `src/core/race.ts`
- [x] T005 [P] Unit tests in `tests/core/nitro.test.ts`: canisters (SC-001: 4 per road day, ≥ 600 m apart, lane centres, seed and road day only, none under the trap car or officer), the boost's timing (SC-002: 280 within 61 ticks, held to press + 180, back to 200 within 115), presses that use nothing, determinism of two runs with presses, the title drive has no nitro

## Phase 3: User Story 1 — collect a canister and use the nitro (P1)

**Goal**: a player sees canisters, collects them, and uses a nitro with Space or the touch button.

**Independent test**: quickstart.md steps 1 to 4.

- [x] T006 [P] [US1] Acceptance tests US1-1 to US1-4 in `tests/core/nitro.test.ts` on pinned seeds (pickup 1 → 2, pickup at 2 stays drawn, crash and brake end it on their tick, a shoulder press uses one and stays under the shoulder's cap, a canister met on a crash tick is collected and one met on a busted tick is not)
- [x] T007 [P] [US1] Space as a press in `src/input/keyboard.ts` (pending flag, repeats ignored, `preventDefault`, cleared by `release()`), with tests in `tests/input/keyboard.test.ts`
- [x] T008 [P] [US1] `nitroRect(area)` in `src/ui/touch-layout.ts`; the nitro finger in `reduceTouch`/`TouchCommand` and the OR in `mergeCommands` in `src/input/touch.ts`; tests in `tests/input/touch.test.ts`
- [x] T009 [US1] `quickButtonLayout`'s new candidates (plan D10) in `src/ui/online-layout.ts`; acceptance test US1-5 in `tests/ui/online-layout.test.ts` at 390 × 844 and 844 × 390, both sides, with the measured sweep and scoreboard (pause, messages and Menu clear of the nitro button, the brake, the joystick's overhang, the scoreboard and the sweep)
- [x] T010 [US1] The nitro button in `src/ui/touch-dom.ts` and `src/style.css` (a 64 px round button with a flame mark, palette colours)
- [x] T011 [P] [US1] The scoreboard's nitro row (`scoreboardTexts` in `src/ui/format.ts`, `src/ui/scoreboard-dom.ts`) and the brake-and-nitro avoid box in `src/ui/scoreboard-layout.ts` callers; test in `tests/ui/scoreboard-layout.test.ts`
- [x] T012 [P] [US1] The texts in `src/ui/text.ts` (scoreboard label, tips naming Space and the button, the four achievements' names and descriptions in English and Portuguese) and the first race's tips in `src/ui/tips.ts`
- [x] T013 [P] [US1] The canister mesh in `src/render/canister-mesh.ts` (plan D14; palette colour `nitro` in `src/assets/palette.ts`) and its placement in `src/render/stage.ts` from `canistersBetween` over the draw window, hidden when it is `lastTaken`
- [x] T014 [US1] The collect cue: `raceEvents.canister` in `src/audio/race-mix.ts`, `sound.canister` rendered in `src/audio/synth.ts`, played in `src/audio/race-audio.ts`, the manifest key in `src/assets/`
- [x] T015 [US1] Wiring in `src/main.ts` (the touch button's layout, the merged command with the nitro dropped while the race menu is open, the scoreboard's nitro, the avoid box) and the result screen ignoring a key repeat (`src/input/menu-input.ts`)
- [x] T016 [US1] Snapshot fields of slice 1 (contracts/debug-api.md) in `src/debug/api.ts` and `src/main.ts`

## Phase 4: User Story 2 — police, traps and achievements (P2)

**Goal**: the traps and pursuits keep their rules on nitro; four achievements.

**Independent test**: quickstart.md step 5.

- [x] T017 [US2] The four identifiers after the fifteen and their tracking (plan D7, D8; data-model.md `Tracking.burst`, `Tracking.pureOpen`, `Tracking.turbo`) in `src/core/achievements.ts`; the progress in the snapshot
- [x] T018 [P] [US2] Acceptance tests US2-1 to US2-4 and SC-003 in `tests/core/achievements-nitro.test.ts` on pinned seeds and press scripts (each earned on its tick and not one earlier; nineteen identifiers, the fifteen first in today's order); the existing achievement tests unchanged
- [x] T019 [P] [US2] The drawn pursuer keeps up (`MAX_SPEED` 60 in `src/render/pursuer.ts`) and a bust at 56 m/s in `tests/render/arrest.test.ts`
- [x] T020 [P] [US2] The achievements list and notices show nineteen (`src/ui/achievements-layout.ts`, `src/ui/achievements-dom.ts` if they hold a count)

## Phase 5: User Story 3 — online with nitro (P3)

**Goal**: same canisters for everyone; reports of a nitro car accepted; the same table.

**Independent test**: quickstart.md step 6.

- [x] T021 [US3] `reachAt` with `NITRO_SPEED`, the traps' `shown` cap 280, the away state's `nitro` and `lastCommand.nitro` in `src/net/protocol.ts`; `awayRace` carries `nitro` in `src/net/ghost.ts` (data-model.md `Away state.nitro`, `Away state.lastCommand.nitro`)
- [x] T022 [P] [US3] Acceptance tests US3-1 and US3-3 in `tests/net/protocol.test.ts` and `tests/net/standings.test.ts` (a status at 56 m/s past the old reach, a report not clamped, an away state with a nitro under way stepped the same as the own race)

## Phase 6: Slice 2 — the look and the nitro sound

- [ ] T023 [P] [US1] [S2] `src/render/nitro-look.ts` (pure: the share, the camera widen of plan D12, flame size, speed-line segments) with tests in `tests/render/nitro-look.test.ts`
- [ ] T024 [US1] [S2] The camera pulled back and the sweep cached from the normal frame in `src/render/stage.ts`; flames at the car's exhaust; speed lines; Reduce effects softer
- [ ] T025 [US3] [S2] The ghosts' flames from the status speed in `src/render/ghosts.ts`; acceptance test US3-2
- [ ] T026 [US1] [S2] The nitro sound from the owner's recipe on #144 in `src/audio/nitro-sound.ts`, played by `src/audio/race-audio.ts` while a nitro is under way
- [ ] T027 [S2] Snapshot fields of slice 2 in `src/debug/api.ts`

## Phase 7: Polish

- [x] T028 Balance: `tests/balance/nitro-balance.test.ts` (skipped unless `NITRO_BALANCE=1`), run on 200 seeds × days 1 to 5; apply SC-004's rule in `src/core/days.ts` if a day reaches 5 %; table for the PR
- [x] T029 [P] `docs/game-design.md` and `README.md` as FR-008 lists; CLAUDE.md's architecture and debug notes
- [x] T030 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` until all pass

## Dependencies

- T002 → T003 → T004 → every story. T005 after T004.
- US1: T007, T008, T011, T012, T013 in parallel after T004; T009 after T008; T010, T015 after T008, T009; T016 last.
- US2: T017 after T004; T018 after T017. T019 independent.
- US3: T021 after T004; T022 after T021.
- Slice 2 after slice 1 is merged; T026 waits for the owner's pick.

## Parallel examples

- US1: T007 (keyboard), T008 (touch), T011 (scoreboard), T012 (texts), T013 (canister mesh).
- US2/US3: T019 and T021 beside T017.

## Implementation strategy

Slice 1 (T001 to T022, T028 to T030) is the MVP and one PR (Risk: high, label `ui`); slice 2 (T023 to T027, with T029's look notes and T030) is a second PR (Risk: normal, labels `ui` and `audio`).
