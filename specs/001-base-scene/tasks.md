---
description: "Task list for the base scene (camera, curved ground, horizon and a car on the road)"
---

# Tasks: The base scene (camera, curved ground, horizon and a car on the road)

**Input**: Design documents from `specs/001-base-scene/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-snapshot.md](./contracts/debug-snapshot.md), [quickstart.md](./quickstart.md)

**Tests**: proportionate (constitution VI): unit tests for the core logic (road layout, car place, scenery) and for the pure framing math that guards the horizon band, plus one Web QA check per acceptance scenario (quickstart.md). Three.js is never loaded in unit tests.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 (see the scene), US2 (resize and rotation), US3 (no WebGL)

## Phase 1: Setup

**Purpose**: the asset manifest every model goes through (FR-006).

- [x] T001 [P] Create the asset manifest `src/assets/manifest.ts` with the entries of data-model.md Asset manifest `car.player`, `scenery.tree`, `scenery.rock` and `road.barrier`, each with the source that table gives, exporting `VisualKey`, `AssetSource` and `ASSETS`; the GLTF URL is relative (`models/kenney-car-kit/sedan-sports.glb`), resolved later against `import.meta.env.BASE_URL`
- [x] T002 [P] Unit test `tests/assets/manifest.test.ts`: every key has a source; `car.player` points to `sedan-sports.glb` in `public/models/kenney-car-kit/` (file exists, name and case exact); its scale times the model's 1.3 m width equals data-model.md `CarPlace.width` (1.95)

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the core data and the pure math every story draws from. No visible change; the placeholder page still opens.

- [x] T003 [P] Implement `src/core/road.ts`: `RoadLayout` and the frozen `ROAD_LAYOUT` (data-model.md `RoadLayout.laneCount`, `RoadLayout.laneWidth`, `RoadLayout.shoulderWidth`, `RoadLayout.barrierOffset`), `laneCentre(layout, lane)`, `CarPlace` and `startCarPlace(layout)` (data-model.md `CarPlace.lane`, `CarPlace.x`, `CarPlace.z`, `CarPlace.width`, `CarPlace.length`); plain data, basic arithmetic only
- [x] T004 [P] Unit test `tests/core/road.test.ts`: 3 lanes; the car on the centre of the middle lane (`x = 0`); the car narrower than its lane with room on both sides; `barrierOffset` beyond the outer lane edge plus the shoulder; the layout is JSON round-trippable (SC-006)
- [x] T005 [P] Implement `src/core/scenery.ts`: `SceneryItem` and `placeScenery(seed, layout)` returning `SCENERY_COUNT = 32` items sorted by `z`, half on each side, with the ranges of data-model.md `SceneryItem.kind`, `SceneryItem.x`, `SceneryItem.z`, `SceneryItem.scale`, `SceneryItem.quarterTurns`, using only `createRng`, `nextFloat` and `nextInt` of `src/core/rng.ts` (lint rules of `src/core` must pass)
- [x] T006 [P] Unit test `tests/core/scenery.test.ts`: same seed gives deep-equal arrays; a different seed gives a different array; every item is beyond a barrier (`|x| > barrierOffset`); 16 items per side; `z` spans beyond 60 m (past every horizon distance of research R1) (SC-006)
- [x] T007 [P] Implement the pure camera math `src/render/framing.ts` (no Three.js import): the constants and `frameFor(aspect)`, `bendDrop(f, R)`, `horizonTangent(...)` and `projectShare(point, frame, aspect)` as in plan.md "Camera and framing", with the values and rules of data-model.md `Framing.tiltDeg`, `Framing.rotationDeg`, `Framing.bendRadius`, `Framing.aimAhead`, `Framing.distance`, `Framing.fovDeg` and `Framing.horizonDistance`
- [x] T008 [P] Unit test `tests/render/framing.test.ts`: tilt 58 and rotation 12 at every aspect; for the aspects of 1280 × 720, 390 × 844, 844 × 390 and five aspects between the portrait and landscape extremes, using `projectShare`: horizon share in [0.15, 0.20]; the car's 8 bounding-box corners (1.95 × 3.83 × 1.65 m) inside the viewport with the box's top share > 0.5; both barriers' x shares at the car line in [0, 1]; road angle from the vertical in [5°, 45°]; horizon distance < 90 m (the farthest scenery) and < 120 m (the road's end) (FR-003, SC-001, SC-002)
- [x] T009 [P] Implement the curved-ground shader patch `src/render/bend.ts`: `createBendUniforms()` and `applyBend(material, uniforms)` per plan.md "Curved ground" (drop `f² / 2R` after the world transform, `f` along the camera heading from the car; `customProgramCacheKey`), with a comment that the formula mirrors `bendDrop` in `framing.ts`
- [x] T010 [P] Extend the snapshot type in `src/debug/api.ts` to the shape of contracts/debug-snapshot.md (`scene` as `'title' | 'race' | 'no-webgl'`, keeping `'title'` so the placeholder still typechecks until T018 removes it, `ready`, optional `core`, `camera`, `viewport`, `renderer`, `view`); `installDebugApi` stays frozen and read-only, and nested objects are frozen too

**Checkpoint**: `pnpm lint && pnpm typecheck && pnpm test` green; the page still shows the placeholder.

---

## Phase 3: User Story 1 - See the race scene standing still (Priority: P1) 🎯 MVP

**Goal**: the placeholder is replaced by the still scene: road, car, scenery, sky band with sun and mountains, horizon at 0.175, all reported by the snapshot.

**Independent test**: quickstart.md scenario 1 at the three sizes.

- [x] T011 [P] [US1] Build the ground, asphalt, shoulders, dashed lane lines and solid edge lines in `src/render/road-mesh.ts` from `ROAD_LAYOUT`, z from −20 to 120 m, one vertex row every 2 m so the bend is smooth; all materials through `applyBend`, meshes `frustumCulled = false` and `receiveShadow`; geometries and materials created once
- [x] T012 [P] [US1] Build the code-made props in `src/render/props.ts` for the manifest keys `road.barrier` (low rail on posts at `barrierOffset` on each side, one geometry per side), `scenery.tree` and `scenery.rock` (one shared geometry and material per kind, placed per `placeScenery` item with its scale and quarter turns); bent, `frustumCulled = false`. The road and the ground go down behind the horizon line, while the tops of trees, rocks and barriers near the horizon distance may show above it, as in the concept images; US1 scenario 2 and SC-002 are checked on the road and the ground only
- [x] T013 [P] [US1] Load the car in `src/render/car.ts`: `GLTFLoader` (`three/addons/loaders/GLTFLoader.js`) on `ASSETS['car.player']` resolved against `import.meta.env.BASE_URL`, scaled by the manifest scale, placed at `startCarPlace(ROAD_LAYOUT)`, every mesh's material through `applyBend`, `castShadow` on; returns a promise of the added object; wheels are not touched (later slices pick them by full node name, research R6)
- [x] T014 [P] [US1] Implement the pure backdrop layout `src/render/backdrop-layout.ts` (no Three.js import): `backdropLayout(horizonShare, aspect)` returning the sun centre and radius and the mountain strip's base and peak shares as in plan.md "Scene content"
- [x] T015 [P] [US1] Unit test `tests/render/backdrop-layout.test.ts`: at the three aspects the sun centre is inside the viewport and above the horizon share; the mountains' base equals the horizon share and their peaks stay below the top edge (SC-001 sun check)
- [x] T016 [US1] Build the backdrop layer in `src/render/backdrop.ts` (depends on T014): orthographic camera, sunrise gradient quad, sun disc and mountain silhouette strip positioned from `backdropLayout`; `update(horizonShare, aspect)` moves them without creating new geometry or materials
- [x] T017 [US1] Rewrite `src/render/stage.ts` (depends on T007, T009, T011–T013, T016): renderer with pixel ratio `min(devicePixelRatio, PIXEL_RATIO_CAP = 2)` and shadows (`PCFShadowMap`), the directional sunrise light as the only shadow caster (1024 map, about 16 m × 16 m around the car) plus a hemisphere light, the camera from `frameFor(aspect)`, `render()` drawing backdrop then scene on demand (no animation loop), `resize()` that updates camera, backdrop and view metrics and renders once, `view()` computing the `view` block of contracts/debug-snapshot.md with `Vector3.project` on bent points (car box top edge, `carBox` from the car's 1.95 × 3.83 × 1.65 m box, road angle at the car line, barrier shares, horizon share and distance, road far share, sun centre), and `info()` (viewport, pixel ratio and cap, `renderer.info.memory`); the scene is rendered at once without the car and again when the car has loaded; `ready` turns true only after that render with the car (spec edge case: slow connection)
- [x] T018 [US1] Wire the scene in `src/main.ts`, `index.html`, `src/style.css` and `src/ui/text.ts` (depends on T010, T017): remove the `#title` block, its CSS and `titleNote` (update `tests/ui/text.test.ts`), keep the page title; create the stage, keep the `resize` listener; drop `'title'` from the `scene` union in `src/debug/api.ts`; install the debug API with `scene: 'race'`, `ready`, `core` (`ROAD_LAYOUT`, the car place, the scenery count), `camera`, `viewport`, `renderer` and `view` from the stage

