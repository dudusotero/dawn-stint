# Tasks: Snow and fog

**Input**: Design documents from `specs/009-snow-fog/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (constitution III, SC-001) and the pure look; Web QA plays [quickstart.md](./quickstart.md) once.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm `pnpm install`, `pnpm test` and `pnpm typecheck` pass on the branch before changes (no file)

## Phase 2: Foundational (blocking)

- [x] T002 Create `src/core/weather.ts`: `WeatherPlan` (data-model.md `WeatherPlan.seed`), `Stretch` (data-model.md `Stretch.kind`, `Stretch.start`, `Stretch.end`), the windows and lengths, `weatherPlan(seed)`, `dayStretches(seed, day)` per research R1, `weatherAt(plan, tick)`, `stretchTicks`, `nextStretch(plan, tick)`, `SNOW_STEER_SHARE`, `SLIDE_RATE`
- [x] T003 Add `weather: WeatherPlan | null` to `RaceState` and `weather?: boolean` to `RaceOptions` in `src/core/race.ts`; the title drive's race has none in `src/core/title-drive.ts`
- [x] T004 [P] Unit tests in `tests/core/weather.test.ts`: 1000 seeds × 20 days inside the windows, lengths 15 to 25 on whole seconds, at least 5 distinct starts and lengths, same seed same stretches, `weatherAt` at the boundaries, `nextStretch`, two races with different inputs report the same weather at every tick of a day, title drive has none (SC-001)

## Phase 3: User Story 1 - Snow in the daylight (P1)

**Goal**: one snow stretch per day that halves the steering rate and makes a release slide, seen coming as a white front with flakes.

**Independent test**: quickstart step 1.

- [x] T005 [US1] Add `slideTo` (data-model.md `CarState.slideTo`) to `CarState` and the snow handling to `stepCar` in `src/core/car.ts` (research R2), the barrier clearing it
- [x] T006 [US1] Pass the new tick's snow from `stepRace` to `stepCar` in `src/core/race.ts`; clear `slideTo` in `applyCrash` (`src/core/crash.ts`) and the side contacts (`src/core/contact.ts`)
- [x] T007 [P] [US1] Update the CarState fixtures in `tests/core/contact.test.ts` and `tests/core/crash.test.ts` with `slideTo: null`
- [x] T008 [US1] Unit tests in `tests/core/snow-handling.test.ts`: SC-001's numbers (7.5° dry and 3.75° snow after 15 ticks, the release at 8° reaching 0 in 30 ± 1 ticks with 1.2 to 1.6 m sideways against < 0.05 m dry, the release 10 ticks before the end finishing after it and staying 0, a no-steer tick in snow equal to dry, the speed equal with any command, 15°/s > 9.2°/s), a crash ending a slide, seed 3's crash still at tick 921
- [x] T009 [P] [US1] Create `src/render/weather-look.ts` (pure): `snowLook` (data-model.md `SnowLook.front`, `SnowLook.base`, `SnowLook.sign`, `SnowLook.whiteAtCar`, `SnowLook.mountains`, `SnowLook.flakes`) per research R3 and R8, with the shared constants
- [x] T010 [US1] Extend `src/render/bend.ts`: the weather uniforms in `BendUniforms`, the flat-world varying, the snow term after `color_fragment` with per-material tint and mix, the fog term at `fog_fragment` (mode `mix` or `fade`), the cache key per mode (research R4, R5)
- [x] T011 [US1] Give the snow tints in `src/render/road-mesh.ts` and `src/render/props.ts` (research R4); the fade mode for the vehicles' shadows in `src/render/vehicles.ts` and the lamp glow in `src/render/lamp-meshes.ts`
- [x] T012 [P] [US1] Create `src/render/snowfall.ts`: one `Points` of 400 flakes with a soft texture, rewritten in place per draw, opacity from the look, draw range 400 or 200 (research R8)
- [x] T013 [US1] Whiten the mountains in `src/render/backdrop.ts` (research R6)
- [x] T014 [US1] Wire the snow in `src/render/stage.ts`: `setWeather(plan)`, the uniforms per draw from `snowLook` at the pose's tick (never the debug offset), the flakes, `snow()`; `effects().flakes`; `info().renderer.programs`

## Phase 4: User Story 2 - Fog in the night (P1)

**Goal**: one fog stretch per night that hides the horizon and everything 25 m or more from the car, beam included.

**Independent test**: quickstart step 2.

- [x] T015 [US2] Add `fogLook` and `fogFactor` (data-model.md `FogLook.amount`, `FogLook.clear`, `FogLook.hidden`) to `src/render/weather-look.ts` (research R5)
- [x] T016 [US2] Fade the sky rows, stars, sun, moon and mountains into the fog's colour in `src/render/backdrop.ts` (research R6)
- [x] T017 [US2] Wire the fog in `src/render/stage.ts`: the fog uniforms per draw, the backdrop's fog, `fog()`, each drawn vehicle's `fogHidden` from its footprint's nearest point
- [x] T018 [P] [US2] Unit tests in `tests/render/weather-look.test.ts`: the fronts (60 m at 3 s before, ≤ 40 m from 2 s before, 0 at the start, white behind within 1 s, the clear front mirrored), the flakes' opacity, the fog's amount (0 → 1 over 3 s, 1, → 0 at the end), its distances (15 and 25 at 1, 60 at 0) and factor (0 within 15 m, 1 from 25 m at amount 1)

## Phase 5: User Story 3 - The same weather for everyone, on every device (P2)

**Goal**: the snapshot proves the weather is the seed's alone and Reduce effects halves only the flakes.

**Independent test**: quickstart steps 3 to 5.

- [x] T019 [US3] Add the contract's types to `src/debug/api.ts` (`RaceSnapshot.weather`, `snow`, `fog`, `fogHidden`, `effects.flakes`, `renderer.programs`)
- [x] T020 [US3] In `src/main.ts`: `stage.setWeather` beside every `setTraffic` (the race's plan, null on the title drive), `race.weather` in `raceSnapshot`, `snow` and `fog` from the stage
- [x] T021 [US3] Reduce effects halves the flakes through `stage.setReduced` in `src/render/stage.ts`

## Phase 6: Polish

- [x] T022 [P] Update `README.md` (snow and fog in how to play; slice 8 moved to Done) and the architecture notes in `CLAUDE.md`
- [x] T023 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [x] T024 Play [quickstart.md](./quickstart.md) once on `pnpm preview` with Playwright; take the SC screenshots at 1280 × 720, 390 × 844 and 844 × 390 outside the repository; look at the full-fog screenshots and record the clear distance decision in research R7

## Dependencies

- Phase 2 blocks everything. US1's T005 → T006 → T008; T009 → T010 → T011, T014; T012 → T014. US2 needs T010 and T014 (the shader terms and the stage). US3 needs US1 and US2's stage API. Polish last.

## Parallel examples

- After T003: T004, T005 and T009 touch different files.
- In US1: T007, T009 and T012 together.

## Implementation strategy

MVP is US1 (the snow, rules and look); US2 adds the fog on the same shader patch; US3 is the snapshot and Reduce effects. One slice, one PR.
