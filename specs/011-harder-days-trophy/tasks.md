# Tasks: Harder days and the trophy

**Input**: Design documents from `specs/011-harder-days-trophy/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core logic (constitution III) and one test per acceptance scenario (constitution VI).

## Phase 1: Setup

- [X] T001 Capture `main`'s day-1 fingerprints before any core change: for seeds 1 to 100, the segments starting before 7 200 m (kind, start, length, headings, peak curvature) and, for seeds 1 to 10, every vehicle the pace point meets on day 1 sampled every 600 ticks of day 1 (id, kind, lane, place), stored as fingerprints (`tests/core/day-one-fingerprint.ts`) in a JSON fixture in `tests/core/fixtures/day-one-main.json` by a one-off script (not committed)

## Phase 2: Foundational

- [X] T002 Create `src/core/difficulty.ts`: `PACE_SPEED`, `DAY_DISTANCE`, `CAP_DAY`, `difficulty(day)` returning `DayDifficulty` per data-model.md (`DayDifficulty.day`, `.density`, `.straight`, `.curve`, `.sharpestRadius`), `roadDayAt(s)`, `meetingDay(nominal, laneSpeed)` (research R1)
- [X] T003 [P] Unit tests of the table (days 1 to 8, the target from `dayTarget` beside it) and of the pace constants (`PACE_SPEED === TOP_SPEED`, `DAY_DISTANCE === TOP_SPEED × DAY_SECONDS`) in `tests/core/difficulty.test.ts`

## Phase 3: User Story 1 - Every day is harder than the one before (P1) 🎯 MVP

**Goal**: denser traffic and tighter, more frequent curves along the road by day, capped at day 5; day 1 unchanged.

**Independent test**: unit tests of road and traffic; the snapshot's `race.difficulty`, `race.roadDay` and `race.curvesAhead` at `?day=1` and `?day=5`.

- [X] T004 [US1] Road by day in `src/core/road-path.ts`: each new segment's straight or curve range and the stretch limit come from `difficulty(roadDayAt(start))`; same RNG draws in the same order (research R1)
- [X] T005 [US1] Traffic by day in `src/core/traffic.ts`: fill threshold by `meetingDay` of the slot's nominal place, the extra middle family 36 m after the middle lane's slots with ids `2²⁴ + slot × 3 + 1`, included in `trafficBetween` (research R2; data-model.md `Vehicle.id`)
- [X] T006 [US1] Debug start in `src/core/race.ts`: `RaceOptions.startDay` and `RaceOptions.path` per data-model.md (`RaceOptions.startDay`, `RaceOptions.path`), tick, place, speed, the road's heading, overtakes' sides, day n and its target (research R5)
- [X] T007 [P] [US1] Road tests in `tests/core/road-days.test.ts`: SC-002 over seeds 1 to 100 for days 1 to 6 (ranges, stretch only when the turn needs it, sharpest radius, ±7°, day 5 ≥ 1.5 × day 1 curves per km and peak sharpness, three curves with both sides in every 1 200 m, 200 m needs ≤ 11.5°/s against 15°/s snow and 30°/s dry); acceptance scenario US1-2 (a later day's road has more and sharper curves) and US1-3 (day 6 and later as day 5)
- [X] T008 [P] [US1] Traffic tests in `tests/core/traffic-days.test.ts`: SC-003 pass ratios over seeds 1 to 100; seeds 1 to 10 every 10 ticks over 6 days: lanes, speeds, no overlap, the way through (acceptance scenario US1-4); a vehicle seen at a sampled tick is at every sampled tick (FR-002)
- [X] T009 [P] [US1] Day-1 identity tests in `tests/core/day-one-unchanged.test.ts` against the T001 fixture (Coordinator note a; acceptance scenario US1-1); seed 3 with no key still crashes first at tick 921; two races of one seed with different commands share road and traffic at sampled ticks of 6 days
- [X] T010 [P] [US1] `?day` start tests in `tests/core/race-start-day.test.ts`: tick, place, speed, heading equal to the road's (Coordinator note b), day and target with and without `?target`, `?day=6` with no key ends with 5 days at the next sunrise
- [X] T011 [US1] `?day=<n>` (1 to 20, contracts/debug-api.md) in `src/debug/flags.ts` with its test in `tests/debug/flags.test.ts`
- [X] T012 [US1] Raise `VEHICLE_POOL_PER_MODEL` to 11 in `src/render/traffic-window.ts` (plan, performance)
- [X] T013 [US1] Wire `?day` into every race of the page and add `race.difficulty`, `race.roadDay`, `race.curvesAhead` to the snapshot in `src/main.ts` (contracts/debug-api.md)

## Phase 4: User Story 2 - The trophy for five days (P2)

**Goal**: the trophy on the result screen for 5 days or more, and beside the title's best line while the saved best has 5 days or more.

**Independent test**: `?debug=1&seed=7&day=6`, Play, `step(10800)`: `result.trophy` shown; Menu: `titleBest.trophy`; `?day=5`: none.

- [X] T014 [US2] Texts `trophy` in English and Portuguese in `src/ui/text.ts`
- [X] T015 [US2] `src/ui/trophy.ts`: `TROPHY_DAYS`, `hasTrophy(days)` per data-model.md (`Trophy`), `createTrophyMark()` (inline SVG, `currentColor`)
- [X] T016 [US2] Trophy line in `src/ui/result-dom.ts` and `PANEL_LINES` of 8 lines in `src/ui/menu-layout.ts`; the mark after the best line's text in `src/ui/menu-dom.ts`; styles from palette swatches in `src/style.css`; the existing resize path lays both out again (FR-005)
- [X] T017 [US2] Wire the trophy and the snapshot's `result.trophy` and `titleBest.trophy` in `src/main.ts`
- [X] T018 [P] [US2] Tests in `tests/ui/trophy.test.ts`: acceptance scenarios US2-1 and US2-2 (`hasTrophy` at 4, 5, 6 days and both texts), US2-3 (the best's days decide the title's mark); the result panel with the trophy line fits at 1280 × 720, 390 × 844 and 844 × 390 (same file)

## Phase 5: Polish

- [X] T019 [P] README.md: how to play (harder days, the trophy), roadmap (move this feature from Next to Done); CLAUDE.md: the table, the pace, `?day`
- [X] T020 Measure the free-lane switch distance and the day-5 passes at top speed with a script over the core (research R6), for the final report
- [X] T021 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; play quickstart.md's scenarios once on the preview build as a smoke check

## Dependencies

T001 before T004 and T005. T002 before T004 to T006. US1 (T004 to T013) before US2's wiring (T017) only through `?day`; US2's UI (T014 to T016) is independent. Polish last.

## Parallel examples

- After T004 to T006: T007, T008, T009 and T010 in parallel (separate test files).
- US2: T014 and T015 in parallel with US1's tests.

## Implementation strategy

MVP is US1 (harder days with day 1 unchanged); US2 adds the trophy on top. One slice, one PR.