**Checkpoint**: at 1280 × 720, 390 × 844 and 844 × 390 the snapshot meets SC-001 and SC-002 and the screenshot shows the scene.

---

## Phase 4: User Story 2 - Turn the phone or resize the window (Priority: P1)

**Goal**: the same composition after every resize or rotation, without reload and without growing memory.

**Independent test**: quickstart.md scenarios 2 and 4.

- [x] T019 [US2] In `src/render/stage.ts`, make `resize()` reuse every geometry, material and texture (only the camera, the backdrop positions and the renderer size change) and read the size from `canvas.clientWidth/Height`; `renderer.info.memory.geometries` and `.textures` stay equal across resizes (SC-005)
- [x] T020 [US2] In `src/main.ts`, make the snapshot read the stage's current `view()` and `info()` on each call, so values reflect the last resize; confirm the `resize` listener also covers orientation changes and the phone browser bar (window `resize` fires for both) (FR-004, SC-003)

**Checkpoint**: the resize sequence of SC-003 keeps SC-001 and SC-002 and the memory counts.

---

## Phase 5: User Story 3 - A browser without 3D (Priority: P2)

**Goal**: a bilingual message on the sky-coloured page instead of a blank page, with no console error.

**Independent test**: quickstart.md scenario 3.

- [x] T021 [P] [US3] Add `noWebGL` to `src/ui/text.ts` in English and Portuguese with the spec's suggested texts, and extend `tests/ui/text.test.ts` so both languages have a non-empty `noWebGL`
- [x] T022 [P] [US3] Implement `hasWebGL2()` in `src/render/probe.ts`: a detached probe canvas, `getContext('webgl2')` inside try/catch, the context released with `WEBGL_lose_context` when available; it never constructs a Three.js renderer
- [x] T023 [US3] In `src/main.ts`, `index.html` and `src/style.css` (depends on T018, T021, T022): add a hidden `<p id="message" role="alert">`, styled centred and readable on the sky colour; call `hasWebGL2()` before `createStage`; without WebGL2, or if `createStage` throws (caught, `console.warn` only), show `TEXT[language].noWebGL` and report `scene: 'no-webgl'`, `ready: false` and no `core`/`view` blocks in the snapshot (FR-008, SC-004)

