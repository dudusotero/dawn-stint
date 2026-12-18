# Tasks: Achievements, kept on the device

**Input**: [plan.md](./plan.md) (decisions D1 to D16), [spec.md](./spec.md), [contracts/debug-api.md](./contracts/debug-api.md). One slice, one PR (`ui`, risk high). The tasks run in order but for those marked [P]; every story builds on Phase 1, US4 also on US1.

**Tests**: requested by the spec (SC-001, SC-002, and the layouts of SC-004).

## Phase 1: Foundational

- [ ] T001 The eleven identifiers in order, `earnedByDays`, `trackRace` and `trackTick` in `src/core/achievements.ts` (D1 to D5; FR-001, FR-002)
- [ ] T002 [P] The names, conditions, heading, count and button label in both languages in `src/ui/text.ts` (FR-001, FR-007)
- [ ] T003 [P] The store in `src/save/achievements-store.ts` (D7; FR-003)

## Phase 2: User Story 1 - Earn one while driving (P1)

**Goal**: an achievement is earned on its tick and its notice shows beside the road. **Independent test**: SC-001, and SC-003 on the production build.

- [ ] T004 [US1] Tests of SC-001's race cases in `tests/core/achievements.test.ts`: each rule on its tick and just missed, the target met at *D* 10 800, the weather's first and last ticks against `snowCover` and the drawn fog, one tick or 600 at a time, the race deep-equal with and without them, the title drive
- [ ] T005 [US1] The queue and `awardLayout` in `src/ui/award.ts`, with tests in `tests/ui/award.test.ts`: the order, 4 s each, shown again whole, dropped, and the place's bounds at the three sizes with both brake sides, eight rows, the messages button and the out notice (D9, D10; FR-004, FR-005)
- [ ] T006 [US1] The notice's element in `src/ui/award-dom.ts` and `src/style.css` (FR-005)
- [ ] T007 [US1] The trophy line becomes the notice's place on the result screen and the standings, in `src/ui/award-line.ts`, `src/ui/result-dom.ts`, `src/ui/standings-dom.ts`, `src/ui/format.ts`, `src/ui/text.ts` and `src/ui/trophy.ts`, with their tests (D11, D16; FR-006)
- [ ] T008 [US1] The wiring in `src/main.ts`: the tracking of each driven race, the store, the notice on each frame, hidden on the pause screens, dropped on the title and at a new race (D1, D9; FR-002, FR-004)

## Phase 3: User Story 2 - See them all (P1)

**Goal**: the list, from the title screen. **Independent test**: SC-005.

- [ ] T009 [US2] The screen `achievements`, its button, its action and the guard in `src/ui/screens.ts`, with tests in `tests/ui/screens.test.ts` (D13, D15; FR-007)
- [ ] T010 [US2] The title's rows and the list's Back in `src/ui/menu-layout.ts`, `achievementsLayout` in `src/ui/achievements-layout.ts`, with tests in `tests/ui/menu-layout.test.ts` (D12, D13; FR-007)
- [ ] T011 [US2] The list in `src/ui/achievements-dom.ts`, the marks in `src/ui/trophy.ts`, the labels in `src/ui/menu-dom.ts`, `src/style.css`, and the opening, the arrow keys and the resize in `src/main.ts` (D13, D14; FR-007)

## Phase 4: User Story 3 - Kept, and given to who already earned them (P1)

**Goal**: saved at the moment, and given by the best result. **Independent test**: SC-002, and a reload in SC-003.

- [ ] T012 [US3] Tests of SC-002 in `tests/save/achievements-store.test.ts`: the four bests, data missing, unreadable or unknown, storage that throws, twice earned, another page's kept, the best lost, the other keys untouched
- [ ] T013 [US3] What the best gives, at load and at each new best, in `src/main.ts` (D8; FR-003)

## Phase 5: User Story 4 - Online (P2)

**Goal**: the two online ones. **Independent test**: SC-006 on the local relay.

- [ ] T014 [US4] `onlineEarned` in `src/net/standings.ts` with tests of SC-001's online cases in `tests/net/standings.test.ts`, and its calls in `src/main.ts` (D6; FR-001, FR-002)
- [ ] T015 [US4] The notice in the out notice's place while watching, and on the standings, in `src/main.ts` (D9, D11; FR-004, FR-005)

## Phase 6: Polish

- [ ] T016 The debug view in `src/debug/api.ts` and `src/main.ts` as the contract says (FR-008)
- [ ] T017 [P] `docs/game-design.md` (FR-034, FR-037, User Story 8 scenario 4), `README.md`, `CLAUDE.md`, and notes at the replaced lines of specs 011 and 014 and their contracts
- [ ] T018 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; then SC-003 to SC-006 once each with Playwright, double taps and a swipe of the list included, the seeds' ticks checked again after the engine's merge, screenshots kept out of the repository

## Order

Phase 1, then US1, US2 and US3 in any order, then US4, then Phase 6. T002 and T003 can run beside T001. The smallest useful part is Phases 1, 2 and 4.
