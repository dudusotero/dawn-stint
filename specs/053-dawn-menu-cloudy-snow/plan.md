# Implementation Plan: The menu stays at dawn, and the sky closes before the snow

**Branch**: `053-dawn-menu-cloudy-snow-s1` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only; nothing in `src/core/` changes and no `RaceState` field is added. (1) The menu's sky reads a held tick: a pure `skyTick(tick, hold)` (`src/render/menu-sky.ts`) caps the title drive's tick at 720 (12 s) for the sky alone, set by `openTitle` and cleared when a race's weather is set; the car keeps driving. (2) A pure `src/render/closed-sky.ts` turns spec 009's day stretches into the closed share (0 until max(8 s, W − 12 s), even ramps, 1 from W to C, open at C + 12 s) and applies it to `skyAt`'s state: the sky toned by the square of the share toward the hour's closed tone, both lights and the level × (1 − 0.25 × share), the shadows by a curve that keeps spec 004 FR-006's rate. (3) A pure `src/render/cloud-front.ts` builds three cloud strips once (round tops: the maximum of a row of circles), places them by the share and phase (fast rise, rest, then up and away), drifts them left only, and tells how much of the sun's disc the far layer covers; `backdrop.ts` draws them as three meshes of the outlines' material kind, the sun's disc between the far and middle layers, paling with that cover. (4) Under the closed sky the ridge's snow whitens toward the hour's grey and the nearer layers are lighter, so the horizon keeps its 0.05 luminance gap against what is actually drawn above it. (5) Reduce effects draws no flake and no drift (`REDUCED_FLAKE_SHARE` 0 in `weather-look.ts`, one constant). (6) The car screen gains its line under the name.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset file.

**Storage**: none changed.

**Testing**: Vitest. New `tests/render/menu-sky.test.ts` (SC-001 with `skyAt`), `tests/render/closed-sky.test.ts` (SC-002 in closed form per day then every tick; SC-003's tones, light, shadows, rates, the composited horizon gap), `tests/render/cloud-front.test.ts` (SC-003's front: cover at rest at the twelve sizes, no strip end on screen, per-frame movement, first tops above the ridge and outlines by a quarter of the close, drift never to the right, sun cover, meshes shown), `tests/render/weather-look.test.ts` (`flakesDrawn`: Reduce effects draws 0); updated `tests/ui/menu-layout.test.ts` (SC-004), `tests/ui/text.test.ts`, and the doc comment of `tests/render/place-budget.test.ts`.

**Target Platform**: browsers on desktop and phones.

**Project Type**: static web game.

**Performance Goals**: three more draw calls only while the front shows, all in the backdrop's pass; per draw a handful of arithmetic and writes to positions, colours and opacity; nothing created or compiled in a race (geometries built at load, drawn on the first frame).

**Constraints**: `src/core/` untouched (no determinism risk); the share reads the race's tick only; spec 004 FR-006 for the lights, level, shadows and cloud tones, with the carve-out of D4; constitution VIII (the horizon line visible and in place, the mountains in front of the clouds).

