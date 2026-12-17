# Tasks: Touch controls with a joystick, a brake button, portrait and landscape

**Input**: Design documents from `specs/006-touch-controls/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the pure logic and one Web QA check per acceptance scenario (constitution VI).

**Format**: `[ID] [P?] [Story] Description`; [P] tasks touch different files and can run in parallel.

## Phase 1: Foundational (blocking)

- [x] T001 [P] Add `brakeSide: 'left' | 'right'` to `Settings` (default `'left'`, missing or invalid reads `'left'`, serialized) in `src/ui/settings.ts`; tests in `tests/ui/settings.test.ts` (FR-004, SC-004)
- [x] T002 [P] Add the strings `brake`, `brakeLeft`, `brakeRight` in English and Portuguese in `src/ui/text.ts`; extend `tests/ui/text.test.ts` (FR-003, FR-004)
- [x] T003 [P] Create the pure `src/ui/touch-layout.ts` (constants, `TouchArea`, `steerFor`, `brakeRect`, `joystickCentre`, `onJoystickHalf`, `inRect`) with `tests/ui/touch-layout.test.ts`: SC-002's steering table, vertical moves, clamping at the side edge and under the horizon, the brake rect and its mirror (FR-002, FR-003, FR-006, SC-002, SC-004)

## Phase 2: User Story 1 - Joystick and brake (P1) 🎯 MVP

- [x] T004 [US1] Create `src/input/touch.ts`: the pure `reduceTouch`, `relayoutTouch`, `touchCommand`, `mergeCommands`, `knobX` and the window adapter `createTouch` (finger pointers only, first-touch hook, blur and hidden release) (FR-001, FR-002, FR-003, FR-007)
- [x] T005 [US1] `tests/input/touch.test.ts`: lift, cancel, slide into the other half, second finger, brake slip-off, a touch on the brake's half outside the button, relayout keep vs. turn, merge with the keyboard, and SC-006's live-vs-replayed race deep-equal (SC-002, SC-003, SC-006)
- [x] T006 [US1] Create `src/ui/touch-dom.ts` (the `#touch` layer: brake button, ring, knob created once; `layout`, `setLabel`, `update`, `show`, `view`; `readSafeInsets`) and its CSS in `src/style.css` (FR-003, FR-006, FR-007, research R8)
- [x] T007 [US1] Wire in `src/main.ts`: touch mode on the first finger touch, the race drive's merged command, the touch area from the window, the safe insets and the race camera's horizon, laid out on race start and resize (orientation change drops the joystick), the layer shown only on the race after the handover (FR-001, FR-005, FR-006)
- [x] T008 [US1] Debug snapshot: `touch`, `settings.brakeSide`, `viewport.orientation` and `'sides'` in the button ids in `src/debug/api.ts` and `src/main.ts` (FR-008, contract)

## Phase 3: User Story 3 - Portrait and landscape (P1)

- [x] T009 [US3] `scoreboardLayout` takes an optional `avoid` box, skipping places that overlap it; `src/ui/scoreboard-dom.ts` and `src/main.ts` pass the brake rect while touch is on; test in `tests/ui/scoreboard-layout.test.ts` (FR-005, research R5)

## Phase 4: User Story 2 - Swap the sides (P2)

- [x] T010 [US2] Screen machine: `ButtonId` `'sides'`, `MenuAction` `'toggleSides'`, `MenuInput` `{ kind: 'touch' }`, `ScreenState.touch`, `buttonsOf(screen, touch)` in `src/ui/screens.ts`; tests in `tests/ui/screens.test.ts` (FR-004)
- [x] T011 [US2] `menuLayout(screen, width, height, touch)` with the fifth options row and the logo shrinking in landscape in `src/ui/menu-layout.ts`; tests at 390 × 844 and 844 × 390 in `tests/ui/menu-layout.test.ts` (FR-005, research R7)
- [x] T012 [US2] `src/ui/menu-dom.ts`: the `sides` button, its label from `brakeSide`, layout and shown buttons following touch mode; `src/main.ts`: `toggleSides` saves the setting and lays out the controls and the scoreboard again (FR-004)

## Phase 5: Polish

- [x] T013 Update `README.md` (controls, playing on a phone, slice 6 from Next to Done) and `CLAUDE.md`'s architecture notes for `src/input/touch.ts` and the touch snapshot
- [x] T014 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [x] T015 Run [quickstart.md](./quickstart.md) once on `pnpm preview` with real touch input at 390 × 844 and 844 × 390 and the keyboard at 1280 × 720, both languages, no console errors; record the scoreboard and joystick measurement at 844 × 390

## Dependencies

T001–T003 first; T004 needs T003; T005 needs T004; T006 needs T002–T003; T007 needs T004, T006; T008 needs T007; T009 needs T007; T010 before T011 and T012; T012 needs T001, T002, T007; T013–T015 last.
