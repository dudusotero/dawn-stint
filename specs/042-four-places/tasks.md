# Tasks: Four places along the road

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: requested by the spec (SC-001 to SC-004 as unit tests; SC-005 and SC-006 by Web QA).

**Slices** (plan, "Slicing"): Phases 1 to 5 are slice 1/2 (countryside and coast, the whole order, the change, debug); Phases 6 to 9 are slice 2/2 (desert, city, the night, the achievements, the docs). Each slice ends with lint, typecheck, test and build green.

## Phase 1: Setup (slice 1)

- [x] T001 Read `renderer.drawCalls`, `renderer.lights`, `renderer.programs`, `night.sceneLevel` and the headlights' `road10` and `road20` of `main` at `?debug=1&race=1&seed=1`, paused at tick 600, 1280 × 720, `tod` 0.3 and 0.8, Reduce effects off and on, and write them in specs/042-four-places/budget.md (plan D19)
- [x] T002 Record SC-002's fixture on `main` before any core change: seed 9 from `?day=2` with a fixed key script (steering and nitro presses through traffic, the day-2 radar and canisters) over 21 600 ticks, the final `RaceState` as JSON in tests/core/fixtures/places-race-main.json, with the script in tests/core/places-race.test.ts (plan D5) (built: a lane-seeking driver with `target: 1` and nitro presses; on `main` the race is busted at tick 22 255 with 63 overtakes, so the fixture holds checkpoints every quarter day and the final state)

## Phase 2: Foundational (slice 1, blocks every story)

