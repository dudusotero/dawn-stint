# Tasks: Race sounds after a reload in an online race

**Input**: [plan.md](./plan.md) and [spec.md](./spec.md). One slice, one PR (`ui`, risk normal). The tasks run in order; only T006 is independent of the others.

**Tests**: requested by the spec (SC-001): one per acceptance scenario and the cases it names.

## Phase 1: Foundational

- [x] T001 In `tests/audio/race-sounds.test.ts`, the stand-in for `AudioContext` (sources started and stopped, with the sound each one plays; gains and rates as last set; `suspended` until `resume()`) and a page helper that steps a race and makes the calls of `updateRaceSound` on every frame, before the press as after it

## Phase 2: User Story 1 - The driver hears the race again (P1)

**Goal**: the first press during a running race brings its sounds at that moment's levels. **Independent test**: the US1 tests of T002.

- [x] T002 [US1] Tests in `tests/audio/race-sounds.test.ts`: silence before the press, then the levels and the pitch of the current tick (US1-1); a crash before the press neither played nor counted, three more presses adding no copy, and the next event played and counted once (US1-2); the page open since before the countdown whose first press comes during the race (US1-3); a race begun after the first press starting at its first tick; every reported level 0 with mute on
- [x] T003 [US1] The fix: `begin` in `src/audio/race-audio.ts` does nothing while the sounds are on, its comment there and the one of `raceBegin` in `src/audio/audio.ts` say so, and `updateRaceSound` in `src/main.ts` calls it on every frame, without `raceSoundOn`

## Phase 3: User Story 2 - The watcher hears the hour again (P2)

**Goal**: a watching page gets the ambience alone, and the next race sounds as always. **Independent test**: the US2 tests of T004.

- [x] T004 [US2] Tests in `tests/audio/race-sounds.test.ts`: the ambience alone for a watcher (US2-1); none of the sounds left after the race's end and 10 again at the next race's first tick, for a driver and a watcher (US2-2). T003 is the whole implementation

## Phase 4: Polish

- [x] T005 Put the fault back for one run (the started flag kept whether or not a context exists) and see the tests for it fail
- [x] T006 [P] `CLAUDE.md`: the race's sounds in `src/audio/` start when the race is shown and a press has unlocked the sound
- [x] T007 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then a short check of SC-002's two clicks with `pnpm preview:online` on two pages, reading the output level and without a user activation before the press
