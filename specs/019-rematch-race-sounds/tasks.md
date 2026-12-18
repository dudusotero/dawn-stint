# Tasks: Race sounds in a rematch after watching with the tab hidden

**Input**: [plan.md](./plan.md) and [spec.md](./spec.md). One slice, one PR (`ui`, risk normal). The tasks run in order; only T005 is independent of the others.

**Tests**: requested by the spec (SC-001): one per acceptance scenario.

## Phase 1: User Story 1 - The rematch sounds like the player's own race (P1)

**Goal**: every online race starts with its own sounds and counts, also when the page was hidden between two races. **Independent test**: the three tests of T002.

- [x] T001 [US1] In `tests/audio/race-sounds.test.ts`, `suspend()` on the stand-in for `AudioContext`, and on the page helper: hiding, a race set up with no frame since the one before, and coming back (a frame at tick 0, every missed tick, a frame)
- [x] T002 [US1] Tests in `tests/audio/race-sounds.test.ts`: a watcher silent until the press, then the driver's levels and pitch with one copy of each of the 10 loops, also after three more presses (US1-1; FR-001, FR-003); crashes from before the press counted and not played, the target met after it played once (US1-2; FR-002); a driver's rematch counting its own events alone (US1-3; FR-001, FR-002)
- [x] T003 [US1] The fix: `audio?.raceStop()` in `setUpOnlineRace` in `src/main.ts`
- [x] T004 [US1] Run the new tests once without the stop in the helper and see them fail

## Phase 2: Polish

- [x] T005 [P] `CLAUDE.md`: `setUpOnlineRace` ends the last race's sounds
- [x] T006 Run the current rules on seed 41 with target 3, with no input and with the brake held, in a script that is not committed, and put the ticks of SC-002 in the PR description
- [x] T007 `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, then SC-002 once in Chromium with the local relay, before and after the fix
