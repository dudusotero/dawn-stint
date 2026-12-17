---
description: "Task list for driving on the winding road, with the shoulder and the barrier"
---

# Tasks: Drive on the winding road, with the shoulder and the barrier

**Input**: Design documents from `specs/002-winding-road/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: proportionate (constitution VI): unit tests for the core rules (trigonometry, road, car, race, ticks, scenery), the keyboard ramp and the pure framing and visible-road math, plus one Web QA check per acceptance scenario (quickstart.md). Three.js is never loaded in unit tests. Nothing is built or tested for the spec's "Later" items.

**Order**: the three user stories are all P1. Phases follow their dependencies rather than their numbers: the core rules first (Foundational), then the road and the camera on screen (US2, US3), then the keyboard and the loop that make the car drive (US1), which needs both.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 (drive with the keyboard), US2 (the winding road, the shoulder and the barrier), US3 (the camera follows the car)

---

## Phase 1: Setup

Nothing to set up: no new dependency, tool or configuration (plan.md Technical Context). `src/input/` is created by T022.

---

## Phase 2: Foundational (blocking prerequisites): the core rules

**Purpose**: every rule of the feature as deterministic, plain-data core modules with their unit tests. No visible change; the page still shows spec 001's still scene.

- [ ] T001 [P] Implement deterministic `sin(x)` and `cos(x)` in `src/core/trig.ts` per data-model.md Trigonometry and research R4 (reduce by whole turns with `Math.round`, fold into [−π/2, π/2], Taylor polynomial to x¹³ in Horner form; `cos(x) = sin(x + π/2)`); only `+ − × /` and `Math.round`, so the `src/core` lint rules pass
- [ ] T002 [P] Unit test `tests/core/trig.test.ts`: within 1e-9 of `Math.sin`/`Math.cos` from −2π to 2π every 0.001 rad and at every multiple of π/4; `sin(−x) = −sin(x)` and `cos(−x) = cos(x)` exactly
- [ ] T003 Implement the endless road in `src/core/road-path.ts` (depends on T001): `RoadPath`, `RoadSegment`, `createRoadPath`, `ensureRoad`, `segmentAt`, `headingAt` (closed form), `curvatureAt`, `curvesUntil`, `roadAt` and `sampleCentreLine` as in plan.md "Core rules", with the fields and rules of data-model.md `RoadPath.seed`, `RoadPath.rng`, `RoadPath.segments`, `RoadPath.recentSides`, `RoadSegment.kind`, `RoadSegment.start`, `RoadSegment.length`, `RoadSegment.headingStart`, `RoadSegment.headingEnd`, `RoadSegment.side` and `RoadSegment.peakCurvature`, and the constants listed there; RNG from `src/core/rng.ts` only, sine and cosine from `src/core/trig.ts` only
- [ ] T004 Unit test `tests/core/road-path.test.ts` (depends on T003), covering SC-002's road part over seeds 1 to 20 and the first 20 km of each: |heading| ≤ 7° at every metre; heading change over 0.5 m ≤ `MAX_CURVATURE × 0.5` (no corner) and curvature change over 0.5 m ≤ `MAX_CURVATURE / 20 × 0.5` (gradual sharpness); every window of `TOP_SPEED × 30 s` (1200 m, stepped by 10 m) holds at least three curve starts with both sides; curve lengths and peak curvatures not all equal; never three curves in a row to the same side; a straight follows every curve; the same seed gives deep-equal segments and `curvesUntil(2000)`, seeds 1 and 2 give different ones; `curvesUntil` lists exactly the curve segments, one entry per curve segment; `roadAt` agrees with the segment kinds; `sampleCentreLine` gives (0, 0) at the anchor, `z` strictly increasing with `s`, and the same relative position between two grid points whatever the anchor
- [ ] T005 Implement the car's motion in `src/core/car.ts` (depends on T001, T003): `CarState` with data-model.md `CarState.distance`, `CarState.offset`, `CarState.speed`, `CarState.heading` and `CarState.surface`, the constants of data-model.md CarState, and `stepCar(car, command, previousSteer, path)` in the order data-model.md gives (steering yaw scaled by speed and bounded at 8°, heading set to the road's on release, speed caps by surface, brake, move with `trig.ts`, barrier clamp at 7.025 m with the heading set parallel, surface); edges derived from `ROAD_LAYOUT` and `startCarPlace` of `src/core/road.ts`
- [ ] T006 Unit test `tests/core/car.test.ts` (depends on T005), the core side of SC-001 and SC-003 on both sides of the road: rest to ≥ 99% of top speed in 3 to 6 s of ticks with no key, then constant; on a straight, steering right for 60 ticks lowers the offset and left raises it, and after release the offset changes by < 0.05 m in 60 ticks; a stopped car's offset does not change while steering; brake with left for 60 ticks lowers the speed every tick while the offset rises, and after release the speed rises every tick to the top; on the shoulder the drop per tick ≤ 2% of top speed and the speed settles at 35% (±1%) within 2 to 4 s, braking takes it lower; at the barrier |offset| never exceeds 7.025, the speed settles at 20% (±1%), and steering away leaves the barrier within 60 ticks; with no key from the start of a curve the car goes onto the shoulder on the curve's outer side; a driver that only steers (a simple controller in the test, never braking) keeps the car on the road at top speed over the first 20 km of seeds 1 to 20, and in the first 1800 ticks from rest it passes the start of at least three curves with both sides (SC-002, "the first 30 seconds of a race")
- [ ] T007 Implement `src/core/race.ts` (depends on T005): `InputCommand` with data-model.md `InputCommand.steer` (an integer clamped to ±`STEER_MAX`) and `InputCommand.brake`; `RaceState` with data-model.md `RaceState.seed`, `RaceState.tick`, `RaceState.car` and `RaceState.lastCommand`; `createRace(seed)`, `stepRace(state, command, path)` (pure, returns a new state; passes `lastCommand.steer` as the previous steering) and `advanceRace(state, commands, path)`
- [ ] T008 Unit test `tests/core/race.test.ts` (depends on T007), SC-006's core part: two runs of 10 000 ticks from one seed with one generated command sequence (none, right, brake with left, left, none in turn) are deep-equal at every tick; `advanceRace` in groups of 1, 7 and 100 gives the same states as one tick at a time; the state survives a JSON round trip; a steering of 40 or 2.5 is clamped to an integer within ±15
- [ ] T009 [P] Implement the tick accumulator `src/core/ticks.ts`: `TICK_MS`, `MAX_CATCH_UP_MS = 750`, `TickClock` with data-model.md `TickClock.carryMs`, and `advanceClock(clock, elapsedMs)`; it is given the elapsed time and never reads a clock
- [ ] T010 [P] Unit test `tests/core/ticks.test.ts`: a 5000 ms gap gives at most 45 ticks (SC-006); 300 frames of 16.7 ms and 150 of 33.3 ms each give 300 ± 1 ticks with the carry staying under one tick; a 0 ms frame gives 0 ticks
- [ ] T011 [P] Change `src/core/scenery.ts` to `sceneryBetween(seed, layout, from, to)` and `SCENERY_WINDOW` per data-model.md Scenery and research R8, with data-model.md `SceneryItem.kind`, `SceneryItem.s`, `SceneryItem.offset`, `SceneryItem.scale` and `SceneryItem.quarterTurns` (slot of 6.25 m per side, RNG seeded by an integer hash of seed, slot and side with `Math.imul`); keep `placeScenery(seed, layout)` as a thin wrapper over the window −10 to 90 m (x = offset, z = s) until T019 removes it, so the page still builds
- [ ] T012 [P] Rewrite `tests/core/scenery.test.ts`: the same seed and window give deep-equal items; two overlapping windows agree on their shared slots; a different seed differs; every item is beyond a barrier (|offset| ≥ `barrierOffset + 2`); 16 items per side in every 100 m

**Checkpoint**: `pnpm lint && pnpm typecheck && pnpm test` green; the page still shows the still scene.

---

## Phase 3: User Story 2 - The winding road, the shoulder and the barrier (Priority: P1), on screen

**Goal**: the render draws the road, the barriers, the dashes, the trees and the rocks from the core around a floating origin on the road's centre line at the car (research R6), with fixed vertex and instance counts, and reports the road visible ahead. The car still stands at the start (the loop comes in Phase 5), so the picture at load is spec 001's, now built from the core's road.

**Independent test**: spec 001's quickstart scenarios 1, 2 and 4 still pass at the three sizes, `view.visibleAhead.seconds ≥ 1` at each, and the screenshot shows the start straight with the first curve's bend toward the horizon when it is within view.

- [ ] T013 [P] [US2] Implement the pure `visibleAhead(samples, frame, aspect)` in `src/render/visible-ahead.ts` (no Three.js import) per data-model.md "Visible road ahead": walk the centre-line samples ahead of the anchor with `projectShare` and stop at the first one outside the viewport or beyond the horizon tangent distance along the camera's heading
- [ ] T014 [P] [US2] Unit test `tests/render/visible-ahead.test.ts` (FR-006): with `frameFor` at the aspects of 1280 × 720, 390 × 844 and 844 × 390, the road visible ahead is ≥ `TOP_SPEED × 1 s` for straights at −7°, 0° and +7° and, using `createRoadPath` and `sampleCentreLine` for seeds 1 to 5, at every 10 m over the first 5 km
- [ ] T015 [P] [US2] Rewrite `src/render/road-mesh.ts` per plan.md "Render" and data-model.md "Drawn window": the asphalt, shoulders and edge lines built once with fixed vertex counts over 20 m behind to 120 m ahead (rows every 2 m on a grid fixed to the road), `update(samples)` rewriting vertex x and z from `sampleCentreLine` (normals stay up); a fixed pool of lane-dash quads at road distances that are multiples of 9 m (3 m dash), unused ones collapsed; the ground a static plane without the hole; road layers with `polygonOffset`; every material still through `applyBend`, `frustumCulled = false`
- [ ] T016 [P] [US2] Rewrite `src/render/props.ts`: barrier rails as ribbons on the same rows rewritten by `update(samples)` (inner face at ±`barrierOffset` along the road's normal); posts every 4 m of road distance and trees and rocks as `InstancedMesh` pools of fixed size whose matrices and `count` are set per frame from `sceneryBetween` over `SCENERY_WINDOW` and the samples; manifest keys `road.barrier`, `scenery.tree`, `scenery.rock` unchanged; nothing ever overhangs a barrier toward the road
- [ ] T017 [P] [US2] Change `src/render/car.ts` so `loadCar` loads, scales and bends the model without placing it (the stage places it each frame); wheels still untouched (later slices pick them by full node name, research R6 of spec 001)
- [ ] T018 [US2] Rework `src/render/stage.ts` (depends on T013, T015–T017): `createStage(canvas, { seed, path })` and `draw(pose)` with the data-model.md CarPose: sample the centre line around the pose's distance (floating origin), update the road mesh and the props, place the car at its offset along the road's normal turned by its heading, move the sun's target and shadow camera with the car, render; keep the single shadow caster and the pixel-ratio cap; `view()` measured at the last pose per contracts/debug-api.md "How values are measured", adding `visibleAhead` (metres and seconds at `TOP_SPEED`), `roadAhead` and `farthestScenery` as road distances ahead of the car
- [ ] T019 [US2] In `src/main.ts` and `src/debug/api.ts` (depends on T007, T011, T018): create the road path and the race (`createRace(seed)`), pass the path to the stage and draw the start pose; remove `placeScenery` from `src/core/scenery.ts`; extend the snapshot types with `view.visibleAhead` and fill `core.car` from the race's car (lane its centre is in, x = offset, z = distance) and `core.sceneryCount` from the items drawn, as the contract says

**Checkpoint**: at load the three sizes meet spec 001's checks and `view.visibleAhead.seconds ≥ 1`; `renderer` counts equal before and after a resize sequence.

---

## Phase 4: User Story 3 - The camera follows the car (Priority: P1)

**Goal**: the camera stays anchored on the road's centre line at the car with spec 001's fixed orientation, and every spec 001 check holds at any pose, size and resize.

**Independent test**: the framing unit test's drive checks; in the browser, once Phase 5 makes the car drive, quickstart scenarios 5 and 6.

- [ ] T020 [P] [US3] Extend `tests/render/framing.test.ts` with the drive checks of research R2 and R7 (FR-005, FR-007, SC-004): for the aspects of 1280 × 720, 390 × 844, 844 × 390 and the five aspects between them already tested, with the road straight at −7°, 0° and +7° and the car (1.95 × 3.83 × 1.65 m, turned with the road) at offsets −7.025, 0 and +7.025: the car box inside the viewport with its top share > 0.5; both barriers' x shares at the car's line in [0, 1]; the centre line's angle from the screen vertical in [5°, 45°]; the car's x share larger at a lower offset (steering right moves it right)
- [ ] T021 [US3] In `src/render/stage.ts` (depends on T018): `resize()` re-frames with `frameFor` and redraws the last pose, reusing every geometry, material and texture; `view()` reads the last drawn pose so its values are current after a resize or a step; confirm `renderer.info.memory` stays equal across draws at different distances and across resizes (FR-007)

**Checkpoint**: unit tests green; resizing at load keeps spec 001's picture with the same memory counts.

---

## Phase 5: User Story 1 - Drive the car with the keyboard (Priority: P1) 🎯 MVP

**Goal**: the race starts when the scene is ready; the car accelerates by itself, steers and brakes with the keyboard, in fixed ticks at real time; `window.__dawn` reports the race and can pause, resume and step it.

**Independent test**: quickstart scenarios 1 and 2, then 3 to 8 for US2 and US3 now that the car drives.

- [ ] T022 [P] [US1] Create the keyboard adapter `src/input/keyboard.ts` per data-model.md Keyboard and research R9: pure `nextSteer(previous, left, right)` producing data-model.md `InputCommand.steer`; `createKeyboard(target)` with `command()` (once per tick, also giving data-model.md `InputCommand.brake`) and `dispose()`; keys by `event.code` (`ArrowLeft`/`KeyA`, `ArrowRight`/`KeyD`, `ArrowDown`/`KeyS`), the arrows' default prevented, every key released on `blur` and on `visibilitychange` to hidden; the module touches no DOM at import
- [ ] T023 [P] [US1] Unit test `tests/input/keyboard.test.ts` for `nextSteer`: holding one side reaches ±15 in 15 calls (within 30 ticks, SC-001) and stays; release gives 0 at once; switching sides restarts at ±1; both sides held give 0
- [ ] T024 [US1] Implement the loop adapter `src/loop.ts` per plan.md "Loop" and data-model.md Loop (depends on T007, T009, T018, T022): `requestAnimationFrame` with `performance.now()`, ticks from `advanceClock` each with `keyboard.command()`, nothing ticks until `stage.isReady()`; the pose drawn interpolated between the previous and current tick by `carryMs / TICK_MS`, exact when paused; `pause()`, `resume()` (restarts the clock from now with an empty carry), `step(ticks)` (while paused only: runs the ticks, then draws once), `state()`, `isPaused()`
- [ ] T025 [US1] Extend `src/debug/api.ts` to contracts/debug-api.md (depends on T019): the `race` block types and `DebugApi` with `pause`, `resume` and `step`; `installDebugApi(read, controls)` returns a frozen `{ snapshot, pause, resume, step }`; `step` accepts only a whole number ≥ 0 (otherwise does nothing); snapshots stay deep-frozen
- [ ] T026 [US1] Wire the drive in `src/main.ts` (depends on T024, T025): create the keyboard and the loop after the stage; fill the `race` block from `loop.state()` and `loop.isPaused()` (tick, ticks per second, paused, car speed, top speed, distance, offset, surface, angle to the road in degrees, road edge and barrier contact; last input; road at the car, its heading in degrees, the maximum heading, `curvesUntil(path, 2000)`), and `core.car` from the current car; install the controls; without WebGL nothing starts and the snapshot stays as in spec 001
- [ ] T027 [US1] On the production build in headless Chromium at 1280 × 720 (`pnpm build`, `pnpm preview`), drive for 10 s and record the longest gap between animation frames; keep `MAX_CATCH_UP_MS` at 750 unless a gap above 600 ms shows, then raise it to at most 900 in `src/core/ticks.ts` and `tests/core/ticks.test.ts` (research R5); put the measured gaps in the PR description

**Checkpoint**: quickstart scenarios 1 to 8 pass at their sizes.

---

## Phase 6: Polish and cross-cutting

- [ ] T028 [P] Update `README.md`: what the game does now (the car drives on a winding road with the keyboard; touch comes later) and the roadmap (slice 2 from Next to Done)
- [ ] T029 [P] Update the Architecture section of `CLAUDE.md`: `src/input/` now holds the keyboard adapter, `src/loop.ts` drives the fixed ticks and reads the clock, `src/core/trig.ts` holds the deterministic sine and cosine, and the sentence saying the first screen is a placeholder goes (it has been the race scene since spec 001)
- [ ] T030 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, then quickstart.md scenarios 1 to 9 once each on `pnpm preview`; fix what fails

---

## Dependencies and execution order

### Phase dependencies

- Foundational (T001–T012): T001, T009, T011 can start at once; T003 after T001; T005 after T001 and T003; T007 after T005; each test after its module (T002 with T001, T010 with T009, T012 with T011 can be written alongside).
- US2 on screen (T013–T019): needs Foundational. T013, T014, T015, T016, T017 in parallel → T018 → T019.
- US3 (T020–T021): T020 any time after Foundational; T021 after T018.
- US1 (T022–T027): T022 and T023 any time; T024 after T018 and T022; T025 after T019; T026 after T024 and T025; T027 after T026.
- Polish (T028–T030) after US1.

### Within each story

- US2: T013, T014, T015, T016, T017 in parallel → T018 → T019.
- US3: T020 in parallel with US2 → T021.
- US1: T022, T023 in parallel → T024, T025 → T026 → T027.

## Parallel example: Foundational

```text
T001 trig.ts | T002 trig.test.ts | T009 ticks.ts | T010 ticks.test.ts | T011 scenery.ts | T012 scenery.test.ts
then T003 road-path.ts → T004, T005 car.ts → T006, T007 race.ts → T008
```

## Parallel example: User Story 2

```text
T013 visible-ahead.ts | T014 visible-ahead.test.ts | T015 road-mesh.ts | T016 props.ts | T017 car.ts | T020 framing.test.ts
then T018 stage.ts, T019 main.ts and api.ts, T021 stage.ts
```

## Implementation strategy

### MVP first

The whole feature is the MVP of driving: the core rules (Foundational) are invisible, the road on screen (US2, US3) shows the start as before, and the keyboard and loop (US1) make it playable. Stop after US1 to let the owner drive.

### Incremental delivery: proposed slices (one PR each)

| Slice | Name | Tasks | Risk tier | `ui` label | Prerequisites | Parallel inside the slice |
|---|---|---|---|---|---|---|
| 1/3 | Core rules: road, car, ticks, scenery | T001–T012 (12) | high (determinism of `src/core`, the road) | no (nothing a player sees changes) | spec merged (#21) | [P] T001, T002, T009, T010, T011, T012 at once; then T003 → T004 and T005 → T006 → T007 → T008 |
| 2/3 | The road and the camera on screen | T013–T021 (9) | high (the road, the camera) | yes (the picture is rebuilt from the core's road) | slice 1 | [P] T013, T014, T015, T016, T017, T020 at once; then T018 → T019, T021 |
| 3/3 | Drive with the keyboard: loop, input, debug controls | T022–T030 (9) | high (the game loop and timing, input) | yes (the car drives) | slice 2 | [P] T022, T023, T028, T029 at once; then T024, T025 → T026 → T027 → T030 |

Each slice leaves the game opening: after slice 1 the still scene is unchanged; after slice 2 it is drawn from the core's road and reports the road visible ahead; after slice 3 the car drives.

## Notes

- The camera orientation (tilt 58°, rotation 12°) never changes. If a check of FR-005, FR-006 or FR-007 turns out unreachable with it, stop and report to the Coordinator; changing the orientation is an owner decision.
- The numbers of plan.md "Numbers fixed by this plan" are starting values; tuning by playing stays inside the spec's bounds, which the unit tests guard.
- Not built (spec "Later"): left and right held together beyond the cancel-out rule, extreme seeds and hours-long drives, the hidden tab pausing the race, other keyboard layouts and gamepads, touch, sounds, dust, wheels, lean and brake lights, harder curves per day, snow, frame-rate gates on real phones, WebKit Web QA.
