# Tasks: Cars and vans signal and change lanes

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: requested by the spec (SC-001 to SC-004 are unit tests; one test per acceptance scenario, constitution VI).

## Phase 1: Setup

- [x] T001 Apply the Code Reviewer's wording fixes of PR #117 (research R7) in specs/025-lane-change-signals/spec.md

## Phase 2: Foundational (blocking)

- [x] T002 Create the visit's timeline (phases, shift, speed, place across, signal and blink) per data-model.md `LaneChange.phase`, `LaneChange.signal`, `LaneChange.lit` and `LaneChange.signalStart`, in src/core/lane-change.ts
- [x] T003 Add `offset` and `change` to `Vehicle` (data-model.md `Vehicle.offset`, `Vehicle.change`, `Vehicle.speed`, `Vehicle.lane`), split the slot's base from its place, and make `vehicleOffset` read `offset`, in src/core/traffic.ts
- [x] T004 Update the hand-made vehicles of the existing tests to the new fields in tests/core/contact.test.ts, tests/core/overtakes.test.ts and tests/core/traffic.test.ts

## Phase 3: User Story 1 - Reading the traffic from day 2 on (P1)

**Goal**: cars and vans visit the next lane from day 2, more each day, never into a trap.
**Independent test**: `?debug=1&seed=<n>&day=5`, paused and stepped; `race.traffic.vehicles[].change`.

- [x] T005 [US1] Implement the windows, candidates (data-model.md `LaneChange.from`, `LaneChange.to`, `LaneChange.start`; never a truck or the start vehicle), the two-stage check of research R1, the memo of research R4 and `changesInWindow` in src/core/traffic.ts
- [x] T006 [US1] Tune `CHANGE_SHARE` and the window to SC-002's ranges (research R3) in src/core/traffic.ts
- [x] T007 [P] [US1] Unit tests of the timeline (90-tick signals, 60-tick moves, blink, shift back to 0, speed steps ≤ 0.1 m/s, easing ≤ 2.5 m/s) in tests/core/lane-change.test.ts
- [x] T008 [US1] Unit tests SC-001 (no change on day 1 over seeds 1 to 100, same changes in any order of queries), SC-002 (counts over seeds 1 to 100), SC-003 (seeds 1 to 20 × days 1 to 6 every 6 ticks) and US1 scenarios 1 to 4 in tests/core/traffic-changes.test.ts
- [x] T009 [US1] Update spec 011's traffic tests to spec 025's amended rules (one lane speed for vehicles off a change, overlaps and groups by footprint) in tests/core/traffic-days.test.ts, and the day-6 end of tests/net/standings.test.ts

## Phase 4: User Story 2 - A change is fair and counts like the rest (P1)

**Goal**: rear-end, side contact and overtakes as with any vehicle.
**Independent test**: unit tests with a car behind, beside and passing a changing vehicle.

- [x] T010 [US2] Unit tests for US2 scenarios 1 to 3 (crash on a rear-end into a vehicle that moved into the car's lane, side push with no overlap and inside the barrier, one overtake for a vehicle passed during its visit) in tests/core/traffic-changes.test.ts

## Phase 5: User Story 3 - Signals that read everywhere and for everyone (P2)

**Goal**: amber lamps and glow on the signalling side, by day, night and fog, on every page alike.
**Independent test**: quickstart.md steps 1 to 5.

- [x] T011 [P] [US3] Signal lamp places and colours (palette `amber` lit, a dark amber unlit) in src/render/lamps.ts, with tests in tests/render/lamps.test.ts
- [x] T012 [US3] Signal lamps in the instanced mesh and the signal glow `Points` created at load and kept by Reduce effects (research R6) in src/render/lamp-meshes.ts
- [x] T013 [US3] Draw each vehicle at its `offset` and carry its signal in `DrawnVehicle` and `PlacedVehicle` in src/render/vehicles.ts
- [x] T014 [US3] Raise the lamp capacity to `4 + 4 × MAX_DRAWN_VEHICLES`, add the signal lamps in `nightLights`, report each drawn vehicle's `offset` and `signal` (lamp rects, glow pixels) and `effects.signalGlow` in src/render/stage.ts
- [x] T015 [US3] Snapshot fields of contracts/debug-api.md (`change`, `offset`, `upcoming`, drawn `signal`, `effects.signalGlow`) in src/debug/api.ts and src/main.ts

## Phase 6: Polish

- [x] T016 Update docs/game-design.md as FR-008 says (US1 scenario 7, US8 scenario 3, FR-024, section 9 with the dated decision)
- [x] T017 [P] Describe the lane changes and signals in CLAUDE.md (architecture and debug) and the README's roadmap
- [x] T018 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, all green

## Dependencies

T001 is independent. T002 → T003 → T004, T005 → T006 → T007/T008/T009/T010. T011 → T012 → T013 → T014 → T015 (after T003). T016 to T018 last.

## Parallel examples

T007 with T011 (different files, no shared dependency beyond T002); T016 with T017.

## Implementation strategy

One slice (about 900 changed lines outside tests and docs, under the 1 500 limit): the core (US1, US2) first, measured against SC-001 to SC-003, then the signals (US3) and the documents; the change and its signal ship together, since a change without its warning breaks the issue's fair warning.
