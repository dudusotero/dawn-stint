# Implementation Plan: Light and dark bands on the ground, the shoulders and the barrier, so the speed shows

**Branch**: `dudusotero/feat-055-speed-bands` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only. The ground, both shoulders and the barrier's rails get soft light and dark bands across the world's z, shifted by the car drawn's distance, so they lie still on the ground and come toward the car at its speed. The build starts from the owner's assistant's tested commit (made on v0.39.0, cherry-picked onto `main` at `a281600` without conflict): the pure numbers and formula in `src/render/speed-bands.ts`, a `bands` option of `applyBend` that multiplies the diffuse colour after the snow's mix and before the lights, one shared shift uniform and one shared strength uniform (0 with Reduce effects) written per draw by the stage. This plan adds what the spec asks that the commit lacks: the posts keep their plain colour (their own material), the `bands` debug block, the tests of every acceptance scenario and of the review notes, and the docs.

No rule, race state, save data, network message, achievement or player-facing string changes; `src/core/` is untouched.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency.

**Storage**: unchanged.

**Testing**: Vitest. `tests/render/speed-bands.test.ts` (the owner's commit: the numbers and the formula), `tests/render/speed-bands-scenarios.test.ts` (one test per acceptance scenario: SC-001 (a) to (e) on real roads, the flash steps of SC-002 computed from the palette and the light, which surfaces carry bands, the debug view), `tests/render/bend.test.ts` (the shader patch, one program for the shoulders and rails, the ground's key, Reduce effects a uniform only). The rails' block share is measured on screenshots (D9), not in a unit test. Web QA covers SC-002's screenshots, SC-003 to SC-005.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game; the relay is untouched.

**Performance Goals**: no texture, mesh or draw call added; at most one more shader program, compiled at load; per frame two numbers written to shared uniforms, no allocation (FR-008).

**Constraints**: the owner's numbers stay as named constants (16 m, 6 m, 8 m; 12 %, 12 %, 22 %; a quarter in snow; fade 0.12 to 0.35 of a period per pixel; edge 0.7 px). The shader's formula and `bandFactor` stay the same formula (one comment in each says so).

