# Tasks: Quick-tap steering and a softer shoulder

**Input**: Design documents from `specs/048-quick-tap-steering/` (plan.md, spec.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: requested by the spec (one test per acceptance scenario, SC-001 to SC-005; SC-006 by hand).

**Organization**: one slice; the four tuning points share `src/core/car.ts`, so the constants land first (Phase 2) and each story adds its tests.

## Phase 1: Setup

- [x] T001 Create the branch from `origin/main` (c941592) and point Spec Kit at `specs/048-quick-tap-steering`

## Phase 2: Foundational (blocking)

- [x] T002 Add the constants of data-model.md (`YAW_RATE_MAX` 45°/s, `LOW_SPEED_STEER`, `RELEASE_RATE`, `SHOULDER_SPEED_SHARE` 0.5, `OFFROAD_SECONDS`, derived `OFFROAD_DECELERATION`, `NITRO_EASE_DECELERATION` for a nitro's end on the road) and the functions `speedSteerShare`, `turnRate`, `releaseRate` in src/core/car.ts; `stepCar` turns at `turnRate(speed) × steerShare(cover)` and releases through `slideTo` at `releaseRate(cover)` (FR-002, FR-003, FR-004, FR-005, FR-006)
- [x] T003 [P] Divide by `turnRate(car.speed)` in the title drive's driver src/core/autopilot.ts (FR-007, research R1)
- [x] T004 [P] Divide by `turnRate(car.speed)` in the test drivers tests/core/nitro-helpers.ts (`steerTo`), tests/core/trap-seeds.ts (`keepOffset`) and tests/core/places-race.test.ts (research R1, R6)

## Phase 3: User Story 1 - A quick tap moves the car (P1)

**Goal**: a key starts at 6 and adds 3 a tick; a 6-tick tap moves the car 21 cm, a 12-tick tap 1.0 m, a lane in 0.73 s.

**Independent test**: `pnpm exec vitest run tests/core/quick-steering.test.ts -t "a key answers"`

- [x] T005 [US1] Add `STEER_FIRST` (6) and `STEER_STEP` (3) and use them in `nextSteer` in src/input/keyboard.ts (FR-001, FR-005)
- [x] T006 [P] [US1] Tests for US1 AS1 to AS4 and SC-001 on a straight dry road in tests/core/quick-steering.test.ts (research R2)
- [x] T007 [P] [US1] Rewrite the ramp tests to 6, 9, 12, 15 in tests/input/keyboard.test.ts (research R5)

## Phase 4: User Story 2 - The car straightens smoothly (P1)

**Goal**: a release turns back at 45°/s dry, min(45, 16 ÷ cover) in snow; at most 0.8° a frame.

**Independent test**: `pnpm exec vitest run tests/core/quick-steering.test.ts -t "straightens"`

- [x] T008 [P] [US2] Tests for US2 AS1 to AS4, SC-002 and the barrier ending the turn in tests/core/quick-steering.test.ts
- [x] T009 [US2] Rewrite spec 002's "keeps the offset on release" in tests/core/car.test.ts and specs 009/018's dry release, release ticks per cover, melt-end turn and the handling fingerprint in tests/core/snow-handling.test.ts to spec 048 (research R5)
- [x] T010 [US2] Report the release as a turn on every road (`release` `turn`, `turnDegPerSecond` = `releaseRate(cover)` in degrees, `sliding`) in src/main.ts and narrow the types in src/debug/api.ts (FR-008, contracts/debug-api.md)

## Phase 5: User Story 3 - The shoulder costs less (P1)

**Goal**: 167, 133, 100 km/h after 1, 2, 3 s; back from the barrier in 1.1 s and to 200 km/h in 3.6 s.

**Independent test**: `pnpm exec vitest run tests/core/quick-steering.test.ts -t "shoulder"`

- [x] T011 [P] [US3] Tests for US3 AS1 to AS3 and SC-003 with research R3's start states in tests/core/quick-steering.test.ts
- [x] T012 [US3] Rewrite the 35% shoulder test to 50% in tests/core/car.test.ts (research R5)

## Phase 6: User Story 4 - The joystick gains too (P2)

**Goal**: a 6-tick full flick moves the car at least twice as far as on `main`; the joystick stays proportional.

**Independent test**: `pnpm exec vitest run tests/core/quick-steering.test.ts -t "joystick"`

- [x] T013 [P] [US4] Tests for US4 AS1 and AS2 and the SC-004 speeds (60, 200, 280 km/h, dry and snow) in tests/core/quick-steering.test.ts

## Phase 7: Polish & cross-cutting

- [x] T014 Re-pin every seeded tick and address that moved, never loosening a check (SC-005, research R6): run `pnpm test`, then fix each failing test in tests/core/ and tests/ui/ to its new tick; re-search seeds with tests/core/trap-seeds.ts where a case no longer occurs
- [x] T015 Re-record tests/core/fixtures/places-race-main.json from this build (research R6)
- [x] T016 [P] Rewrite the snow turn-rate numbers (22.5°/s, 45°/s) in tests/core/road-days.test.ts (research R5)
- [x] T017 [P] Add the by-hand balance tests/balance/steering-balance.test.ts (`STEERING_BALANCE=1`) and run it on `main` and on the build (SC-006)
- [x] T018 [P] Update docs/game-design.md: FR-002, User Story 6's scenario 5 (line 143), section 8's steering row and 50% shoulder (Build PR requirements)
- [x] T019 Update CLAUDE.md: the car's rules (release turn through `slideTo`, the constants) and every debug address re-pinned by T014 (Build PR requirements)
- [x] T020 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; commit and push; hand FR-007's smoothness (title drive, arrest scene, pursuer, ghosts, camera, nitro) to Web QA per quickstart.md (no render code changes, research R8)
- [x] T021 [P] Determinism test: one seeded race stepped twice with the same keyboard-ramp commands gives equal states at every tick, in tests/core/quick-steering.test.ts (FR-006, SC-005)

## Dependencies

- T002 blocks everything else; T003 and T004 next.
- US1 (T005 to T007), US2 (T008 to T010), US3 (T011, T012) and US4 (T013) are independent after Phase 2.
- T014 and T015 need all code tasks; T019 needs T014; T021 needs T002 and T005.

## Parallel examples

- After T002: T003, T004, T005 together.
- Tests T006, T008, T011, T013 are sections of one new file, written together; T007, T016, T017, T018 touch different files.

## Implementation strategy

One slice, one PR: constants first, each story's tests, then the re-pinning and the docs. The MVP is US1 + US2 (the tap and the release), but the four points ship together as the owner approved them.
