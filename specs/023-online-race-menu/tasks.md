# Tasks: A menu during an online race, while the race goes on

**Input**: [plan.md](./plan.md) (decisions D1 to D11), [spec.md](./spec.md), [contracts/debug-api.md](./contracts/debug-api.md). One slice, one PR (`ui`, risk high). The tasks run in order unless marked [P]; every story builds on Phase 1.

**Tests**: requested by the spec (SC-001): its cases, and one per acceptance scenario a unit test can reach. The multi-page scenarios (US1-5, US2-3 to US2-5 on the other pages, US3-3) are Web QA's (SC-002 to SC-005).

## Phase 1: Foundational

- [x] T001 The menu's reducer in `src/ui/race-menu.ts`: views, buttons in Tab order, the keys, the toggle, the presses, the close, and the highlight rules (D1, D2, D3; FR-001, FR-002, FR-004)
- [x] T002 [P] The texts in both languages in `src/ui/text.ts`: the heading, the line, Continue, the volume line, Leave race, the question and the Menu button's label (FR-003, FR-004)
- [x] T003 [P] The places of the panel and of the Menu button in `src/ui/online-layout.ts` (`raceMenuLayout`, `menuButtonLayout`) (D4, D5; FR-006)
- [x] T004 The panel's DOM in `src/ui/race-menu-dom.ts` and `src/style.css`, created once, presses by `onPress`, `pointerdown` kept from the touch controls (D6, D10; FR-002, FR-006)
- [x] T005 Tests of T001 and T003 in `tests/ui/race-menu.test.ts` and `tests/ui/online-layout.test.ts`: every key open and closed, in the question and while watching; the places at 1280 × 720, 390 × 844 and 844 × 390 with 2 to 8 players, the brake on either side, against every rule of FR-006 (SC-001)

## Phase 2: User Story 1 - Turn the sound down without stopping (P1)

**Goal**: the menu opens over the race that goes on, by key and by touch, and changes the sound and the language. **Independent test**: a room of three pages (SC-002).

- [x] T006 [US1] Wire the menu in `src/main.ts`: the window's keys while an online race is on top, the touch Menu button through `TouchArea.pause` and `onPause`, the settings through `act`, the quick choice closed on open, the rows hidden in portrait while open, layout on resize (D2, D4, D7, D9; FR-001 to FR-003, FR-006; US1-1 to US1-4)
- [x] T007 [US1] The Menu button's mark and label in `src/ui/touch-dom.ts` and `src/style.css` (D4; FR-006)

## Phase 3: User Story 2 - Leave the race (P1)

**Goal**: Leave race asks once and takes the player out of the room. **Independent test**: rooms of three and two pages (SC-004).

- [x] T008 [US2] The question and the leave in `src/main.ts`: the save of `resultNow`, `leaveOnline`, the title screen; the menu closed by the own end, the standings and a new race (D8, D9; FR-004, FR-005; US2-1 to US2-3)

## Phase 4: User Story 3 - The menu while watching (P2)

**Goal**: Esc, P and the watching Menu open the menu instead of leaving. **Independent test**: an elimination in a room of three (SC-005).

- [x] T009 [US3] `src/net/watch.ts` gives no action for Esc; `main.ts` routes the watching view's Menu button and Esc and P to the menu, and its Leave race to the room's leave, with no save (D2, D8; FR-005; US3-1 to US3-3), tested in `tests/net/watch.test.ts`

## Phase 5: Polish

- [x] T010 [P] `raceMenu` and `touch.menu` in the snapshot (`src/debug/api.ts`, `src/main.ts`) (D11; FR-008)
- [x] T011 [P] `docs/game-design.md` (User Story 10 scenarios 10 and 12, FR-087, the online summary), `README.md` (controls, roadmap) and `CLAUDE.md` (FR-007)
- [x] T012 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
