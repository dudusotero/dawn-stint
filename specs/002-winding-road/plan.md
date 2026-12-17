# Implementation Plan: Drive on the winding road, with the shoulder and the barrier

**Branch**: `002-winding-road` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-winding-road/spec.md` (issue #2, roadmap slice 2).

## Summary

The still scene of spec 001 starts to drive. The core gains the race: a seeded endless road of straights and clothoid curves whose heading stays within ±7° of straight ahead, the car's motion in the road's frame (accelerating by itself to 40 m/s, steering by a speed-scaled yaw rate with the "keep the road's direction on release" rule, braking, the shoulder's 35% and the barrier's 20% speed caps, the barrier as a hard limit), a deterministic sine and cosine, and a pure tick accumulator at 60 ticks per second with a 750 ms catch-up cap. A keyboard adapter turns keys into one input command per tick, with steering that builds up over 0.25 s. A loop adapter drives the ticks from `requestAnimationFrame` and draws the car's pose interpolated between ticks. The render keeps spec 001's camera exactly (tilt 58°, rotation 12°, framing per aspect) and draws the world around a floating origin on the road's centre line at the car: the road strips, barriers, dashes, trees and rocks are rewritten in place every frame from the core's centre-line samples, so nothing grows with distance. `window.__dawn` gains the race block, the road visible ahead, and `pause()`, `resume()` and `step(ticks)`. Every geometry and camera number was checked first at 1280 × 720, 390 × 844 and 844 × 390 with the camera code of `main` (research R2, R7). Details in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already a dependency), including `InstancedMesh`; no new dependency

**Storage**: N/A

**Testing**: Vitest for pure modules (`src/core/trig.ts`, `road-path.ts`, `car.ts`, `race.ts`, `ticks.ts`, `scenery.ts`; `src/input/keyboard.ts`'s `nextSteer`; `src/render/framing.ts` and `visible-ahead.ts`); Three.js is never loaded in tests. Web QA with Playwright on the production build (quickstart).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS (touch controls come in slice 6); WebGL2

**Project Type**: static browser game (Vite)

**Performance Goals**: 60 frames per second on a computer and at least 30 on a mid-range phone (design SC-005); per-frame work constant: a few thousand vertices rewritten and under a hundred instance matrices; the simulation's ticks are a few dozen arithmetic operations each

**Constraints**: deterministic core (only `+ − × /`, `Math.sqrt`, `Math.round`/`floor`, `Math.imul` and the helpers of `trig.ts`); 60 ticks per second, catch-up capped at 750 ms (above the 450 ms worst gap measured in headless Chromium, research R5); renderer memory flat with distance; camera orientation fixed; road heading ≤ 7° (spec review note); top speed 40 m/s so the road visible ahead (≥ 48 m) lasts ≥ 1.2 s

**Scale/Scope**: one car, no traffic; road drawn from 20 m behind to 120 m ahead of the car, 32 scenery items in view; races up to about 36 km

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new dependency; no menu, screen or text added; the race starts as soon as the scene is ready; the only new modules are the core's rules, one keyboard adapter, one loop and the render changes the moving road needs | PASS |
| II. Original content | No new asset; the road, barriers, trees and rocks stay code-built through their manifest keys; the car stays `car.player`; numbers (speeds, curves) are the project's own | PASS |
| III. Deterministic core | Road, car motion, shoulder, barrier, ticks and scenery placement in `src/core` as plain data advanced in fixed ticks from the seed and one input command per tick (integer steering, brake flag); a deterministic sine and cosine in `src/core/trig.ts` replace engine math (spec review note); the road depends on the seed only; the clock is read only by the loop adapter; the render, the curved ground and the interpolation between ticks decide nothing; `?debug=1` gives a read-only snapshot plus pause and step | PASS |
| IV. Spec-driven | Issue #2 labeled `factory`; spec merged in #21; this plan and tasks follow it | PASS |
| V. Proof of Done | Unit tests for every core module, the keyboard ramp and the framing math; Web QA plays each acceptance scenario once (quickstart); slices that change the picture carry `ui` | PASS |
| VI. Proportionate rigor | One Web QA check per acceptance scenario, unit tests for core logic only; no tests for the spec's Later items (left and right together, extreme seeds, hours-long drives, frame-rate gates) | PASS |
| VII. Desktop and touch | Keyboard per the constitution (arrows or A and D, down or S); every size of spec 001 keeps its picture while driving; per-frame work does not grow. Touch steering is not in this slice: a justified, temporary deviation recorded in Complexity Tracking | PASS with a justified deviation |
| VIII. Living horizon | Camera orientation unchanged and fixed; the horizon stays at 0.175 of the height at every size while driving; the ground still bends away; the road's heading bound keeps the road visible to the horizon in portrait (research R2) | PASS |

Post-design re-check (after research, data model, contract and quickstart): PASS; one justified deviation (VII, touch), recorded in Complexity Tracking.

## Design

### Core rules (`src/core/`)

- `trig.ts` (new): deterministic `sin` and `cos` (research R4).
- `road-path.ts` (new): `RoadPath` and its functions (data-model.md): seeded segments with the ±7° heading bound, 4° minimum turn, 1/250 m⁻¹ maximum curvature, curves of 80 to 200 m with quarter-length ramps, straights of 40 to 120 m after an 80 m start straight, sides that never repeat three times; `headingAt` in closed form; `curvesUntil`, `roadAt`; `sampleCentreLine` for the render.
- `car.ts` (new): `CarState`, the constants of research R3 and `stepCar`.
- `race.ts` (new): `InputCommand`, `RaceState`, `createRace`, `stepRace`, `advanceRace`.
- `ticks.ts` (new): `TICK_MS`, `MAX_CATCH_UP_MS = 750`, `advanceClock`.
- `scenery.ts` (changed): `sceneryBetween(seed, layout, from, to)` with slots hashed from (seed, slot, side) (research R8); `placeScenery` goes.
- `road.ts` unchanged (layout, `startCarPlace` for the car's footprint and start lane).

### Keyboard (`src/input/keyboard.ts`, new)

`nextSteer` (pure) and `createKeyboard(window)` per research R9: `event.code` keys, arrows' default prevented, every key released on `blur` and on hidden `visibilitychange`, `command()` once per tick.

### Loop (`src/loop.ts`, new)

`createLoop({ seed, path, keyboard, stage })`: holds the previous and current `RaceState`, the `TickClock`, `paused`; on each `requestAnimationFrame`, if the stage is ready and not paused, runs `advanceClock(performance.now() − last)` ticks with `keyboard.command()` each; then calls `stage.draw(pose)` with the pose interpolated by the carry (exact tick when paused). `pause`, `resume` (resets `last` and the carry), `step(ticks)` (only while paused; runs the ticks and draws once), `state()`, `isPaused()`. Started by `main.ts` after the stage exists; the first tick waits for `stage.isReady()`.

### Render (`src/render/`)

- `stage.ts` (changed): `createStage(canvas, { seed, path })`; a new `draw(pose)` that samples the centre line from the core around the pose's distance (floating origin, research R6), updates the road mesh, the props and the scenery pools, places the car at its offset across the road turned by its heading, moves the sun's target and shadow camera with the car, and renders; `resize()` re-frames with `frameFor` (unchanged) and redraws the last pose; `view()` measures at the last pose (contract) and adds `visibleAhead`. Still a single shadow-casting light, pixel ratio capped at 2.
- `road-mesh.ts` (changed): strips built once with fixed vertex counts over the 140 m window (71 rows, 2 m apart on a grid fixed to the road) and rewritten per frame from the samples; the ground a static plane without the hole; road layers with `polygonOffset`; lane dashes a fixed pool placed at multiples of 9 m of road distance.
- `props.ts` (changed): barrier rails as per-frame ribbons on the same rows; posts every 4 m of road distance and trees and rocks as `InstancedMesh` pools of fixed size, matrices rewritten per frame from `sceneryBetween` and the samples.
- `car.ts` (changed): `loadCar` no longer places the car; the stage sets its position and rotation each frame. Wheels are still not touched (when they are, by full node name: `suv` has a spare `wheel-back` and `sedan-sports` a `spoiler`, spec 001 research R6).
- `visible-ahead.ts` (new, pure): `visibleAhead(samples, frame, aspect)` (data-model.md).
- `framing.ts` unchanged; its unit test gains the drive checks of research R2 and R7 (heading ±7°, car at either barrier).
- `bend.ts` unchanged; the bend origin stays at the floating origin.

### Debug API (`src/debug/api.ts`, `src/main.ts`)

Types and controls per [contracts/debug-api.md](./contracts/debug-api.md). `installDebugApi(read, controls)` returns a frozen `{ snapshot, pause, resume, step }`; `step` validates a whole number ≥ 0. `main.ts` creates the road path, the race, the keyboard, the stage and the loop, and composes the snapshot (`core.car` from the race's car, the `race` block in degrees and metres, `view` from the stage). When there is no WebGL, no loop starts and the snapshot stays as in spec 001.

### Numbers fixed by this plan

Top speed 40 m/s; 60 ticks per second; rest to top speed in 4.5 s; brake to standstill from top in 2.5 s; shoulder from top to 35% in 3 s; barrier 20%; steering full in 15 ticks (0.25 s), yaw 30°/s at top speed, steering angle to the road ≤ 8°; road heading ≤ 7°, turns ≥ 4°, curvature ≤ 1/250 m⁻¹, curves 80 to 200 m, straights 40 to 120 m, start straight 80 m; catch-up cap 750 ms. These are starting values to tune by playing within the spec's bounds; the unit tests guard the bounds, not the exact tuning. The spec's top-speed point ("200 km/h" is the speedometer's reading at 40 m/s) is reported to the owner in the PR, and `docs/game-design.md` does not change in this feature.

## Project Structure

### Documentation (this feature)

```text
specs/002-winding-road/
├── spec.md
├── plan.md              # this file
├── research.md          # decisions, calculations and the spec review notes
├── data-model.md        # core, adapter and presentation data
├── quickstart.md        # local checks and Web QA scenarios
├── contracts/
│   └── debug-api.md     # window.__dawn: snapshot, pause, resume, step
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── main.ts                  # path, race, keyboard, stage, loop, snapshot (modified)
├── loop.ts                  # fixed ticks from animation frames, pause, step (new)
├── core/
│   ├── rng.ts               # unchanged
│   ├── trig.ts              # deterministic sin, cos (new)
│   ├── road.ts              # unchanged (layout, car footprint)
│   ├── road-path.ts         # the endless winding road (new)
│   ├── car.ts               # the car's motion, shoulder, barrier (new)
│   ├── race.ts              # race state, input command, step (new)
│   ├── ticks.ts             # tick accumulator with the catch-up cap (new)
│   └── scenery.ts           # scenery by road window (modified)
├── input/
│   └── keyboard.ts          # keys → one command per tick (new)
├── render/
│   ├── stage.ts             # per-frame draw around the floating origin, view (modified)
│   ├── road-mesh.ts         # strips rewritten per frame (modified)
│   ├── props.ts             # barrier ribbons, instanced posts, trees, rocks (modified)
│   ├── car.ts               # loading only; placement by the stage (modified)
│   ├── visible-ahead.ts     # road visible ahead (new)
│   └── framing.ts, bend.ts, backdrop*.ts, probe.ts   # unchanged
└── debug/
    └── api.ts               # race block, pause, resume, step (modified)

