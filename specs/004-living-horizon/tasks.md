---
description: "Task list for the living horizon, with the sun, the sky and the light through the day"
---

# Tasks: The living horizon, with the sun, the sky and the light through the day

**Input**: Design documents from `specs/004-living-horizon/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: proportionate (constitution VI): unit tests for the core day clock (SC-001) and for the pure presentation modules that carry SC-002 to SC-004's numbers (`skyAt`, `backdropLayout`, `lightGeometry`), the `?tod` flag, `isDayShare` and the loop's interpolated tick; one Web QA check per acceptance scenario (quickstart.md). Three.js is never loaded in unit tests. Nothing is built or tested for the spec's "Later" items.

**Order**: the core and the pure presentation first (Foundational), then the sky through the day with its snapshot (US1, part 1), the debug jump (US2) and the title screen's day (US3), then the scene's light and shadows (US1, part 2), then polish.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 (a race day passes on the horizon), US2 (the debug jump), US3 (the title screen lives the same day)

---

## Phase 1: Setup

Nothing to set up: no new dependency, tool or configuration (plan.md Technical Context).

---

## Phase 2: Foundational (blocking prerequisites): the day clock and the pure presentation

**Purpose**: every number of the day with its unit tests. No visible change; the game looks as on `main`.

- [x] T001 [P] Implement `src/core/day-clock.ts` per data-model.md "Day clock" (`DAY_SECONDS`, `DAY_TICKS`, `PHASE_STARTS`, `TimeOfDay.day`, `TimeOfDay.dayTick`, `TimeOfDay.share`, `TimeOfDay.seconds`, `TimeOfDay.phase`, `timeOfDay`, `offsetForShare`; research R1): integer arithmetic only, `DAY_TICKS` from `TICKS_PER_SECOND`, lint-clean under the core's rules
- [x] T002 Unit test `tests/core/day-clock.test.ts` (depends on T001), SC-001: tick 0 is `sunrise`, share 0, day 1; the phase changes exactly at ticks 1080, 5400, 7020 and 10 800 (share 0, day 2) and at the same ticks plus 10 800; two races from one seed stepped 12 000 ticks with the same command sequence give the same `timeOfDay` at every tick; with `offsetForShare(0, 0.6)` the time of day differs while the two `RaceState`s stay deep-equal tick for tick; `offsetForShare(t, s)` puts tick `t` at `round(s × DAY_TICKS)` for several `t` and `s`, and its result is an integer in `[0, DAY_TICKS)`
- [x] T003 Implement `src/render/day-sky.ts` (depends on T001) per data-model.md "SkyState" and "Colour keys" (`SkyState.sun`, `SkyState.moon`, `SkyState.stars`, `SkyState.colors`, `SkyState.light.key`, `SkyState.light.sky`, `SkyState.light.level`, `SkyState.shadows.visibility`, `SkyState.shadows.length`; research R2, R3, R5 to R9): `skyAt(seconds)`, cyclic at 180 s, every window written from `day-clock.ts`'s constants and the named constants of data-model.md's "Numbers fixed here" table, no Three.js import
- [x] T004 Unit test `tests/render/day-sky.test.ts` (depends on T003, T006), sampling every tick of two days and every second: the colour-key rule (`gap ≥ 15 × |Δ|` per channel); SC-002's pure parts (sun elevation 0 at 0 s and positive on (0, 117) s, highest at 58.5 s; moon positive on (117, 180) s and negative on (0, 117) s; stars 0 on [0, 90] s, ≥ 0.9 at 148.5 s, lower at 179 s than at 148.5 s; horizon red > blue at 9 s and 112 s, blue > red at 54 s; top darker at 148.5 s than at 54 s; horizon brighter at 179 s than at 148.5 s; mountains' r + g + b below the horizon's at every sample); SC-003's bounds between samples 1 s apart, 179 s → 1 s of the next day included (0.1 per channel and per 0..1 value including `strength`, `stars`, `visibility` and `level`; 3° per elevation; and, with `lightDirection` and `shadowTip` of T006 projected by `projectShare` at the race frame, the shadow's on-screen direction by at most 10° while visibility ≥ 0.2); SC-004's pure parts (visibility 1 whenever the sun is ≥ 5°, 0 at night; length ≥ 3 while visible at ≤ 15°, ≤ 1.5 at the highest; key colour red > blue at elevations in (0°, 15°], `|r − b| ≤ 0.15` at the highest; level 1 at 58.5 s, never below 0.25, every night value below every 18–90 s value); key light `source` is `sun` on [0, 117) and `moon` on [117, 180) and its strength is 0 at 117 s and at 0 s
- [x] T005 Change `src/render/backdrop-layout.ts` (depends on T003) per data-model.md "Backdrop layout" (`DiscPlace.x`, `DiscPlace.y`, `DiscPlace.radius`, `DiscPlace.radiusX`, `DiscPlace.visible`, `BackdropLayout.stars`, `BackdropLayout.mountains`; research R4): `backdropLayout(horizonShare, aspect, sky)`; remove `SUN_X` and `SUN_RISE`; update `tests/render/backdrop-layout.test.ts`: at 1280 × 720, 390 × 844, 844 × 390 and 320 × 568, for the race's horizon (`frameFor`) and the title's (`TITLE_CAMERA`) and at `frameBetween` steps 0.25, 0.5, 0.75, every second of a day: a visible disc never cut by the top or the sides; the sun's `x` < 0.5 at 0 s and rising while up, the moon's rising while up; on-screen moves ≤ 0.02 per second while up; a body at elevation 0 has its centre on the horizon line; the mountains meet the horizon line as before
- [x] T006 [P] Implement `src/render/light-geometry.ts` per data-model.md "Light geometry" (`lightDirection`, `SHADOW_BOX.halfSize`, `SHADOW_BOX.near`, `SHADOW_BOX.far`, `SHADOW_BOX.lightDistance`, `inShadowBox`, `shadowTip`; research R6, R7) and `tests/render/light-geometry.test.ts`: with the race frame's heading, the shadow of an upright pole projected with `projectShare` points down the screen and to the right for side −60° and −30°, to the left for +30° and +60°; the tips of the car's shadow (corners of a 1.65 m tall car at the origin) lie inside the box, and so do the top, the road crossing and the tip of the shadow of a 6 m tree 1 m beyond the barrier on the light's side whose shadow crosses the road toward the car, for elevations 5°, 15° and 40° and side angles −60°, 0° and +60° (at 40° straight ahead no tree beside the road shades it; scenery more than 8 m from the light's axis around the car casts no shadow, as on `main`; wider coverage is a later look question for the owner)
- [x] T007 [P] Add `tod` to `src/debug/flags.ts` per data-model.md "URL flags" (`UrlFlags.tod`; research R10) and `isDayShare` to `src/debug/api.ts` per data-model.md "Debug API"; extend `tests/debug/flags.test.ts` (`?debug=1&tod=0.6` → 0.6, `.97` → 0.97, `0` → 0; `tod=1`, `tod=-0.1`, `tod=abc`, `tod=` and `tod=0.6` without `debug=1` → undefined) and add `tests/debug/api.test.ts` for `isDayShare` (0 and 0.999 true; 1, −0.1, `NaN`, `Infinity`, `'0.5'` and `undefined` false)

**Checkpoint**: `pnpm lint && pnpm typecheck && pnpm test` green; the page looks and plays as on `main`.

---

## Phase 3: User Story 1, part 1 - The sky passes through the day (Priority: P1)

**Goal**: the sun rises on the left, crosses, sets on the right; the moon and the stars come out; the sky and the mountains change colour; the snapshot reports the day and the sky. The scene's light stays spec 001's sunrise light until Phase 6 (research R13).

**Independent test**: quickstart scenario 1 (its sky checks) with `pause()` and `step(60)`.

- [x] T008 [P] [US1] Add `tick` to `CarPose` in `src/loop.ts` per data-model.md "Loop" (`CarPose.tick`; research R11), interpolated like `distance`; extend `tests/loop.test.ts`: a drawn pose's `tick` lies between the previous and current state's ticks and equals the current tick after `pause()` and `step()`
- [x] T009 [P] [US1] Change `src/render/backdrop.ts` per data-model.md "Backdrop" (research R5, R9, R12): the moon disc sharing the sun's `CircleGeometry`, 160 stars as one `Points` from `createRng` with a fixed `STAR_SEED`, `update(horizonShare, aspect, sky)` writing the gradient's colour attribute (middle row the mix of top and horizon), the mountains' colour, the discs' places, scales and visibility, the star heights (only when the horizon share or aspect changed) and the star opacity, the stars hidden at visibility 0; nothing created in `update`; `dispose()` frees everything
- [x] T010 [US1] Change `src/render/stage.ts` (depends on T005, T008, T009) per data-model.md "Stage": `setDayOffset(ticks)`; in `draw`, the seconds into the day from `pose.tick` and the offset, `skyAt`, and `backdrop.update` on every draw (not only on resize); `view.sunCentre` from the moving sun; `sky()` returning the contract's `sun`, `moon`, `stars` and `colors` for the last draw (fresh objects)
- [x] T011 [US1] Wire the day in `src/main.ts` and the types in `src/debug/api.ts` (depends on T001, T010): the first screen's draw passes `tick: 0`; `dayStartOffset` (0 until T012) and `dayOffset` reset to it and passed to `stage.setDayOffset` at load (before the first screen's picture, or the race with `?race=1`), at `openTitle` and at Play; the snapshot's `day` block (`timeOfDay` of the drive's tick and `dayOffset`, `offsetShare`) and the `sky` block's `sun`, `moon`, `stars` and `colors` on every screen that draws, per contracts/debug-api.md

**Checkpoint**: quickstart scenario 1's sky checks pass (phases, bodies, stars, colours, SC-003 on those fields).

---

## Phase 4: User Story 2 - The owner and Web QA look at any moment of the day (Priority: P2)

**Goal**: `?debug=1&tod=<f>` starts every drive at a share of the day; `__dawn.setTimeOfDay(share)` jumps the drive on screen at once.

**Independent test**: quickstart scenario 3.

- [x] T012 [US2] Add `setTimeOfDay` to `src/debug/api.ts` and wire it and `?tod` in `src/main.ts` (depends on T007, T011) per contracts/debug-api.md and research R10: `dayStartOffset = offsetForShare(0, flags.tod)` when set; `DebugApi.setTimeOfDay` calls the control only when `isDayShare`; the control sets `dayOffset = offsetForShare(currentTick, share)` (tick 0 on the first screen), `stage.setDayOffset` and `stage.redraw()` at once; nothing on `no-webgl`; the race's state untouched

**Checkpoint**: quickstart scenario 3 passes for the sky's fields.

---

## Phase 5: User Story 3 - The title screen lives the same day (Priority: P3)

**Goal**: the first screen shows the sunrise, still; the title screen's day passes with its drive; Play starts the race at its own sunrise.

**Independent test**: quickstart scenario 4's first part.

- [x] T013 [US3] Play quickstart scenarios 1 (sky checks), 3 and 4 (first part) and 5 once on `pnpm build && pnpm preview` (depends on T011, T012): the first screen at share 0, the title's share ≥ 0.2 after 40 s with the horizon in [0.25, 0.40] and the sun inside the viewport, Play's race at share 0 and `sunrise`; fix what fails in `src/main.ts`, `src/render/stage.ts` or `src/render/backdrop.ts`; on the slice's PR, note for the owner that the scene's light still follows spec 001's sunrise until the next slice (research R13)

**Checkpoint**: US2 and US3 complete; US1's sky complete.

---

## Phase 6: User Story 1, part 2 - The light and the shadows of the scene follow the sun (Priority: P1)

**Goal**: the road, the car and the scenery are lit by the sun's or the moon's light and the sky's light from `skyAt`; long shadows at sunrise and dusk, short at the highest, none at night; the night stays readable.

**Independent test**: quickstart scenario 2 and scenario 4's memory part.

- [x] T014 [US1] Drive the lights in `src/render/stage.ts` from the draw's `SkyState` per data-model.md "Stage" and research R6, R8: the one `DirectionalLight`'s direction from `lightDirection` with the frame's heading and `SkyState.light.key` (`elevationDeg`, `sideDeg`), colour and intensity `strength × KEY_MAX`, its position `SHADOW_BOX.lightDistance` from the car; the `HemisphereLight`'s sky colour and intensity `strength × SKY_MAX`; remove the fixed `SUN_*` sunrise constants and `placeSun`; nothing created per draw
- [x] T015 [US1] Set the shadows in `src/render/stage.ts` (depends on T006, T014) per research R7: the shadow camera from `SHADOW_BOX` (half size 8, near 1, far 120), map 1024², `shadow.normalBias = 0.02`, `castShadow` always on and `shadow.intensity = SkyState.shadows.visibility`; scenery more than 8 m from the light's axis around the car casts no shadow, as on `main` (wider coverage is a later look question for the owner); check at `tod=0.03` and `0.64` that the car's shadow is not cut inside the viewport and that the road shows no shadow acne at grazing light (raise `normalBias` if it does)
- [x] T016 [US1] Report the light and the shadows (depends on T015): `stage.sky()` adds `light` (key `source`, `color`, `strength`; sky `color`, `strength`; `level`) and `shadows` (`visibility`, `length`, and `directionDeg` measured by projecting the car's foot and the point 1 m along the ground shadow direction from it with the stage's `share()`; not the far tip from `shadowTip`, which lies behind the camera in the first ticks after sunrise); the types in `src/debug/api.ts` and the block in `src/main.ts` per contracts/debug-api.md
- [x] T017 [US1] Tune the starting colours and strengths of `src/render/day-sky.ts` by eye from screenshots at `tod` 0.03, 0.3, 0.6, 0.8 and 0.97 at 1280 × 720 and 390 × 844 (depends on T016): warm sunrise, blue noon, orange then purple dusk, dark blue readable night, pre-dawn glow; keep `tests/render/day-sky.test.ts` green after every change and update data-model.md's starting keys to the values kept

**Checkpoint**: quickstart scenarios 1 to 5 pass.

---

## Phase 7: Polish and cross-cutting

- [x] T018 [P] Update `README.md` (what the game does now: the day passes from sunrise to sunrise; roadmap slice 3 to Done) and `CLAUDE.md` (Architecture: `src/core/day-clock.ts`, `src/render/day-sky.ts`, `light-geometry.ts`, the backdrop's moon and stars; Debug: `?tod=`, `setTimeOfDay`, the `day` and `sky` blocks); add one note line to `specs/001-base-scene/quickstart.md` that its fixed sunrise sun check is replaced by spec 004 FR-002
- [x] T019 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, then quickstart.md scenarios 1 to 5 once each on `pnpm preview` (depends on T017, T018); attach SC-005's 12 screenshots for the owner, pointing at the `tod=0.03` and no-`debug` ones for the sunrise moved to the left (plan.md, "Answers to the review notes"); fix what fails

---

## Dependencies and execution order

### Phase dependencies

- Foundational (T001–T007): T001, T006, T007 start at once; T002 and T003 after T001; T004 after T003 and T006; T005 after T003.
- US1 part 1 (T008–T011): needs Foundational. T008 and T009 in parallel; T010 after T005, T008, T009; T011 after T010.
- US2 (T012): after T007 and T011.
- US3 (T013): after T011 and T012.
- US1 part 2 (T014–T017): after T013 (the same `stage.ts`); T014 → T015 → T016 → T017.
- Polish (T018–T019): T018 any time in slice 3; T019 last.

### Within each story

- US1 part 1: T008, T009 in parallel → T010 → T011.
- US1 part 2: T014 → T015 → T016 → T017 (one file, sequential).

## Parallel example: Foundational

```text
T001 day-clock | T006 light-geometry | T007 flags + isDayShare
then T002 day-clock test | T003 day-sky
then T004 day-sky test | T005 backdrop-layout
```

## Parallel example: US1 part 1

```text
T008 loop tick | T009 backdrop
then T010 stage → T011 main and snapshot → T012 jump → T013 Web QA
```

## Implementation strategy

### MVP first

Slices 1 and 2 are the MVP the owner can look at: the sky, the sun, the moon and the stars pass through the day on the race and the title screen, and `?tod` reaches any moment at once. Slice 3 brings the scene's light and shadows in line with the sky.

### Incremental delivery: proposed slices (one PR each)

| Slice | Name | Tasks | Count | Risk tier | `ui` label | Prerequisites | Parallel workers inside the slice |
|---|---|---|---|---|---|---|---|
| 1/3 | The day clock and the pure presentation: core time of day, `skyAt`, backdrop layout, light geometry, `?tod` flag, `isDayShare` (with the plan documents) | T001–T007 | 7 | high (core day clock, determinism) | no (nothing a player sees changes) | spec merged (#34) | group A at once: T001, T006, T007; then T002 and T003; then T004 and T005 |
| 2/3 | The sky through the day, with the debug jump and the title screen's day: moving sun, moon, stars, sky and mountain colours; interpolated tick in the loop; `day` and `sky` snapshot blocks; `?tod` and `setTimeOfDay` | T008–T013 | 6 | high (game loop, stage) | yes (the sky a player sees changes) | slice 1 | group A at once: T008, T009; then T010 → T011 → T012 → T013 |
| 3/3 | The light and the shadows of the scene: key light sun/moon with the colour blend, sky light, shadow camera and fade, light and shadow snapshot, tuning, docs, full Web QA | T014–T019 | 6 | high (lights and shadows: shader programs, the stage) | yes (the scene's light and shadows change) | slice 2 | T018 in parallel with T014–T017; T014 → T015 → T016 → T017 → T019 |

Each slice leaves the game playable: after slice 1 it looks as on `main`; after slice 2 the sky passes through the day while the scene keeps spec 001's sunrise light (noted on the PR: slice 2 claims US1 scenarios 1 and 2, US2 and US3; US1 scenarios 3 to 5, FR-005 and SC-004 are slice 3's); after slice 3 the whole scene follows the day. The plan documents (`plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `tasks.md`) ship in slice 1's PR.

## Notes

- The numbers in data-model.md are starting values to tune by eye within the spec's bounds, which `tests/render/day-sky.test.ts` and `tests/render/backdrop-layout.test.ts` guard; if a criterion turns out unreachable with the chosen shape (for example the light floor against SC-004's night-below-day rule), stop and report to the Coordinator.
- Not built (spec "Later"): moon phases, clouds, moonlight shadows, the Reduce effects option, the day's progress bar, a jump by phase name, frame-rate gates and a WebKit run.
