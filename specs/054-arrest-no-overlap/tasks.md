# Tasks: Arrest scene with no vehicle drawn through the player's car or the police car

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: one test per acceptance scenario, SC-001 to SC-003 over the sweep and SC-004 measured, as the spec asks.

**Slice**: one slice, `Risk: normal` (plan, Slicing).

## Phase 1: Setup

- [x] T001 Branch `dudusotero/054-arrest-no-overlap` from `main` (built on `feat/054-arrest-no-overlap`, as the coordinator named it), run `pnpm install` and set `SPECIFY_FEATURE_DIRECTORY=specs/054-arrest-no-overlap`. Apply the spec fix of plan D10 in specs/054-arrest-no-overlap/spec.md:
  - remove the trap-car Clarification ("A trap's police car parked on the shoulder …"), the last sentence of FR-003 about it ("A parked trap car on a shoulder is never moved: …") and the matching Assumption ("A parked trap car never moves in the scene; …");
  - FR-002 gains the parked trap car (pushed on, then stops at no more than 0.5 m/s a tick and stays where it stopped) and the player's car hit from behind (the scene starts at `max(speedBefore, speedAfter)`);
  - in SC-002, "tick for tick" holds from that start speed for rear-end crashes;
  - the limits of SC-001 and SC-004 are unchanged.

## Phase 2: Foundational (blocks every story)