- [x] T003 Create `src/core/places.ts`: `Place`, `PLACES`, `PLACE_SLOT`, `PLACE_JITTER`, `PLACE_CHANGE`, the places' own hash and salts, `borderOf`, `lastOf`, `placeOfSlot`, `placeAt`, `placeNow`, `shareOf` per plan D1 to D3 (data-model.md `Place.borderOf`, `Place.placeOfSlot`, `Place.PlaceAt`, `Place.placeNow`, `Place.shareOf`), deterministic operations only
- [x] T004 [P] Write SC-001's tests over 200 seeds × 40 km in tests/core/places.test.ts: slot 0 `country`, each group a permutation, no place following itself, borders within 250 m of k × 1 800, each change 300 m, change start to change start 1 300 to 2 300 m from slot 1 on (slot 0 starts at 0 m, the review's note), share slope ≤ 0.005 per metre and ≤ 0.01 per tick at 56 m/s, same seed same places, two seeds different orders, queries in any order and over overlapping stretches agree, bounded work (no loop over slots)
- [x] T005 [P] Write SC-002's test in tests/core/places-race.test.ts: the race of T002 replayed on the branch deep-equals the fixture, `isAwayState` accepts it, and `RaceState`'s keys are unchanged
- [x] T006 Widen the palette to `dawn-2` with `places.coast` (at most 12 swatches), `PlaceSwatchName`, `swatch()` and `isSwatch()` over base and tables in src/assets/palette.ts (data-model.md `Palette.places`), and rewrite tests/assets/palette.test.ts for FR-006 (32 base unchanged, each table ≤ 12, ≤ 68 in all, `style.css` still from the base)
- [x] T007 Create `PlaceView` (`seed`, `forced`, `drawnAt`, slice 1's map of `desert` and `city` to `country`) in src/render/place-view.ts (data-model.md `Places look.PlaceView`) and read `?place=` (with `?debug=1`, the four names only) in src/debug/flags.ts

## Phase 3: User Story 1, slice 1 - The road goes somewhere: countryside and coast (P1) 🎯 MVP

**Goal**: every race crosses the four places in the seed's order; the coast is drawn with its change, the others are drawn as the countryside until slice 2.
**Independent test**: SC-001 to SC-003's unit tests; in the browser `?place=coast` at three times of day and one change into the coast in real time (quickstart.md).

- [x] T008 [US1] Create `src/core/place-scenery.ts`: `pickPlace` (per slot, per 12.5 m pair for the tree family, by hash against the share), `shoreOffset` through `src/core/trig.ts`, `placeLandscapeBetween` and `placeLandscapeWindow` re-dressing `landscapeBetween`'s items one to one with the coast's mapping, keeping the trap sign and `meetsSign`'s clearance, per plan D6 to D8 (data-model.md `Place object.Families`, `Place object.Mapping`, `Place object.shoreOffset`)
- [x] T009 [P] [US1] Write SC-003's tests for the countryside and the coast over 200 seeds × 20 km in tests/core/place-scenery.test.ts: wholly beyond the outer face (nearest part ≥ 1.5 m), ≤ 6 m, no footprint overlapping another, the trap sign's room, the officer's footprint or its landing (`LEAP_BEYOND`), land objects inside the waterline and boats beyond it, ≤ 160 per window, countryside items at countryside slots equal to `landscapeBetween`'s
- [x] T010 [P] [US1] Create the model parts (boxes, cylinders, sheets merged into one vertex-coloured geometry with a `glow` attribute, colours by swatch name) in src/render/place-models/parts.ts and the coast's models (palms, umbrellas, kiosk, sailing boats, beach houses, rope fence, dune bush) in src/render/place-models/coast.ts, no text, sign or logo (built without the `glow` attribute, which only the city's windows need: slice 2 adds it)
- [x] T011 [US1] Add one `place.coast.*` manifest key of the code kind per coast model in src/assets/manifest.ts and its builder lookup in src/render/place-models/index.ts
- [x] T012 [P] [US1] Write the models' tests (every vertex colour a swatch of the base or its place's table, height ≤ 6 m at scale, footprint inside the mapping's size, every key built) in tests/render/place-models.test.ts
- [x] T013 [US1] Draw the place objects in src/render/landscape.ts: one `InstancedMesh` per place model through the shared bent material with its pool from the family's capacity, the soft shadows, every mesh created at load and drawn parked once; the window from `placeLandscapeWindow` through `PlaceView` (plan D10)
- [x] T014 [US1] Add the `place` option to `applyBend` (two ground colours, the change's start and end along the snow axis, smoothstep in GLSL, before the snow term) in src/render/bend.ts and use it for the ground in src/render/road-mesh.ts (plan D11)
- [x] T015 [US1] Create src/render/shore-mesh.ts: the sand strip, the foam and the sea as ribbons on the right over the road's window from `shoreOffset`, the sea without a snow tint, the foam moving with the drawn tick (period 180 ticks), hidden with no coast in the window (plan D12)
- [x] T016 [P] [US1] Create src/render/outline-look.ts (point lists, `OUTLINE_LEAD` 60 m, height limits; data-model.md `Places look.outline-look`) with the coast's hills, two islands and lighthouse, and write tests/render/outlines.test.ts (coast ≤ `MOUNTAIN_HEIGHT`, the share read 60 m ahead) (built as src/render/place-look.ts with the ground's blend and the foam beside the outline, tested in tests/render/place-look.test.ts)
- [x] T017 [US1] Draw the coast outline in src/render/backdrop.ts as a mesh after the stars, the moon and the sun (`renderOrder`), scaled by its share at the lead, the mountains by the countryside's share, whitened by `farCover` and melted into the fog like the mountains (plan D13)
- [x] T018 [US1] Wire it in src/render/stage.ts and src/main.ts: the stage's `PlaceView` from the race's seed, `country` forced on the first screen, the title drive and the car screen (the review: the title drive passes 1 556 m in about 40 s), `?place=` for the whole page; the ground uniforms, the shore and the outlines written per draw (plan D16)
- [x] T019 [US1] Expose `race.place`, `places` (slice 1 fields), `landscape.objects[].place` and the widened `landscape.overlaps` (canister, sign, officer) in src/main.ts and src/debug/api.ts (contracts/debug-api.md)
- [x] T020 [US1] Find and pin in tests/core/places.test.ts the quick addresses of a first change into the coast, the desert and the city (seed and, where quicker, `?day`), and list them in specs/042-four-places/quickstart.md (also the day-2 addresses of a live change, one for each pair of places)

## Phase 4: User Story 2, slice 1 - The coast in the weather and with Reduce effects (P2)

