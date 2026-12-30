# Implementation Plan: Four places along the road

**Branch**: `dudusotero/feat-042-four-places` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

A new pure module `src/core/places.ts` gives the place at any road distance from the seed alone: slots of 1 800 m with integer borders moved by −250 to +250 m, a 300 m smoothstep change, groups of four with each place once, `country` first in group 0, and no place following itself, computed with bounded work (two hashes for the group's neighbours' last places, one for the arrangement; no recursion). The place objects are a pure re-dressing of today's landscape slots in `src/core/place-scenery.ts`: every countryside slot item (tree, rock, furniture, building families) is kept as it is when its slot's place is `country`, or replaced one to one (or by nothing) by an object of its place, each family keeping one band envelope for every place, so the 160 cap, the no-overlap rule and the trap sign's room carry over by construction; during a change each slot (each 12.5 m pair for the tree family) takes the old or the new place by an integer hash against the share at its centre. The beach's waterline is a pure function of the seed and the distance (through `trig.ts`), so its land objects and boats are placed against it. Presentation draws the code-built models (manifest keys of the code kind) as instanced meshes beside the countryside's, the ground's colour per fragment from the place along the car's heading (the snow's own approach), the sea and foam and the city's pavements as ribbons that follow the road, and one outline mesh per place in the backdrop after the stars. The city's windows glow through a per-vertex attribute in the landscape's one material (no draw call, no light), its lamp pools are one additive instanced decal, and the lighthouse's lamp is one point in the backdrop. The title drive, the first screen and the car screen force `country`, as `?place=` forces any place. Two achievements read the place at the car's distance in `Tracking`. `RaceState` is untouched.

The whole feature is estimated at about 2 700 changed lines outside tests, docs and generated files (table in "Slicing"), above the task's 1 500, so it is cut into two slices; each keeps FR-001's order whole.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency; no downloaded asset (every new model is built in code).

**Storage**: none changed. Achievements are an array of ids, so `grandTour` and `cityLights` need no migration.

