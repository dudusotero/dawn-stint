# Tasks: The speed falls to zero in the arrest scene, and the first race's tips stay off the screen's sides

**Input**: `specs/056-arrest-speed-tips/` (spec.md, plan.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: one per acceptance scenario (constitution VI) plus the spec reviews' notes (plan D4, D6 to D11).

## Phase 1: Setup

- [x] T001 Cherry-pick the owner's assistant's tested commit onto `main` (src/main.ts, src/ui/start-layout.ts) and check it builds (plan Summary)

## Phase 2: Foundational

- [x] T002 [P] Move the screen helpers of tests/ui/start-layout.test.ts (sizes, modes, areas, checks) into tests/ui/start-screens.ts and import them back, with no test changed in substance (plan Technical Context)

## Phase 3: User Story 1 - The speed falls to zero when the player is busted (P1) 🎯 MVP

**Goal**: during the arrest scene the board's speed is the scene car's, everything else as the race ended.

**Independent test**: quickstart step 2.

- [x] T003 [US1] Add the pure `boardRace(race, scene, watching)` in src/ui/arrest-board.ts and use it in `updateScoreboard` in src/main.ts (plan D1 to D3)
- [x] T004 [P] [US1] Tests in tests/ui/arrest-board.test.ts: seed 55 (AS-1: 174 at tick 998, 175 at scene tick 0, falling by at most 2 km/h a tick, never rising, the one 60 at scene tick 79, 0 from `stop` 120 to 180), `day=2&seed=5` (AS-2: 100 → 0), the other rows and the race unchanged (AS-3, FR-002, FR-003), a skipped scene keeps the scene's speed (FR-004), watching gives the watched race (AS-4) (SC-001, plan D11)

## Phase 4: User Story 2 - The tip stays off the screen's sides and stays put (P1)

**Goal**: a tip shown alone keeps 8 px from both safe sides, stays put while clear and moves once to a lasting place.

**Independent test**: quickstart step 3.

- [x] T005 [US2] In src/ui/start-layout.ts: keep the tip at its rectangle and size while clear and 8 px in (`SIDE_GAP_PX`), else the passes of plan D6 (`CALM_DISC_PX` 40, 20, 10, one-line then wrapped, then today's clearance, then a side only below the sweep's top area) (FR-005 to FR-007, plan D5 to D7)
- [x] T006 [US2] In src/main.ts call `updateStart()` again after `updateAward()` so a notice placed on a frame moves the tip on that frame (AS-4, plan D4)
- [x] T007 [P] [US2] Tests in tests/ui/start-layout-sides.test.ts: FR-005 at the nine sizes, both languages, the three modes, fresh and kept, through the day every 5 s; AS-3 the kept rect and size; FR-006 a place nearer a side is not kept; AS-4 a disc or a notice takes the place and the new one is clear of FR-008's list; FR-007's pure sweep (390 × 664 at most 6 changes, 412 × 732 at most 3) (SC-002)
- [x] T008 [US2] Run research R3's driver on `main` and on the build at 390 × 664 seed 7 and 412 × 732 seed 21, and on the build at 360 × 640, 393 × 659, 390 × 844, 844 × 390 and 1280 × 720 seed 7; record each row and the cause of each change of place for the PR (SC-003, plan D8, D9)

## Phase 5: Polish

- [x] T009 [P] Docs: docs/game-design.md (the arrest scene's board, the tips' place), README.md where it describes them, CLAUDE.md (the tips' place in `src/ui/`, the board in the arrest paragraph) (plan D13, FR-008)
- [x] T010 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; check nothing changed under src/core/, src/net/protocol.ts, src/save/ or src/ui/text.ts (SC-006)

## Dependencies

T001 → T002 → (T003, T004) and (T005, T006, T007) → T008 → T009 → T010. US1 and US2 are independent.
