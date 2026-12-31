---
description: "Tasks for spec 053, the menu stays at dawn and the sky closes before the snow"
---

# Tasks: The menu stays at dawn, and the sky closes before the snow

**Input**: `specs/053-dawn-menu-cloudy-snow/` (spec.md, plan.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: required by the spec's success criteria (SC-001 to SC-004 are unit and layout tests; SC-005 and SC-006 are Web QA).

**Slice**: one PR for the whole feature (about 640 changed lines outside tests and docs, plan Scale/Scope), Risk: normal (rendering, menus and UI only), label `ui`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm the baseline: `pnpm test`, `pnpm typecheck` and `pnpm lint` green on the branch before any change, and note `main`'s `renderer.drawCalls` at seed 1 ticks 1 860, 2 580 and 4 500 from `pnpm preview` for SC-006's comparison (quickstart scenario 8) — done: tests, typecheck and lint green; `main` (1633ace) at 1280 × 720, seed 1, headless Chromium: 148 draw calls at tick 1 860, 147 at 2 580, 150 at 4 500 (32 programs, 153 geometries, 25 textures, 3 lights)

---

## Phase 2: Foundational (blocks User Story 2)

- [x] T002 Create src/render/closed-sky.ts with `CLOSE_S` 12, `OPEN_S` 12, `CLOSE_FLOOR_S` 8, `SkyMoments`, `skyMoments(stretches)`, `shareAt(moments, seconds)`, `FrontPhase`, `frontPhase(moments, seconds)`, `closedShare(plan, tick)` and `closeSeconds(plan, tick)` from spec 009's `dayStretches` and spec 018's `SNOW_RAMP_SECONDS`, reading the race tick only (plan D2, data-model.md Closed share)
- [x] T003 Add to src/render/closed-sky.ts `CLOSED_TONES` (the spec's table plus the `light` colours of data-model.md), `closedTones(seconds)` (constant outside 15 to 107 s, smoothstep between rows), `LIGHT_DIM` 0.25, `KEY_TINT` 0.5, `SHADOW_DIM` 0.7, `shadowShare(share)`, `CLOSED_RIDGE_SHARE` 0.92 with `RIDGE_LAYER_TONE` 0.38 (as built; first 0.7 × the closed top), `ridgeSnowTarget(seconds, share)` and `closeSky(sky, seconds, share)` returning the same object at share 0 (plan D3, D5, research R3, R4)
- [x] T004 Create src/render/cloud-front.ts with `FRONT_LAYERS` (data-model.md table: rest, radius, tone 0.92 / 0.62 / 0.38 as built, opacity, drift, done, seed), `LOW`, `startTop`, `TALL`, `GONE`, `RISE_POWER` 1.6, `rise`, `leave`, `layerTop(layer, phase, share)`, `layerOffset(layer, closeSeconds, reduced)` (never positive), the outline built once as the maximum of a row of circles sampled every radius/4 (`outlineOf`), `START_LEFT`, `STRIP_LENGTH` (widest screen plus 59 s of the near layer's drift plus a margin), `coverAt`, `sunCover(disc, phase, share, offset)`, `SUN_COVERED` 0.4 and `frontMeshesShown(phase)` (plan D6 to D9, research R6 to R8)

**Checkpoint**: `pnpm typecheck` green; nothing drawn changes yet.

---

## Phase 3: User Story 1 - The menu stays at dawn (P1) 🎯 MVP

**Goal**: the menu's sky goes from the sunrise to its 12 s look and stays there; every return to the menu draws dawn from its first frame.

**Independent test**: SC-001 (tests/render/menu-sky.test.ts); quickstart scenarios 1 and 2.

### Tests for User Story 1

- [x] T005 [P] [US1] Write tests/render/menu-sky.test.ts: `skyAt` of `skyTick(t, MENU_HOLD_TICKS)` at 0, 6, 12, 60 and 600 s equals `skyAt` at 0, 6, 12, 12 and 12 s (time, colours, sun place, lights, shadows); identical at 12, 60 and 600 s; a fresh hold from tick 0 starts again at 0; `skyTick(t, null)` is `t`; with a debug offset the drawn seconds are `skyTick + offset` (SC-001)

### Implementation for User Story 1

- [x] T006 [US1] Create src/render/menu-sky.ts with `MENU_HOLD_SECONDS` 12, `MENU_HOLD_TICKS` 720 and `skyTick(tick, hold)` (plan D1, data-model.md Menu time)
- [x] T007 [US1] In src/render/stage.ts add `skyHold` with `setSkyHold(ticks | null)` on the `Stage` interface, and read every sky value (the draw's day tick, `sky()`, `skyDiscsAt`) from `skyTick(tick, skyHold) + dayOffset` (plan D1)
- [x] T008 [US1] In src/main.ts call `stage.setSkyHold(MENU_HOLD_TICKS)` in `openTitle` before `loop.setDrive`, `stage.setSkyHold(null)` beside each `stage.setWeather(plan)` of a race (the offline race, the online race, the watched race), and make `daySnapshot` and `__dawn.setTimeOfDay` use the held tick on the menu (plan D1, research R1; review note on spec line 90). The hold is set before the title drive, and `loop.setDrive` resets both drawn states to the drive's tick 0, so no stage draw between the race and the menu's first frame (a `redraw` from `setFrame`, a resize) may read the race's pose with the hold on: check each `stage.redraw()` path in `openTitle`'s callers (FR-002)
- [x] T009 [US1] Report `day.menuSeconds` (0 to 12 on the title screen and the screens over its drive, null elsewhere) in src/debug/api.ts and src/main.ts (contracts/debug-api.md `day`)

**Checkpoint**: on the menu the sky stops at its 12 s look; Play's crossfade and the race's sunrise unchanged.

---

## Phase 4: User Story 2 - The sky closes before the snow (P1)

**Goal**: the closed share, the closed tone and light, the cloud front, the pale sun, the horizon gap, Reduce effects.

**Independent test**: SC-002 (tests/render/closed-sky.test.ts), SC-003 (tests/render/closed-sky.test.ts and tests/render/cloud-front.test.ts); quickstart scenarios 3 to 6.

### Tests for User Story 2

- [x] T010 [P] [US2] Write the share half of tests/render/closed-sky.test.ts: the earliest stretch (start 18 s, lengths 15 to 25) and the latest (end 90 s, every length) give 0 before max(8, W − 12), even rise to 1 at W, 1 to C, even fall to 0 at C + 12; for seeds 1 to 1 000 and days 1 to 10 (one `dayStretches` call per day, then every tick with `shareAt`, research R2) the share is 1 wherever `snowCover` > 0, 0 wherever the fog's amount > 0, 0 in each day's first 8 s, the close at least 5 s; `closedShare` ignores the debug offset and is 0 with no plan; `frontPhase` follows the moments (SC-002, acceptance scenarios 1 to 3)
- [x] T011 [P] [US2] Write the look half of tests/render/closed-sky.test.ts: the closed tone's hue windows at the top and the horizon (warm grey up to 15 s, white grey 38 to 74 s, violet grey from 86 s); at share 1 the shadows' visibility ≤ 0.3 of the open sky's and the level 0.6 to 0.9 of it at every second 8 to 107; sampled every 1/60 s through the earliest and latest close and opening, the share steps ≤ 1/300 (+1e-12) and spec 004 FR-006's 0.1 per channel or value per second holds for the key and sky lights, the level, the shadows and each layer's tone, but not for the sky's gradient or the disc (plan D4 carve-out); the horizon gap: WCAG luminance of the ridge (with `ridgeSnowTarget`) against the sky toned by share² with every layer covering the ridge's highest point composited at its opacity (via `coverAt`), at least 0.05 from 8 to 107 s at share 0 with cover 0 and, as built, on the states the race draws (the closed share and the far cover of the same tick, walking the earliest, a middle and the latest snow stretch of seeds 1 to 1 000, every layer stack composited; smallest 0.158, 0.161 in full snow) (SC-003, plan D5, review point b)
- [x] T012 [P] [US2] Write tests/render/cloud-front.test.ts: at share 1 (closed) the far layer's lowest outline point over the screen's width is above 1 at the twelve sizes (the eleven of FR-007 and 1280 × 720, horizon shares from `framing.ts`); at every share, phase and drift up to 59 s neither end of any strip is on screen at those sizes; `layerOffset` is never positive and 0 with Reduce effects; through the earliest and latest close and opening at 1/60 s no layer moves more than 0.01 band (drift included); at a quarter of the close the highest layer top is above the ridge's peak and every outline's top (the city's antennas, `CITY_ANTENNA_TOP`); every outline is a maximum of circles (no point above its covering circle cap); `sunCover` is 0 until the far layer's outline reaches the disc's lowest point and 1 above its highest, so the disc strength is 1 until then and 0.4 once covered; `frontMeshesShown` is 3 while closing, closed or opening and 0 at `none` (SC-003, plan D6 to D10)
- [x] T013 [P] [US2] Add to tests/render/weather-look.test.ts (create it if absent; Three.js is never loaded in tests): `flakesDrawn(share, reduced)` is 0 at every share with Reduce effects on and `round(FLAKE_COUNT × share)` with it off, as today (FR-006, plan D11; the one test to change if the owner chooses otherwise)

### Implementation for User Story 2

- [x] T014 [US2] In src/render/stage.ts compute the share and phase from `weather` and `pose.tick` (never the offset) and draw `closeSky(skyAt(seconds), seconds, share)` as `drawnSky`, so the shore's sea, the lights, the vehicles' and landscape's shading and the shadow pass read the closed values; pass the share, phase, close seconds and Reduce effects to `backdrop.update` (plan D3, FR-005)
- [x] T015 [US2] In src/render/backdrop.ts build the three cloud meshes at load from `outlineOf` with one `backdropMaterial({ vertexColors: true })` each, add them in the order sky, stars, moon, far, sun, middle, near, outlines, draw them on the first frame and hide them outside the front, and per draw set each layer's position (band units to screen: x × h / aspect, horizonShare − y × h), scale, colour (`mix(top, horizon, tone)` of `closedTones`) and opacity (plan D7, D9, D10, research R9)
- [x] T016 [US2] In src/render/backdrop.ts set the sun material's opacity to `1 − (1 − SUN_COVERED) × sunCover(...)` from the disc's layout, and whiten the ridge toward `ridgeSnowTarget(seconds, share)` instead of `SNOW_RIDGE` (plan D5, D8)
- [x] T017 [US2] Move `FLAKE_COUNT` and add `REDUCED_FLAKE_SHARE` 0 and `flakesDrawn(share, reduced)` to the pure src/render/weather-look.ts, and make src/render/snowfall.ts draw `flakesDrawn(share, reduced)` flakes, so `setReduced(true)` draws none (plan D11, research R5)
- [x] T018 [US2] Report `sky.closed`, `sky.sun.strength` and `covered`, `sky.front` (phase, shown, drift, layers with top, offset, opacity, color, firstTop, ridgeTop) and `race.weather.sky` (share and the four moments in seconds and race ticks) in src/render/stage.ts, src/main.ts and src/debug/api.ts (contracts/debug-api.md, plan D13)
- [x] T019 [US2] Update the doc comment of tests/render/place-budget.test.ts to say spec 042's budget is measured with the front hidden and the front's 3 draw calls are counted by tests/render/cloud-front.test.ts (plan D10, review note 6)

**Checkpoint**: quickstart scenarios 3 to 6 on `pnpm preview`; no new program, geometry or texture during a close.

---

## Phase 5: User Story 3 - The car screen says what the choice changes (P2)

**Goal**: the line under the car's name at the eleven sizes, both languages.

**Independent test**: SC-004 (tests/ui/menu-layout.test.ts, tests/ui/text.test.ts); quickstart scenario 7.

### Tests for User Story 3

- [x] T020 [P] [US3] Extend the car screen's describe in tests/ui/menu-layout.test.ts: at the eleven sizes of FR-007, `notePx` 12 to `textPx`, both strings × 0.6 × `notePx` fit the note's width, the note inside the safe area and overlapping neither the name panel, Previous, Next, Back nor the car's box (spec 022's car rectangle) (SC-004)
- [x] T021 [P] [US3] Add `carNote` to the language table test in tests/ui/text.test.ts (non-empty in both languages)

### Implementation for User Story 3

- [x] T022 [US3] Add `carNote` ("Only the look and the engine sound change" / "Muda só o visual e o som do motor") to src/ui/text.ts
- [x] T023 [US3] In src/ui/menu-layout.ts move the car screen's name row up by the note's height plus `GAP_PX` and return `note` and `notePx` (`NOTE_CHARS` 41, `TEXT_EM` 0.6) (plan D12, research R10)
- [x] T024 [US3] In src/ui/menu-dom.ts and src/style.css draw one `nowrap` note element on the car screen at `note`/`notePx`, measured once per layout and language and stepped down 1 px (never below 12) only if it overflows, with `aria-describedby` from the name; report `menu.note` in src/debug/api.ts and src/main.ts (contracts/debug-api.md)

**Checkpoint**: the car screen at the eleven sizes in both languages.

---

## Phase 6: Polish and cross-cutting

- [x] T025 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; every core fixture and replay test passes unchanged (SC-002)
- [x] T026 Tune by eye on `pnpm preview` with the quickstart addresses (seeds 7, 1, 36; the four places; 1280 × 720 and 390 × 664): the layers' tones, rests and radii only within the bounds the tests hold; record any changed starting value in data-model.md — done: the values as built are in data-model.md (tones 0.92 / 0.62 / 0.38, ridge target 0.92 × the near layer's colour, `RISE_POWER` 1.6, `startTop`); the pictures were compared with the owner's photos
- [x] T027 Check the first screen (still sunrise), Play's crossfade from the 12 s look, Menu from a result at noon and from the standings, and leaving a room: dawn on the first frame (FR-002, quickstart scenario 2) — done: dawn on the first frame from the first screen's Start, after a give-up at noon (tick 3 600) and from a result at 35.75 s (seed 20 busted at 2 145): `day.menuSeconds` 0 and the sun's elevation 0 on the first title frame, 12 from 13 s on
- [x] T028 Check the draw calls with the front shown and hidden, and the renderer's program, geometry and texture counts from 1 s before a close to 1 s after the opening (FR-006, quickstart scenario 8) — done: this build, seed 1: 148 at 1 860 (share 0, front hidden, equal to `main`), 150 at 2 580 and 153 at 4 500 (front shown, +3); equal to `main` at ticks 600, 1 500, 1 680, 4 980 and 6 600 with the front hidden; 32 programs, 156 geometries (the 3 strips, made at load) and 25 textures at every tick, 3 lights
- [x] T029 [P] Update README.md (the menu at dawn, the closed sky before the snow, Reduce effects draws no flakes, the car line)
- [x] T030 [P] Update CLAUDE.md: architecture (`menu-sky.ts`, `closed-sky.ts`, `cloud-front.ts`, the backdrop's order, `REDUCED_FLAKE_SHARE`, the car note) and Debug (contracts/debug-api.md names, the addresses of the quickstart: near the sunrise, the day's middle and near the sunset)
- [x] T031 Tick the items of specs/053-dawn-menu-cloudy-snow/checklists/requirements.md that the build satisfies
- [x] T032 Update docs/game-design.md in the build PR, citing spec 053: User Story 1 (the menu at dawn when the player opens the game), User Story 3's scenario 8 ("fewer stars and clouds" becomes fewer stars, no cast shadows and the same three cloud layers with no drift), User Story 6's scenario 4 (no flakes with Reduce effects), FR-008 (the car screen says the choice changes only the look and the engine's sound) and FR-044 (the sky closes before the snow and opens after it) (spec FR-008, plan D14, review point a)
- [ ] T033 Hand the build to Web QA for SC-005 (a) and (b) and SC-006 with the quickstart's scenarios 1 to 8 and addresses (seeds 7, 1, 36; the four places; 1280 × 720 with Reduce effects off and 390 × 664 with it on; GPU-drawn Chromium for the frame rate); its evidence and `Web QA: PASS` go in the PR (constitution V)
- [x] T034 Write the PR description with the quick addresses (seed, `?day` or steps) for the sky closing and opening near the sunrise, in the day's middle and near the sunset, SC-006's measurement method, and the Reduce effects choice (no flakes, pending the owner's confirmation)

---

## Dependencies & execution order

- Phase 1 → Phase 2 → Phase 4 (US2 needs T002 to T004). Phase 3 (US1) and Phase 5 (US3) depend only on Phase 1 and can run in parallel with Phase 2 and 4.
- Inside a story: tests first (they fail), then implementation. T014 before T015 and T016; T018 after T014 to T016.
- Phase 6 after all stories; T029, T030 and T032 in parallel.

## Parallel opportunities

- T005, T010 to T013, T020 and T021 are separate test files.
- US1 (T006 to T009) and US3 (T022 to T024) touch different modules from US2's backdrop work, except src/main.ts and src/debug/api.ts (T008, T009, T018, T024): sequence those edits.

## Reduce effects choice

Only T013 and T017 depend on "no flakes with Reduce effects". If the owner chooses otherwise, change `REDUCED_FLAKE_SHARE` (T017) and T013's expected count; nothing else moves.
