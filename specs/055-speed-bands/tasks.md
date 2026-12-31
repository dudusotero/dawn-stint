# Tasks: Light and dark bands on the ground, the shoulders and the barrier

**Input**: `specs/055-speed-bands/` (spec.md, plan.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: one per acceptance scenario (constitution VI) plus the spec review's notes (plan D8 to D10).

## Phase 1: Setup

- [x] T001 Cherry-pick the owner's assistant's bands commit onto `main` (src/render/speed-bands.ts, src/render/bend.ts, src/render/road-mesh.ts, src/render/props.ts, src/render/stage.ts, tests/render/speed-bands.test.ts, tests/render/bend.test.ts) and check it builds (plan R1)

## Phase 2: Foundational

- [x] T002 Add pure helpers to src/render/speed-bands.ts: `bandFade(pixelShare)` (the fade alone), `snowShare(bands, cover)` (`data-model.md` Bands.inSnow), `FADE_FROM_PX`/`FADE_TO_PX` (pixels per period), and use them in `bandFactor` so the shader and the pure formula stay one (plan D1, D10)

## Phase 3: User Story 1 - The speed shows beside the road (P1) 🎯 MVP

**Goal**: bands on the ground, shoulders and rails, fixed to the ground, moving with the car drawn.

**Independent test**: quickstart rows "Four places at midday" and "Snow coming and going" (`bands.shift`).

- [x] T003 [US1] Give the barrier's posts their own plain material (no bands, `BARRIER_SNOW`) in src/render/props.ts (plan D3)
- [x] T004 [P] [US1] Tests in tests/render/speed-bands-scenarios.test.ts: SC-001(a) a ground point from 52 m ahead to 20 m behind at 0 to 56 m/s and headings 0° to 7° keeps its pattern place within 0.9 m (exactly at 0°), using the flat-world z of `sampleCentreLine`; (b) the mean is 1 within 0.1 %; (c) shift s and s + 48 give the same shade; (d) 56 m/s at 20 fps moves less than half of each period; (e) fade < 2 % below 3 px per period and ≥ 99 % above 8 px, snow share 1 at cover 0 and 0.25 at cover 1 (scenarios US1-1, US1-2, US1-4, US1-5, US1-6: a still car gives a still shift; US1-3: the shift depends on the distance only, not on the place)
- [x] T005 [P] [US1] Tests: `bandsFor` in tests/render/speed-bands-scenarios.test.ts (only the ground, the shoulders and the rails carry bands; asphalt, edge lines, dashes, posts, beach, sea, pavement do not, through the one map `road-mesh.ts` and `props.ts` read) and tests/render/bend.test.ts (Three.js mocked: the shoulders and rails compile to one fragment shader and key `|bands`, the ground to `|place|bands`) (plan D3, D4)

## Phase 4: User Story 2 - Comfortable at every hour, in every weather (P1)

**Goal**: no flash, the light, beam, shadows and fog act on the bands, a quarter strength on snow, the road unchanged.

**Independent test**: quickstart rows "Brightest hour", "Night and headlights", "Officer and beam".

- [x] T006 [US2] Flash test in tests/render/speed-bands-scenarios.test.ts: WCAG luminance step light vs dark band for each place's ground (`GROUND_COLOURS` of src/render/place-look.ts) and the shoulder swatch, lit at the light level of `skyAt` for tod 0.25 and 0.30 to 0.35, and on snow at covers 0, 0.36 and 1 (the `SNOW` tints and mixes of src/render/road-mesh.ts), every step < 0.1; at night under the beam (at most 1.04) the step stays below midday's (scenarios US2-1, US2-2, US2-3; plan D8)
- [x] T007 [US2] Test in tests/render/bend.test.ts that the bands sit after the place's and the snow's mix and before the lights and the fog, follow the cover, and that a bent material without `bands` has no `uBand` (scenarios US2-3, US2-4, US2-5; FR-006)

## Phase 5: User Story 3 - Everywhere the road is drawn, and plain with Reduce effects (P2)

**Goal**: same bands on the menu, watched race, arrest scene, still on the first screen; plain with Reduce effects.

**Independent test**: quickstart rows "Menu and first screen", "Busted", "Reduce effects".

- [x] T008 [US3] Add `bands()` to the stage (src/render/stage.ts): `on`, `wrap`, `shift`, `snowShare` at the car, `fade`, the three surfaces (contracts/debug-api.md; `data-model.md` Bands.period, Bands.amount, Bands.inSnow)
- [x] T009 [US3] Add the `bands` block to the snapshot type in src/debug/api.ts and fill it in src/main.ts beside `effects`
- [x] T010 [US3] Test in tests/render/speed-bands-scenarios.test.ts of the pure view the stage reports (`bandsView(distance, reduced, cover)`): off and share 0 with Reduce effects, shift from the distance drawn only (scenarios US3-1 to US3-4)

## Phase 6: Polish

- [x] T011 [P] docs/game-design.md: the bands' look and Reduce effects (User Story 3 scenario 8, FR-057)
- [x] T012 [P] CLAUDE.md: the bands passage, the `bands` debug block and the quick addresses (officer `?debug=1&day=2&seed=162` ticks 16 400 to 16 520)
- [x] T013 [P] README.md: the bands, if the look is described there; spec.md wording "follow the whiteness" → spec 018's cover
- [x] T014 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; measure the programs and draw calls against `main` and the rails' block share for the PR (SC-002, SC-003)

## Dependencies

T001 → T002 → US1 (T003 to T005) → US2 (T006, T007) and US3 (T008 to T010) in any order → Polish. T004/T005 run in parallel; T011 to T013 run in parallel.

## Implementation strategy

One slice: MVP is US1 (already drawn by T001 + T003), then the tests and the debug block, then the docs; all in one PR.