**Scale/Scope**: about 640 changed lines outside tests, docs and generated files: `menu-sky.ts` ~20, `closed-sky.ts` ~130, `cloud-front.ts` ~170, `backdrop.ts` ~90, `stage.ts` ~45, `weather-look.ts` and `snowfall.ts` ~15, `main.ts` ~35, `debug/api.ts` and the snapshot ~70, `menu-layout.ts` ~35, `menu-dom.ts` ~25, `text.ts` ~6, `style.css` ~10. One slice (see Slicing).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Menu time | `skyTick(tick, hold)` = `min(tick, hold)` (`MENU_HOLD_TICKS` 720) for every sky read of the stage (draw, `sky()`, `skyDiscsAt`), `stage.setSkyHold(MENU_HOLD_TICKS)` in `openTitle` before the drive is set, `setSkyHold(null)` next to each `stage.setWeather(plan)` of a race (`main.ts` 1185, 3048, 4762 on `1633ace`). `daySnapshot` and `setTimeOfDay` use the held tick too (research R1) | FR-001, FR-002. The drive's tick keeps running for the car. Rejected: a hold in the core's title drive (presentation only), a hold tied to `setFrame` (the handover) |
| D2. Closed share | `closed-sky.ts`: `skyMoments`, `shareAt`, `closedShare(plan, tick)`, `frontPhase`, `closeSeconds`; the race's tick only, 0 with no weather (research R2) | FR-003. In `src/render/` because no rule may read it, beside `weather-look.ts` |
| D3. Closed tone and light | `CLOSED_TONES` (the spec's table plus a light colour per row), `closeSky(sky, seconds, share)`: sky colours by `share²`; key and sky strengths and the level × `1 − LIGHT_DIM × share` (0.25, so 0.75 at share 1); key colour toward the closed light by `0.5 × share`; shadows × `1 − 0.7 (1 − (1 − share)^1.5)` (0.3 at share 1). The stage draws `closeSky(skyAt(seconds), seconds, share)`, so the shore's sea, the vehicles' and the landscape's shading and the night's darkening all read the closed values (research R3) | FR-004, FR-005. Both lights dim because the key is only 1 to 6 % of the level at 8 to 13 s (review). A linear shadow factor reaches 0.117/s on a short close and is rejected |
| D4. Spec 004 FR-006 carve-out | Stated on purpose: FR-006's 0.1 per channel per second no longer bounds (a) the sky's gradient behind the front, which follows `share²` and so changes up to about 0.127 per channel per second on a 5 s close, and (b) the sun's disc, which pales as the far layer passes it (about 0.6 to 1.1 of its strength per second). It still bounds, and the tests check, the key and sky lights, the level, the shadows and the clouds' tones; the front's own movement is bounded by 0.01 of the sky's band per 1/60 s (FR-005). The spec's Replaces list carries the same sentence | Review of PR #234, post-merge note 3. Testing the gradient against 0.1/s would contradict the owner's "blue until the clouds cover it" |
| D5. Horizon gap against what is drawn | The test composites, over the sky toned by `share²`, each layer whose body covers the ridge's highest point at that share (far to near, at their opacities, sRGB), and compares WCAG luminance with the ridge colour (mountains and every outline). Tuning (research R4), as built: under the closed sky the ridge's snow target is 0.92 × the near layer's colour of the hour, `mix(SNOW_RIDGE, CLOSED_RIDGE_SHARE × mix(closedTop, closedHorizon, RIDGE_LAYER_TONE), share)` (`CLOSED_RIDGE_SHARE` 0.92, `RIDGE_LAYER_TONE` 0.38), and the layers keep the spec's tones 0.92, 0.62 and 0.38. An earlier tuning (target 0.7 × closedTop, tones 0.72 and 0.55, smallest gap 0.059 over the shares 0.5 and 1 and covers 0, 0.5 and 1 sampled independently) was replaced: the build's test measures the gap on the states the race draws: the closed share and the far cover of the same tick, walking the earliest, a middle and the latest snow stretch of seeds 1 to 1 000, every layer stack composited; smallest gap 0.158 (0.161 in full snow) (the starting values gave 0.000 near 24.5 s) | SC-003 as fixed by the review (b). Rejected: weaker whitening alone (0.054 with barely white mountains), a run-time clamp, darker clouds |
| D6. Round tops (lesson 1) | Each layer's outline is the maximum of a row of circles (seeded, radius 0.7 to 1.8 × the layer's, centres dropped up to 0.9 radius), sampled every radius/4, a low-poly band down to a gently waving underside `TALL` 1.9 below (research R6) | An outline drawn like a mountain range reads as an upside-down mountain over the real ones (prototype `dd25c53`, owner's photos) |
| D7. Drift left only (lesson 2) | `offset = −drift × seconds since the close's start` (far 0.010, middle 0.018, near 0.028 band heights per second), 0 with Reduce effects; each strip starts 0.5 band left of the screen and is long enough for the widest screen plus the most drift a front can show (59 s), tested at the twelve sizes (research R7) | With drift to the right the strip's end showed on wide, short screens (800 × 280); a strip may overhang only on the side it drifts away from. Counting from the close's start avoids the prototype's daily jump (`tick % 10800`) |
| D8. The sun pales when the far layer reaches it (lesson 3) | `sunCover` reads the far layer's outline (and, while opening, its underside) over the disc's span on screen; disc opacity `1 − 0.6 × sunCover` (`SUN_COVERED` 0.4); render order sky, stars, moon, far, sun, middle, near, outlines (research R8) | FR-004: "not with the share". With the share, the sun disappeared before the cloud arrived (prototype) |
| D9. Place of the front | Band units (0 horizon line, 1 top of the screen). Closing: `startTop + (rest − startTop) × (1 − (1 − u)^1.6)` (`RISE_POWER` 1.6), `u = min(1, share/done)`, `startTop = LOW − peak` with `LOW` −0.05, so each layer starts with its highest top just under the horizon line and nothing pops above it on the first frame (deviation from the first plan, which started the mean at `LOW` with a power of 2: the far layer then moved 0.011 band per 1/60 s on a 5 s close, over FR-005's 0.01); closed: `rest`; opening: `rest + (GONE − rest) × u²`, `u = min(1, (1 − share)/done)`, `GONE` 1 + 1.9 + 0.2; hidden at phase `none`. Starting values: rest 1.35, 0.72, 0.40; radius 0.30, 0.24, 0.18; opacity 1, 0.62, 0.50; `done` 1, 0.95, 0.90. Strips `STRIP_LENGTH` 30 band heights long (24 covered windows up to 3.8 times as wide as high, 30 up to 4.8). Far layer on the 5 s close moves at most 0.0088 band per 1/60 s; at a quarter of the close its highest top is at 0.56 band, above the ridge (0.286) and the city's antennas (0.394) (research R7) | FR-004, FR-005, SC-003 (outlines included, review d). Smoothstep (the prototype's) leaves the tops at 0.17 band at a quarter of the close and is rejected |
| D10. Drawing and cost | Three meshes in `backdrop.ts`, each its own `backdropMaterial({ vertexColors: true })` (one program shared with the outlines), built at load and drawn on the first frame (`visible = shown \|\| !primed`), hidden outside the front: +3 draw calls only while the front shows; spec 042's place budget is measured with the front hidden (its test's comment says so) and the front's 3 are checked by `frontMeshesShown` and Web QA's `renderer.drawCalls` (research R9) | FR-006, SC-006, review d. No new texture, light or program |
| D11. Reduce effects | `REDUCED_FLAKE_SHARE` 0 and `flakesDrawn(share, reduced)` in the pure `weather-look.ts`, read by `snowfall.ts` (was half): no flake drawn; the front's drift 0; every other value identical with it on or off. The choice sits in that one constant and the two assertions that read it, so the owner's answer (being asked) changes one line and one test (research R5) | FR-006, spec Assumptions. Task T013 |
| D12. Car screen line | `menuLayout('car')` gains `note` and `notePx` (the name row moves up by the line plus a gap; px from the column's width, 12 px to the name's size); `menu-dom.ts` draws one `nowrap` element under the name, measured once per layout and language and stepped down to 12 px only if it overflows; `aria-describedby` from the name; `text.carNote` in both languages (research R10) | FR-007, SC-004. Back sits 12 px under the name row at 640 × 280 and 800 × 280 on `main` (review), so the rows move |
| D13. Debug | Names fixed in [contracts/debug-api.md](./contracts/debug-api.md): `day.menuSeconds`, `sky.closed`, `sky.sun.strength` and `covered`, `sky.front` (`phase`, `shown`, `drift`, `layers` with `top`, `offset`, `opacity`, `color`, `firstTop`, `ridgeTop`), `race.weather.sky` (the share and the four moments in seconds and ticks), `menu.note` | FR-008, review d (front and disc fields) |
| D14. Documentation | The build PR updates `docs/game-design.md` User Story 1 (the menu at dawn), User Story 3's scenario 8 (Reduce effects: the same three cloud layers with no drift; "fewer stars", no cast shadows), User Story 6's scenario 4 (no flakes with Reduce effects), FR-008 (the car screen's line) and FR-044 (the sky closes before the snow and opens after it), the README and `CLAUDE.md` (architecture, debug, addresses from the quickstart: seeds 7, 1 and 36) | FR-008 and the review's point a |

## Review notes on the spec, settled

- Review of PR #234, post-merge note 1 (and point a of the task): `docs/game-design.md:92` (User Story 3, scenario 8) says "fewer stars and clouds" with Reduce effects, but FR-006 draws the same three layers with no drift (the owner's decision). This plan PR adds that line to FR-008's doc duties and to the Replaces list (the reviewer's patch `fix-c0070f6`, applied as written), and the build updates it with User Story 1, FR-008 and FR-044 (D14, task T032).
- Note 2 (point b): SC-003's gap is measured against the colour drawn above the ridge with the layers composited (the reviewer's wording, applied to SC-003), and the tones are tuned until it holds (D5).
- Note 3 (point c): the carve-out of spec 004 FR-006 is D4; the spec's Replaces entry on spec 004 now says it (reviewer's patch).
- Note 4: SC-003's first tops now name every place's outline, the city's antennas included (spec edit; D9 shows it holds).
- Note 5: FR-008 now names the front and the disc's strength in the snapshot (spec edit; D13).
- Note 6: FR-006 now says spec 042's budget is measured with the front hidden and that "no end of a strip" means the left and right ends, the lower edge showing as the front leaves (spec edit; D10).
- Note 7: the prototype is outside the repository; the spec's Assumptions say so and this plan records its three lessons (D6 to D8) without its code. It had no tests, no Reduce effects, a linear shadow factor (too fast on a 5 s close) and no draw-call count; all four are covered here (D3, D10, D11).
- Earlier inline notes: the SC-002 test runtime (closed form per day, research R2); `setTimeOfDay` and the `day` block on the menu (D1); both lights dimming (D3); the disc's strength measured as its opacity (D8); the car screen's rows moving (D12); the Replaces list's missing spec 009 lines, spec 004 FR-008's "the day passing on" and design line 142 (added to the spec's Replaces list in this PR).

## Constitution Check

| Principle | Check |
|---|---|
| I. Simplicity | Three pure modules and three meshes; no dependency, no asset, no setting, no new screen. Pass |
| II. Original content | The front, the tones and the text are the game's own; no copied material; the prototype is not copied. Pass |
| III. Deterministic core | `src/core/` untouched; the share is a pure function of the seed and the race tick read only by the presentation; every core fixture and replay test passes unchanged (SC-002). Pass |
| IV. Spec-driven | Issue #214 (factory) through spec 053; the design's User Story 1, User Story 3 scenario 8, FR-008 and FR-044 change in the build PR with the owner's decisions recorded in the spec (D14). Pass |
| V. Proof of done | Unit tests per SC; Web QA at desktop and phone sizes (SC-005, SC-006), label `ui`. Pass |
| VI. Proportionate rigor | 8 FRs and 6 SCs; one test per acceptance scenario, no statistical runs. Pass |
| VII. Desktop and touch | No new control; the car line at the eleven sizes; work per frame bounded (3 meshes, no allocation); Reduce effects changes no rule. Pass |
| VIII. Living horizon | The horizon line stays in place and visible: the mountains and outlines are drawn in front of the clouds with a tested luminance gap; the day passes on under the closed sky (the light keeps the sun's direction). The menu holding at 12 s is the owner's decision for the menu only, never the race. Pass |

Re-checked after Phase 1 design: unchanged, Pass. No Complexity Tracking entry is needed.

## Slicing

One slice: about 640 changed lines outside tests, docs and generated files, well under the 1 500-line threshold. **Risk: normal** (rendering, menus and UI only; no core determinism, collisions, overtake count, fixed-tick loop, save data or online change). Labels `ui`.

## Project Structure

### Documentation (this feature)

```text
specs/053-dawn-menu-cloudy-snow/
├── spec.md
├── plan.md              # this file
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── debug-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/render/menu-sky.ts        # new: MENU_HOLD_SECONDS, MENU_HOLD_TICKS, skyTick
src/render/closed-sky.ts      # new: moments, share, phase, CLOSED_TONES, closeSky, CLOSED_RIDGE_SHARE
src/render/cloud-front.ts     # new: FRONT_LAYERS, outlines from circles, layerTop, layerOffset, coverAt, sunCover
src/render/backdrop.ts        # three cloud meshes, render order, sun opacity, ridge snow target
src/render/stage.ts           # skyHold, closeSky in the draw, front inputs, snapshot reads
src/render/weather-look.ts    # FLAKE_COUNT, REDUCED_FLAKE_SHARE 0, flakesDrawn
src/render/snowfall.ts        # draws flakesDrawn(share, reduced)
src/main.ts                   # setSkyHold in openTitle and race starts, daySnapshot, setTimeOfDay
src/debug/api.ts              # snapshot types (contract)
src/ui/menu-layout.ts         # car screen note and notePx
src/ui/menu-dom.ts            # the note element
src/ui/text.ts                # carNote
src/style.css                 # the note's style
tests/render/menu-sky.test.ts, closed-sky.test.ts, cloud-front.test.ts, weather-look.test.ts
tests/ui/menu-layout.test.ts, tests/ui/text.test.ts, tests/render/place-budget.test.ts (comment)
docs/game-design.md, README.md, CLAUDE.md
```

**Structure Decision**: the existing single project; the closed sky and the front are pure siblings of `day-sky.ts` and `weather-look.ts`, so they are tested without Three.js.

## Complexity Tracking

None.

## Analyze (`/speckit-analyze`, 2026-12-31)

- First run: no CRITICAL. One HIGH (coverage): SC-005 and SC-006 (Web QA) had no task; fixed by T033 (Web QA hands-off with the quickstart's scenarios and addresses) next to T001's baseline and T028's counts. One HIGH (inconsistency): T013 tested `snowfall.ts`, which builds Three.js objects, against the repository's rule that tests never load Three.js; fixed by moving `FLAKE_COUNT`, `REDUCED_FLAKE_SHARE` and a pure `flakesDrawn` into `weather-look.ts` (plan D11, research R5, data-model, T013, T017). MEDIUM: FR-002's "no frame of the menu later than its 12 s look" depended on no stage redraw reading the race's pose with the hold on; T008 now names the check (`loop.setDrive` already resets the drawn states to tick 0, so a held tick can never exceed 720 there). MEDIUM, left on purpose: data-model's layer tones (0.72 and 0.55) differed from the spec's starting table (0.62 and 0.38); the spec says the plan tunes them until SC-003's gap holds (D5), so the table stays the owner's assistant's starting point. (The build went back to 0.62 and 0.38 and tuned the ridge's snow target instead, D5.) LOW: FR-005's "a change of place during the close blends with no jump" has no unit test of its own: the front and the closed tone do not read the place, and the outlines' blend is spec 042's, tested there; Web QA covers it once (SC-005 b).
- Re-run: no CRITICAL or HIGH; every FR and SC has at least one task (FR-001 T005 to T009; FR-002 T007, T008, T027; FR-003 T002, T010; FR-004 T003, T004, T011, T012, T014 to T016, T026; FR-005 T011, T012, T014; FR-006 T012, T013, T015, T017, T019, T028; FR-007 T020 to T024; FR-008 T009, T018, T024, T029, T030, T032, T034; SC-001 T005; SC-002 T010, T025; SC-003 T011, T012; SC-004 T020, T021; SC-005 T033; SC-006 T001, T028, T033).