**Scale/Scope**: about 150 changed lines outside tests and docs. One slice, `Risk: normal`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The formula | Kept from the owner's commit: `u = (z + shift) / period`, `shift = distance mod 48`, light where `abs(fract(u) − 0.5) > 0.25` smoothed by `EDGE` × `fwidth(u)`, faded by `1 − smoothstep(0.12, 0.35, fwidth(u))`, factor `1 + share × amount × mix(1, inSnow, cover) × fade × (±1)`, inside the snow block after its mix. | Owner-approved look (prototype videos). `z` is the flat world's z of the fragment (`vWeatherXZ.y`, before the bend), the origin the centre line at the car's distance, so a point at road distance S has `z ≈ (S − d)·cos θ` and `u` drifts by `Δd·(1 − cos θ)`: 0 at 0°, at most 72 × (1 − cos 7°) ≈ 0.54 m over a point's life from 52 m ahead to 20 m behind, within FR-002's 0.9 m. Rejected: anchoring on the centre line's absolute z (exact at every heading, as the review suggested), because the core gives no absolute z and the stage would have to integrate one per frame, which is new state for a bound already met. |
| D2. The snow's share | `mix(1, inSnow, snowCover)` with spec 018's cover at the fragment (the shader's `snowCover`, look-ahead included), `inSnow` 0.25 on the ground and shoulders, 1 on the rails. | FR-005 and the review's first fix: the cover, not the whiteness (which stops at 0.9 and 0.85). |
| D3. The posts | The posts get their own `MeshLambertMaterial` (`BARRIER_COLOUR`, `BARRIER_SNOW`, no bands); the rails keep `darkenedMaterial` and `steelMaterial` with `RAIL_BANDS`. | FR-001 "the posts keep their colours" and the review's open point: on `main` the posts share `darkenedMaterial` with the rails. The posts are their own mesh, so no draw call is added; their program is the one the asphalt already uses (same key: Lambert, snow uniforms, `fog-mix`), so no program is added. |
| D4. Programs | New key `…|bands` shared by the shoulders and both rail materials (only their own uniforms differ); the ground's `…|place` becomes `…|place|bands`, which replaces the old one (no other material had `|place`). Net: at most `main`'s + 1. | FR-008, SC-003. The menu's first screen and title drive use the same materials, so everything is compiled at load (the stage's first draw compiles every material in view). |
| D5. Reduce effects | `uBandShare` = 0 with Reduce effects, 1 otherwise, written each draw; no define, so switching compiles nothing and takes effect on the next frame. | FR-007. |
| D6. Everywhere | The stage writes `bandShift(pose.distance)` each draw from the pose it draws: the race, the title drive, the watched player's `at()` pose, the arrest scene's frozen-race pose (the car rolls on in the scene pose's distance), the first screen's still pose. Nothing else is needed. | FR-007. A jump of distance (Play, back to the menu, another watched player) moves the bands to another place, which the spec allows. |
| D7. Debug block | `snapshot().bands` on every screen that draws the scene: `on`, `wrap` 48, `shift`, `snowShare` (1 − 0.75 × the cover at the car), and `ground`, `shoulders`, `rails` with `period`, `amount`, `inSnow`; plus `fade` (`from`, `to` in share of a period per pixel, and `fromPx`, `toPx` pixels per period). See [contracts/debug-api.md](./contracts/debug-api.md). | FR-008. |
| D8. Flash test | A pure test computes the WCAG relative luminance step between a light and a dark band for the ground of each place and the shoulder: from the palette's sRGB swatch, × the bands' factors, × the light level `skyAt(seconds)` gives at the brightest hours (tod 0.25 and 0.30 to 0.35, review note 1), and on snow at covers 0, 0.36 (mid-ramp, review note 2) and 1 with the snow tints' mix. Every step < 0.1. Night with the beam: the beam's at most 1.04 at the car keeps the ground's step below midday's (review note 5, Y 0.07 to 0.09). The screenshot numbers are Web QA's (SC-002). | FR-004. The pure test cannot see the exact Lambert shading, so it adds a margin (it takes the light level times the direct and sky light at their strongest); the screenshots stay the measure. |
| D9. Rails' block share | Web QA measures it at 1280 × 720 and 390 × 664 under the race camera and the title camera (review note 3: 3.58 % and 6.3 % worst blocks), all < 25 %; the PR reports it. | FR-004, SC-002. The rails' geometry is unchanged from `main`. |
| D10. Fade reading | SC-001(e) is read as "strength below 2 % under 3 pixels per period (0 at 2.86, `FADE_TO`), at least 99 % above 8 pixels (full at 8.33, `FADE_FROM`)" (review note 4). | The owner's tested thresholds 0.12 and 0.35 stay; the spec's 3 and 8 are their rounded pixel values. |
| D11. Officer address | The officer's address is `?debug=1&day=2&seed=162`, ticks 16 400 to 16 520 with no key held (on screen from about 55 m ahead, passed at about 16 515; the line at 16 566), not the issue's 15 895 (the officer is then 294 m ahead). Used in the quickstart and `CLAUDE.md`. | Spec review (non-blocking note). |
| D12. Frame time | SC-003's median is kept as the pass mark; the PR also reports the mean and the 90th percentile as information, since the median sits on vsync (16.7 ms on `main` in every run) and cannot see a cost under one frame, and CPU throttling does not slow the GPU. | Spec review (non-blocking note). |
| D13. Docs | `docs/game-design.md`: the look of the ground, shoulders and barrier (bands), Reduce effects (User Story 3 scenario 8 and FR-057: plain colours). `CLAUDE.md`: the bands' passage under the finish and Reduce effects, the debug block and the quick addresses. `README.md`: one line on the bands if it describes the look. Spec wording fix: "follow the whiteness" → "follow spec 018's cover" (review). | FR-008; last slice updates the README. |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No screen, string, dependency or service. One small pure module, one shader option. | Pass |
| II. Original content | No asset; the bands are code. | Pass |
| III. Deterministic core | `src/core/` untouched; the bands read the pose drawn and never a rule. The core fixtures pass unchanged (SC-006). Debug block added (D7). | Pass |
| IV. Spec-driven | Issue #242, spec 055 merged (#244). `docs/game-design.md` gains the bands as the owner approved them; no recorded decision changes. | Pass |
| V. Proof of Done | Unit tests per acceptance scenario and per review note; Web QA for SC-002 to SC-005 (label `ui`). | Pass |
| VI. Proportionate rigor | 8 FRs, 6 SCs. One slice, QA each scenario once. | Pass |
| VII. Desktop and touch | Nothing about input; no draw call, texture or per-frame allocation; Reduce effects keeps plain colours. | Pass |
| VIII. Living horizon | The bands fade before the horizon; the horizon, sky and light are unchanged. | Pass |

Post-design re-check: unchanged, Pass.

## Project Structure

### Documentation (this feature)

```text
specs/055-speed-bands/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
├── checklists/
└── tasks.md
```

### Source Code (repository root)

```text
src/render/speed-bands.ts      # pure: the band sets, wrap, fade, edge, bandShift, bandFactor, fade/snow helpers
src/render/bend.ts             # `bands` option: declarations, fragment, key `|bands`, uniforms uBandShift, uBandShare, uBand
src/render/road-mesh.ts        # ground and shoulders carry bands
src/render/props.ts            # rails carry bands; posts get their own plain material
src/render/stage.ts            # writes the two uniforms per draw; `bands()` view for the snapshot
src/debug/api.ts, src/main.ts  # `bands` snapshot block
tests/render/speed-bands.test.ts, tests/render/speed-bands-scenarios.test.ts, tests/render/bend.test.ts
docs/game-design.md, CLAUDE.md, README.md
```

**Structure Decision**: the existing render layer; no new folder.

## Complexity Tracking

None.
