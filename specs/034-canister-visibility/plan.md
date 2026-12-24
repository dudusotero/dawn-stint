# Implementation Plan: Nitro canister larger, floating, with a beam of light

**Branch**: `034-canister-visibility-impl` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only. The canister of spec 033 (`src/render/canister-mesh.ts`) is rebuilt 2.5 times larger as a flat-shaded hexagonal can with an off-centre valve, so its turn shows; it floats 0.4 m above the road and turns once in 4 s from the drawn tick. Over each canister stands a beam: one camera-facing quad 1.0 m wide and 6 m tall from the road, unlit, with normal (not additive) blending and vertex colours and alpha that keep the 0.5 to 4 m band at full strength, a darker cyan core between bright cyan edges, and fade to nothing at the top, so it reads over the dark road, the white snow and the light fog colour. The beam has its own fog distances (60 m clear, 90 m hidden), compiled at load as a new `fade` variant of `bend.ts` whose distances are part of the program's cache key. All numbers live in one pure module, `src/render/canister-look.ts`, unit-tested; the snapshot gains each drawn canister's look and screen rectangles. Nothing in `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset.

**Storage**: none touched.

**Testing**: Vitest, `tests/render/canister-look.test.ts` (new, pure: SC-005's unit part, US2-1's still angle and steady beam, the beam within the body's width, the glow within a lane). Everything drawn is Web QA's (SC-001 to SC-004), as for every render feature; Three.js is never loaded in tests.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game; the relay is untouched.

**Performance Goals**: everything made at load: one canister geometry, one beam geometry, one beam material, the existing body and glow materials; per pool slot (2) one more mesh, the beam, always drawn (parked at y −1000 when unused, `frustumCulled = false`), so the race's draw calls are +2 and constant, and the beam's program compiles on the first frame drawn (the title drive), never during a race. Per frame: positions, a rotation, one material opacity; no allocation.

**Constraints**: `src/core/` untouched (SC-004); the scene keeps 3 lights (the beam is unlit and lights nothing, casts no shadow); the beam's top within spec 010 FR-005's bound above the horizon line (6 m: 0.067 / 0.060 of the height, bound 0.0875, the spec review's measurement).

**Scale/Scope**: about 250 changed lines outside tests and docs (canister-mesh ~120, canister-look ~70, bend ~20, stage ~30, debug api/main ~25); one slice, one pull request, `Risk: normal`, label `ui`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The constants | `src/render/canister-look.ts` holds every tunable number: `CANISTER_SCALE` 2.5, `FLOAT_HEIGHT` 0.4 m, `SPIN_SECONDS` 4, `BEAM_HEIGHT` 6 m, `BEAM_WIDTH` 1.0 m, `BEAM_STRENGTH` 0.45, `PULSE_LOW` 0.8, `PULSE_SECONDS` 1, `REDUCED_BEAM_SHARE` 0.6, `BEAM_FOG_CLEAR` 60 m, `BEAM_FOG_HIDDEN` 90 m, `GLOW_SIZE` 3.5 m | FR-001 to FR-004, FR-006: one place for the owner to tune on the preview |
| D2. The body | The spec 033 parts built at their old size, then scaled by `CANISTER_SCALE` in one matrix (1.125 m across, 2.0 m tall); the cylinders get 6 radial segments (a hexagonal can, flat-shaded through the existing Lambert material) and the cap's valve moves off the axis, so the turn reads in every light. The mesh stands at `FLOAT_HEIGHT` and its `rotation.y` is `canisterLook(tick, reduced).angle` | FR-001: "a shape whose turn can be seen"; a plain cylinder of 16 segments looks still while turning (research R1) |
| D3. The glow (review note) | The additive glow is no longer scaled 2.5 × (5.5 m, wider than a 3.5 m lane): `GLOW_SIZE` is capped at 3.5 m, a lane, as its own constant, centred on the body's middle (`FLOAT_HEIGHT` + 1.0 m) | The review's non-blocking note on spec line 69; FR-001's "glow scaled with it" keeps its intent (it grows, 2.2 → 3.5 m) without washing over the next lane |
| D4. The beam's shape | One quad per pool slot, `BEAM_WIDTH` × `BEAM_HEIGHT`, standing from the road at the canister's place, turned each frame to face the camera's fixed heading (`uBendHeading`), so its width on screen is the same from every road heading. 5 vertex columns (edge, inner edge, centre, inner edge, edge) × 4 rows (0, 0.5, 4, 6 m) | FR-002: no wider than the body (1.0 < 1.125 m); a cylinder or crossed planes cost more triangles and cannot give a horizontal core profile (research R2) |
| D5. The fade profile and blending (review note) | Vertex alpha by height: 0.7 at the road, 1 from 0.5 to 4 m, 0 at 6 m (linear between rows); across: 0 at the outer edges, 0.75 at the inner edges (±0.25 m), 1 at the centre. Vertex colour: the canister's cyan at the edges, a darker core (`BEAM_CORE_SHADE` 0.55 × the cyan) at the centre. `MeshBasicMaterial` (unlit, double-sided so the turned quad is never culled), `NormalBlending`, `transparent`, `depthWrite: false`, opacity = the beam's strength now | The review's note on spec line 86: at 60 m only the part above about 1.4 m shows, so the 1 to 4 m band must stay at full strength; additive light vanishes over white snow and a light fog colour, while normal blending with a dark core keeps contrast there and the bright edges keep it on the dark road and at night. At Reduce effects' 0.27 the dark core still darkens white by about a quarter in linear luminance (research R3) |
| D6. The beam's fog (review note) | `applyBend` gains `WeatherOptions.fogReach?: { clear, hidden }` (default spec 009's 15 / 25 m); the reach enters the GLSL of `FOG_SHARE` and the cache key (`…|dawn-bend|fog-fade-60-90`). The beam uses `{ fog: 'fade', fogReach: { clear: 60, hidden: 90 } }`; every other material is unchanged, so its key and program stay as today | FR-003, the review's note on spec line 71: the distances are GLSL constants, so the beam needs its own variant. Because the beam meshes are drawn parked from the first frame, that variant compiles at load and `renderer.programs` stays constant through the race (SC-005); uniforms for the distances were rejected because they would change every bent material's program (research R4) |
| D7. Turn and pulse | `canisterLook(tick, reduced)`: `angle = 2π × frac(tick / (SPIN_SECONDS × 60))`, `strength = BEAM_STRENGTH × (PULSE_LOW + (1 − PULSE_LOW) × (0.5 + 0.5 cos(2π tick / (PULSE_SECONDS × 60))))`; with `reduced`: angle 0, strength `BEAM_STRENGTH × REDUCED_BEAM_SHARE`. The tick is the pose's drawn tick, so a paused race stands still | FR-002, FR-004, FR-005; `Math.cos` is allowed in `src/render/` |
| D8. Collecting | Unchanged: `update` drops `lastTaken` from the drawn list as today and parks the body, the glow and the beam of the slot together | FR-005, SC-004 |
| D9. The snapshot | `canisterLooks`: per drawn canister `id`, `scale`, `float`, `angle`, `beamStrength`, `beamVeil` (`beamVeil(distance, fogAmount)` from the car's centre, the shader's formula), `bodyRect`, `beamRect` (CSS px, from the stage's `boxRect`); see [contracts/debug-api.md](./contracts/debug-api.md) | Spec "Notes for the plan": SC-002 and SC-003 are read, not guessed |
| D10. Docs | README's nitro paragraph says the canisters float and turn under a beam of light that shows through fog; CLAUDE.md's nitro note names `canister-look.ts`, the beam's own fog variant and `canisterLooks` | The factory's README rule; the spec's Assumptions |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No screen, dependency, asset or service; one pure module | Pass |
| II. Original content | Code-built from the palette's cyan | Pass |
| III. Deterministic core | Nothing in `src/core/` changes; the look reads the drawn tick and the rules' canisters, never written back | Pass |
| IV. Spec-driven | Issue #151, spec 034 approved (PASS at c6f0b05) | Pass |
| V. Proof of done | CI and Web QA at both sizes (label `ui`) | Pass |
| VI. Proportionate rigor | One unit test file for the pure look; the drawn scenarios are Web QA's, once each | Pass |
| VII. Desktop and touch | Nothing input-related; Reduce effects softens without recompiling | Pass |
| VIII. Living horizon | The beam rises above the horizon line at most within spec 010's bound (half the horizon's height share); the upper half of the sky band stays clear | Pass |

Re-checked after design: no change.

## Project Structure

### Documentation (this feature)

```text
specs/034-canister-visibility/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/render/canister-look.ts    # new, pure: the constants, canisterLook, beamVeil, beamColumns
src/render/canister-mesh.ts    # body scaled and hexagonal, float, turn, glow cap, the beam
src/render/bend.ts             # WeatherOptions.fogReach, in the GLSL and the cache key
src/render/stage.ts            # passes the drawn tick, reduced and the fog amount; canisterLooks
src/debug/api.ts, src/main.ts  # the snapshot field
tests/render/canister-look.test.ts
README.md, CLAUDE.md
```

**Structure Decision**: the existing single project; the change sits in `src/render/` with the snapshot plumbing.

## Size estimate and slicing

About 250 changed lines outside tests and docs, far under the 1 500-line bound, and no change to `src/core/`, the save data or online: one slice.

## Complexity Tracking

None.
