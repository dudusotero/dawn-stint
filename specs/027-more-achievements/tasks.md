# Tasks: Achievements for the police, lane changes and new vehicles

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [contracts/debug-api.md](./contracts/debug-api.md)

**Tests**: the spec asks for unit tests (SC-001, SC-002) and one test per acceptance scenario (constitution VI).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1 (earn the four while driving), US2 (see them in the list)

## Phase 1: Setup

- [x] T001 Fix the spec's wording points from the review of #124 in specs/027-more-achievements/spec.md: SC-004 seed 5 slows by hitting the trap car at tick 13 050, which starts a pursuit; seed 30 first crashes at 43 305 (again at 43 540); SC-002 also covers ids above 2^24; the Portuguese condition says "em um dia"; the mid-race reload sentence of FR-002 and SC-006 move under "Later"

## Phase 2: Foundational

- [x] T002 Add the vehicle roles (plan D1): `vehicleRole(vehicle)`, `VAN_MODEL_COUNT`, `AMBULANCE_VAN_INDEX`, `TRUCK_MODEL_COUNT`, `FIRE_TRUCK_INDEX` in src/core/roles.ts
- [x] T003 [P] Test the roles against the manifest's lists and `modelIndex` for ids −1 000 to 100 000 and 2^24 to 2^24 + 100 000, every kind (SC-002), in tests/core/roles.test.ts
- [x] T004 Add the four identifiers after the eleven in `ACHIEVEMENTS` and their texts in both languages, with the count "{n} of 15" / "{n} de 15", in src/core/achievements.ts and src/ui/text.ts; update the eleven's list test to fifteen in tests/core/achievements.test.ts

## Phase 3: User Story 1 - Earn one of the new four while driving (P1)

**Goal**: each of the four earned on the exact tick of its rule, beside the race.

**Independent test**: seeded races stepped with no key, the earned ticks compared with the spec's.

- [x] T005 [US1] Extend `Tracking`, `trackRace` and `trackTick` with `traps`, `roles`, `signals` and `crashFree` and the four rules (plan D2 to D8) in src/core/achievements.ts
- [x] T006 [P] [US1] Unit tests of SC-001 and the acceptance scenarios 1 to 5 (seeds 55, 26 and 7 with target 1, seed 5 and 9 from day 2, seed 30 from day 5, and states built by the rules for the exact edges; one race the same at 1 and 600 ticks a frame and deep-equal tick for tick with and without the tracking; the title drive earns none) in tests/core/achievements-more.test.ts
- [x] T007 [US1] The debug view: `achievements.progress` and `race.traffic.vehicles[].role` (contracts/debug-api.md) in src/debug/api.ts and src/main.ts

## Phase 4: User Story 2 - See them in the list (P1)

**Goal**: fifteen rows and "n of 15" at every size, readable.

**Independent test**: the layout's numbers at 1280 × 720, 390 × 844 and 844 × 390.

- [x] T008 [P] [US2] Test that `achievementsLayout` shows all fifteen at once at 1280 × 720 (two columns) and at 390 × 844 (one column, rows of at least 42 px), and scrolls at 844 × 390, in tests/ui/menu-layout.test.ts

## Phase 5: Polish

- [x] T009 [P] "eleven" to "fifteen" in docs/game-design.md (FR-037), README.md and CLAUDE.md, with the four rules and `roles.ts` in CLAUDE.md's architecture and the progress in its debug section
- [x] T010 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`

## Dependencies

T001 stands alone. T002 before T003 and T005; T004 before T005. T005 before T006 and T007. US2 (T008) needs only T004. T010 last.

## Parallel examples

T003 with T004; T006 with T007 once T005 is done; T008 and T009 any time after T004.

## Implementation strategy

One slice: the foundational roles and identifiers, then US1's rules with their tests, then US2's layout check, then the docs. Every story is P1 and ships together.
