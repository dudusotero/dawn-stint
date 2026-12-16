# Implementation Plan: The base scene (camera, curved ground, horizon and a car on the road)

**Branch**: `001-base-scene` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-base-scene/spec.md` (issue #1, roadmap slice 1).

## Summary

Replace the placeholder title with a still 3D scene: a straight three-lane road with markings, shoulders and barriers, the `sedan-sports` car on the middle lane, seeded trees and rocks beyond the barriers, and a sunrise sky band with a low sun and mountains above a level horizon at 17.5% of the viewport height. The road layout, the car's place and the scenery placement are plain data in `src/core` (unit-tested); `src/render` draws them. The camera keeps the sketch's orientation (tilt 58°, rotation 12°) at every size; its distance and vertical field of view adapt to the aspect ratio, and a vertex-shader bend of radius 50 m drops the ground away along the camera's heading so the road and scenery go down behind a straight horizon. Sky, sun and mountains are a screen-space backdrop anchored to the horizon line. The scene is drawn on demand (on load, when the car arrives and on resize). A WebGL2 probe shows a bilingual message instead of a blank page. `?debug=1` reports the core data, the camera values and measured screen positions so Web QA can check every success criterion by number. Details and the numeric model are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already a dependency) including its `GLTFLoader` addon; no new dependency

**Storage**: N/A

**Testing**: Vitest for pure modules (`src/core/road.ts`, `src/core/scenery.ts`, `src/render/framing.ts`, `src/render/backdrop-layout.ts`, `src/assets/manifest.ts`, `src/ui/text.ts`); Three.js is never loaded in tests. Web QA with Playwright on the production build (quickstart).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS; WebGL2

**Project Type**: static browser game (Vite)

**Performance Goals**: smooth on a mid-range phone; this still scene is drawn only on load, car arrival and resize, so per-frame cost is zero between those events

**Constraints**: pixel ratio capped at 2; one shadow-casting light, 1024 map, about 16 m around the car; geometries, materials and textures built once and reused across resizes; horizon share 0.15 to 0.20 at every aspect between 390 × 844 and 844 × 390

**Scale/Scope**: one road segment (−20 m to 120 m), 32 scenery items, one car model, a handful of materials

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new dependency (GLTFLoader ships with `three`); no menus or text over the scene; still scene drawn on demand | PASS |
| II. Original content | Only code-built shapes plus the CC0 `sedan-sports` already credited; every model reached through a manifest key (`car.player`, `scenery.tree`, `scenery.rock`, `road.barrier`); `CREDITS.md` unchanged | PASS |
| III. Deterministic core | Road layout, car place and scenery placement in `src/core`, plain data, seeded RNG, basic arithmetic only (no trigonometry: headings are integer quarter turns), unit-tested; bend, sky, sun and light are render-only and change no core value; debug snapshot read-only | PASS |
| IV. Spec-driven | Issue #1 labeled `factory`; spec merged in #17; this plan and tasks follow it | PASS |
| V. Proof of Done | Tasks include unit tests and the Web QA scenarios of quickstart.md; slices touching the picture carry the `ui` label | PASS |
| VI. Proportionate rigor | Unit tests for the core logic and the framing math, one Web QA check per acceptance scenario; "Later" items not built | PASS |
| VII. Desktop and touch | Same picture at 1280 × 720, 390 × 844 and 844 × 390 and on resize; pixel-ratio cap, single shadow caster, on-demand rendering; no controls yet | PASS |
| VIII. Living horizon | Horizon at 0.175 of the height at every aspect, level; the road and the ground go down behind it, while the tops of trees, rocks and barriers near the horizon distance may show above it, as in the concept images; fixed camera orientation (tilt 58°, rotation 12°); ground bends away from the player | PASS |

Post-design re-check (after research, data model and contract): PASS, no violation, Complexity Tracking empty.

## Design

### Camera and framing (`src/render/framing.ts`, pure)

- Constants: `TILT_DEG = 58`, `ROTATION_DEG = 12`, `BEND_RADIUS = 50` (m), `AIM_AHEAD = 6` (m), `BASE_DISTANCE = 52` (m), `HORIZON_SHARE = 0.175`.
- `frameFor(aspect)`: heading = road direction (+Z) turned by 12° about the vertical; view direction = heading pitched down 58°; aim point = car + 6 m along the road; `distance = 52 × max(1, 1/aspect)^0.4`; camera position = aim − distance × view direction; vertical FOV solved in closed form from the horizon tangent point `f* = −b + √(b² + 2Rh)` so the horizon lands at 0.175. Returns plain numbers; `stage.ts` copies them into the `PerspectiveCamera` (position, `lookAt`, `fov`, `aspect`). Near/far planes 1 m / 400 m.
- The numeric model in research R1 shows every SC-001 and SC-002 check met at the three sizes with this rule. The spec review's note 3 is respected: orientation never changes; if tuning ever showed a check unreachable, the worker stops and reports instead of changing tilt or rotation.
- The build's last slice writes the final values into the Camera row of section 8 of `docs/game-design.md`: tilt 58°, rotation 12°, distance 52 m (up to about 71 m in portrait), vertical FOV per aspect (about 36° to 42°), bend radius 50 m, and why the sketch's "curvature 11" became a 50 m radius (FR-002).

### Curved ground (`src/render/bend.ts`)

- `applyBend(material, uniforms)`: patches `onBeforeCompile` so that after `#include <project_vertex>`'s world transform the vertex drops by `f² / (2R)`, `f = dot(worldPos.xz − carPos.xz, headingXZ)`. Uniforms (`uBendRadius`, `uBendOrigin`, `uBendHeading`) are shared objects, so a later slice moves the origin with the car by changing one value. `customProgramCacheKey` set so patched programs are cached once.
- Every 3D material (road, markings, shoulders, ground, barrier, tree, rock, car materials after load) goes through `applyBend`; bent meshes set `frustumCulled = false` (research R2).
- `bendDrop(f, R)` in `framing.ts` is the TypeScript mirror used by the snapshot.

