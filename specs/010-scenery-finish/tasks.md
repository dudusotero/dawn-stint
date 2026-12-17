# Tasks: Varied scenery and finished models

**Input**: `specs/010-scenery-finish/` (plan.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: requested by the spec (SC-001, one test per acceptance scenario; constitution V and VI).

## Phase 1: Setup

- [x] T001 Copy the chosen models, each kit's `Textures/colormap.png` (City Kits) and `License.txt` unchanged into `public/models/kenney-nature-kit/`, `public/models/kenney-city-kit-roads/` and `public/models/kenney-city-kit-suburban/` (research R1)
- [x] T002 [P] Record the three packs in `CREDITS.md` (version, URL, download date 2026-12-17, CC0, files)
- [x] T003 [P] Apply the owner's pack decision to `specs/010-scenery-finish/spec.md` (Clarifications Q1, FR-001, FR-006, Assumptions, Later)

## Phase 2: Foundational

- [x] T004 Create the palette `src/assets/palette.ts` (data-model.md `Palette`), and move the road, barrier, snow, mountain and stage clear colours to it in `src/render/road-mesh.ts`, `src/render/props.ts`, `src/render/day-sky.ts`, `src/render/stage.ts`
- [x] T005 Point `src/style.css` colours at palette swatches (alpha aside)
- [x] T006 [P] Palette tests in `tests/assets/palette.test.ts` (≤ 32 swatches, stylesheet and scene constants are swatches)

## Phase 3: User Story 1 - A landscape worth driving through (P1)

**Goal**: six kinds beside the road from the seed, never over the road ahead, a vehicle or the upper sky band. **Independent test**: quickstart 1.

- [x] T007 [US1] Rewrite `src/core/scenery.ts`: `LandscapeItem` (data-model.md `LandscapeItem.kind`, `.s`, `.offset`, `.along`, `.across`, `.height`, `.quarterTurns`, `.variant`), the four slot families, `landscapeBetween`, `landscapeWindow`, `beyond` (research R2)
- [x] T008 [P] [US1] Placement tests in `tests/core/scenery.test.ts` (SC-001: bands, heights, 6 m rule, no overlap, six kinds per 500 m and none above half, density, ≤ 160 per window, determinism, window agreement, seeds differ)
- [x] T009 [US1] Manifest `scenery.*` keys as glTF sets in `src/assets/manifest.ts`; fitting numbers in `src/render/landscape-fit.ts` with tests in `tests/render/landscape-fit.test.ts`
- [x] T010 [US1] `src/render/landscape.ts`: load and bake each model into a vertex-coloured unit geometry (texels of the City Kit colormaps sampled at the vertices, then disposed), one `InstancedMesh` per model, one shared bent Lambert material with the snow tint and fog, soft shadows in one `InstancedMesh`, `update`, `shade`, `setShadows`
- [x] T011 [US1] Remove trees and rocks from `src/render/props.ts`; wire the landscape in `src/render/stage.ts` (window, update, shade, Reduce effects)
- [x] T012 [US1] Outline geometry `src/render/landscape-view.ts` (project, clip hidden corners, hull, overlap) with tests in `tests/render/landscape-view.test.ts`; stage `landscape()` view with `overlaps` and `maxRise` (research R3)
- [x] T013 [US1] Snapshot `palette` and `landscape` in `src/debug/api.ts` on every screen that draws the scene (contracts/debug-api.md)

## Phase 4: User Story 2 - A car and traffic that feel alive (P1)

**Goal**: wheels, lean, dust, tracks. **Independent test**: quickstart 2.

- [x] T014 [US2] Pure stepper `src/render/lively.ts` (data-model.md `LivelyState.tick`, `.rolled`, `.lean`, `.lateralAccel`, `.puffs`, `.path`; traffic closed forms) with tests in `tests/render/lively.test.ts` (formulas, cap, rate, dust, path, traffic rate under 12°/s, race state deep-equal over a day of seed 3, first crash at 921)
- [x] T015 [US2] Run the stepper per tick in `src/loop.ts` and pass the interpolated values in the pose
- [x] T016 [US2] Wheels and lean on the player's car in `src/render/car.ts` and on every clone in `src/render/vehicles.ts` (wheel geometry re-centred once)
- [x] T017 [US2] Dust points and track ribbons in `src/render/dust-trail.ts`, wired in `src/render/stage.ts`
- [x] T018 [US2] Snapshot `lively`, vehicle fields, `dust`, `trail` in `src/debug/api.ts`

## Phase 5: User Story 3 - One look, in every light, on every device (P2)

**Goal**: landscape lit and shadowed with the sun, Reduce effects, fixed counts. **Independent test**: quickstart 3 to 5.

- [x] T019 [US3] Landscape shadows follow `sky.shadows.visibility`; Reduce effects hides dust, trails and landscape shadows; `effects` fields in `src/render/stage.ts` and `src/debug/api.ts`

## Phase 6: Polish

- [x] T020 Update `README.md` (roadmap slice 9 to Done) and `CLAUDE.md` (architecture, assets)
- [x] T021 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [x] T022 Run quickstart.md on `pnpm preview` with screenshots at 1280 × 720, 390 × 844, 844 × 390

## Dependencies

Setup → Foundational → US1 → US2 → US3 → Polish. T008, T006 parallel with their implementation; US2 depends only on the stage wiring of US1 (T011).

## Implementation strategy

One slice: build US1 first (the largest visible part), then US2, then US3's shadows and Reduce effects, then the checks.