**Testing**: Vitest. New `tests/core/places.test.ts` (SC-001), `tests/core/places-race.test.ts` (SC-002 against a fixture of `main`), `tests/core/place-scenery.test.ts` (SC-003), `tests/assets/palette.test.ts` rewritten for FR-006, `tests/render/place-models.test.ts` (every model's colours are swatches, heights, footprints), `tests/render/outlines.test.ts` (outline heights, lead, lighthouse), `tests/core/achievements-places.test.ts` (SC-004); updated tests pinning 25 achievements. Web QA for SC-005 and SC-006.

**Target Platform**: browsers on desktop and phones; the relay is untouched.

**Project Type**: static web game with the online relay.

**Performance Goals**: at most 12 draw calls above `main` at the same picture, 3 lights, no program compiled after load, no geometry or texture created after load (FR-008); per frame the place objects are re-dressed from the same window the landscape already computes, so the work per frame is the same order as today.

**Constraints**: `src/core/` deterministic (integer hashes with `Math.imul`, `+ − × ÷`, `Math.floor`, `trig.ts`); `RaceState`, the protocol and `isAwayState` unchanged; day 1's fingerprints and every stream untouched (the places have their own salts); the horizon stays on screen and the stars stay behind every outline.

**Scale/Scope**: about 2 700 changed lines outside tests and docs; two slices (below).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Borders | `PLACE_SLOT` 1 800, `PLACE_JITTER` 250, `PLACE_CHANGE` 300. `borderOf(seed, k)` for k ≥ 1 = `k × 1800 + (hash(seed, k, SALT.border) % 501) − 250`, a whole number of metres; slot k runs from `borderOf(k)` (its change starts there and ends 300 m later) to `borderOf(k + 1)`. The slot holding distance `s` is found among `k0 = floor((s + 250) / 1800)` and `k0 − 1` | FR-001: integer borders; bounded work. Rejected: the prototype's floating borders and its `while` scan |
| D2. Order | `lastOf(seed, b)`: group 0's last is one of `coast`, `desert`, `city` (hash % 3), every later group's any of the four (hash % 4). Group b's order: last = `lastOf(b)`; first = `country` for b = 0, else one of the places that are neither `lastOf(b − 1)` nor `lastOf(b)` (hash % 2 or % 3); the two middle places, the remaining two in hash order. Each query costs at most three hashes | FR-001 (each place once per group, `country` first, no place following itself) with the same bounded work at any distance. Rejected: the prototype's recursion back to group 0 |
| D3. The change | `placeAt(seed, s)` returns `{ from, to, share, slot, changeStart, nextChange }`: before slot k's change ends, `from` is slot k − 1's place, `to` slot k's, `share = u²(3 − 2u)` with `u = (s − borderOf(k)) / 300`; outside a change `from = to`, `share = 0`. `placeNow(at)` is `share < 0.5 ? from : to`; `shareOf(at, place)` the place's weight | FR-001, SC-001 (steepest slope 1.5 / 300 m = 0.005 per metre, the review's check) |
| D4. Entered | The car has entered `placeNow(placeAt(seed, car.distance))` when it differs from the tick before; the start place at `trackRace`. A `?day` start enters the place at its distance | FR-001's clarification. The car never reverses, so a place is entered once per change |
| D5. Not in the race | `places.ts` and `place-scenery.ts` import nothing from `race.ts`; no rule calls them; `RaceState` gains nothing. SC-002's fixture: a `RaceState` after 2 race days (21 600 ticks) of seed 9 from `?day=2` (traffic, a radar, canisters) with a fixed key script, taken from `main` at `ba6023e` before the build and stored as `tests/core/fixtures/places-race-main.json` | FR-001, SC-002 |
| D6. Objects | `placeLandscapeBetween(seed, layout, from, to, kinds, traps)` calls `landscapeBetween` and re-dresses each non-trap item: the item's place is `pickPlace(seed, family, slot, side, s)` (`from` or `to` of `placeAt` at the slot's centre by `hash01 < share`, the tree family by its 12.5 m pair); `country` keeps the item unchanged (so SC-003's "objects of `main`"), any other place maps the item to at most one `PlaceItem` (`kind` a place kind, `place`, new `offset`, size, `variant`) inside the family's envelope (data-model). Fence panels map one to one. The trap sign is never re-dressed and the right side's re-dressed furniture keeps `meetsSign`'s clearance | FR-003, FR-004: one to one keeps the cap (147 ≤ 160) and each family's envelope keeps the no-overlap of spec 010 also across a change. Rejected: new slot families per place (new caps, new overlap proofs) |
| D7. Bands | Every place object's nearest part stands at least 1.5 m beyond the outer face (the furniture band's start), so it clears the officer's landing (at most 1.4 m beyond, `LEAP_BEYOND` 0.6 + 0.4 + 0.4) and the barrier; heights at most 6 m; nothing over 6 m within 25 m (none at all). The three families keep disjoint envelopes across the road (furniture 1.5 to 2.5 m, tree family 2.6 to 24 m, buildings 25 to 60 m beyond the outer face) and every object stays inside its slot's span along the road, so no two footprints meet in any place or across a change. The city's blocks: the tree family's pair in the city is one block from 4 m beyond the outer face, 4 to 12 m deep, at most 6 m tall; the planted trees come from the furniture family | FR-004, spec 031's leap, the review's band check (a 6 m block at 12.3 m never covers the road ahead) |
| D8. The shore | `shoreOffset(seed, layout, s)` = outer face + 8 + 1.2 × `sin(s / 31 + phase(seed))` + 0.5 × `sin(s / 11.3)` (`trig.ts`, at most 1.7 m), pushed out by `105a² + 12a` with `a = 1 − shareOf(coast)` at `s`, so the sea slides in from the right with the share. Land objects on the right in the coast end at least 1.7 m inside it; boats from 7 m beyond it. "The sea on screen on an upright phone" is read with the car in the lanes (the review: at the left barrier on a 200 m right bend the far wobble may leave 390 × 664) | FR-003 and the review's note |
| D9. Models | `src/render/place-models/` builds every model from boxes, cylinders and sheets merged into one vertex-coloured geometry (the landscape's format), every colour a swatch name (`PlaceSwatch`), with an optional per-vertex `glow` (windows). About 30 models (coast 8, desert 9, city 13), each behind a manifest key of the code kind, e.g. `place.coast.palm` → `{ kind: 'code', builder: 'coastPalm' }` | FR-003, constitution II (a model replaced without changing game code). The countryside keeps its Kenney sets |
| D10. Drawing the objects | `landscape.ts` gains one `InstancedMesh` per place model with the same shared bent Lambert material and the same soft-shadow pool; capacities from D6's mapping; meshes with no instance are skipped by Three (`drawCount === 0`), so only the models on screen cost a draw call. Every mesh is created at load and drawn parked once, so its program is compiled before the race | FR-005, FR-008 |
| D11. The ground | The ground material gets a `place` option of `applyBend` (compiled at load, the ground's program only): two colours and the next change's start and end along the snow axis from the car; the fragment's place share is the smoothstep of its distance along the axis, mixed before the snow term. The stage writes the uniforms per draw from `placeAt` at the car (nearest change within 300 m ahead or under way). Ground colours: `grass` (country), `coast.grass` (coast; its sand is the shore's ribbon, D12), `ochre` (desert), `pavementGround` (city) | FR-002's clarification ("as the snow already does"). Rejected: one colour for the whole screen (the prototype) |
| D12. Sea and pavements | `render/shore-mesh.ts`: ribbons over the road's window (`ROAD_ROWS`, the road mesh's samples) on the right for the beach (dry and wet sand, from the shoulder's edge or `BEACH_WIDTH` inland of the waterline) and for the sea, which carries the foam and slides over the still wet sand, so no ribbon folds over itself (columns, colours and foam in the pure `render/shore-look.ts`, placed from `shoreOffset`), and on both sides for the city's pavement (outer face to 4 m beyond, vertex alpha by the city's share); one mesh each, hidden while its place's share is 0 in the window. The foam's two waves run along the shore with the drawn tick (periods 3 s and 2 s); with Reduce effects they stand still. The beach whitens with the ground's snow tint; the sea's material has none, and takes 0.13 of the sky's colour at the horizon | FR-002, FR-003, FR-005 |
| D13. Outlines | `backdrop.ts` gains one mesh per new place outline (coast hills with two islands and a lighthouse, desert mesas, city skyline), built at load from point lists in the pure `render/outline-look.ts`, drawn with the mountains' material kind and a `renderOrder` after the stars, the moon and the sun (the review's note); each mesh's vertical scale is its place's share at the car's distance + `OUTLINE_LEAD` (60 m), hidden at 0; the mountains' scale is the countryside's share. Heights: coast and desert at most `MOUNTAIN_HEIGHT` (0.05), the city's towers 0.0575 and antennas 0.069 of the viewport; they whiten with `farCover` and melt into the fog as the mountains do | FR-002, FR-004, the owner's skyline decision |
| D14. Night lights | Windows: the landscape material's `glow` attribute × a `uGlow` uniform (spec 008's night share) adds the light colour `windowLight` after the lights, before the fog (unlit, no light). Lamp pools: one additive `InstancedMesh` of soft discs on the pavement (`lampPool`), one per street lamp in the window, 2.4 m radius, centred at least 2.4 m beyond 5.25 m (in fact on the pavement beyond 8.3 m), fog `fade`. The lighthouse: one additive point in the backdrop at the outline's lamp, lit 30 ticks of every 240 from the drawn tick while the coast share at the lead is above `LIGHTHOUSE_RISEN` (0.98), lit steadily with Reduce effects; light colours in `lamps.ts`'s tables, outside the palette | FR-005; no light added (3 lights) |
| D15. Palette | `PALETTE.id` `dawn-2`; `swatches` unchanged (32); a new `places` field with `coast`, `desert`, `city` tables of at most 12 each; `swatch(name)` accepts `SwatchName \| PlaceSwatchName`; `isSwatch` checks all | FR-006. The palette test checks 32 base + ≤ 12 per table and that every place model's colours are swatches |
| D16. Forced place | `PlaceView` (presentation): `{ seed, forced: Place \| null }`; the stage reads `placeAt` through it. `?place=<p>` (debug) sets `forced` for the whole page; the first screen, the title drive and the car screen set `country` (the review: the title drive passes 1 556 m in about 40 s); the race and a watched race use the seed. The rules' `race.place` and the achievements never read `forced` | FR-001, FR-008 |
| D17. Achievements | `grandTour` and `cityLights` after `onARoll` (27). `Tracking.placesEntered` (bit mask of the four) and `Tracking.place` (the place now at the car, from `trackRace`). On a tick whose `placeNow` at `after.car.distance` differs from `Tracking.place`: add its bit; `grandTour` when the mask becomes all four; `cityLights` when the new place is `city` and `timeOfDay(after.tick).phase === 'night'` (never the debug offset) | FR-007, SC-004. The review: "City lights" follows the day's phase, so its quick address is one of the day-1 seeds found by test, not every seed |
| D18. Debug | `race.place`, `places`, `landscape.objects[].place`, `landscape.overlaps` widened, `achievements.progress.places`, `?place=`; see [contracts/debug-api.md](./contracts/debug-api.md) | FR-008 |
| D19. Budget check | Before the build, Web QA reads `renderer.drawCalls` of `main` at `?debug=1&race=1&seed=1`, paused at tick 600, 1280 × 720, `tod` 0.3 and 0.8 (SC-006's address) and keeps the numbers in `specs/042-four-places/budget.md`; the build compares each `?place=` with them. If a place exceeds +12, the fallback is to merge each place's small models into one instanced geometry per family (variants by instance colour) | FR-008; the review did not verify the prototype's +12, so it is measured, not assumed |
| D20. Unverified numbers from the prototype | `OUTLINE_LEAD` 60 m and `LIGHTHOUSE_RISEN` 0.98 are constants in `outline-look.ts`, tested as such (the lighthouse is lit only above 0.98 and the outline follows the share 60 m ahead); Web QA's change sequence checks they read well | The review's unverified list |

## Slice 2 as built (the owner's decisions)

The owner's look decisions for slice 2 (issue #171, comment 8218835688, and the look fixes sent before the PR) win over the rows above where they differ: the city has three rows of whole blocks (D7's single block per pair is gone; see data-model.md's mapping), blocks keep to 6 m by lower floors, four wall colours by `instanceColor` on marked wall faces, the street furniture at its own size on the pavement up to 4 m, an opaque pavement that grows out of the barrier (3.5 m × min(1, 1.6 × share), with a kerb line, in the beach's mesh instead of D12's vertex alpha), the skyline's windows lit at night inside the skyline's mesh, lamp pools 5.2 m wide at 0.36 of the night share, the beach and adobe houses' windows lit too, and the lighthouse dim at night swelling for its flash every 240 ticks instead of D14's on and off. The trap sign stays on the coast's sand (the review note on PR #188 was answered by the owner's side). D9's model counts became one model per kind (desert 8 and the countryside's pole, city 9), D13's `outline-look.ts` is `place-look.ts`, and the lighthouse's lamp lives in the coast outline's mesh, so neither light costs a draw call. Measured: at most +12 over the countryside in `tests/render/place-budget.test.ts` (60 roads, day and night, pavement and pools counted) and at most +11 in live changes (`budget.md`).

## Slicing

Estimated changed lines outside tests, docs and generated files:

| Part | Slice | Lines |
|---|---|---|
| `src/core/places.ts` (order, change, entered helpers) | 1 | 140 |
| `src/core/place-scenery.ts` framework, shore, coast mapping | 1 | 230 |
| Palette (`dawn-2`, coast table, `swatch` widening) and manifest code keys (coast) | 1 | 70 |
| Model building helpers and the coast models | 1 | 390 |
| `landscape.ts` place instancing, `glow` attribute slot | 1 | 160 |
| Ground place blend (`bend.ts`, `road-mesh.ts`) | 1 | 90 |
| `shore-look.ts`, `shore-mesh.ts` (sand, foam, sea; pavement ribbon kept for slice 2) | 1 | 300 |
| Outlines: `outline-look.ts`, `backdrop.ts`, coast outline | 1 | 160 |
| `PlaceView`, stage and `main.ts` wiring, forced country, Reduce effects | 1 | 110 |
| Debug snapshot and `?place=` | 1 | 140 |
| **Slice 1 total** | | **≈ 1 680** |
| Desert and city mapping in `place-scenery.ts` | 2 | 140 |
| Desert and city palette tables and manifest keys | 2 | 60 |
| Desert models (9) and city models (13) | 2 | 520 |
| Pavement ribbon, desert and city outlines | 2 | 110 |
| Night: windows `uGlow`, lamp pools, lighthouse lamp | 2 | 150 |
| Achievements and texts | 2 | 60 |
| Debug additions (windows, pools, lighthouse, antennas) | 2 | 50 |
| **Slice 2 total** | | **≈ 1 090** |

Slice 1 is slightly above 1 500 with the coast's models in it; moving the desert out of slice 1 (the spec's own example put it there) is what keeps slice 2 under the limit. The model counts are the prototype's; if slice 1's real count runs over, the coast's boats and kiosk variants are the first to fold into one parametric model each.

- **Slice 1/2, "the road changes place: countryside and coast"** (US1, US4, the parts of US2 that concern the coast by day and in the weather): FR-001 whole (all four places in the order, `race.place` reports `desert` and `city` where they fall), FR-002 (ground, objects, shore, outlines), FR-003 and FR-004 for `country` and `coast`, FR-005 for the coast (snow, fog, foam, Reduce effects; no lighthouse lamp yet), FR-006 for the coast table, FR-008 (debug, `?place=`, budget), and the `docs/game-design.md` and agent-guide lines for what it ships, so `main` never contradicts the design. Until slice 2, the drawn place maps `desert` and `city` to `country` (one map in `PlaceView`, removed in slice 2), so a player meets the countryside there. Risk: high (new core modules and SC-002's identical-race fixture), labels `ui` and `core`.
- **Slice 2/2, "desert, city, the places' night and the journey's achievements"** (US1's remaining places, US2's night, US3): FR-003 to FR-006 for `desert` and `city`, the windows, the pools and the lighthouse lamp, FR-007, the rest of FR-008's docs (`docs/game-design.md`'s FR-037 and the desert's and city's lines, the README for the last slice, `CLAUDE.md`) and closing #170. Risk: normal (the core gains only pure place objects and the achievements' tracking beside the race), labels `ui` and `core`.

## Review notes on the spec, settled

PR #184 review 6557434710 (verdict PASS, non-blocking notes): the shore on a 200 m right bend at the left barrier is read as "with the car in the lanes" (D8); SC-001's place length is undefined for slot 0, which starts at 0 m (1 556 to 2 049 m), so the test measures change start to change start from slot 1 on (tasks); "City lights" follows the day's phase because a group of four is 7 200 m = `DAY_DISTANCE`, so no quick address is promised on every seed (D17, quickstart); the skyline's mesh gets a `renderOrder` after the stars, the moon and the sun (D13); the title drive forces the countryside (D16); the +12 draw calls, the programs, the lighthouse's 0.98 and the 60 m lead are measured or pinned, not assumed (D19, D20). The "spec study notes" attribution: the budget is cited from issue #171.

## Constitution Check

| Principle | Check |
|---|---|
| I. Simplicity | No dependency, no screen, no download; one pure module for the order, one beside the landscape; the objects re-dress today's slots rather than adding families. Pass |
| II. Original content | Every new model is built in code for this game, behind its own manifest key of the code kind; no text, sign or logo on any model; nothing third-party, so `CREDITS.md` is unchanged. Pass |
| III. Deterministic core | `places.ts` and `place-scenery.ts` use integer hashes with their own salts, `+ − × ÷`, `Math.floor` and `trig.ts`; they consume no other stream and no rule reads them; `RaceState` unchanged, pinned by SC-002's fixture; plain data; unit-tested. Pass |
| IV. Spec-driven | From issue #171 (`factory`), spec 042 merged; `docs/game-design.md` updated in slice 2's PR with the decisions the spec names. Pass |
| V. Proof of done | CI, unit tests, Web QA per slice (label `ui`). Pass |
| VI. Proportionate rigor | One test per scenario and the SC tests; Web QA each picture once. Pass |
| VII. Desktop and touch | Nothing new to press; checked at 1280 × 720, 390 × 664, 844 × 390 and 390 × 844; draw calls bounded relative to `main`, no allocation per frame, Reduce effects keeps the look and stills what moves. Pass |
| VIII. Living horizon | Sun, moon, stars, sky and light unchanged; outlines no higher than the limits the owner set, stars behind them, the horizon on screen at four sizes; the change is gradual. Pass |

Post-design re-check: unchanged, pass. No Complexity Tracking entries.

## Project Structure

### Documentation (this feature)

```text
specs/042-four-places/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── budget.md            # D19, written at the start of slice 1's build
├── contracts/debug-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/core/places.ts               # order, change, placeAt, placeNow, shareOf (slice 1)
src/core/place-scenery.ts        # placeLandscapeBetween, placeLandscapeWindow, shoreOffset (1; desert, city in 2)
src/core/achievements.ts         # grandTour, cityLights, Tracking.place, placesEntered (2)
src/assets/palette.ts            # dawn-2, place tables (1: coast; 2: desert, city)
src/assets/manifest.ts           # place.* code keys (1: coast; 2: desert, city)
src/render/place-models/         # parts.ts, coast.ts (1); desert.ts, city.ts (2)
src/render/place-view.ts         # PlaceView: seed or forced place (1)
src/render/landscape.ts          # place model instancing, glow (1; uGlow in 2)
src/render/bend.ts               # place ground option (1), glow term (2)
src/render/road-mesh.ts          # ground material with the place option (1)
src/render/shore-look.ts         # the shore's columns, colours and foam as numbers (1)
src/render/shore-mesh.ts         # sand, foam, sea (1); pavements (2)
src/render/outline-look.ts       # outline points and limits, lead, lighthouse (1; desert, city in 2)
src/render/backdrop.ts           # outline meshes after the stars (1), lighthouse point (2)
src/render/lamp-pools.ts         # city lamp pools (2)
src/render/stage.ts, src/main.ts # wiring, forced country on title/car/first screens (1)
src/debug/flags.ts, src/debug/api.ts # ?place=, race.place, places (1; night fields in 2)
src/ui/text.ts                   # two achievements (2)
tests/core/places.test.ts, tests/core/places-race.test.ts, tests/core/place-scenery.test.ts
tests/assets/palette.test.ts, tests/render/place-models.test.ts, tests/render/outlines.test.ts
tests/core/achievements-places.test.ts
docs/game-design.md, README.md, CLAUDE.md (2)
```

**Structure Decision**: the existing single project; two new core modules, a model folder and three render modules.
