# Tasks: Pause a single-player race

**Input**: [plan.md](./plan.md) (decisions D1 to D11), [spec.md](./spec.md), [contracts/debug-api.md](./contracts/debug-api.md). One slice, one PR (`ui`, risk high). The tasks run in order unless marked [P]; every story builds on Phase 1.

**Tests**: requested by the spec (SC-001): its cases, and one per acceptance scenario a unit test can reach.

## Phase 1: Foundational

- [x] T001 The screens `pause` and `giveUp`, `paused`, `racing`, the actions and the 400 ms guard in `src/ui/screens.ts`, and `mayPause` in `src/ui/pause.ts` (D1, D2, D8; FR-001, FR-004, FR-005)
- [x] T002 [P] The texts in both languages in `src/ui/text.ts` (FR-002, FR-004, FR-005)
- [x] T003 The two screens' layout in `src/ui/menu-layout.ts`, and their buttons and text in `src/ui/menu-dom.ts` and `src/style.css` (D9; FR-004)
- [x] T004 Tests of T001 to T003 in `tests/ui/screens.test.ts`, `tests/ui/pause.test.ts` and `tests/ui/menu-layout.test.ts`: Esc and P (US1-1, US1-2), one press does one thing, no pause online, during Play's move or after the end, Options and the question and back (US4-1, US4-2, US4-3), second taps, the bounds at the three sizes (US2-4)

## Phase 2: User Story 1 - Pause and go on at the keyboard (P1)

**Goal**: Esc or P stops the race and it goes on from the same tick. **Independent test**: the same race paused and not paused is tick for tick the same.

- [x] T005 [US1] `release()` in `src/input/keyboard.ts` with tests in `tests/input/keyboard.test.ts`, the repeating key included (D4; FR-003; US1-3)
- [x] T006 [US1] The pause and the resume in `src/main.ts`: the loop's hold, the keys and fingers dropped, the live `racing`, the layout's area (D2, D3, D4; FR-001, FR-003)
- [x] T007 [US1] `tests/pause-race.test.ts`: SC-001's race of more than a day with its target met, stepped by `src/loop.ts` with five pauses, deep-equal to the one never paused (US1-4)

## Phase 3: User Story 2 - Pause and go on by touch (P1)

**Goal**: a pause button by the brake. **Independent test**: the button's place and its finger beside the joystick's.

- [x] T008 [US2] The pause finger in `src/input/touch.ts` and the button's place in `src/ui/touch-layout.ts` and `src/ui/online-layout.ts`, drawn in `src/ui/touch-dom.ts` and `src/style.css`, wired in `src/main.ts` (D10; FR-002)
- [x] T009 [US2] Tests in `tests/input/touch.test.ts` and `tests/ui/online-layout.test.ts`: the tap, the slide off, the joystick's finger untouched, a finger held through a pause, the place on either side (US2-1, US2-2, US2-3)

## Phase 4: User Story 3 - The phone rings (P1)

**Goal**: a hidden page pauses and waits; the sounds fall silent and return. **Independent test**: hide, show, resume.

- [x] T010 [US3] The hidden page pauses, and Play's camera move waits while hidden, in `src/main.ts` (D5; FR-006; US3-1)
- [x] T011 [US3] `hold()` in `src/audio/race-audio.ts`, `raceHold` in `src/audio/audio.ts` and its call in `src/main.ts` (D6, D7; FR-007)
- [x] T012 [US3] Tests in `tests/audio/race-sounds.test.ts`: silence with a cue under way, the counts and the pitch after the resume, no second copy of a loop, counts reset for the next race after giving up (US3-2)

## Phase 5: User Story 4 - Options or giving up from the pause (P2)

**Goal**: Options over the paused race, and giving up. **Independent test**: change the language and go back; give up and read the best.

- [x] T013 [US4] `resultNow` in `src/core/days.ts`, used by `src/core/race.ts`, with tests in `tests/core/days.test.ts` (D11; FR-005; US4-3)
- [x] T014 [US4] Giving up in `src/main.ts`: the best saved, the title opened (FR-005)

## Phase 6: Polish

- [x] T015 The debug view in `src/debug/api.ts` and `src/main.ts` as `specs/017-pause-race/contracts/debug-api.md` says (FR-008)
- [x] T016 [P] `README.md` (the controls) and `CLAUDE.md` (the pause in the architecture and the debug view)
- [x] T017 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; then SC-002 to SC-006 once each on the production build with Playwright, double taps included, with screenshots kept out of the repository