tests/
├── core/trig.test.ts        # new
├── core/road-path.test.ts   # new
├── core/car.test.ts         # new
├── core/race.test.ts        # new (determinism)
├── core/ticks.test.ts       # new
├── core/scenery.test.ts     # rewritten for sceneryBetween
├── input/keyboard.test.ts   # new (nextSteer)
├── render/framing.test.ts   # drive checks added
└── render/visible-ahead.test.ts   # new
```

**Structure Decision**: the single-project layout of `CLAUDE.md`. `src/input/` is created here, as `CLAUDE.md` foresees for the first playable feature. The loop sits at `src/loop.ts`, beside `main.ts`: it is the one adapter that reads the clock and ties input, core and render together, and it holds no rule.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Principle VII: this slice makes the game playable with the keyboard only; on a phone the car drives but cannot be steered until touch arrives | The owner-approved roadmap (`docs/game-design.md` section 12) puts touch in its own slice (6) after the single-player core, and issue #2 and the merged spec put touch out of scope; one feature at a time keeps each PR small (constitution VI). Nothing here blocks touch: the core takes an integer steering and a brake flag that a joystick and a button can give, and the race already holds its picture at every phone size. No player meets the gap: production is published only on a release the owner approves (constitution IV), and the owner orders the releases against the roadmap | Adding touch here would build slice 6 inside slice 2 against a spec that excludes it, and would double the size of a PR whose risk is already high (game loop, input, road) |