**Goal**: the coast whitens in the snow except the sea, fades in the fog, and stands still with Reduce effects.
**Independent test**: the beach in the snow and at night with Reduce effects (quickstart.md).

- [x] T021 [US2] Give the sand, the coast's objects and the ground's coast colour the landscape's snow tint and keep the sea untinted; fade the coast outline with the fog in src/render/shore-mesh.ts, src/render/landscape.ts and src/render/backdrop.ts
- [x] T022 [US2] Hold the foam at one fixed place with Reduce effects (`stage.setReduced`) with no mesh added or removed, and report `places.foamMoving` in src/render/shore-mesh.ts and src/main.ts

## Phase 5: User Story 4, slice 1 - The same place for everyone (P4)

**Goal**: every page of a room sees the same place at the same distance; ghosts drawn among the viewer's places.
**Independent test**: two pages in one room (quickstart.md).

- [x] T023 [US4] Check that a watched race draws the followed player's place through `PlaceView` from the room's seed (no protocol change) in src/main.ts, and add a test that `placeAt` is the same for two calls from different query orders at the same distances in tests/core/places.test.ts
- [x] T024 Update docs/game-design.md for what slice 1 ships (the vision's, User Story 3's and User Story 6's mountains, FR-070's palette with a table per place, FR-072's landscape by place, a **Place** key entity, section 8's starting values) and CLAUDE.md (places, place scenery, shore, outlines, `?place=`, debug fields, quick addresses)
- [x] T025 Slice 1 gate: run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; measure SC-006 against specs/042-four-places/budget.md for `?place=coast` and `country` (draw calls, 3 lights, night ≤ 1.25 × day, Reduce effects), the program count from the first frame through a first change into the coast, and the geometry, texture and program counts over 3 minutes never above those at 5 s; apply plan D19's fallback if over. Web QA's pictures (SC-005) are the Web QA agent's

## Phase 6: User Story 1, slice 2 - The desert and the city (P1)

**Goal**: the desert and the city drawn where the order puts them.
**Independent test**: `?place=desert` and `?place=city` at three times of day; SC-003 for every place.

- [x] T026 [US1] Add the desert's and the city's mappings (the city's blocks from the tree family's pairs from 4 m, the planted trees from the furniture family) in src/core/place-scenery.ts (data-model.md `Place object.Mapping`) and extend tests/core/place-scenery.test.ts to all four places
- [x] T027 [P] [US1] Add `places.desert` and `places.city` tables (at most 12 each) in src/assets/palette.ts (data-model.md `Palette.places`) and the palette test's checks
- [x] T028 [P] [US1] Build the desert's models (saguaros, barrel cacti, red rocks, dry bush, wind pump, adobe house, wire fence) in src/render/place-models/desert.ts
- [x] T029 [P] [US1] Build the city's models (blocks with windows marked by `glow`, flats, office, shop, planted tree, street lamp, bus stop, bench, hydrant, hedge) in src/render/place-models/city.ts
- [x] T030 [US1] Add their `place.desert.*` and `place.city.*` code keys in src/assets/manifest.ts and src/render/place-models/index.ts; extend tests/render/place-models.test.ts
- [x] T031 [US1] Draw the city's pavements (outer face to 4 m beyond, both sides, by the city's share) in src/render/shore-mesh.ts and the ground's desert and city colours in src/render/road-mesh.ts (as built: opaque, 3.5 m × min(1, 1.6 × share) from the outer face with a kerb line, in the beach's mesh; the ground colours in `place-look.ts`'s `GROUND_COLOURS`. The review note on PR #188 about the trap sign on the coast's sand was answered by the owner's side: the sign stays on the sand, no cut-out)
- [x] T032 [US1] Add the desert's mesas and the city's skyline (towers ≤ 0.0575, antennas ≤ 0.069 of the viewport) in src/render/outline-look.ts and src/render/backdrop.ts (as built: `place-look.ts`, with the skyline's windows in the skyline's mesh and a `renderOrder` after the stars, the moon and the sun), report `places.cityTowers` and `places.cityAntennas`, and extend tests/render/outlines.test.ts
- [x] T033 [US1] Remove slice 1's map of `desert` and `city` to `country` in src/render/place-view.ts

