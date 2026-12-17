---
description: "Task list for traffic, crashes and the count of overtakes"
---

# Tasks: Traffic, crashes and the count of overtakes

**Input**: Design documents from `specs/005-traffic-overtakes/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: proportionate (constitution VI): unit tests for the core rules that carry SC-001 to SC-003 (traffic, contact, crash, count, race) and for the pure presentation modules (vehicle fit, traffic draw window, shake, scoreboard layout, text); one Web QA check per acceptance scenario ([quickstart.md](./quickstart.md)). Three.js is never loaded in unit tests. Nothing is built or tested for the spec's Later items.

**Order**: one builder worker does the tasks in order, with no parallel workers and no integration step (owner rule, 2026-12-17). The pure core rules come first with no UI change (Phase 2), then what the player sees of the traffic and the count (US1), the crash's shake and its snapshot (US2), the determinism check (US3) and the polish.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: independent of the unfinished tasks before it (different files); with one worker it only marks tasks whose order may be swapped
- **[Story]**: US1 (overtake the traffic and watch the count), US2 (a crash costs speed and an instant of control), US3 (Web QA checks the traffic exactly)

---

## Phase 1: Setup

Nothing to set up: no new dependency, tool, asset or configuration (plan.md Technical Context). The Kenney models are already in `public/models/kenney-car-kit/`.

---

## Phase 2: Foundational (blocking prerequisites): the core rules

**Purpose**: traffic, contact, crash and count as pure, deterministic modules with their unit tests; nothing on screen changes yet.

- [x] T001 [P] Create `src/core/traffic.ts`: `VehicleKind`, `VEHICLE_SIZE`, `SLOT_SPACING`, `OCCUPANCY`, `SLOT_JITTER`, `START_CLEAR`, the slot hash (integer mixing with `Math.imul`, like `slotSeed` in `src/core/scenery.ts`, salted per use: occupancy, jitter, kind), `trafficPlan(seed)` building data-model.md `TrafficPlan.seed`, `TrafficPlan.laneSpeeds` and `TrafficPlan.lanePhases` (research R2: the speeds built as `v2`, `v2 + Δ`, `v2 + 2Δ` so the steps are equal), `vehicleAt(plan, lane, slot, tick)` returning a data-model.md `Vehicle` (`Vehicle.id`, `Vehicle.kind`, `Vehicle.lane`, `Vehicle.place`, `Vehicle.speed`, `Vehicle.length`, `Vehicle.width`) or `null` (the start's empty slots and the middle lane's always-filled slot 1 of research R4; kinds per lane of research R3), `trafficBetween(plan, tick, from, to)` visiting only the slots of the stretch, sorted by place then id, and `groupsOf(vehicles)` (FR-002's groups, gap under the car's length `startCarPlace(ROAD_LAYOUT).length`). Import only from `src/core` (`road.ts`), never `car.ts` or `race.ts`; positions computed in closed form from the tick, never accumulated
- [x] T002 [P] Create `src/core/crash.ts`: `CRASH_SPEED_SHARE = 0.3`, `CONTROL_LOSS_TICKS = 30`, `PROTECTION_TICKS = 60`, `CrashRecord` with data-model.md `CrashRecord.tick`, `CrashRecord.speedBefore`, `CrashRecord.speedAfter`, `CrashRecord.vehicleId`, `CrashRecord.controlUntil` and `CrashRecord.protectedUntil`, `CrashState` with data-model.md `CrashState.controlUntil`, `CrashState.protectedUntil` and `CrashState.last`, `createCrashState()`, `hasControl(crash, tick)`, `isProtected(crash, tick)` and `applyCrash(crash, car, tick, vehicleId, path)` returning the new crash state and the car with `min(speed, 0.3 × TOP_SPEED)` and the road's heading (research R7)
- [x] T003 [P] Create `src/core/overtakes.ts`: `COUNT_WINDOW = 200`, `relationOf(vehicle, car)` (data-model.md relation rule, the car's half length from `startCarPlace`), `OvertakeState` with data-model.md `OvertakeState.count`, `OvertakeState.passes`, `OvertakeState.passedBy` and `OvertakeState.sides`, `createOvertakes(vehicles, car)` and `updateOvertakes(state, vehicles, car)` (research R8: side changes count, alongside keeps the side, entrants take their side with no count, leavers dropped, the floor at 0, `sides` sorted by id)
- [x] T004 Create `src/core/contact.ts` (depends on T001): `SIDE_BUMP = 0.3`, `footprintsOverlap(car, vehicle)` (strict overlap of road-frame rectangles) and `resolveContact(previousCar, car, vehiclesBefore, vehiclesNow)` returning `{ car, touched }` with research R6's three cases classified by the previous tick (side push to the side the car came from, clamped at `BARRIER_CONTACT`, heading to the road's, surface recomputed; kept just behind; carried just ahead with `speed = max(speed, vehicle.speed)`), the squeezed fallback (kept behind the rearmost overlapping vehicle) and the nearest-first, lowest-id order; the vehicles are never changed
- [x] T005 Change `src/core/race.ts` (depends on T001–T004): `RaceState` gains data-model.md `RaceState.traffic`, `RaceState.crash` and `RaceState.overtakes`; `createRace(seed)` sets them (`createOvertakes` from tick 0's vehicles within `COUNT_WINDOW`); `stepRace` follows data-model.md's order (neutral command while control is off and previous steer 0 for `stepCar` on those ticks, `stepCar`, contact against `trafficBetween` within ±12 m at `tick + 1` with the vehicles at `tick` for the classification, the crash rule when not protected, the count within ±200 m); `lastCommand` stays the command as given. `createRace(seed, { traffic: false })` gives `traffic: null`, with which `stepRace` skips the contact and the count; `src/core/title-drive.ts` uses it, so the title drive stays on an empty road (research R12)
- [x] T006 [P] Create `tests/core/traffic.test.ts` (depends on T001; SC-002 and the traffic half of SC-001): seeds 1 to 10, every 10th tick of 10 800, vehicles from 600 m behind to 5 600 m ahead of a top-speed car's place: lane never changes and place at the lane centre, one speed per lane with left > middle > right, cars and vans in [20, 30], trucks in [16, 22] and only in lane 2, trucks ≥ 5.745 m and longer than every car and van, all three kinds present, no overlaps, same-lane gaps ≥ 7.66 m and unchanged between samples, every `groupsOf` group with at most two lanes, density in [32, 50] per km over the 5 km ahead; tick 0: no vehicle with its rear within 50 m of the car's nose, one between 50 and 120 m, and over ticks 0–600 of a full-speed race no vehicle reaching the car from behind; the middle lane's slot 1 vehicle at gap + 10 × speed under 360 m; same seed twice deep-equal, another seed different; `src/core/traffic.ts` imports nothing outside `src/core` and nothing from `car.ts` or `race.ts` (read the file's imports)
- [x] T007 Create `tests/core/contact.test.ts` and `tests/core/crash.test.ts` (depends on T004, T005; SC-003, US2 scenarios 1–4): a car at top speed in the middle lane with no key held runs into the always-filled vehicle: speed ≤ 12 at the crash tick, steering and brake ignored for 30 ticks (offset unchanged while steer ±15 is given), never overlapping, ends behind it, count unchanged; a second contact within 60 ticks costs nothing; a braking car reached from behind is carried just ahead with no overlap and the count unchanged; a car swerving into a vehicle alongside is pushed back to the side it came from with its distance unchanged, also for a truck in lane 2 with the car between it and the right barrier (offset within `BARRIER_CONTACT`); in every case `trafficBetween` for the same ticks equals that of a race with no player input at all
- [x] T008 Create `tests/core/overtakes.test.ts` and extend `tests/core/race.test.ts` (depends on T003, T005; SC-001, SC-003, US1 scenarios 3–5): unit cases of `updateOvertakes` (a pass +1 once also for a truck, being passed −1, being passed at 0 stays 0 and the re-pass gives +1, alongside changes nothing, entrants and leavers); through `stepRace`: two races from one seed with different scripts (full speed in the middle lane crashing into what is ahead; braking and steering from barrier to barrier) have deep-equal `trafficBetween` lists over a fixed window at ticks 600, 3 600 and 10 800, a third run of the first is deep-equal to it; a crash while alongside changes the count only by the final relation; update the existing race tests for the new `RaceState` fields

**Checkpoint**: `pnpm test`, `pnpm lint` and `pnpm typecheck` pass; nothing drawn has changed.

---

## Phase 3: User Story 1 - Overtake the traffic and watch the count go up (Priority: P1)

**Goal**: vehicles drawn in their lanes on the race screen and a scoreboard with the count.

**Independent test**: quickstart scenarios 1, 2, 3 and 5.

- [x] T009 [P] [US1] Extend data-model.md's asset manifest `VisualKey` and `AssetSource` (the `gltf-set` kind): add `vehicle.car` (`sedan`, `hatchback-sports`, `taxi`, `suv`), `vehicle.van` (`van`) and `vehicle.truck` (`delivery`, `delivery-flat`) to `src/assets/manifest.ts` as `{ kind: 'gltf-set', urls }` under `models/kenney-car-kit/` (research R9), and extend its test in `tests/assets/` (every url exists under `public/`, the file names keep their case)
- [x] T010 [P] [US1] Create `src/render/vehicle-fit.ts` (`footprintScale(modelSize, ruleSize)`: x to the width, z to the length, y with the x factor; `modelIndex(id, count)`: an integer hash, also for negative ids) and `src/render/traffic-window.ts` (`TRAFFIC_DRAW_WINDOW = { behind: 26, ahead: 116 }`), with `tests/render/vehicle-fit.test.ts` (the fitted footprint equals `VEHICLE_SIZE` for every model size of research R9) and `tests/render/traffic-window.test.ts` (every centre in the window ± the longest half-length lies inside `ROAD_START_Z`…`ROAD_END_Z` of `src/render/road-window.ts`; at most `VEHICLE_POOL_PER_MODEL = 9` vehicles fit; lesson from #28)
- [x] T011 [US1] Create `src/render/vehicles.ts` (depends on T009, T010): load each model of the three keys once with `GLTFLoader`, measure it with `Box3`, apply `applyBend` to every material, `castShadow` and `receiveShadow` like the player's car, `frustumCulled = false`; build 9 clones per model sharing geometries and materials, all added to the scene at load and drawn in the first frame after loading (parked 1 km below the ground), then hidden with `visible = false` when unused, so no geometry or texture is uploaded later (lesson from #36); per draw, place the vehicles of `trafficBetween(plan, poseTick, distance − 26, distance + 116)` from the centre-line samples at their own distance, offset along the road's normal to the lane centre, turned to the road's heading there; keep `drawnVehicles()` (id, kind, model file name, drawn length and width from the scaled box); wheels untouched (pick by full node name if ever needed: `suv` has `wheel-back`)
- [x] T012 [US1] Change `src/render/stage.ts` (depends on T011): `setTraffic(plan | null)`, the vehicles drawn in `draw(pose)` at `pose.tick` (the race's interpolated tick, never with the debug day offset of `setDayOffset`) with the floating origin, `drawnVehicles()`, `view().carSweep` (union of the car's projected boxes at `±BARRIER_CONTACT` at the pose's distance, CSS px) and `view().trafficNearY` (the screen-y share of the road's centre line at the pose's distance − 23 m, the nose of a vehicle at the draw window's near end; above 1 means below the bottom edge); a failed vehicle model load warns once and leaves the road without that model, like the car's
- [x] T013 [P] [US1] Add the key `overtakes` to `src/ui/text.ts` ("Overtakes" / "Ultrapassagens") and its check to `tests/ui/text.test.ts` (SC-004's labels)
- [x] T014 [US1] Create `src/ui/scoreboard-layout.ts` (`scoreboardLayout(viewport, sweep, measure)` returning data-model.md `ScoreboardLayout` (`ScoreboardLayout.left`, `ScoreboardLayout.top`, `ScoreboardLayout.width`, `ScoreboardLayout.height`, `ScoreboardLayout.place`, and `ScoreboardLayout.numberPx` ≥ 28 and `ScoreboardLayout.labelPx` ≥ 14), research R11: under the sweep, then bottom-left, then bottom-right, 12 px from the edges, 6 px clear of the sweep, number 36 px and label 16 px shrinking to no less than 28 and 14) with `tests/ui/scoreboard-layout.test.ts` at 1280 × 720, 390 × 844 and 844 × 390 using car sweeps measured with T012's `view().carSweep` on a `?race=1&debug=1` build at each size (write the measured numbers into the test with a comment saying where they come from; do T014 after T012), both labels' widths: inside the viewport, top at or below the sweep's top, no overlap with the sweep
- [x] T015 [US1] Create `src/ui/scoreboard-dom.ts` (depends on T013, T014): one element with the label (`font.text`) and the number (`font.display`), shown only while the race is on top, laid out with `scoreboardLayout` on every resize and when the race starts, its number written in the frame after the count changes, its rect, text and sizes readable for the snapshot; styles in `src/style.css`
- [x] T016 [US1] Change `src/main.ts` and `src/debug/api.ts` (depends on T005, T012, T015): the race drive calls `stage.setTraffic(race.traffic)` and the title drive `setTraffic(null)` (also through Play's handover); the scoreboard shown on the race screen and hidden elsewhere, with the language of the settings; the snapshot's `race.traffic` (vehicles from 40 m behind to 120 m ahead with `gap` and `relation`), `race.overtakes`, `scoreboard`, `drawnVehicles` and `view.carSweep` exactly as [contracts/debug-api.md](./contracts/debug-api.md)
- [x] T017 [US1] Play quickstart scenarios 1, 2, 3 and 5 once on `pnpm build; pnpm preview` (depends on T016), and read `view.trafficNearY` at 1280 × 720, 390 × 844 and 844 × 390: it must be above 1, so vehicles leave by the bottom of the screen (FR-007); if it is not at some size, move `ROAD_START_Z` in `src/render/road-window.ts` and `TRAFFIC_DRAW_WINDOW.behind` back together, keeping T010's test, and check the scenery still sits on the samples; fix what fails in the modules of T011–T016

**Checkpoint**: vehicles on the race screen, the count on the scoreboard and in the snapshot.

---

## Phase 4: User Story 2 - A crash costs speed and an instant of control (Priority: P1)

**Goal**: the crash is visible (the shake) and readable in the snapshot.

**Independent test**: quickstart scenario 4.

- [x] T018 [P] [US2] Create `src/render/shake.ts` (`shakeAt(ticks)` → `{ offset, yaw }`, research R10) with `tests/render/shake.test.ts` (zero for −1 and from tick 30 on, amplitude within 0.12 m and 2.5°, fading)
- [x] T019 [US2] Add data-model.md `CarPose.shake` to `CarPose` in `src/render/stage.ts`, set it in `src/loop.ts`'s `poseBetween` from `RaceState.crash` (ticks since `crash.last.tick` while `hasControl` is false, else −1; −1 for the title drive) and apply it in the stage to the drawn car only (not the camera, not the pose's place); update `tests/loop.test.ts` (depends on T018)
- [x] T020 [US2] Add `race.car.control`, `race.car.protected` and `race.crash` to the snapshot in `src/main.ts` and `src/debug/api.ts` as [contracts/debug-api.md](./contracts/debug-api.md) (depends on T016)
- [x] T021 [US2] Play quickstart scenario 4 once on the production build (depends on T019, T020); fix what fails

---

## Phase 5: User Story 3 - Web QA checks the traffic exactly (Priority: P2)

**Goal**: the snapshot proves determinism and matches the screen.

**Independent test**: US3 scenarios 1 and 2.

- [x] T022 [US3] On the production build, open `?race=1&debug=1&seed=1` twice, drive differently (no key; brake and steer), pause both at the same tick and compare `race.traffic.vehicles` (equal); with `step(600)` check that every vehicle the snapshot lists ahead within 50 m appears in `drawnVehicles` with the same lane and length and is seen in its lane on the screenshot (depends on T016); fix what fails

---

## Phase 6: Polish and cross-cutting

- [x] T023 [P] Update `CLAUDE.md` (Architecture: `traffic.ts`, `contact.ts`, `crash.ts`, `overtakes.ts`, `vehicles.ts`, the scoreboard; Debug: the new snapshot blocks and `specs/005-traffic-overtakes/contracts/debug-api.md`; Assets: which Kenney models play car, van and truck) and `README.md` (what the game does now; roadmap slice 4 to Done)
- [x] T024 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, then quickstart scenario 6 once (the scoreboard at 1280 × 720, 390 × 844 and 844 × 390 in English and Portuguese, the night screenshot, the 3-minute memory check against the first 30 s, no console errors, the title screen without vehicles); attach the evidence to the PR (depends on all)

---

## Dependencies and execution order

- Phase 2 (T001–T008) blocks everything; T001, T002, T003 first (any order), then T004, T005, then the tests T006–T008 (T006 may come right after T001).
- US1 (T009–T017) needs Phase 2; T009, T010, T013 any order; T011 → T012 → T014; T015 after T013–T014; T016 after T012 and T015; T017 last in US1.
- US2 (T018–T021) needs T016; US3 (T022) needs T016.
- Polish: T023 any time after T016; T024 last.

## Parallel example: Foundational

With one worker nothing runs at the same time; the [P] tasks T001, T002 and T003 can be done in any order before T004.

## Implementation strategy

One worker builds the whole feature in one PR, in the order above, committing and pushing after each phase. Phase 2 is the safety net: the rules are proven by unit tests before anything is drawn. US1 is the MVP a player notices; US2 and US3 finish the crash's look and the proof Web QA needs.

## Slices

Owner rule of 2026-12-17: one slice unless one PR would pass about 1 500 changed lines outside tests, docs and generated files. Estimate (research R13): about 1 080 lines, so one slice.

| Slice | Name | Tasks | Count | Depends on | Risk tier | `ui` label |
|---|---|---|---|---|---|---|
| 1/1 | Traffic, crashes and the count of overtakes: core rules (traffic, contact, crash, count) with unit tests, vehicles drawn, the shake, the scoreboard, the snapshot, docs and Web QA | T001–T024 | 24 | spec 004 merged (on `main`) | high (traffic determinism, collisions, the overtake count, the game loop) | yes (vehicles, the shake and the scoreboard are seen) |
