# Implementation Plan: Traffic, crashes and the count of overtakes

**Branch**: `dudusotero/005-traffic-plan` (plan); the slice is built on its own branch | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-traffic-overtakes/spec.md` (issue #4, roadmap slice 4), with the owner's decisions of 2026-12-17 (one speed per lane; a sideways push on side contact; the whole feature in one slice) and the spec review's notes (a vehicle in view within 10 s; room for the scoreboard at all three sizes).

## Summary

Traffic becomes a pure, closed-form function of the seed and the tick in `src/core/traffic.ts`: each lane is a row of slots 72 m apart, each slot filled from an integer hash of (seed, lane, slot), and every vehicle of a lane moves at the lane's speed (left 26–30, middle 23–26, right 20–22 m/s, equal steps drawn per race). Because the lanes' speeds step evenly and the outer lanes' phases add up to half a slot, no group of vehicles can ever hold all three lanes, at any tick of any race (research R2, checked by simulation and proven by unit tests). The race gains a crash state (12 m/s at most, 30 ticks without control, 60 ticks of protection), a contact rule that keeps the car out of every vehicle (kept behind, carried ahead, pushed aside) and an overtake count from the positions only, all in the core with unit tests. The render draws the vehicles near the car from Kenney Car Kit models fitted to the rules' footprints, from a fixed pool uploaded at load; the car shakes while control is off; a DOM scoreboard shows the count below the car's sweep. The debug snapshot reports traffic, count, crash and scoreboard.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already a dependency; `GLTFLoader`, `Box3`); no new dependency

**Storage**: N/A (no saved data changes)

**Testing**: Vitest for pure modules: `src/core/traffic.ts`, `contact.ts`, `crash.ts`, `overtakes.ts`, `race.ts` (SC-001 to SC-003), `src/render/vehicle-fit.ts`, `shake.ts`, the traffic draw window against `road-window.ts`, `src/ui/scoreboard-layout.ts`, `text.ts`. Three.js is never loaded in tests. Web QA with Playwright on the production build ([quickstart.md](./quickstart.md)).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS; WebGL2

**Project Type**: static browser game (Vite)

**Performance Goals**: at most 9 vehicles drawn (about 45 extra draw calls) plus their shadows; the core's work per tick is two window queries of about 3 and 17 vehicles; 60 frames per second on a computer, 30 on a mid-range phone (design SC-005; measured in headless Chromium for information only)

**Constraints**: deterministic core (integer hashes with `Math.imul`, no clock, no `Math.random`, no engine math in `src/core`); traffic never reads the car (FR-003); no GPU resource first created or uploaded after the first frames (lesson from #36); every core window that the render consumes fits the render's sampled road (lesson from #28); strings in English and Portuguese in `text.ts`

**Scale/Scope**: four new core modules, one changed (`race.ts`); four new render or UI modules; changes to the stage, loop, main, manifest, text and debug API; one slice, about 1 080 changed lines outside tests and docs (research R13)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new dependency, screen or option; the scoreboard is one small DOM element; traffic is a function, not a simulation; no debug call that moves vehicles | PASS |
| II. Original content | Kenney Car Kit models already in the repo (CC0, in `CREDITS.md`), reached through new manifest keys `vehicle.car`, `vehicle.van`, `vehicle.truck`; the scoreboard's look and the numbers are the project's own; no asset added | PASS |
| III. Deterministic core | Traffic, contact, crash and count are pure modules in `src/core` with unit tests; traffic is a function of (seed, tick) only and never imports the car or the race (SC-001); the race state stays plain data (`TrafficPlan`, `CrashState`, `OvertakeState`); the shake, the vehicles' look and the scoreboard are presentation; the snapshot extends the read-only debug view | PASS |
| IV. Spec-driven | Issue #4 labeled `factory`; spec merged in #38; the owner's decisions of 2026-12-17 are recorded in the spec's Clarifications and FR-001, FR-002, FR-005 follow them; no decision of `docs/game-design.md` changes | PASS |
| V. Proof of Done | Unit tests for every rule and one Web QA check per acceptance scenario (quickstart); the slice carries `ui` | PASS |
| VI. Proportionate rigor | One test per acceptance scenario plus the SC-001–SC-003 sweeps; Web QA plays each scenario once; the spec's Later items (wedged car, lights, sounds, density growth) are not built | PASS |
| VII. Desktop and touch | Keyboard driving unchanged; touch driving comes with roadmap slice 6 (not a deviation); the scoreboard is laid out at 1280 × 720, 390 × 844 and 844 × 390 with readable sizes; work per frame bounded by the fixed pool and window (research R9) | PASS |
| VIII. Living horizon | The scoreboard stays below the car's sweep, never over the horizon or the road ahead; vehicles are lit by the day's light and cast shadows like the car; the camera and horizon band are unchanged | PASS |

Post-design re-check (after research, data model, contract and quickstart): PASS. No Complexity Tracking entry.

## Decisions the spec left to the plan

- **Lane speeds** (owner decision, research R2): right lane 20–22 m/s with cars, vans and trucks (where both of design section 8's ranges meet), middle `+Δ`, left `+2Δ`, `Δ` in [3, 4] per race; the even step is what makes the way through hold forever.
- **Sizes** (R3): car 2.1 × 4.2 m, van 2.25 × 4.6 m, truck 2.4 × 6.0 m; models fitted to those footprints by the render.
- **Start** (R4): no slot in (−60, 56) m; the middle lane's slot at 72 m always filled, so every seed has a vehicle in view within 10 s (72 + 10 × 26 = 332 < 360, the review's bound) and a crash with no key held near tick 600.
- **Contact** (R6): classification by the previous tick; side push 0.3 m clear of the vehicle's side, clamped at the barrier; carried means the car's speed is raised to the vehicle's.
- **Scoreboard** (R11): number 36 px in `font.display`, label 16 px in `font.text`, placed under the car's sweep or in a bottom corner by a pure layout; field names of the snapshot in [contracts/debug-api.md](./contracts/debug-api.md).
- **Slicing** (R13): one slice, Risk high, `ui`.

## Lessons from earlier features, applied

- Every vehicle clone is created at load and drawn in the first frame after loading, so all geometries and textures are uploaded then; later `visible` changes upload nothing (lesson from #36; tasks T011, T024).
- The traffic draw window is tied to the road's sampled range by a unit test (lesson from #28; task T010); every window constant lists its consumers (data-model.md).
- Kenney nodes are picked by full name if ever touched (`suv` has a spare `wheel-back`, `sedan-sports` a `spoiler`); `delivery` and `delivery-flat` play the truck, not `truck` (a pickup) (research R9).
- No `Math.random`, clock or engine math in the core: slot hashes use `Math.imul` like `scenery.ts`.

## Design

### Core (`src/core/`)

- `traffic.ts` (new): `TrafficPlan`, `Vehicle`, `VehicleKind`, `VEHICLE_SIZE`, `SLOT_SPACING`, `OCCUPANCY`, `SLOT_JITTER`, `START_CLEAR`, `trafficPlan`, `vehicleAt`, `trafficBetween`, `groupsOf`.
- `contact.ts` (new): `SIDE_BUMP`, `footprintsOverlap`, `resolveContact`.
- `crash.ts` (new): `CrashState`, `CrashRecord`, `CRASH_SPEED_SHARE`, `CONTROL_LOSS_TICKS`, `PROTECTION_TICKS`, `createCrashState`, `hasControl`, `isProtected`, `applyCrash`.
- `overtakes.ts` (new): `OvertakeState`, `COUNT_WINDOW`, `relationOf`, `createOvertakes`, `updateOvertakes`.
- `race.ts` (changed): `RaceState` gains `traffic`, `crash`, `overtakes`; `stepRace` follows data-model.md's order; `createRace(seed, { traffic: false })` for the title drive.
- `title-drive.ts` (changed): its race has no traffic.

### Presentation, pure (no Three.js)

- `src/render/vehicle-fit.ts` (new): `footprintScale(modelSize, ruleSize)`, `modelIndex(id, count)`.
- `src/render/shake.ts` (new): `shakeAt(ticks)` → `{ offset, yaw }`.
- `src/render/traffic-window.ts` (new): `TRAFFIC_DRAW_WINDOW`.
- `src/ui/scoreboard-layout.ts` (new): `scoreboardLayout(viewport, sweep, measure)`.

### Adapters

- `src/assets/manifest.ts` (changed): `vehicle.car`, `vehicle.van`, `vehicle.truck`.
- `src/render/vehicles.ts` (new): load, fit, pool, place per draw, `drawnVehicles()`.
- `src/render/stage.ts` (changed): `setTraffic`, vehicles in `draw`, the shake on the car, `view().carSweep`.
- `src/loop.ts` (changed): `shake` in the pose.
- `src/ui/text.ts` (changed): `overtakes`.
- `src/ui/scoreboard-dom.ts` (new): the element, its text and its layout.
- `src/main.ts` (changed): traffic for the race drive, none for the title drive; the scoreboard on the race screen; the snapshot's new blocks.
- `src/debug/api.ts` (changed): the contract's types.

## Project Structure

### Documentation (this feature)

```text
specs/005-traffic-overtakes/
├── spec.md
├── plan.md              # this file
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── debug-api.md
├── checklists/
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/        traffic.ts, contact.ts, crash.ts, overtakes.ts (new); race.ts (changed)
├── render/      vehicles.ts, vehicle-fit.ts, shake.ts, traffic-window.ts (new); stage.ts (changed)
├── ui/          scoreboard-layout.ts, scoreboard-dom.ts (new); text.ts (changed)
├── assets/      manifest.ts (changed)
├── debug/       api.ts (changed)
├── loop.ts, main.ts (changed)
tests/
├── core/        traffic.test.ts, contact.test.ts, crash.test.ts, overtakes.test.ts, race.test.ts
├── render/      vehicle-fit.test.ts, shake.test.ts, traffic-window.test.ts
└── ui/          scoreboard-layout.test.ts, text.test.ts
```

**Structure Decision**: the existing single-project layout; rules in `src/core`, presentation in `src/render` and `src/ui`, as the constitution and `CLAUDE.md` set.

## Complexity Tracking

None.
