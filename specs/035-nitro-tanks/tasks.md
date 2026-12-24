# Tasks: Nitro tanks on the scoreboard, canisters dimmed while both are full

**Input**: design documents in `specs/035-nitro-tanks/` (plan.md, spec.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: requested by SC-006 (a unit test of the pure tanks view and the full-pass detection); one unit case per acceptance scenario's logic, the drawn scenarios are Web QA's.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Add the debug-only `?nitro=<0-2>` flag (`UrlFlags.nitro`, `data-model.md` Debug start count) in src/debug/flags.ts, with its cases in tests/debug/flags.test.ts

## Phase 2: Foundational (blocking prerequisites)

- [x] T002 Create the pure module src/ui/nitro-tanks.ts: `BLINK_TICKS` 54, `BLINK_STEP` 9, `createTanksView()` and `tanksView(out, nitro, tick, lastPass, reduced)` writing in place every field of `data-model.md` TanksView (`TanksView.count`, `TanksView.inUse`, `TanksView.share`, `TanksView.full`, `TanksView.tanks`, `TanksView.fills`, `TanksView.highlight`, `TanksView.blinkOff`, `TanksView.secondsLeft`), and `fullPass(before, after)` per `data-model.md` Full pass (research R1)
- [x] T003 Apply the start count in `newRace` of src/main.ts (offline races only, on the plain state after `createRace`)

## Phase 3: User Story 1 - Read the nitros at a glance (P1) MVP

**Goal**: the scoreboard shows two drawn tanks (three while one drains with 2 kept), "FULL" / "CHEIO" with 2 kept, and an accessible text.

**Independent test**: quickstart steps 2 and 4; SC-001, SC-002, SC-005's text.

- [x] T004 [P] [US1] Unit tests in tests/ui/nitro-tanks.test.ts: US1-1 (1 kept: fills [1, 0], not full), US1-2 (1 kept then used: [share, 0] falling over 180 ticks, [0, 0] at the end), US1-3 (2 kept: [1, 1], full), US1-4 (2 kept with one draining: [1, 1, share], full), US1-5 (a nitro ended early by `end`: the draining tank empty or gone on that tick), and the accessible text in both languages (written in tests/ui/format.test.ts, beside `nitroAria`)
- [x] T005 [P] [US1] Add the strings `nitroFull`, `nitroAria`, `nitroAriaLeft`, `nitroAriaFull`, `nitroAriaFullLeft` in English and Portuguese and drop `nitroKept`, `nitroLeft` in src/ui/text.ts
- [x] T006 [US1] In src/ui/format.ts make `ScoreboardTexts.nitro` the accessible text and add `ScoreboardTexts.tanks` (`tanksView`, null where no nitro shows), `scoreboardTexts` taking the last full pass and Reduce effects; update tests/ui/format.test.ts
- [x] T007 [US1] Build the tanks row once in src/ui/scoreboard-dom.ts (3 tanks with fills, the label, `role="img"` with `aria-label`), update fills, the third tank and the label in place, lay the board out again when the row shows or hides, the tank count changes or the label shows or goes (plan D6), and add `tanks` to the view
- [x] T008 [P] [US1] Style the tanks (outline, fill from the bottom, 0.6 em × 1 em, the transparent border, the highlight and blink classes) in src/style.css with palette colours only
- [x] T009 [US1] Pass the last full pass and Reduce effects to `scoreboardTexts` in src/main.ts's `updateScoreboard`; add `ScoreboardSnapshot.tanks` to src/debug/api.ts

## Phase 4: User Story 2 - See from afar that a canister gives nothing (P1)

**Goal**: with 2 kept in the player's own race, the canisters are still, dimmed and without a beam.

**Independent test**: quickstart step 1; SC-003, SC-006's programs.

- [x] T010 [P] [US2] Add `DIM_BODY` 0.5 and `DIM_GLOW` 0.3 to src/render/canister-look.ts
- [x] T011 [US2] Give `update` a `dimmed` argument in src/render/canister-mesh.ts (body colour and emissive, glow opacity, beam opacity 0, angle 0, material values only) and `dimmed` on `CanisterView`
- [x] T012 [US2] Add `pose.nitroFull` in src/loop.ts and `CarPose.nitroFull` in src/render/stage.ts; the stage dims while `nitroFull` and the own car is shown (`data-model.md` Dimmed canisters) and reports `canisterLooks[].dimmed`; add the field to `CanisterLookSnapshot` in src/debug/api.ts

## Phase 5: User Story 3 - Passing over one while full reads as "full" (P2)

**Goal**: a full pass blinks the tanks (a still ring with Reduce effects) and plays a quiet cue once.

**Independent test**: quickstart steps 1 and 3; SC-004.

- [x] T013 [P] [US3] Unit tests in tests/ui/nitro-tanks.test.ts: US3-1 (a run with 2 kept through a canister: exactly one full pass over the touch; none for the pickup that fills the tanks; none with 1 kept; the blink 54 ticks with 3 off phases), US3-2 (Reduce effects: `still` for 54 ticks, never `blinkOff`)
- [x] T014 [US3] Add `canisterFull` to `RaceEvents`, `raceEvents` and `CUE_LEVELS` (0.2) in src/audio/race-mix.ts, with its case in tests/audio/race-mix.test.ts (the level below the collect cue's)
- [x] T015 [US3] Render `sound.canisterFull` in src/audio/synth.ts (research R7), add the key to src/assets/manifest.ts, and the cue and event kinds in src/audio/race-audio.ts; adjust the cue lists in tests/audio/race-sounds.test.ts and tests/audio/siren.test.ts
- [x] T016 [US3] Keep `lastFullPass` in src/main.ts's `raceTick` (reset with each new race) and pass it to the scoreboard

## Phase 6: Polish

- [x] T017 [P] Update README.md's nitro paragraph (tanks, FULL, dimmed canisters) and CLAUDE.md's nitro and debug notes (`ui/nitro-tanks.ts`, `sound.canisterFull`, `?nitro`, the snapshot fields)
- [x] T018 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`

## Dependencies

- T001 before T003; T002 before T004, T006, T013, T014, T016.
- US1 (T004 to T009) is the MVP; US2 (T010 to T012) is independent of US1; US3 (T013 to T016) needs T006 and T007 for the blink.
- T017, T018 last.

## Parallel example

T004, T005, T008 and T010 touch different files and can run together after T002.

## Implementation strategy

One slice, one pull request: Phase 1 and 2, then US1, US2, US3, then polish; checks after each phase.
