# Implementation Plan: Snow and fog

**Branch**: `dudusotero/whitefish` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-snow-fog/spec.md` (issue #8, roadmap slice 8), with the Code Reviewer's notes on PR #52: a slide released in the last half second of a snow stretch finishes at 16°/s after the stretch ends (FR-002, fixed in review); whether a curve still reads 20 m ahead in full fog is a look check on SC-003's screenshots, and the 15 m clear distance is the number to move if it does not; design FR-071 (a trail in the snow) belongs to slice 9 and is neither built nor dropped here.

## Summary

Every race day gets one snow stretch in full daylight and one fog stretch at night. The stretches are rules (constitution III): a new pure module `src/core/weather.ts` draws them from the seed and the day's number alone with their own integer hash (so no road or traffic draw changes) and says which weather is in force at a tick, from the tick alone (never the debug day offset). `RaceState` gains `weather` (the plan, null for the title drive). The snow changes two things in `stepCar`: the steering rate is halved, and a release turns the car to the road's direction at the release point at 16°/s instead of at once; the turn under way is a new car field `slideTo` (the world heading the slide ends at, or null), so a turn begun in the snow finishes after the stretch ends. The crash, a side contact and the barrier end a slide by setting the heading to the road's, as they already do, and now also clear `slideTo`.

The look is presentation only. A pure module `src/render/weather-look.ts` turns the stretches and the drawn tick into the snow's fronts and the fog's amount and distances. Every bent material (`bend.ts`) gains, in the same shader patch and from the first frame, a snow term (the diffuse colour mixed toward a per-material snow tint beyond or behind a front, measured along the road's heading at the car) and a fog term (the final colour mixed toward the fog's colour by the ground distance from the car's centre); both are uniforms at 0 when there is no weather, so nothing compiles when the weather comes. The backdrop fades the sky, stars, sun, moon and mountains into the fog's colour and whitens the mountains in the snow. The snowflakes are one `Points` object of 400 points created at load and faded by opacity; Reduce effects draws 200. The snapshot reports the weather rules in `race.weather` and the look in `snow`, `fog`, each drawn vehicle's `fogHidden`, `effects.flakes` and `renderer.programs`.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already in use); none new

**Storage**: none; no setting is added and saved data is unchanged

**Testing**: Vitest for the stretches (1000 seeds × 20 days), the weather in force, the snow handling (SC-001's numbers), determinism with different inputs, the weather look (fronts, fog amount and distances, fog factor, flakes opacity) and the unchanged specs 002 and 005 tests; Web QA with Playwright on the production build ([quickstart.md](./quickstart.md))

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS

**Project Type**: static browser game (Vite)

**Performance Goals**: 3 lights at every moment; the snow and fog add one draw call (the flakes) and one geometry, one texture and one shader program, all created at load; no allocation per frame (the flakes' positions are rewritten in place); no geometry, texture or program created after the first frame

**Constraints**: the core stays deterministic and pure (no clock, `Math.random`, `Math.sin`/`cos`); no player-facing string is added (FR-006); the horizon line does not move and only fog hides it (constitution VIII); the scoreboard, tips and touch controls are DOM above the canvas, so the fog never covers them

**Scale/Scope**: one slice. New: `src/core/weather.ts`, `src/render/weather-look.ts`, `src/render/snowfall.ts`. Changed: `src/core/car.ts`, `src/core/race.ts`, `src/core/crash.ts`, `src/core/contact.ts`, `src/core/title-drive.ts`, `src/render/bend.ts`, `src/render/road-mesh.ts`, `src/render/props.ts`, `src/render/vehicles.ts`, `src/render/lamp-meshes.ts`, `src/render/backdrop.ts`, `src/render/stage.ts`, `src/debug/api.ts`, `src/main.ts`, `README.md`, `CLAUDE.md`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No dependency, no option, no screen; one core module, two render modules | PASS |
| II. Original content | Snow, flakes and fog are colours and shapes made by code; no asset added | PASS |
| III. Deterministic core | The stretches and the weather in force are a pure function of the seed and the tick in `src/core/weather.ts` (integer hash and the seeded RNG only); the snow handling is in `stepCar` with plain data (`slideTo`); the debug offset and Reduce effects never reach the core; the look lives in `src/render/` and nothing in the core reads it; unit tests cover all of it | PASS |
| IV. Spec-driven | Issue #8 labeled `factory`; spec merged in #52; no decision of `docs/game-design.md` changes (FR-071's trail stays slice 9's) | PASS |
| V. Proof of Done | Unit tests for the core and the pure look; Web QA plays SC-002 to SC-006 once; `ui` label | PASS |
| VI. Proportionate rigor | 8 FRs as specified; the spec's Later items (rain, tracks, fog banks, title weather, a weather flag) are not built | PASS |
| VII. Desktop and touch | The joystick and the keys give the same commands, so both meet the same snow; Reduce effects halves the flakes only and changes no rule; work per frame is fixed (400 flakes at most) | PASS |
| VIII. Living horizon | The camera and the horizon line never move; the sky keeps following the day under the fog, which alone hides it, in proportion to its amount; the snow leaves the sky as drawn and only whitens the mountains | PASS |

Post-design re-check (after research, data model, contract and quickstart): PASS. No Complexity Tracking entry.

## Decisions the spec left to the plan

- **Drawing the stretches** (R1): `dayStretches(seed, day)` seeds the RNG with an integer hash of (seed, day, a weather salt) and draws the snow's length (15 to 25 s), then its start (18 s to 90 s minus the length), then the fog's length and start (117 s to 180 s minus the length), all whole seconds. Nothing else draws from that RNG, and no existing draw changes.
- **Snow handling state** (R2): `CarState.slideTo: number | null`. A tick with steering held clears it; the release tick in the snow sets it to the road's heading at the car and turns one step; any tick with no steering and `slideTo` set turns 16°/s × 1/60 s toward it and clears it on arrival, whatever the weather. The crash, a side contact and the barrier (pointing into it) set the heading to the road's and clear it.
- **The snow's fronts** (R3): measured along the road's heading at the car from the car's centre. The approach front moves from 60 m to 0 over the 3 s before the start (20 m/s), then from 0 to 60 m behind over 1 s, after which the whole picture is white; the clear front does the same in the stretch's last 3 s and the 1 s after. The edge is 2 m soft. The snapshot reports a front only while it is ahead of the car.
- **Snow tints per material** (R4): the ground (0.9 toward a cool white), the shoulders (0.85), the asphalt (0.5 toward a light grey, so the lane lines and the edge lines stay brighter than the road and the white shoulders stay brighter than the asphalt), the trees and rocks (0.55 and 0.6); the barrier, the lines, the vehicles, the lamps and the player's car keep their colours, so the barrier's grey stands against the white.
- **The fog's shape** (R5): fog factor `f = amount × clamp((d − near) / (far − near), 0, 1)` with `near = 60 − 45·amount` and `far = 60 − 35·amount` (15 and 25 at amount 1), `d` the ground distance from the car's centre in the flat world (the bend moves `gl_Position` only, `bend.ts`), applied to the final colour of every bent material after the lights, so it wins over the beam. Transparent overlays (the vehicles' soft shadows, the lamp glow, the flakes) fade their alpha by `1 − f` instead. The fog's colour is a fixed dim blue grey (sRGB 0.23, 0.25, 0.29), the same in the scene and the backdrop.
- **The hidden horizon** (R6): the backdrop mixes the sky's rows, the sun's and the moon's discs and the mountains toward the fog's colour by the fog's amount and multiplies the stars' opacity by `1 − amount`; the horizon hidden share reported is the amount.
- **The clear distance** (R7): 15 m kept after the SC-003 look check (see research R7 for what the screenshots showed).
- **Snowflakes** (R8): one `Points` with a soft round texture, 400 points in a box around the car (10 m behind to 40 m ahead, 12 m each side, 10 m high), falling at 1.6 m/s and drifting with the drawn tick, rewritten in place every draw; opacity rises with the approach (the 3 s before the start) and falls over the stretch's last second; Reduce effects sets the draw range to 200.
- **Snapshot names**: [contracts/debug-api.md](./contracts/debug-api.md).

## Design

### Core (pure)

- `src/core/weather.ts` (new): the windows and lengths, `weatherPlan(seed)`, `dayStretches(seed, day)`, `weatherAt(plan, tick)`, `nextStretch(plan, tick)`, `SNOW_STEER_SHARE`, `SLIDE_RATE`.
- `src/core/car.ts` (changed): `CarState.slideTo`; `stepCar(..., snow)`.
- `src/core/race.ts` (changed): `RaceState.weather`, `RaceOptions.weather`; `stepRace` passes the snow of the new tick to `stepCar`.
- `src/core/crash.ts`, `src/core/contact.ts` (changed): clear `slideTo` where the heading is set to the road's.
- `src/core/title-drive.ts` (changed): the title drive's race has no weather.

### Render

- `src/render/weather-look.ts` (new, pure): `snowLook`, `fogLook`, `fogFactor`, `flakeOpacity`, the constants.
- `src/render/bend.ts` (changed): the weather uniforms and the snow and fog fragment terms in the bend patch; `applyBend(material, uniforms, { snow, fog })`.
- `src/render/snowfall.ts` (new): the flakes' `Points`.
- `src/render/road-mesh.ts`, `props.ts`, `vehicles.ts`, `lamp-meshes.ts` (changed): their snow tints and fog modes.
- `src/render/backdrop.ts` (changed): the fog over the sky and the snow on the mountains.
- `src/render/stage.ts` (changed): `setWeather(plan)`, the weather uniforms per draw, the flakes, `snow()`, `fog()`, each drawn vehicle's `fogHidden`, `effects.flakes`, `renderer.programs`.

### Adapters and docs

- `src/main.ts`: `stage.setWeather` beside `setTraffic`; the snapshot's `race.weather`, `snow`, `fog`.
- `src/debug/api.ts`: the contract's types.
- `README.md`: snow and fog in how to play; slice 8 moved to Done. `CLAUDE.md`: the weather in the architecture notes.

## Project Structure

### Documentation (this feature)

```text
specs/009-snow-fog/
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
├── core/        weather.ts (new); car.ts, race.ts, crash.ts, contact.ts, title-drive.ts (changed)
├── render/      weather-look.ts, snowfall.ts (new); bend.ts, road-mesh.ts, props.ts, vehicles.ts, lamp-meshes.ts, backdrop.ts, stage.ts (changed)
├── debug/       api.ts (changed)
└── main.ts (changed)
tests/
├── core/        weather.test.ts, snow-handling.test.ts (new); contact, crash tests (fixture field)
└── render/      weather-look.test.ts (new)
```

**Structure Decision**: the existing single-project layout.

## Complexity Tracking

None.
