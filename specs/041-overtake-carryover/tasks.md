# Tasks: Overtakes beyond the day's target carry over to the next day

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: requested by the spec (SC-001 to SC-003, SC-006 as unit tests; SC-004 by hand).

## Phase 1: Setup

- [x] T001 Run SC-004's "before" measurement on `main`'s rules with `tests/balance/carryover-balance.test.ts` (`CARRYOVER_BALANCE=1`) and keep the table for specs/041-overtake-carryover/balance.md

## Phase 2: Foundational (the rule in the core)

- [x] T002 Add `surplus` and `carried` to `DayState`, give both 0 in `startDay`, and rewrite `countDay` per plan D2 in src/core/days.ts (data-model.md `DayState.surplus`, `DayState.left`)
- [x] T003 Add `nextDay(day)` per plan D3 in src/core/days.ts (data-model.md `DayState.left`, `DayState.carried`) and call it at the sunrise in `stepRace` in src/core/race.ts
- [x] T004 Update the module comments of src/core/days.ts (spec 007's "do not carry over" replaced) and the tests whose expectations spec 007's old rule pinned (a met day frozen, day 2 starting at 75 left) in tests/core/days.test.ts and any other failing core test

## Phase 3: User Story 1 - Overtakes after the target are worth something (P1) 🎯 MVP

**Goal**: the surplus in the rules and on the board, the sunrise count-down.
**Independent test**: `tests/core/carryover.test.ts` and `tests/ui/board-carryover.test.ts`; in the browser the quick addresses of quickstart.md.

- [x] T005 [P] [US1] Write SC-001's tests (met with 0 and 2 to spare, passed by on a met day with 0 and above 0, a debug target's 1 left, passes on the sunrise tick, 22 → day 2 at 53 left, result unchanged, determinism and a JSON round trip mid-race) and find and pin the quick addresses (target met, surplus growing, passed by on a met day, the real "75 − N" count-down) in tests/core/carryover.test.ts
- [x] T006 [P] [US1] Add the texts `targetMetLabel`, `forTomorrow` (two lines) and `discount` ("− {n}") in both languages in src/ui/text.ts
- [x] T007 [US1] Extend `scoreboardTexts` with `beside`, `discount` and `countdown` and the met view of the own race per plan D6, with `COUNTDOWN_TICKS` (60) in src/ui/format.ts
- [x] T008 [US1] Add the `scoreboard-row` and `scoreboard-beside` elements and write the new texts in src/ui/scoreboard-dom.ts, with the styles of plan D7 (containment, 14 px lines, 20 px discount, 6 px gap) in src/style.css
- [x] T009 [US1] Feed `reduced` to the count-down where `scoreboardTexts` is called and expose `scoreboard.beside`, `discount`, `countdown` in src/main.ts and src/debug/api.ts (contracts/debug-api.md)
- [x] T010 [P] [US1] Write the board tests (met view texts in both languages, watching keeps `main`'s met view, the count-down's numbers from 75 to 53 over 60 ticks, a pass during it, Reduce effects, an ended race, the widest texts against the inside widths, `scoreboardLayout` unchanged for the same rows at the seven sizes) in tests/ui/board-carryover.test.ts
- [x] T011 [US1] Place the achievement notice in the sky on the small upright phones (`awardInSky`, the sky place clear of the discs) per plan D9 in src/ui/award.ts, and make it wait while the radar warning or the photo shows when its place is the sky (plan D10), passing the discs and exposing `achievements.notice.where` in src/main.ts and src/debug/api.ts
- [x] T012 [P] [US1] Write the notice tests at the five upright sizes (never over the board; sky at 390 × 664, 393 × 659, 360 × 640; under the board at 412 × 732, 390 × 844; off a disc; with spec 040's safe-area insets) in tests/ui/award-sky.test.ts

## Phase 4: User Story 2 - Achievements for a head start (P2)

**Goal**: `headStart` and `onARoll`, 25 in all.
**Independent test**: tests/core/achievements-carryover.test.ts.

- [x] T013 [US2] Add `headStart` and `onARoll` after `nervesOfSteel`, `HEAD_START_NEEDED` (20), `ROLL_NEEDED` (3) and `Tracking.roll` per plan D5 in src/core/achievements.ts (data-model.md `Tracking.roll`)
- [x] T014 [P] [US2] Add both achievements' names and conditions in both languages in src/ui/text.ts and expose `achievements.progress.roll` in src/main.ts and src/debug/api.ts
- [x] T015 [P] [US2] Write SC-002's tests (20 earns, 19 not; the third sunrise in a row earns, the second not, a third carrying 0 not and the run restarts; 25 entries in both languages) in tests/core/achievements-carryover.test.ts and update the tests pinning 23

## Phase 5: User Story 3 - Online, the surplus comes back with the page (P3)

**Goal**: the away state carries the surplus and the amount carried.
**Independent test**: tests/net/protocol and ghost tests.

- [x] T016 [US3] Check the day with exact keys and the bounds of plan D12 in `isDay` in src/net/protocol.ts (data-model.md `DayState.surplus`, `DayState.carried`)
- [x] T017 [US3] Keep `surplus` and `carried` in `awayRace` in src/net/ghost.ts
- [x] T018 [P] [US3] Test a JSON round trip of an away state with a surplus of 9 through `isAwayState` and `awayRace`, an old state without the fields refused and out-of-bounds values refused in tests/net/protocol.test.ts and tests/net/ghost.test.ts

## Phase 6: Polish & cross-cutting

- [x] T019 Run SC-004 after the change and write the before/after table in specs/041-overtake-carryover/balance.md
- [ ] T020 [P] Update docs/game-design.md (User Story 4, FR-021, FR-031, FR-032, FR-037 to twenty-five citing spec 041, section 8's table, section 9's race length)
- [ ] T021 [P] Update README.md (how a day works, the count of achievements) and CLAUDE.md (days.ts rule, achievements count, award notice place, the debug fields and quick addresses)
- [x] T022 Fill the quick addresses found in T005 into specs/041-overtake-carryover/quickstart.md
- [ ] T023 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; check the drawn board box against `main` with a quick Playwright look at 360 × 640 and 1280 × 720

## Dependencies

- T002 → T003 → T004 block every story.
- US1 (T005–T012) after Phase 2; US2 (T013–T015) after Phase 2 and independent of US1's UI; US3 (T016–T018) after Phase 2.
- Polish after all stories.

## Parallel examples

- After T003: T005, T006, T013, T016 touch different files.
- In US1: T010 and T012 alongside T011 once T007 is in.

## Implementation strategy

One slice (Risk: high): the core rule first (Phase 2) with its tests, then the board, the achievements and the away state, then docs and the balance table. MVP is US1.
