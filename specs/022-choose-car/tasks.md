# Tasks: Choose your car: three cars, each with its own engine

**Input**: [plan.md](./plan.md) (decisions D1 to D17), [spec.md](./spec.md), [contracts/debug-api.md](./contracts/debug-api.md). One slice, one PR (`ui`, risk high). The tasks run in order but for those marked [P]; every story builds on Phase 1, and US3 also on US2's models.

**Tests**: requested by the spec (SC-001, SC-002, the colours of SC-004, the layouts of SC-003).

## Phase 1: Foundational

- [ ] T001 The three cars, `carOr` and `steppedCar` in `src/assets/cars.ts`; the `car.*` and `engine.*` keys and the repaints in `src/assets/manifest.ts`, with tests in `tests/assets/manifest.test.ts` and `tests/assets/cars.test.ts` (D1, D2, D4; FR-001, FR-006)
- [ ] T002 [P] `car` in the settings in `src/ui/settings.ts`, with tests in `tests/ui/settings.test.ts` and `tests/save/settings-store.test.ts`: each car, none, unknown, another type, unreadable text, blocked storage, the other fields kept (FR-004, SC-001)
- [x] T003 [P] The names, the button and the arrows' names in both languages in `src/ui/text.ts` (FR-001, FR-002)
- [ ] T004 [P] The repaint of a cell in `src/render/repaint.ts`, with a test of its tones in `tests/render/repaint.test.ts` (D5; FR-005)

## Phase 2: User Story 1 - Choose a car by seeing and hearing it (P1)

**Goal**: the car screen, with the car on the road, its name and its engine. **Independent test**: SC-003.

- [ ] T005 [US1] The models on demand in `src/render/car-models.ts`, used by `src/render/car.ts`; `setCar`, `loadCars` and the drawn car's box in `src/render/stage.ts` (D6, D7, D17; FR-004, FR-005, FR-008)
- [ ] T006 [US1] The blocks of engines B and C in `src/audio/engine-drive.ts`; the rendering in steps in `src/audio/engine-sound.ts`; the engines prepared once in `src/audio/engines.ts`; the engine's loops in `src/audio/engine-voice.ts`, used by `src/audio/race-audio.ts` (D10, D11; FR-006, FR-008)
- [ ] T007 [US1] The preview in `src/audio/engine-preview.ts`, the music turned down and the hidden page in `src/audio/audio.ts`, with tests in `tests/audio/engine-preview.test.ts`: from rest through three changes up, 5 s, a step and leaving end it, one engine at a time, a hidden page, the mute, prepared once (D12, D13; FR-003)
- [ ] T008 [US1] The screen `car`, its buttons, arrows and the guard, also for Options, in `src/ui/screens.ts`, with tests in `tests/ui/screens.test.ts` (D14, D16; FR-002)
- [ ] T009 [US1] The title's rows and the car screen's places in `src/ui/menu-layout.ts`, with tests in `tests/ui/menu-layout.test.ts`: the rows, the sizes, the longest name at 20 px or more (D14, D15; FR-002)
- [ ] T010 [US1] The name and the new buttons in `src/ui/menu-dom.ts` and `src/style.css` (D14; FR-002)
- [ ] T011 [US1] The wiring in `src/main.ts`: `applyCar`, the steps saved at once, the preview, the models asked for (D8; FR-002 to FR-004)

## Phase 3: User Story 2 - Race with it (P1)

**Goal**: each car drawn as well as today's and with its own engine, and the same race. **Independent test**: SC-004 and SC-006.

- [ ] T012 [US2] The wine red on the traffic's `sedan` and `delivery-flat` in `src/render/vehicles.ts` (D4; FR-005)
- [ ] T013 [US2] Tests of the colours and the boxes as read from the models, the textures and the palette in `tests/render/car-colors.test.ts`: every pair of FR-005, car 1 included, the wine red against the rest of the traffic, and each side within 0.05 m (D3, D4; FR-005, SC-004)
- [ ] T014 [US2] Tests of SC-002 for engines B and C in `tests/audio/engine.test.ts`, with the 3 MB and the preparation in steps; engine A's stay (FR-006, SC-002)
- [ ] T015 [US2] The race's engine made ready at Play and at an online race's start in `src/audio/audio.ts` and `src/main.ts`; a test that nothing in `src/core/` takes a car and that a day's race is the same with each choice in `tests/core/car-choice.test.ts` (D10, D11; FR-001, SC-001)

## Phase 4: User Story 3 - See everyone's car online (P2)

**Goal**: every ghost is its player's car. **Independent test**: SC-005 on the local relay.

- [ ] T016 [US3] The car in `hello`, in the seat and in the room's list, in `src/net/protocol.ts`, `src/net/room.ts` and `worker/room-object.ts`, and sent by `src/net/session.ts`, with tests in `tests/net/`: each car, none, unknown, an extra key refused, the seat's car after a return and a rematch, the status's text unchanged (D9; FR-007, SC-001)
- [ ] T017 [US3] The ghosts drawn with each player's model in `src/render/ghosts.ts`, the car to draw in `src/main.ts`, and the choice of the ghosts to draw as a pure function in `src/net/ghost.ts` with tests in `tests/net/ghost.test.ts`, a watcher's included (D6, D7; FR-007, SC-001)
- [ ] T018 [US3] The page's own car as the room's list gives it, in `src/main.ts` (D8; FR-004)

## Phase 5: Polish

- [ ] T019 The snapshot of the contract in `src/debug/api.ts`, `src/main.ts` and `src/render/stage.ts` (FR-008)
- [ ] T020 [P] `docs/game-design.md` (FR-008, FR-034, sections 7, 9 and 11), `README.md`, `CLAUDE.md`, `CREDITS.md`, and a note at each replaced line of specs 003, 010, 013 and 020
- [ ] T021 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [ ] T022 SC-003 to SC-006 once each on the production build with the local relay, with the draw calls, programs, lights and textures of `main` beside them, and the screenshots looked at

## Dependencies

Phase 1, then US1, US2 and US3 in order: US2's race uses US1's models and engines, US3's ghosts US1's models. T002 to T004 can run side by side, and T020 once the behaviour is settled. US1 alone is already a feature to show; the PR carries all three.
