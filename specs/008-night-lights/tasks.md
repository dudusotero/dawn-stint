# Tasks: The night, with headlights, tail lights and brake lights

**Input**: Design documents from `specs/008-night-lights/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the pure night, beam, lamp and settings logic and a determinism test over the core (SC-001), and one Web QA check per acceptance scenario (constitution VI).

**Format**: `[ID] [P?] [Story] Description`; [P] tasks touch different files and can run in parallel.

## Phase 1: Foundational (blocking)

- [x] T001 [P] Create the pure `src/render/night.ts` (`NIGHT_TIMES`, `nightShare`, `DARK_LEVEL`, `CAR_FLOOR`, `darkened`, `carGlow`; data-model.md Night) and export `LEVEL_UNIT` and `luminance` from `src/render/day-sky.ts`; `tests/render/night.test.ts`: the share at 0, 50, 103.5, 117.75, 132, 148.5, 165, 172.5 and 180 s, at most 0.1 per second over the day (0.25 s samples), the darkened level ≤ 0.08 at share 1 and spec 004's at share 0, changing ≤ 0.1 per second, the car's level ≥ 0.25 at every sample (FR-001, FR-003, SC-001)
- [x] T002 [P] Create the pure `src/render/beam.ts` (`BEAM`, `beamLevelAt`, `roadLevels`, `footprintInBeam`; data-model.md Beam) with `tests/render/beam.test.ts`: 29 m ahead in, 31 m ahead and 31° to the side out, a footprint with one corner in is in, one crossing a side with no corner in is in; at share 1 the beam alone gives ≥ 0.4 at 10 m, ≥ 0.25 at 20 m, ≤ 1.1 on the road from the nose to 10 m and < 0.05 at 30 m; the beam scales with the share (FR-002, FR-004, SC-001)
- [x] T003 [P] Create the pure `src/render/lamps.ts` (`brakeLightsOn`, `lampPlaces`, `tailColour`, `headColour`; data-model.md Lamps) with `tests/render/lamps.test.ts`: brake on only with the brake and control; lamps at the footprint's corners; the brake colour brighter than the full tail colour (FR-001, FR-005, SC-001)
- [x] T004 [P] `src/render/bend.ts`: bend `gl_Position` only and keep `mvPosition` (the view position lights read) flat (research R3); extend `tests/render/bend.test.ts`

## Phase 2: User Story 1 - Drive through the night by the headlights (P1) 🎯 MVP

- [x] T005 [US1] `src/render/car.ts`: the emissive floor on the car's materials (`emissiveMap = map`, set before the first draw) and a `setGlow(level)` for the stage; the car's drawn box for its lamps and nose (research R5)
- [x] T006 [US1] `src/render/vehicles.ts`: expose for each drawn vehicle its place, yaw and drawn footprint (for the lamps and the beam test) (FR-004)
- [x] T007 [US1] `src/render/stage.ts`: the beam `SpotLight` from the first frame (no shadow, `BEAM`'s values, placed from the drawn car's nose and heading per draw), the night share from the drawn seconds, the key and sky lights darkened (`darkened`), the car's glow; the lamps `InstancedMesh` and the glow `Points` (research R6, `src/render/lamp-meshes.ts`) created once and written per draw for the car and every drawn vehicle; `night()` and `drawnVehicles()` with `inBeam`, `shown`, `tailLights`, `brakeLamps` (FR-001 to FR-004)
- [x] T008 [US1] `src/debug/api.ts` and `src/main.ts`: the snapshot's `night` block, the drawn vehicles' night fields, `sky.light` darkened, `renderer.lights` and `renderer.drawCalls` (`info.autoReset = false`) (FR-008)

## Phase 3: User Story 2 - Brake lights show the braking (P2)

- [x] T009 [US2] `src/loop.ts`: `CarPose.brakeLights` from the current tick (`brakeLightsOn(lastCommand.brake, hasControl(crash, tick))`); `src/render/stage.ts` colours the car's tail lights with it, traffic with `false`; extend `tests/loop.test.ts` (FR-005, SC-004)

## Phase 4: User Story 3 - Reduce effects on a weaker device (P3)

- [x] T010 [P] [US3] `src/ui/settings.ts`: `Settings.reduceEffects` (data-model.md Settings.reduceEffects), parsed and serialized; extend `tests/ui/settings.test.ts` (missing and invalid read as off, round trip) (FR-007, SC-001)
- [x] T011 [P] [US3] `src/ui/text.ts`: `effectsFull`, `effectsReduced` in both languages (data-model.md Texts); extend `tests/ui/text.test.ts`
- [x] T012 [US3] `src/ui/screens.ts`: the `effects` button and `toggleEffects` after the mute (data-model.md Screens); `src/ui/menu-layout.ts`: the effects row, and two columns of three in landscape when six rows do not fit (research R10); extend `tests/ui/screens.test.ts` and `tests/ui/menu-layout.test.ts` (FR-007, SC-005)
- [x] T013 [US3] `src/ui/menu-dom.ts`: the effects button and its label; `src/main.ts`: `toggleEffects` saves and applies the setting at once (`stage.setReduced`), at load too
- [x] T014 [US3] `src/render/stage.ts`, `src/render/vehicles.ts`, `src/render/backdrop.ts`: `setReduced` (the shadow pass only while visible and not reduced, `shadowMap.autoUpdate = false`; vehicle shadows and glow hidden after their first draw; `setStarCount(80 | 160)`); the snapshot's `effects` and `settings.reduceEffects` (FR-007, FR-008)

## Phase 5: Polish

- [x] T015 [P] `tests/core/night-determinism.test.ts`: two races from the same seed and commands stepped 10 800 ticks with the night computed at day offsets 0 and 0.8 and Reduce effects off and on give deep-equal race states and results at every 600th tick (FR-006, SC-001)
- [x] T016 Update `README.md` (the night, Reduce effects, roadmap slice 7 from Next to Done) and `CLAUDE.md`'s architecture and debug notes
- [x] T017 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [x] T018 Run [quickstart.md](./quickstart.md) once on `pnpm preview` at 1280 × 720, 390 × 844 and 844 × 390, with screenshots at night with and without Reduce effects (the implementer ran it once; Web QA runs it again on the PR)

## Dependencies

T001–T004 first; T005 and T006 before T007; T008 needs T007; T009 needs T003 and T007; T010 and T011 before T012; T013 needs T012; T014 needs T007 and T013; T015 needs T001; T016–T018 last.

## Parallel opportunities

T001, T002, T003, T004 together; T010 and T011 together; T015 beside any phase.

## Implementation strategy

One slice and one PR: Phase 1 and US1 make the night playable; US2 and US3 are small additions on the same stage.
