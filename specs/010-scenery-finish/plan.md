# Implementation Plan: Varied scenery and finished models

**Branch**: `feat/010-scenery-finish` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/010-scenery-finish/spec.md` (issue #9, roadmap slice 9), the Code Reviewer's notes on PR #55 (bands that keep the bounding-box outline off the road, the outline count leaving out what the ground's curve hides, SC-003's lean margin at tick 30, FR-005's horizon bound on the title camera), the owner's look note (the steering lean shows about half a second per lane change and holds in curves: keep that feel) and the owner's decision relayed by the Coordinator on 2026-12-17: the six landscape kinds use Kenney's CC0 Nature Kit and City Kit, not code-built placeholders.

## Summary

The landscape becomes six kinds placed by a pure core module (`src/core/scenery.ts`, rewritten): trees and rocks in spec 002's slots (one tree and one rock in every pair of 6.25 m slots per side), roadside furniture (signs, poles, fence panels) in 12.5 m slots just beyond the barrier, and low buildings in 40 m slots 25 m to 60 m out. Each object is a plain record (kind, side, road distance, offset, footprint along and across, height, turn, model pick) from an integer hash of the seed, its slot and its side, so overlapping windows agree; no rule reads it.

The render draws every kind with Kenney models behind the manifest's `scenery.*` keys (Nature Kit 2.1 for trees, rocks, fences and the wooden sign; City Kit Roads 2.2 for the pole and the metal sign; City Kit Suburban 2.0 for the buildings). Each model is loaded once, baked at load into one geometry with vertex colours (its material colours, and for the City Kits its colormap's texel at each vertex's UV) fitted to a unit box, and drawn as one `InstancedMesh` with one shared Lambert material (lit by the key and sky lights, whitened by the snow, faded by the fog). Every object has a soft ground shadow (one `InstancedMesh` of parallelograms, `vehicle-shadow.ts`'s shape and opacity).

The lively details are presentation: a pure per-tick stepper (`src/render/lively.ts`) the loop runs beside the race (never inside it) keeps the player car's rolled distance, lean, dust puffs and path history; the traffic's wheels and lean are closed-form from the lane speed, the vehicle's place and the road's curvature. The palette (`src/assets/palette.ts`) is the one table of surface and interface colours; the road, barrier, snow tints, mountains, dust, tracks and `style.css` use only its swatches. Reduce effects turns off the dust, the trails and the landscape's shadows.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already in use; `GLTFLoader`, `mergeGeometries`); none new

**Storage**: none; saved data unchanged

**Testing**: Vitest: landscape placement over 200 seeds × 5 km (bands, heights, overlaps, variety, density, window size, determinism, window agreement), the palette (size, `style.css` and scene constants are swatches), the lively formulas (spin, lean, cap, rate, dust, path) and the race state deep-equal with and without the stepper over a day of seed 3, the outline geometry (hull, clipping, overlap). Web QA with Playwright on the production build ([quickstart.md](./quickstart.md)).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS

**Project Type**: static browser game (Vite)

**Performance Goals**: at `?race=1&debug=1&seed=1&tod=0.3` tick 600, 1280 × 720: ≤ 84 draw calls, ≤ 80 geometries, ≤ 16 textures, ≤ 24 programs, 3 lights. Budget: 64 − 2 (old trees, rocks) + 13 model pools + 1 shadow pool + 1 dust + 1 trails ≈ 78 draw calls; textures 14 (the City Kit colormaps are baked into vertex colours and disposed before upload); programs +3 (instanced shadows, dust points, trails). Nothing is created after load; no allocation per frame beyond scratch reuse.

**Constraints**: the core stays deterministic and pure; `RaceState` gains no field; no player-facing string is added; the horizon line does not move; assets only under CC0, credited.

**Scale/Scope**: one slice. New: `src/assets/palette.ts`, `src/render/landscape.ts`, `src/render/landscape-fit.ts`, `src/render/landscape-view.ts`, `src/render/lively.ts`, `src/render/dust-trail.ts`, `public/models/kenney-nature-kit/`, `public/models/kenney-city-kit-roads/`, `public/models/kenney-city-kit-suburban/`. Changed: `src/core/scenery.ts`, `src/assets/manifest.ts`, `src/render/props.ts`, `src/render/road-mesh.ts`, `src/render/day-sky.ts`, `src/render/car.ts`, `src/render/vehicles.ts`, `src/render/stage.ts`, `src/loop.ts`, `src/debug/api.ts`, `src/main.ts`, `src/style.css`, `CREDITS.md`, `README.md`, `CLAUDE.md`, `spec.md` (ride-along: the owner's pack decision).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No dependency, option, screen or string; the landscape reuses the instancing, bend and soft-shadow patterns already in the code | PASS |
| II. Original content | Third-party models only from the packs the owner named (Kenney Nature Kit, City Kit Roads and Suburban), CC0 checked on each pack's page on 2026-12-17, recorded in `CREDITS.md`, behind manifest keys; signs are blank boards (no text, no real-world sign) | PASS |
| III. Deterministic core | Placement is a pure function of the seed and the road in `src/core/scenery.ts` (integer hash, seeded RNG); no rule reads it and `RaceState` is unchanged; the lively stepper lives in `src/render/` and only reads race states, tested deep-equal | PASS |
| IV. Spec-driven | Issue #9 `factory`; spec merged in #55; the owner's pack decision is applied to the spec in this branch; no decision of `docs/game-design.md` changes | PASS |
| V. Proof of Done | Unit tests for placement, palette and lively formulas; Web QA plays SC-002 to SC-006 once; `ui` label | PASS |
| VI. Proportionate rigor | 8 FRs as specified; the spec's Later list is not built | PASS |
| VII. Desktop and touch | Same commands from keys and joystick; fixed pools (≤ 146 objects, 48 puffs, fixed track ribbons); Reduce effects drops dust, trails and landscape shadows and changes no rule | PASS |
| VIII. Living horizon | Nothing rises above the horizon line by more than half its share, on the race and the title camera (every object ≤ 6 m, R2); the camera never moves | PASS |

Post-design re-check: PASS. No Complexity Tracking entry.

## Decisions the spec and the review left to the plan

- **Packs** (R1, owner decision 2026-12-17): Nature Kit 2.1 (`tree_default`, `tree_oak`, `tree_cone`, `rock_largeB`, `rock_tallA`, `fence_simple`, `sign`), City Kit Roads 2.2 (`electricity-pole-single`, `road-sign-empty`, its `Textures/colormap.png`), City Kit Suburban 2.0 (`building-type-a`, `building-type-h`, `building-type-i`, its `Textures/colormap.png`), each kit's `License.txt`, under `public/models/kenney-<kit>/` with the files unchanged. The spec's placeholder wording is corrected in this branch (FR-001, FR-006, Clarifications, Assumptions).
- **Bands with margin** (R2, review note 1): tree and rock centres 5 m to 14 m beyond the barrier's inner face (inside spec 002's 2 to 14 m and above the review's 3.2 m); furniture's nearest part 1.5 m to 2.0 m beyond the outer face (inside the spec's 0.5 to 3 m, at the review's 1.5 m); buildings' nearest part 25 m to 60 m minus their depth beyond the outer face.
- **Heights and the title camera** (R2, review's last note): FR-005's horizon bound applies on every screen that draws the scene, the title screen too. Every object is at most 6 m tall (trees ≤ 5.75 m, poles ≤ 6 m, buildings 4.5 to 6 m, inside the spec's 7 m), which the review measured at 0.067 above the line on the race camera (bound 0.0875) and 0.145 on the title camera (bound 0.16). The snapshot's `landscape.maxRise` proves it on both screens.
- **The outline count** (R3, review note 2): a box's 8 corners are projected with the bend; a corner farther along the camera's heading than the horizon distance that projects below the horizon line is moved up to the line (the ground's curve hides what is under it); the outline is the convex hull of those points. It counts as overlapping when it intersects one of the road's 2 m strips between the inner faces from the car's line to 40 m ahead, or a drawn vehicle's outline built the same way when the object is nearer the camera than the vehicle (an object behind a vehicle is hidden by it and cannot cover it; at the horizon a far pole's top can show beside a vehicle's roof there).
- **SC-003's lean at tick 30** (R4, review note 3): the stepper is per tick and exact, so the reading at tick 30 is 0.2° toward the left on every run (3° held to tick 16, eased back at 0.2° per tick), and Web QA also reads tick 10 (2.0°) as the sturdy check. The lean rule is not slowed, which keeps the owner's half-second lean per lane change and the held lean in curves.
- **Lively clock** (R5): per tick in the loop, interpolated in the pose; the traffic's lean is the target itself, since the road's clothoid ramps keep its rate under 12°/s (≤ 5.1°/s at 40 m/s), shown by a test.
- **Snapshot names**: [contracts/debug-api.md](./contracts/debug-api.md).

## Project Structure

```text
src/core/scenery.ts         landscape placement (pure)
src/assets/palette.ts       the palette
src/assets/manifest.ts      scenery.* keys as gltf sets
src/render/landscape*.ts    models, pools, shadows; fit; outline view
src/render/lively.ts        wheels, lean, dust, path (pure stepper)
src/render/dust-trail.ts    dust points and track ribbons
src/loop.ts                 runs the stepper per tick
tests/                      unit tests
```
