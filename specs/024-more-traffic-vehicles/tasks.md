# Tasks: More vehicles in the traffic

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

**Tests**: The spec asks for unit tests of SC-001 and SC-002; the rest is Web QA's (plan, Validation).

## Phase 1: Setup

None: the six model files are in the repository since PR #108, and no dependency is added.

## Phase 2: Foundational

- [x] T001 Let `gltfSet` take a list of models drawn in wine red instead of one, keeping `sedan` and `delivery-flat` as today, in src/assets/manifest.ts

## Phase 3: User Story 1 - A road with more kinds of vehicles (P1)

**Goal**: The six new models drawn in the traffic, each as a vehicle of its kind with its kind's footprint, the race unchanged.

**Independent test**: `pnpm test` (the fitting test and the manifest test); Web QA step 1 of the plan's Validation.

- [x] T002 [US1] Add `police` and `suv-luxury` to `vehicle.car`, `ambulance` and `truck-flat` to `vehicle.van`, `firetruck` and `garbage-truck` to `vehicle.truck`, after today's models in the spec's order (plan D1), in src/assets/manifest.ts
- [x] T003 [P] [US1] List the 13 traffic files in the manifest test in tests/assets/manifest.test.ts
- [x] T004 [P] [US1] Read every traffic model's width and length from its file (`boxOf`), check 6, 3 and 4 models and each fitted to its kind's footprint, in tests/render/vehicle-fit.test.ts

## Phase 4: User Story 2 - Car 1 is still the only orange vehicle (P1)

**Goal**: The fire truck's body and the ambulance's stripe drawn wine red; every traffic paint at least 30 from each player car's.

**Independent test**: `pnpm test` (the colour test).

- [x] T005 [US2] Draw `ambulance` and `firetruck` with the wine red repaint (plan D2) in src/assets/manifest.ts
- [x] T006 [US2] Name the four redrawn models and accept a main paint within 5 of wine red on each in tests/render/car-colors.test.ts

## Phase 5: User Story 3 - The new vehicles at night and in the weather (P2)

**Goal**: Lamps, wheels, shadows, snow, fog and Reduce effects as on every other vehicle.

**Independent test**: Web QA steps 1 and 2 of the plan's Validation.

- [x] T007 [US3] Check on the production build (`?debug=1&seed=48`, paused, Play, `step(60)` with no key) that the six new models are drawn with no console error, their wheels spin and they appear in the snow (seed 48) and the fog (seed 154); record the ticks in specs/024-more-traffic-vehicles/plan.md

## Phase 6: Polish

- [x] T008 [P] Name the new traffic models, the kit's sizes (1.3 to 1.6 wide, 2.55 to 3.45 long, up to 1.8 high), the new repaints and `garbage-truck`'s `trash` as a child of `body` in CLAUDE.md
- [x] T009 [P] Add a Done line naming the six new vehicles to the Roadmap in README.md
- [x] T010 [P] Name `ambulance` and `firetruck` among the models whose orange is drawn wine red in CREDITS.md
- [x] T011 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`

## Dependencies

T001 before T002 and T005 (same file); T002 before T003, T004 and T007; T005 before T006. Phase 6 after the stories; T011 last.

## Parallel

T003 and T004 together; T008, T009 and T010 together.

## Implementation strategy

One slice, one PR: US1 and US2 together are the MVP (a model added without its repaint would put car 1's orange on the road), US3 needs no code and is checked on the build.