### Scene content (`src/render/scene.ts` and builders)

- `src/render/road-mesh.ts`: ground plane (wide grass strip, many segments along z so the bend is smooth: one row every 2 m), asphalt, lane dashes (3 m dash, 6 m gap), solid edge lines, shoulders, from z = −20 to z = 120 m; sizes from `ROAD_LAYOUT`.
- `src/render/props.ts`: code builders for the manifest keys `road.barrier` (a low box rail on posts, merged into one geometry per side), `scenery.tree` (cone over a cylinder) and `scenery.rock` (an icosahedron, low detail); one shared geometry and material per kind, instanced or reused per item from `placeScenery`.
- `src/render/car.ts`: loads `ASSETS['car.player']` with `GLTFLoader`, scales by the manifest scale, places it at `CAR_PLACE`, applies the bend and `castShadow`; resolves when added. Wheels are not addressed in this slice; when they are, by full node name (research R6).
- `src/render/backdrop.ts` + `src/render/backdrop-layout.ts` (pure): orthographic backdrop scene with a gradient quad (sunrise colours), a sun disc and a mountain silhouette strip; `backdropLayout(horizonShare, aspect)` returns where the sun and the mountain base go in shares (sun centre at x 0.62, y = horizonShare − 0.06; mountains' base on the horizon, peaks up to 0.05 above it). Sun direction for the light: elevation about 20°, from ahead and to the right of the camera's heading, so the car's shadow falls back and to the side on the road.
- `src/render/stage.ts` (rewritten): `createStage(canvas, options)` builds the renderer (pixel ratio `min(dpr, PIXEL_RATIO_CAP = 2)`, shadows), the two scenes and the camera; `resize()` recomputes `frameFor(aspect)`, the backdrop layout and the view metrics, then renders once; `render()` draws backdrop then scene (`autoClear = false`, one `clear()` per render). It exposes `view()` (the snapshot values) and `info()`.

### No WebGL (`src/render/probe.ts`, `src/main.ts`, `index.html`, `src/style.css`)

- `hasWebGL2()`: probe canvas, `getContext('webgl2')`, release with `WEBGL_lose_context`. `main.ts` calls it first; without WebGL2 it shows `#message` with `TEXT[language].noWebGL` and never creates the renderer. A throw from the renderer after a positive probe shows the same message (caught, logged with `console.warn` only).
- `index.html`: the `#title` block is replaced by an empty, hidden `<p id="message" role="alert">`; the page title stays "Dawn Stint". `src/style.css`: `#message` centred and readable on the sky colour; the `#title` rules go.
- `src/ui/text.ts`: `titleNote` is removed (nothing else uses it), `noWebGL` added in English and Portuguese with the spec's suggested texts; `gameName` stays (page title and later slices).

### Debug snapshot (`src/debug/api.ts`, `src/main.ts`)

The snapshot shape is fixed in [contracts/debug-snapshot.md](./contracts/debug-snapshot.md): `scene` (`race` | `no-webgl`), `seed`, `language`, `ready`, `core`, `camera`, `viewport`, `renderer`, `view` (with `carBox` including its top edge and `roadAngleDeg` at the car's line, spec review note 1). `view` is computed by `stage.ts` in each `resize()` with Three's `Vector3.project` on bent points; `main.ts` composes the snapshot.

### Resize

`main.ts` listens to `window` `resize` (which also fires on orientation change and when a phone's browser bar changes height) and calls `stage.resize()` directly; it reuses all geometries, materials and textures, so `renderer.info.memory` stays constant (SC-005). The render target size follows `canvas.clientWidth/Height`.

## Project Structure

### Documentation (this feature)

```text
specs/001-base-scene/
├── spec.md
├── plan.md              # this file
├── research.md          # decisions and the numeric camera model
├── data-model.md        # core and presentation data
├── quickstart.md        # local checks and Web QA scenarios
├── contracts/
│   └── debug-snapshot.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── main.ts                  # probe, stage, message, debug snapshot (modified)
├── style.css                # #message instead of #title (modified)
├── assets/
│   └── manifest.ts          # visual keys → sources (new)
├── core/
│   ├── rng.ts               # existing seeded RNG
│   ├── road.ts              # RoadLayout, CarPlace (new)
│   └── scenery.ts           # placeScenery(seed, layout) (new)
├── render/
│   ├── stage.ts             # renderer, scenes, camera, resize, view metrics (rewritten)
│   ├── framing.ts           # pure camera and horizon math (new)
│   ├── bend.ts              # curved-ground shader patch (new)
│   ├── probe.ts             # WebGL2 probe (new)
│   ├── road-mesh.ts         # ground, asphalt, markings, shoulders (new)
│   ├── props.ts             # barrier, tree, rock builders (new)
│   ├── car.ts               # GLTF car loading (new)
│   ├── backdrop.ts          # sky, sun, mountains layer (new)
│   └── backdrop-layout.ts   # pure layout of the backdrop (new)
├── debug/
│   └── api.ts               # snapshot type (modified)
└── ui/
    └── text.ts              # noWebGL, titleNote removed (modified)
index.html                   # #message instead of #title (modified)

tests/
├── core/road.test.ts
├── core/scenery.test.ts
├── render/framing.test.ts
├── render/backdrop-layout.test.ts
├── assets/manifest.test.ts
└── ui/text.test.ts          # updated
```

**Structure Decision**: the existing single-project layout of `CLAUDE.md` (core, render, ui, debug), plus `src/assets/manifest.ts` as FR-006 names it. Pure render math (`framing.ts`, `backdrop-layout.ts`) imports nothing from Three.js so Vitest can test it.

## Complexity Tracking

No constitution violations; nothing to justify.
