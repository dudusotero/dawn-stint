# Implementation Plan: More vehicles in the traffic

**Branch**: `dudusotero/dawn-stint-109` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

The six Kenney Car Kit models already in the repository (PR #108) join the asset manifest's traffic lists after today's models, in the spec's order: `police` and `suv-luxury` as cars, `ambulance` and `truck-flat` as vans, `firetruck` and `garbage-truck` as trucks. The fire truck and the ambulance get the wine red repaint that `sedan` and `delivery-flat` have, since their orange is the same cell of the kit's texture. Everything else (loading, fitting, clones, lamps, wheels, shadows, snow, fog, Reduce effects, the debug view) already works from the manifest's lists, so no render code changes and nothing under `src/core/` changes.

## Technical Context

TypeScript, Three.js, Vitest and Playwright as before; no new dependency and no new file of a model. One slice, about 20 changed source lines outside tests and docs. Risk normal: presentation only, no change to `src/core/`, the loop, collisions, the count, the relay or the saved data.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The lists | `vehicle.car`: `sedan`, `hatchback-sports`, `taxi`, `suv`, `police`, `suv-luxury`; `vehicle.van`: `van`, `ambulance`, `truck-flat`; `vehicle.truck`: `delivery`, `delivery-flat`, `firetruck`, `garbage-truck` | FR-001 and the spec's Assumptions: the order decides which model `modelIndex(id, count)` gives each id, and the QA seeds 48 and 154 were computed with it |
| D2. The orange | `gltfSet` in `src/assets/manifest.ts` takes a list of models drawn in wine red instead of one: `sedan`; `ambulance`; `delivery-flat` and `firetruck`. The same `WINE_RED` repaint (cell 13, 1) serves all four | FR-003. The ambulance's stripe and the fire truck's body are the very cell already redrawn on `sedan` and `delivery-flat`; the stripe uses a darker row of the cell, so it is drawn `#780f20`, 2 from wine red. Rejected: a fire-engine red of its own (the spec's Later) |
| D3. Light bars, doors, grill, arm | Nothing: the models have no emissive colour, and `wheels.ts` turns only the `wheel-*` nodes and leans the rest | FR-004 |
| D4. Cost | The pool stays `VEHICLE_POOL_PER_MODEL` (11) clones per model, so `MAX_DRAWN_VEHICLES` grows from 77 to 143 and every clone is still created and drawn once at load; each file brings its own texture copy (two of them repainted) and up to 7 geometries | FR-006. The bound is the spec's (6 textures, 36 geometries, 2 draw calls more per drawn vehicle); no program is added since the material is the kit's |
| D5. Tests | `tests/render/vehicle-fit.test.ts` reads every model of the three lists from its file (`boxOf`) and checks 6, 3 and 4 models each fitted to its kind's footprint; `tests/render/car-colors.test.ts` names the four redrawn models and accepts a tone within 5 of wine red; `tests/assets/manifest.test.ts` lists the 13 files | SC-001, SC-002. The hard-coded sizes of the fitting test become the files' own, so a model added later is checked too |
| D6. Docs | CLAUDE.md names the new traffic models, the wider size range of the kit (1.3 to 1.6 units wide, 2.55 to 3.45 long, up to 1.8 high) and `garbage-truck`'s `trash` as a child of `body`; the README's Roadmap gets a Done line naming the six; CREDITS.md names the two new repaints | The issue's review notes and the spec's Assumptions |

**Tried before the plan.** On the production build (`?debug=1`, paused, Play by keyboard at 1280 × 720, `step(60)` with no key, reading `drawnVehicles` after each step), all six new models were drawn with their kind's footprint and no console error. Seed 48 with the snow cover at least 0.5: `firetruck` and `ambulance` at tick 1260, `police` 1440, `suv-luxury` 1500, `garbage-truck` 1800 and `truck-flat` at 2520 (cover exactly 0.50 there). Seed 154 with the fog in force: `suv-luxury`, `truck-flat` and `ambulance` at 7200, `police` 7500, `firetruck` 7560 and `garbage-truck` at 7920. So the spec's seeds hold, and the last model appears exactly at the spec's last tick.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | Asked for by the owner (#109); six names in a list and one more repaint; no new code path, no dependency | PASS |
| II | Only CC0 models already in the repository (PR #108, `CREDITS.md`), reached by manifest keys; no download | PASS |
| III | Nothing in `src/core/` changes; the model stays a hash of the vehicle's id, so the race is the same tick for tick and every page of a room draws the same model | PASS |
| IV, V | Issue #109, spec merged in #112; CI, Web QA (label `ui`) and the Code Reviewer before merge | PASS |
| VI | One unit test per criterion a unit test can hold (SC-001, SC-002); the rest is Web QA's | PASS |
| VII | Desktop and touch draw the same; every clone is created at load, nothing during a race | PASS |
| VIII | The horizon, the light and the weather stay as they are; the new vehicles take them like the others | PASS |

Checked again after the design: no violation, no complexity to justify.

## Files

Changed: `src/assets/manifest.ts`, `tests/assets/manifest.test.ts`, `tests/render/vehicle-fit.test.ts`, `tests/render/car-colors.test.ts`, `CLAUDE.md`, `README.md`, `CREDITS.md`. No data model and no new contract: the debug snapshot already names each drawn vehicle's model (`drawnVehicles[].model`), its kind, its footprint, its wheels, its lamps and its fog (spec 024's Clarifications). Research is the table above.

## Validation (Web QA)

Every read happens after the step and one animation frame. Read a little past each scenario's last tick: the last new model first appears exactly at it (seed 48 tick 2520, seed 154 tick 7920), so step on to 2580 and 7980 to see it while it is drawn.

1. **SC-003, 1280 × 720, keyboard**: `?debug=1&seed=48`, `__dawn.pause()`, Enter through the first screen and Play to the race at tick 0, then with no key held `step(60)` up to tick 2580. Expected: each of `police.glb`, `suv-luxury.glb`, `ambulance.glb`, `truck-flat.glb`, `firetruck.glb` and `garbage-truck.glb` in `drawnVehicles` with `race.weather.cover` ≥ 0.5 at least once (first in snow at 1440, 1500, 1260, 2520, 1260 and 1800); cars 4.2 × 2.1, vans 4.6 × 2.25, trucks 6.0 × 2.4; `wheels.revPerSecond` > 0. At each first appearance `setTimeOfDay(0.3)` (fire truck and ambulance stripe wine red, no orange but car 1) and `setTimeOfDay(0.8)` (tail lights at the night share, light bars dark). No console error.
2. **SC-004, 390 × 844, touch**: `?debug=1&seed=154`, `__dawn.pause()`, tap through to the race at tick 0, then with no finger held `step(60)` up to tick 7980. Expected: each of the six in `drawnVehicles` while `race.weather.now` is `fog` (first at 7500, 7200, 7200, 7200, 7560 and 7920 in the order above), with `fogHidden` as the fog's distances give and tail lights at the night share. No console error.
3. **SC-005**: `?race=1&debug=1&seed=1&tod=0.3`, paused at tick 600 at 1280 × 720, compared with `main` at the same point: `renderer.lights` 3, programs no more, textures at most 6 more, geometries at most 36 more, draw calls at most 2 more per drawn vehicle; at `tod=0.8` the draw calls at most 1.25 times those by day, and with Reduce effects on no more than off. A 3-minute race from `tod=0.5`: the geometry, texture and program counts at its end no higher than at 5 s.
