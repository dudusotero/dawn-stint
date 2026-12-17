# Tasks: The day's target, the end of the race and the result

**Input**: Design documents from `specs/007-day-target-result/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules and the best result, and one Web QA check per acceptance scenario (constitution VI).

**Format**: `[ID] [P?] [Story] Description`; [P] tasks touch different files and can run in parallel.

## Phase 1: Foundational (blocking)

- [x] T001 [P] Create `src/core/days.ts` (`DAY_ONE_TARGET`, `TARGET_STEP`, `TARGET_CAP`, `dayTarget`, `DayState`, `startDay`, `countDay`, `RaceResult`, `isBetterResult`) with `tests/core/days.test.ts`: targets of days 1 to 8, a pass −1 never below 0, passed +1 never above the target, met is frozen, the comparison of results (FR-001, FR-006, SC-001, SC-002)
- [x] T002 [P] Add every new string in English and Portuguese to `src/ui/text.ts`; extend `tests/ui/text.test.ts` (FR-003 to FR-007)
- [x] T003 [P] Read `?target=<n>` (debug only, 1 to 150) in `src/debug/flags.ts`; tests in `tests/debug/flags.test.ts` (FR-008)

## Phase 2: User Story 1 - Meet the day's target or the race ends at dawn (P1) 🎯 MVP

- [x] T004 [US1] `src/core/race.ts`: `RaceOptions.target`, `RaceState.day` and `result`, the day's count, the turn of the day and the end in `stepRace`; `src/core/title-drive.ts` with `target: false` (FR-001, FR-002)
- [x] T005 [US1] `tests/core/race.test.ts` and `tests/core/title-drive.test.ts`: SC-001's cases (met before dawn → day 2 with 75 left and the same car as with no target; not met → ended at 10 800 with 0 days, the distance and the count, deep-equal after more steps; an overtake on the dawn tick counts for day 1; extra overtakes do not carry over; determinism and JSON round trip; the title drive runs 30 000 ticks; `target` sets day 1 and day 2 is 15 more)
- [x] T006 [US1] Create the pure `src/ui/format.ts` (`speedKmh`, `distanceKm`, `daysText`, `bestLine`, `scoreboardTexts`) with `tests/ui/format.test.ts` (FR-003, FR-006)
- [x] T007 [US1] The scoreboard's rows: `valuePx` in `src/ui/scoreboard-layout.ts` (test the three sizes with the taller board in `tests/ui/scoreboard-layout.test.ts`); `src/ui/scoreboard-dom.ts` with the day, the bar, the label, the number or "Target met", the speed and the distance; CSS in `src/style.css` (FR-003, FR-007)
- [x] T008 [US1] `src/main.ts`: races created with `?target`, the scoreboard written from `scoreboardTexts`; `src/debug/api.ts` and `src/main.ts`: `race.day`, `race.status`, `race.result` and the scoreboard's new fields (FR-008)

## Phase 3: User Story 2 - See the result, beat the best and race again (P1)

- [x] T009 [P] [US2] Create `src/save/best-store.ts` (`BEST_KEY`, `parseBest`, `serializeBest`, `loadBest`, `saveBest`) with `tests/save/best-store.test.ts`: missing, not JSON, invalid fields read as none; a throwing storage never throws; the settings key is untouched (FR-006, SC-002)
- [x] T010 [US2] Screen machine: `'result'`, `raceAgain`, `menu`, `{ kind: 'raceEnded' }`, Esc presses Menu, held keys ignored at open, in `src/ui/screens.ts`; tests in `tests/ui/screens.test.ts` (FR-005)
- [x] T011 [US2] `menuLayout('result', …)` with its `panel`, and the title's `best` line, in `src/ui/menu-layout.ts`; tests at the six sizes: inside the viewport, no overlap, labels fit, buttons ≥ 48 px (FR-005 to FR-007)
- [x] T012 [US2] `src/ui/menu-dom.ts` (result buttons, the title's best line) and `src/ui/result-dom.ts` (the result panel); CSS in `src/style.css` (FR-005, FR-006)
- [x] T013 [US2] `src/main.ts`: the end opens the result screen, the best result compared, saved and shown; Race again (a new race at once, a new seed unless `?seed`) and Menu (title drive, camera, theme); `src/render/stage.ts` draws scenery from the path's seed; snapshot `best`, `result`, `titleBest` and `scene: 'result'` (FR-005, FR-006, FR-008)

## Phase 4: User Story 3 - Two tips on the first race (P2)

- [x] T014 [US3] Create the pure `src/ui/tips.ts` (`tipAt`, `tipText`, `tipLayout`) with `tests/ui/tips.test.ts`: timing, texts by controls and side, layout inside the screen below the band and above the measured car sweeps at the three sizes (FR-004, SC-005)
- [x] T015 [US3] `src/ui/tips-dom.ts`, its CSS, and `src/main.ts`: tips due when no best is kept, shown from the race's tick; snapshot `tip` (FR-004, FR-008)

## Phase 5: Polish

- [x] T016 Update `README.md` (how to play: the day's target, the result, the best; roadmap slice 5 from Next to Done) and `CLAUDE.md`'s architecture notes and debug section
- [x] T017 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [ ] T018 Run [quickstart.md](./quickstart.md) once on `pnpm preview` (Web QA; the implementer ran a smoke pass of steps 1, 3 and 4 at the three sizes, the full run is the Web QA agent's)

## Dependencies

T001–T003 first; T004 needs T001; T005 needs T004; T006 needs T002, T004; T007 needs T006; T008 needs T003, T007; T009 needs T001; T010 before T011 and T012; T013 needs T008–T012; T014 needs T002; T015 needs T013, T014; T016–T018 last.
