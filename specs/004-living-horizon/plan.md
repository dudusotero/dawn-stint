# Implementation Plan: The living horizon, with the sun, the sky and the light through the day

**Branch**: `004-living-horizon` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-living-horizon/spec.md` (issue #3, roadmap slice 3), the Code Reviewer's non-blocking notes on PR #34 (spec lines 89, 92, 95 and 110).

## Summary

The core gains a day clock: `timeOfDay(raceTick, offsetTicks)` in `src/core/day-clock.ts`, integer ticks modulo 10 800 with the phase starts of design section 8, the debug offset held outside the race state. Everything drawn of the day is one pure presentation function, `skyAt(seconds)` in `src/render/day-sky.ts`: the sun's path (`40° × sin²`, rising on the left, setting on the right at 117 s), the moon's over the night, the stars' fades, a cyclic key table of sky, mountain and light colours, the one key light that is the sun by day and the moon by night with its colour blended while its strength is near zero, the light level with its night floor, and the shadows' visibility and length. The backdrop of spec 001 draws the moving sun, a moon and 160 stars, and recolours its gradient and mountains each draw; the stage drives its one shadow-casting light and its hemisphere light from the same state, with the shadow camera's depth range widened for long low-sun shadows. The loop interpolates the tick for the sky like the car's pose; the title screen and Play need nothing new, since each drive's day follows its own tick. With `?debug=1`, `?tod=<f>` starts every drive at a share of the day and `__dawn.setTimeOfDay(share)` jumps the drive on screen; the snapshot gains `day` and `sky` blocks. Details in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already a dependency; `LightShadow.intensity` is used for the shadow fade); no new dependency

**Storage**: N/A (no saved data changes)

**Testing**: Vitest for pure modules: `src/core/day-clock.ts` (SC-001), `src/render/day-sky.ts` (SC-002 to SC-004 over every second and tick of two days, the colour-key rule, the light floor), `src/render/backdrop-layout.ts` (discs inside the viewport, on-screen motion bounds), `src/render/light-geometry.ts` (shadow side and shadow box coverage), `src/debug/flags.ts` (`?tod`), `isDayShare`, `src/loop.ts` (interpolated tick). Three.js is never loaded in tests. Web QA with Playwright on the production build ([quickstart.md](./quickstart.md)).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS; WebGL2

**Project Type**: static browser game (Vite)

**Performance Goals**: one scene render and one shadow pass per frame as today, plus two backdrop draw calls (moon, stars); no shader recompile during a day; 60 frames per second on a computer, 30 on a mid-range phone (design SC-005)

**Constraints**: deterministic core (integer ticks, no clock, no `Math.sin` and the like in `src/core`; the sky's trigonometry lives in `src/render`, which is presentation); no GPU resource created after load; FR-006's per-second bounds on every drawn value; the horizon in spec 001's band (race) and spec 003's (title) at every time of day; no player-facing string

**Scale/Scope**: one core module, three pure render modules, changes to the backdrop, stage, loop, flags, debug API and main; 160 stars; one key table of 8 keys

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new dependency, screen or option; the day reuses spec 001's backdrop and lights; the title screen and Play need no new code (research R13); the debug jump is two entry points behind `?debug=1` | PASS |
| II. Original content | The sky's palette, the sun and moon discs and the stars are the project's own, made by code (FR-003); no asset added, `CREDITS.md` unchanged | PASS |
| III. Deterministic core | The day clock is a pure function of the race's tick and a debug offset (zero outside debug mode), integer arithmetic only, in `src/core` with unit tests (SC-001); the offset is not in `RaceState`, so races with and without it are deep-equal; nothing in the core reads it in this slice; the sky, light and shadows are presentation in `src/render` computed from the time of day; `?debug=1` gains a read-only view of the day and the sky and a jump that moves only the day clock | PASS |
| IV. Spec-driven | Issue #3 labeled `factory`; spec merged in #34; this plan answers the review notes as decisions (below) | PASS |
| V. Proof of Done | Unit tests for every pure module and one Web QA check per acceptance scenario (quickstart); slices 2 and 3 carry `ui` | PASS |
| VI. Proportionate rigor | The numeric criteria are proven once in unit tests; Web QA plays each scenario once; nothing is built for the spec's Later items (moon phases, Reduce effects, moonlight shadows, frame-rate gates) | PASS |
| VII. Desktop and touch | No input changes; the sky's layout is checked at 1280 × 720, 390 × 844, 844 × 390 and 320 × 568; work per frame bounded and constant over a day (research R12) | PASS |
| VIII. Living horizon | The day passes on the horizon without cuts (FR-006 bounds unit-tested on every tick, the day's turn included); the sun rises and sets behind the mountains; the race day turns at sunrise; the horizon band and the camera's fixed orientation are unchanged; nothing covers the horizon | PASS |

Post-design re-check (after research, data model, contract and quickstart): PASS.

## Answers to the review notes (PR #34)

- **Shadow area (spec line 92)**: checked against `stage.ts`. The shadow camera's 16 m square is perpendicular to the light, so on the ground it covers 16 m across the shadows and `16 / sin(e)` along them (184 m at 5°); the car's 18.9 m shadow at 5° (1.65 m model height) is not cut by it. What would cut long shadows is the depth range (light 40 m away, far plane 80 m). Decision: keep the 16 m square and the 1024² map (same frame cost), place the light 60 m from the car with the far plane at 120 m, add `normalBias = 0.02` for grazing light, and prove with the pure `light-geometry.ts` test that the car's and a 6 m tree's shadow tips lie in the box at 5°, 15° and 40° and at side angles −60°, 0° and +60° (research R7).
- **Key light changing owner (spec line 95)**: one directional light, the sun 0–117 s and the moon 117–180 s, whose strength is 0 at both changes; its colour is blended linearly warm to cool over 112–122 s and cool to warm over 175–185 s (175–180 s and 0–5 s of the next day), never swapped; its direction jumps only at strength 0 with the shadows off (research R6).
- **The sun's highest elevation (spec line 110)**: 40°, above the 33.7° floor (`atan(1 / 1.5)`): shadows 1.19 heights long at the highest; with the `sin²` path the sun takes 13.5 s to reach 5° and its fastest climb is 1.07° per second (research R3).
- **The sunrise moves to the left (spec line 89, owner look note)**: on `main` the sunrise sun is right of the middle (`SUN_X = 0.62`) with light from the camera's right; this feature puts it at x = 0.2 with the light from the left, as the spec's left-to-right crossing requires. It is a decided change, not a regression. SC-005's screenshots that show it: `tod=0.03` at 1280 × 720 and 390 × 844 and the race without `debug=1` (low sun left of the middle); the title screen at `tod=0.6` shows the sun low on the right for comparison (research R4, quickstart scenario 3).

## Lessons from earlier features, applied

- The core stays deterministic and lint-clean: integer ticks, no Three.js, no clock, no `Math.sin` (research R1); the sky's `sin²` and `cos` are in `src/render`.
- Every constant that defines a range or window lists its consumers: the day's constants (research R1), the sky's places and radii (research R4) and the sky's numbers (data-model.md, "Numbers fixed here").
- Memory per frame is bounded: the moon shares the sun's geometry, the stars are one `Points` made at load, each draw writes values only, nothing toggles `castShadow` (research R12); SC-006 checks `renderer.info.memory` over 3 minutes.
- No player-facing string is added, so `src/ui/text.ts` does not change; if one were needed it would go in English and Portuguese there.
- The horizon stays on screen at every size and time (constitution VIII): the backdrop hangs from the horizon line as in spec 001, and the layout test covers four sizes and both cameras.
- The debug jump is under `?debug=1` on `window.__dawn` (`setTimeOfDay`) plus `?tod=`, so Web QA reaches each phase at once.
- The title screen lives the same day through its own drive's tick (research R13).

## Design

### Core (`src/core/`)

- `day-clock.ts` (new): `DAY_SECONDS`, `DAY_TICKS`, `PHASE_STARTS`, `TimeOfDay`, `timeOfDay`, `offsetForShare` (data-model.md).

### Presentation, pure (`src/render/`, no Three.js)

- `day-sky.ts` (new): `SkyState`, `skyAt(seconds)`, the colour keys and the numbers of data-model.md.
- `backdrop-layout.ts` (changed): `backdropLayout(horizonShare, aspect, sky)` with the sun, the moon and the star band.
- `light-geometry.ts` (new): `lightDirection`, `SHADOW_BOX`, `inShadowBox`, `shadowTip`.

### Adapters

- `src/render/backdrop.ts` (changed): moon disc, stars, gradient and mountain colours per draw.
- `src/render/stage.ts` (changed): `setDayOffset`, the day in `draw`, the key and sky lights, the shadow camera values, `sky()` for the snapshot (the shadow's on-screen direction measured with the stage's projection of the car's shadow tip).
- `src/loop.ts` (changed): `CarPose.tick` interpolated.
- `src/debug/flags.ts` (changed): `tod`. `src/debug/api.ts` (changed): `isDayShare`, `setTimeOfDay`, `day` and `sky` types.
- `src/main.ts` (changed): `dayStartOffset` and `dayOffset` reset with every drive, the first screen's `tick: 0`, the `day` and `sky` blocks, `setTimeOfDay` wiring.

### Numbers fixed by this plan

Sun highest elevation 40° at 58.5 s (`sin²` path), moon highest 35°, side angle ±60°; on screen x from 0.2 to 0.8, highest at 0.05 of the height, sun radius 0.035 and moon radius 0.028 of the height. Shadows: full from 13 s (the sun at 4.7°, before it reaches 5° at 13.5 s) to 104 s, linear ramps, 16 m light-space square, 1024² map, light 60 m from the car, far plane 120 m, normal bias 0.02. Key light: sun strength ramps over 0–24.5 s and 92.5–117 s, moon at 0.3 over 117–132 s and 165–180 s; colour blends linear over 112–122 s and 175–185 s. Stars: 160, fade in 117–132 s, out 165–178 s. Light level floor 0.25 with the night sky light at 0.85 of its daylight strength (starting value). The colours are the starting keys of data-model.md, to tune by eye inside the unit tests' bounds.

## Project Structure

### Documentation (this feature)

```text
specs/004-living-horizon/
├── spec.md
├── plan.md              # this file
├── research.md          # decisions and the review notes
├── data-model.md        # day clock, sky state, layout, light geometry, adapters
├── quickstart.md        # local checks and Web QA scenarios
├── contracts/
│   └── debug-api.md     # window.__dawn: day and sky blocks, setTimeOfDay, ?tod
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── main.ts                    # day offsets per drive, day and sky blocks, setTimeOfDay (modified)
├── loop.ts                    # interpolated tick in the pose (modified)
├── core/
│   └── day-clock.ts           # the time of day (new)
├── render/
│   ├── day-sky.ts             # sky, light and shadows as a function of the time of day (new)
│   ├── light-geometry.ts      # light direction and shadow box (new)
│   ├── backdrop-layout.ts     # moving sun, moon, star band (modified)
│   ├── backdrop.ts            # moon, stars, colours per draw (modified)
│   └── stage.ts               # lights, shadows and the sky snapshot (modified)
└── debug/
    ├── flags.ts               # ?tod (modified)
    └── api.ts                 # setTimeOfDay, day and sky (modified)

tests/
├── core/day-clock.test.ts     # new (SC-001)
├── render/day-sky.test.ts     # new (SC-002 to SC-004, key rule, floor)
├── render/light-geometry.test.ts  # new (shadow side, box coverage)
├── render/backdrop-layout.test.ts # discs inside the viewport, motion bounds (modified)
├── debug/flags.test.ts        # tod (modified)
├── debug/api.test.ts          # isDayShare (new)
└── loop.test.ts               # interpolated tick (modified)
```

**Structure Decision**: the single-project layout of `CLAUDE.md`. The day clock is core (the rules of later slices will read it); the sky, light and shadows are presentation in `src/render`, split into pure modules that Vitest can test and the Three.js adapters that draw them.

## Complexity Tracking

No deviation from the constitution.
