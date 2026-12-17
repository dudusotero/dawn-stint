# Implementation Plan: The night, with headlights, tail lights and brake lights

**Branch**: `feat/008-night-lights` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/008-night-lights/spec.md` (issue #7, roadmap slice 7), with the Code Reviewer's notes on PR #49: the beam must give at least 0.25 on the road 20 m ahead as well as 0.4 at 10 m, the road just ahead of the nose must not blow out, the player's car is kept at 0.25 by a term on its own materials (no fourth light), and on `main` only the player's car casts the sun's shadow.

## Summary

The night becomes dark and the car lights it. Everything is presentation (constitution III): no file in `src/core/` changes and the race's state gains no field. A pure module `src/render/night.ts` gives the night share from the seconds into the day as drawn (0 until 103.5 s, rising to 1 at 132 s, 1 until 165 s, falling to 0 at 180 s), the darkening of the key and sky lights so the scene's light level falls to at most 0.08 at night, the player's car's own light floor of 0.25, and the lamps' colours. A pure module `src/render/beam.ts` holds the headlight beam's numbers, the light it gives on the road (the same formulas Three.js applies to a `SpotLight`, so the snapshot's 10 m and 20 m levels are computed, not guessed), and the beam's membership test for a vehicle's footprint (a 30 m, ±30° sector from the nose). The stage adds one `SpotLight` (no shadows) from the first frame, so the scene always has exactly 3 lights; all tail lights, headlights and brake lights are one `InstancedMesh` of small boxes and all lamp glows one `Points` object, created once and rewritten per draw. Reduce effects is a saved setting with a new options button; it skips the sun's shadow pass, hides the vehicles' soft shadows and the lamp glow, and draws 80 of the 160 stars, with no shader recompiled. The snapshot reports the night, the beam, the lamps, the effects, the light count and the draw calls.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already in use); none new

**Storage**: the settings key `dawn-stint.settings` gains one boolean field `reduceEffects`; a missing or invalid value reads as `false`, so settings saved before this feature load unchanged (research R9)

**Testing**: Vitest for the pure night share, darkening, car floor, lamp colours, beam light and beam membership, brake-light rule, settings round trip, menu layout and screen machine, text table, and a determinism test over the core; Web QA with Playwright on the production build ([quickstart.md](./quickstart.md))

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS

**Project Type**: static browser game (Vite)

**Performance Goals**: 3 lights at every moment; the lamps add 2 draw calls (one instanced mesh, one points object) whatever the traffic; the night skips the sun's shadow pass, so night draw calls are at most those of the day; no allocation per frame (scratch matrices and colours reused); no geometry, texture or shader program created after the first frame

**Constraints**: `src/core/` untouched (FR-006); every new string in English and Portuguese in `src/ui/text.ts`; the horizon, sky, stars, moon and mountains are drawn as spec 004 draws them (constitution VIII); options buttons fit at 1280 × 720, 390 × 844 and 844 × 390 with and without touch in both languages

**Scale/Scope**: one slice. New: `src/render/night.ts`, `src/render/beam.ts`, `src/render/lamps.ts`, `src/render/lamp-meshes.ts`. Changed: `src/render/stage.ts`, `src/render/vehicles.ts`, `src/render/car.ts`, `src/render/backdrop.ts`, `src/render/bend.ts`, `src/render/day-sky.ts` (exports the level's unit), `src/loop.ts` (the pose's brake lights), `src/ui/settings.ts`, `src/ui/screens.ts`, `src/ui/menu-layout.ts`, `src/ui/menu-dom.ts`, `src/ui/text.ts`, `src/debug/api.ts`, `src/main.ts`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No dependency; one option the design asks for (FR-057); one saved boolean | PASS |
| II. Original content | Lamps and glow are shapes and a gradient made by code; no asset added | PASS |
| III. Deterministic core | No change in `src/core/`; the night share, beam, lamps and Reduce effects live in `src/render/` and `src/ui/` and are never read by a rule; a test steps two races a whole day with the day offset and Reduce effects changed and finds them deep-equal | PASS |
| IV. Spec-driven | Issue #7 labeled `factory`; spec merged in #49; no decision of `docs/game-design.md` changes | PASS |
| V. Proof of Done | Unit tests for the pure modules; Web QA plays SC-002 to SC-006 once; `ui` label | PASS |
| VI. Proportionate rigor | 8 FRs as specified; the spec's Later items (high beams, traffic headlights, moonlight shadows, frame-rate gates) are not built | PASS |
| VII. Desktop and touch | The effects button is a menu button on every device; Reduce effects simplifies drawing only and changes no rule; options checked at the three sizes with touch | PASS |
| VIII. Living horizon | The backdrop (sky, stars, moon, mountains) is drawn before the scene and unaffected by the darkness; the night share follows the time of day continuously with no cut | PASS |

Post-design re-check (after research, data model, contract and quickstart): PASS. No Complexity Tracking entry.

## Decisions the spec left to the plan

- **The beam** (R2, R3): one `SpotLight` with decay 0, its source 4 m above the nose (presentation: nothing shows where the source is, and no shadow is cast), aimed at the road 20 m ahead, a 30° cone with a 0.3 penumbra and a 32 m cutoff, peak 1.95 in light-level units. Measured with Three's own formulas: the beam alone gives 0.71 at 10 m and 0.27 at 20 m in the beam's middle (0.79 and 0.35 with the 0.08 darkness), at most 1.04 on the road just ahead of the nose (1.5 × the 10 m value, its peak 6.25 m ahead, 0 within 3 m of the nose since the cone's lower edge cuts the road under the nose), at most 1.95 on a surface facing the beam (a vehicle's back), and under 0.02 at 30 m. A lamp-height source (0.7 m) would need 7 times the light for the 20 m level and put about 3 on the road 2 m ahead and 7 on a vehicle's back.
- **The bend does not move the light** (R3): the ground's curve drops the road 4 m at 20 m ahead (radius 50 m), and Three.js lights a fragment at its bent view position, so the beam would light a different road than the rules' flat one. `bend.ts` now bends only `gl_Position`; the view position the lights read stays the flat world's. The key and sky lights are directional and do not change.
- **The darkness** (R4): the key and sky lights are both scaled by `dim = level / level0`, where `level0` is spec 004's light level and `level = level0 + share × (min(level0, 0.08) − level0)`. The snapshot's `sky.light.level` reports the darkened level (and `key.strength`, `sky.strength` the darkened strengths); spec 004's `skyAt` is unchanged.
- **The car stays visible** (R5): the player's car's materials get an emissive term with their own colour texture as the emissive map, set at load before the first draw, worth `max(0, 0.25 − level)` light-level units; the car's reported level is `level + that`, at least 0.25. No fourth light.
- **The lamps** (R6): one `InstancedMesh` of a unit box with per-instance colour (MeshBasicMaterial, unlit): 2 headlights and 2 tail/brake lights for the player's car, 2 tail/brake lights per drawn vehicle, at the rear (and front) corners of each model's drawn footprint. One `Points` object with an additive radial texture for the glow, one point per lamp. Both are drawn from the first frame; only the count of instances and points changes.
- **Brake lights** (R7): the loop's pose carries `brakeLights = lastCommand.brake && hasControl(crash, tick)` of the current tick; traffic brake lamps are given `false`.
- **Reduce effects** (R8): `renderer.shadowMap.autoUpdate = false`, and the sun's shadow map is rendered only while its visibility is above 0 and Reduce effects is off (so the night skips it too); vehicle shadows and the glow are hidden with `visible` after their first draw; the stars' geometry draws 80 of its 160 points. The shadow intensity is 0 while the pass is skipped.
- **Options** (R10): an `effects` button after the mute; in landscape, when the six rows (touch on) do not fit one column under a logo of at least 48 px, they are laid out in two columns of three (language, volume, mute | effects, sides, back).
- **Draw calls** (R11): `renderer.info.autoReset = false`, reset at the start of each frame's two renders, so `drawCalls` counts the backdrop, the shadow pass and the scene.
- **Snapshot names**: [contracts/debug-api.md](./contracts/debug-api.md).

## Design

### Pure

- `src/render/night.ts` (new): `NIGHT_TIMES`, `nightShare(seconds)`, `DARK_LEVEL`, `CAR_FLOOR`, `darkened(level0, share)`, `carGlow(level)`, `lampColours(...)`.
- `src/render/beam.ts` (new): `BEAM` (reach, half-angle, mount height, aim, cutoff, penumbra, decay, peak), `beamLevelAt(ahead, side, share)`, `roadLevels(share, sceneLevel)`, `footprintInBeam(nose, heading, footprint)`.
- `src/render/lamps.ts` (new): lamp places on a footprint (`lampPlaces`), `brakeLightsOn(brake, control)`.
- `src/render/day-sky.ts` (changed): exports `LEVEL_UNIT` and `luminance`.
- `src/ui/settings.ts`, `src/ui/screens.ts`, `src/ui/menu-layout.ts`, `src/ui/text.ts` (changed) as in [data-model.md](./data-model.md).

### Adapters

- `src/render/lamp-meshes.ts` (new): the lamps' `InstancedMesh` and the glow's `Points` (research R6).
- `src/render/stage.ts` (changed): the beam `SpotLight`, the darkness, the lamps and glow, the car's floor, Reduce effects, the draw-call count, the snapshot's `night` and `effects`.
- `src/render/vehicles.ts` (changed): exposes the drawn vehicles' places (position, yaw, drawn size) for the lamps and the beam test, and hides the soft shadows under Reduce effects.
- `src/render/car.ts` (changed): the emissive term on the car's materials; the car's drawn box.
- `src/render/backdrop.ts` (changed): `setStarCount`.
- `src/render/bend.ts` (changed): the view position stays unbent.
- `src/loop.ts` (changed): `CarPose.brakeLights`.
- `src/ui/menu-dom.ts` (changed): the effects button's label.
- `src/main.ts` (changed): the `toggleEffects` action, `stage.setReduced`, the snapshot blocks.
- `src/debug/api.ts` (changed): the contract's types.

## Project Structure

### Documentation (this feature)

```text
specs/008-night-lights/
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
├── render/      night.ts, beam.ts, lamps.ts, lamp-meshes.ts (new); stage.ts, vehicles.ts, car.ts, backdrop.ts, bend.ts, day-sky.ts (changed)
├── ui/          settings.ts, screens.ts, menu-layout.ts, menu-dom.ts, text.ts (changed)
├── debug/       api.ts (changed)
├── loop.ts, main.ts (changed)
tests/
├── render/      night.test.ts, beam.test.ts, lamps.test.ts (new); bend.test.ts (changed)
├── ui/          settings, screens, menu-layout, text tests (changed)
├── core/        night-determinism.test.ts (new)
└── loop.test.ts (changed)
```

**Structure Decision**: the existing single-project layout.

## Complexity Tracking

None.