- [x] T002 In `bustCar` (src/render/arrest.ts), a crash on the busting tick gives `Math.max(last.speedBefore, last.speedAfter)` (plan D1). Check that tests/render/arrest.test.ts still passes whole.
- [x] T003 Create src/render/arrest-traffic.ts (pure, no Three.js) with `sceneTraffic(race, pursuerId)`: the 301 scene ticks read once over the car's place −160 to +360 m, `outOfRace` and the pursuer dropped, parked trap cars added (data-model.md `SceneTraffic.count`, `SceneTraffic.place`, `SceneTraffic.offset`, `SceneTraffic.speed`, `SceneTraffic.parked`; plan D3).
- [x] T004 Add the overlap depth and the count of ticks over 0.25 m (the spec's Clarification: footprints 1.95 × 3.83 m and 2.1 × 4.2 m, the drawn window −26 to +116 m) to src/render/arrest-traffic.ts, together with the kind of crash (ahead, side, behind, officer, from the race one tick before the bust) and the sweep's drivers (`toBust` keeping the race before the bust, the four scripts, the day-2 officer busts) in tests/render/arrest-helpers.ts.
- [x] T005 Extend `ArrestPlan` and `ArrestState` in src/render/arrest.ts:
  - plan fields: data-model.md `ArrestPlan.side`, `ArrestPlan.wait`, `ArrestPlan.stop`, `ArrestPlan.length` and `ArrestPlan.today` (true only for the own shoulder, wait 0 and spec 028's scene);
  - state fields: `ArrestState.traffic` and `ArrestState.moved`;
  - `sceneOffset` eased from `wait` to `stop`, and `stop` raised so the cross never steps over 0.2 m a tick (plan D2).

**Checkpoint**: with no reaction and the own shoulder, the scene is today's from the D1 start speed (spec 030's sweep in tests/render/arrest.test.ts passes).

## Phase 3: User Story 1 - A crash into a vehicle ahead or beside stays clean (P1) 🎯 MVP

**Goal**: after a crash ahead or from the side, no vehicle is drawn over either car by more than 0.25 m: the vehicle ahead is pushed on, and the car waits for its way or takes the other shoulder.

**Independent test**: `?debug=1&seed=143` (bust 3820) and `?debug=1&seed=142` (bust 2520), and the sweep's ahead and side rows (quickstart.md).

### Tests for User Story 1

- [x] T006 [P] [US1] In tests/render/arrest-traffic.test.ts: scenarios 1 to 3 (seeds 143, 142, 102 and 55 with no key: no overlap over 0.25 m at any scene tick, and the police car ends 6 to 8 m behind on a shoulder), and the push (the pushed vehicle takes the car's speed while they touch, then its own speed, and keeps its metres).
- [x] T007 [US1] SC-001's and SC-002's sweep in tests/render/arrest-traffic.test.ts: 252 day-1 arrests plus 47 day-2 officer busts; ahead and side none over 0.25 m; every scene ends as spec 030 FR-001 sets, both cars within spec 030 FR-002's limits, every moved vehicle within FR-006's. Rows by kind are written to the console for the PR's SC-005 table.

### Implementation for User Story 1

- [x] T008 [US1] `stepTraffic` in src/render/arrest-traffic.ts. Push (plan D4; data-model.md `MovedVehicle.d`, `MovedVehicle.speed`, `MovedVehicle.kind`): a vehicle touched from behind by either car, less than 0.6 m deep, goes `CLEAR` ahead of it at its speed, then back to its own speed. Followers: brake behind a moved vehicle in the lane (`MovedVehicle.kind` `follow`, `MovedVehicle.braking`). The moved list is fixed at the bust (data-model.md `MovedVehicle.index`), stepped front to back each tick, with no allocation per tick.
- [x] T009 [US1] The cars wait for their way in src/render/arrest.ts (plan D5): `rollingOffset` and `waitingOffset` hold a step across that would overlap a drawn vehicle. On a linear scene the car steps toward `plan.side` at 0.2 m a tick while a parked trap car is in its way ahead. Built without that dodge: with the parked trap car pushed on (research R7.1) the officer busts are clean without it, and a linear scene keeps spec 028's path exactly.
- [x] T010 [US1] `planArrest(car, pursuer, traffic)` in src/render/arrest.ts (plan D6):
  - waits 0, 12 … 120, the own then the other shoulder, with spec 030's stop search on the 12-tick grid inside each;
  - each candidate run on copies with `stepTraffic`; the first clean candidate that ends behind wins, else the fewest ticks over;
  - branch and bound: a run stops once its ticks over reach the best so far.

  `startArrest(race, car, pursuer)` builds the traffic once and keeps it in the state. `stepArrest` steps `stepTraffic` after the cars (plan D7), and `skipArrest` and `over` freeze it.

  Update the callers in tests/render/arrest-helpers.ts and tests/render/arrest.test.ts to the new signature. Spec 030's tests pin no roll-past stop (the marks' test takes 171 and 230 as inputs) and stay as they are, including `todayAt`'s nitro stop of 168.
- [x] T011 [US1] In src/loop.ts, `stepPolice` passes the ended race to `startArrest`, and `poseBetween` puts the scene's moved list and `t` in the pose. In src/render/stage.ts, `vehicles.update` gets them. In src/render/vehicles.ts, a moved vehicle is drawn at place + d and offset + a (data-model.md `MovedVehicle.previousD`, `MovedVehicle.previousA`, interpolated by `t`), its wheels and lean taken from that place and its shadow following (plan D8).

**Checkpoint**: User Story 1 testable on its own (T006, T007 ahead and side rows).

## Phase 4: User Story 2 - A vehicle that hits from behind brakes and goes round (P1)

**Goal**: a vehicle behind either car brakes from its own speed and goes round on the side away from the chosen shoulder; an overlap from frame 0 is gone within SC-001's limits.

**Independent test**: the sweep's hit-from-behind rows, and `?debug=1&seed=102` with the `brakeRight` script (bust about 9289, at night).

### Tests for User Story 2

- [x] T012 [P] [US2] In tests/render/arrest-traffic.test.ts: story 2's scenarios 1 and 2. Over the sweep's hits from behind: at most 5 of 112 over 15 ticks and none over 36. The hitter passes on the side away from the shoulder, never reverses, never slows by more than 0.5 m/s or steps across by more than 0.2 m a tick, and shows its brake lamps only while braking.

### Implementation for User Story 2

- [x] T013 [US2] Go round in `stepTraffic` (src/render/arrest-traffic.ts; plan D4; data-model.md `MovedVehicle.a`, `MovedVehicle.acrossSpeed`, `MovedVehicle.braking`, `MovedVehicle.kind` `round`):
  - aim at the car's offset ± (half-widths + 0.3 m) away from `plan.side`, clamped to ±7 m, at up to 0.2 m a tick with no ramp;
  - brake only as needed, and not for a car it is already inside;
  - hold while the step would overlap another vehicle more (also while a parked trap car or a vehicle is on that side);
  - ease back once 2 m wholly ahead of both cars.
- [x] T014 [US2] Traffic tail lamps braking while `MovedVehicle.braking`, in src/render/lamps.ts and src/render/vehicles.ts (the existing braking flag, plan D8).

**Checkpoint**: User Story 2 testable on its own (T012).

## Phase 5: User Story 3 - The officer's bust, the transitions and the online watch (P2)

**Goal**: after an officer's bust nothing overlaps after frame 0 (the parked trap car is pushed on and stops at no more than 0.5 m/s a tick). The skip and the online watch are as today. Reduce effects changes nothing.

**Independent test**: `?debug=1&day=2&seed=5` (bust 12 999), the sweep's officer rows, and one online race.

### Tests for User Story 3

- [x] T015 [P] [US3] In tests/render/arrest-traffic.test.ts: scenario 1 (day 2, seed 5) and the sweep's 47 officer busts with none over 0.25 m after frame 0; a pushed trap car slows at no more than 0.5 m/s a tick to 0 and stays there.
- [x] T016 [P] [US3] In tests/ui/arrest-flow.test.ts: SC-003 and scenario 2. The race state at every scene tick equals the busting tick's, and the rules' traffic is unchanged. Frame 0 shows every vehicle at its rule place. A skip at scene tick 30 and at the stop keeps every moved vehicle in place, with the same result and best. Online, `startWatching` drops the scene (nothing moved carries over). Reduce effects gives the same scene.

### Implementation for User Story 3

- [x] T017 [US3] Push the parked trap car in `stepTraffic` (src/render/arrest-traffic.ts; plan D4; data-model.md `SceneTraffic.parked`, `MovedVehicle.speed`): it takes the car's speed on the touch, then slows at no more than 0.5 m/s a tick to 0 and keeps its place. The police car waits for its way when it pulls out (T009 covers it, checked here on the officer busts).

## Phase 6: Polish & Cross-Cutting

- [x] T018 [P] Debug fields `police.scene.plan` and `police.scene.moved`, and each drawn vehicle's `place` and `brakeLamps` as drawn, in src/main.ts, src/render/stage.ts and src/debug/api.ts (contracts/debug-api.md, FR-008).
- [x] T019 [P] SC-004: an opt-in timing test, tests/render/arrest-timing.test.ts (`ARREST_TIMING=1`). It takes the best of 7 warmed runs of `planArrest` per arrest of the sweep and prints the largest per group (day 1, officer), which must be at most 16 ms. Report both numbers in the PR.
- [x] T020 [P] Docs (plan D11):
  - `docs/game-design.md` section 8's "Police pursuit" row: no vehicle is drawn through either car in the arrest scene;
  - CLAUDE.md: the arrest scene passage, with the plan, the traffic reactions and the start speed;
  - CLAUDE.md: the pursuit polish addresses, quick addresses for ahead (seed 143), side (seed 142), hit from behind (from the sweep) and the officer's bust (`?day=2&seed=5`).
- [x] T021 The PR's SC-005 table (before from the spec's Context, after from T007) and its SC-004 numbers (T019), then `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. Label the PR `ui` and give Web QA quickstart.md's addresses for SC-006, with a hit-from-behind address taken from T007's sweep. The numbers are recorded for the PR body; the PR itself is opened after the owner's assistant plays the build.

## Dependencies & Execution Order

- Setup (T001), then Foundational (T002 to T005), block every story.
- US1 (T006 to T011) is the MVP. Its T008, T010 and T011 carry the stepper, the search and the drawing that US2 and US3 extend.
- US2 (T012 to T014) after T008 and T010. US3 (T015 to T017) after T008 and T010; T016 also after T011.
- Polish after the stories. T019 needs T010.

## Parallel Examples

- After T005: T006 and T012 (separate test cases, written in one file in turn), and T016 in its own file.
- In Polish: T018, T019 and T020 touch different files.

## Implementation Strategy

1. Do T001 to T005, then check that spec 030's sweep is still green.
2. Build US1 with the search and the drawing, and measure the sweep (T007) against research R7.
3. Add US2's go-round and lamps, and check the 5 and 36 limits.
4. Add US3's trap-car push, check the officer rows and the transitions.
5. Polish, docs, the PR's tables, then CI.