## Phase 7: User Story 2, slice 2 - The places' night (P2)

**Goal**: windows and lamp pools in the city, the lighthouse's lamp on the coast, no light added.
**Independent test**: `?place=city&tod=0.8` and `?place=coast&tod=0.8` with and without Reduce effects (quickstart.md).

- [x] T034 [US2] Add the `glow` term (`uGlow` × `windowLight`, after the lights and before the fog) to the landscape's material in src/render/bend.ts and src/render/landscape.ts, written from spec 008's night share by the stage (plan D14)
- [x] T035 [US2] Create src/render/lamp-pools.ts (one additive `InstancedMesh` of soft discs on the pavement, one per street lamp in the window, fog `fade`, made and drawn parked at load) and add the light colours `windowLight`, `lampPool`, `lighthouse` to src/render/lamps.ts
- [x] T036 [US2] Add the lighthouse's lamp (one additive point at the outline's lamp, 30 ticks lit of every 240 from the drawn tick while the coast share at the lead is above `LIGHTHOUSE_RISEN`, steady with Reduce effects, hidden by the fog) in src/render/backdrop.ts and test the timing and threshold in tests/render/outlines.test.ts (data-model.md `Places look.outline-look`)
- [x] T037 [US2] Expose `places.windowsLit`, `places.lampPools` and `places.lighthouseLit` in src/main.ts and src/debug/api.ts (contracts/debug-api.md)

## Phase 8: User Story 3 - Two achievements for the journey (P3, slice 2)

**Goal**: "Grand tour" and "City lights", 27 in all.
**Independent test**: tests/core/achievements-places.test.ts.

- [x] T038 [US3] Add `grandTour` and `cityLights` after `onARoll` and `Tracking.place`, `Tracking.placesEntered` per plan D17 in src/core/achievements.ts (data-model.md `Tracking.place`, `Tracking.placesEntered`)
- [x] T039 [P] [US3] Add both names and conditions in English and Portuguese in src/ui/text.ts, and expose `achievements.progress.places` in src/main.ts and src/debug/api.ts
- [x] T040 [P] [US3] Write SC-004's tests (the fourth place earns "Grand tour", three do not; a city entered at night earns "City lights", one entered at dusk does not; 27 entries in both languages) in tests/core/achievements-places.test.ts, pin one day-1 seed that enters a city at night (not promised for every seed, the review's note), and update the tests pinning 25

## Phase 9: Polish and docs (slice 2)

- [x] T041 Update docs/game-design.md (FR-037 to twenty-seven citing specs 041 and 042, the desert's and the city's lines of FR-072 and section 8), README.md (the landscape, 27 achievements, the Roadmap) and CLAUDE.md (desert, city, night lights, achievements, their debug fields and quick addresses)
- [x] T042 Slice 2 gate: run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; SC-006's counts for all four places against specs/042-four-places/budget.md, the program count through a first change into each place, the counts over 3 minutes against those at 5 s, and `night.sceneLevel`, `road10`, `road20` at `?place=city&tod=0.8` equal to `main`'s (US2 scenario 1); close the draft PR #170 when slice 2's PR opens (left to the coordinator; the counts over 3 minutes were not measured in this slice)

## Dependencies

- Phase 1 before any core change (T002's fixture is taken on `main`).
- Phase 2 blocks every story. Within slice 1: T008 before T009, T013; T010 before T011, T012, T013; T014 to T017 after T007; T018 after T013 to T017; T019 after T018.
- Phases 4 and 5 after Phase 3. Slice 2 (Phases 6 to 9) after slice 1 is merged.
- Phase 8 needs only Phase 2 (the order) and can run beside Phases 6 and 7.

## Parallel examples

- Slice 1: T004, T005 and T006 together after T003; T009, T010, T012 and T016 together after T008.
- Slice 2: T027, T028 and T029 together; T039 and T040 together after T038.

## Implementation strategy

MVP is slice 1 (Phases 1 to 5): the order and the change for every place, the coast drawn, the debug view and the budget measured. Slice 2 completes the places, their night and the achievements and carries the docs. Each slice is a PR of its own (`feat(<area>): four places along the road (#171, slice n/2)`).