**Checkpoint**: with Chromium's 3D APIs disabled, the message shows in the browser's language with no console error.

---

## Phase 6: Polish and cross-cutting

- [x] T024 [P] Write the final camera values into the Camera row of section 8 of `docs/game-design.md` (tilt 58°, rotation 12°, distance 52 m up to about 71 m in portrait, vertical field of view per aspect (about 36° to 42°), bend radius 50 m) and why the sketch's "curvature 11" became a 50 m radius, as FR-002 asks; use the values the build actually ships
- [x] T025 [P] Update `README.md`: what the page shows now and the roadmap (slice 1 from Next to Done), with a title image only if the owner's check approves the look (RULES.md "README")
- [x] T026 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, then the quickstart.md checks locally on `pnpm preview` (scenarios 1 to 5 once each); fix what fails

---

## Dependencies and execution order

### Phase dependencies

- Setup (T001–T002) and Foundational (T003–T010) have no dependency on each other; all ten tasks can run in parallel.
- US1 (T011–T018) needs T001, T003, T005, T007, T009 and T010.
- US2 (T019–T020) needs US1 (it changes `stage.ts` and `main.ts`).
- US3 (T021–T023) needs only T018 for the final wiring in `main.ts`; T021 and T022 can start any time.
- Polish (T024–T026) after the stories it describes.

### Within each story

- US1: T011, T012, T013, T014, T015 in parallel → T016 → T017 → T018.
- US2: T019 → T020.
- US3: T021, T022 in parallel → T023.

## Parallel example: User Story 1

```text
T011 road-mesh.ts | T012 props.ts | T013 car.ts | T014 backdrop-layout.ts | T015 backdrop-layout.test.ts
then T016 backdrop.ts, T017 stage.ts, T018 main.ts wiring
```

## Implementation strategy

### MVP first

Setup, Foundational and US1 give the still scene the owner wants to judge. US2 and US3 complete the feature; Polish records the camera values and updates the README.

### Incremental delivery

Each slice leaves the game opening: after Foundational the placeholder still shows; after US1 the scene shows; after US2 and US3 resizing and browsers without WebGL are covered.

## Notes

- The camera orientation (tilt 58°, rotation 12°) never changes. If tuning ever shows an SC-001/SC-002 check unreachable with it, stop and report to the Coordinator: changing the orientation is an owner decision (spec review note 3).
- Not built (spec "Later"): other aspect ratios, WebGL context loss, a car that never loads, high contrast, Reduce effects, WebKit Web QA, frame-rate gates.
