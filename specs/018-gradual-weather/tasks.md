# Tasks: Snow and fog come and go gradually

**Input**: [plan.md](./plan.md) (decisions D1 to D11), [spec.md](./spec.md), [contracts/debug-api.md](./contracts/debug-api.md). One slice, one PR (`ui`, risk high). The tasks run in order unless marked [P]; every story builds on Phase 1, and US4 on the three before it.

**Tests**: requested by the spec (SC-001, SC-002): the rules and the ramps, and one per acceptance scenario a unit test can reach.

## Phase 1: Foundational

- [ ] T001 The three durations and `snowCover(plan, tick)` in `src/core/weather.ts` (D1, D2; FR-001)
- [ ] T002 Tests of T001 in `tests/core/weather.test.ts`: SC-001's key moments, change per tick and full snow over 1000 seeds and 20 days; the stretches of spec 009 unchanged against fixed values

## Phase 2: User Story 1 - The snow builds up and melts away (P1)

**Goal**: an even whitening with no front. **Independent test**: the reported cover and the pictures, second by second.

- [ ] T003 [US1] `snowLook`, `coverAhead`, the mountains and the flakes' share in `src/render/weather-look.ts` (D4, D5; FR-003)
- [ ] T004 [US1] The shader's cover in `src/render/bend.ts` and its uniforms in `src/render/stage.ts` (D4; FR-003, FR-008)
- [ ] T005 [US1] The number of flakes in `src/render/snowfall.ts` (D5; FR-003, FR-006)
- [ ] T006 [US1] The two-toned barriers in `src/render/props.ts`, with `applyBend`'s product kept within 1 (D6; FR-003)
- [ ] T007 [US1] The tracks by the cover at their place in `src/render/dust-trail.ts` and the dust below cover 0.5 in `src/loop.ts` and `src/render/lively.ts` (D8; FR-003)
- [ ] T008 [US1] Tests in `tests/render/weather-look.test.ts`, `tests/render/bend.test.ts`, `tests/render/lively.test.ts` and `tests/assets/palette.test.ts`: flakes, then far, then near (US1-1), no step along the road (US1-2), the melt (US1-3), the contrast of the lines, the edges and the barriers at every cover (US1-4)

## Phase 3: User Story 2 - The car answers the snow that is seen (P1)

**Goal**: steering, release and tyre sound follow the cover. **Independent test**: steer and release at several covers.

- [ ] T009 [US2] The steering share and the release by the cover in `src/core/car.ts`, fed by `src/core/race.ts` (D3; FR-002)
- [ ] T010 [US2] Tests in `tests/core/snow-handling.test.ts`: SC-002 with US2-1 to US2-4, covers 0 and 1 equal to the car before this feature, seed 3's crash at tick 921
- [ ] T011 [US2] The two tyre sounds in `src/audio/race-mix.ts` and `src/audio/race-audio.ts` (D9; FR-005)
- [ ] T012 [US2] Tests of T011 in `tests/audio/race-mix.test.ts`: the levels at covers between 0 and 1, on the road, braking and on the shoulder, and no jump through a stretch

## Phase 4: User Story 3 - The fog closes in and lifts (P1)

**Goal**: an even 8 s haze at fixed distances. **Independent test**: the reported amount and the pictures, second by second.

- [ ] T013 [US3] `fogLook` and `fogFactor` in `src/render/weather-look.ts`, the fixed distances in `src/render/bend.ts` and `src/render/stage.ts` (D7; FR-004)
- [ ] T014 [US3] Tests in `tests/render/weather-look.test.ts`: SC-001's fog with US3-1 to US3-3, never together with the snow

## Phase 5: User Story 4 - The same weather for everyone (P2)

**Goal**: the same race on every page. **Independent test**: two runs of one seed and one list of commands.

- [ ] T015 [US4] Tests in `tests/core/online-determinism.test.ts`: a whole day steered through the snow and the fog is the same in two runs, and an away car sent as data in the middle of the ramp steps on as the original (FR-006; US4-1). US4-2 is checked on the drawn picture in T019

## Phase 6: Polish

- [ ] T016 The debug view in `src/debug/api.ts`, `src/main.ts` and `src/render/stage.ts` as `specs/018-gradual-weather/contracts/debug-api.md` says (FR-007)
- [ ] T017 [P] `docs/game-design.md` (D11), `README.md` and `CLAUDE.md` where they describe the weather
- [ ] T018 `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`
- [ ] T019 SC-003 to SC-006 once each on the production build with Playwright, the screenshots of SC-005 looked at and kept out of the repository
