# Implementation Plan: The radar seen: beam on the road, large warning, photo of the fine

**Branch**: `dudusotero/radar-beam-warning-photo` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only, on top of spec 036a (merged in #162). One pure look module, `src/render/radar-look.ts`, turns the race's state into the radar's look every drawn frame: shown or not, the trap's road day, over or within (036a's rule, and on the line tick the pass record), the metres to the line, the beam's strength, and the photo's timing (`PHOTO_TICKS` 120). The loop writes that look into the pose; the stage draws the beam, a flat fan made at load lying on the road from under the officer's radar gun to the far barrier at the trap's place, coloured red or green by a material value, sharing the canister beam's material type and fog reach so no new program is compiled. The DOM shows the large warning in the sky (`ui/radar-sign-layout.ts` pure, `ui/radar-sign-dom.ts`), which replaces the scoreboard's radar row, and the photo of the fine (`ui/photo-layout.ts` pure, `ui/photo-dom.ts`), which replaces the fine notice; the stage copies the photo's picture out of its own canvas in the draw that first shows the fine. Nothing in `src/core/`, `src/net/` or `worker/` changes.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset.

**Storage**: none.

**Testing**: Vitest. New `tests/render/radar-look.test.ts` (SC-001: the state, the metres and the beam on every tick of a pinned over pass and a pinned clean pass driven by the core; the photo's timing and wipe; Reduce effects), `tests/ui/radar-sign-layout.test.ts` and `tests/ui/photo-layout.test.ts` (SC-002 at the three sizes, touch on and off, every second of the day for the discs), the fan's apex, far width and lift in `radar-look.test.ts` (Three.js is never loaded in tests). Updated: `tests/ui/radar.test.ts` (moved into `radar-look.test.ts`), `tests/ui/format.test.ts` and scoreboard tests (no radar row), `tests/ui/text.test.ts` (new strings both languages), `tests/ui/award.test.ts` if the wait is tested there.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game.

**Performance Goals**: the beam is one mesh made at load, moved per draw like the trap's sign; its material is the canister beam's program (same type, flags and fog reach: the same cache key). The warning and the photo are DOM elements made at load; the warning writes text only when the metres or the state change; the photo's layout is computed once when a photo appears and on resize; the picture is one `drawImage` from the WebGL canvas into a 2D canvas made at load, once per fine.

**Constraints**: core untouched; nothing created per frame; the warning wholly above the horizon line, the photo wholly below it.

**Scale/Scope**: about 700 changed lines outside tests and docs; one slice, Risk: normal, label `ui`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. One look module | `src/render/radar-look.ts` (pure, no Three.js): `radarLook(seed, distance, speed, ended, stretch, lastPass, tick, own)` gives `{ shown, roadDay, state, mark, metres }`; it absorbs `radarWarning` of `src/ui/radar.ts` (deleted, its test moved). The beam's numbers (`BEAM_FAN`: apex, far width 2 m, lift, strength, pulse) and `PHOTO_TICKS` (120), `PHOTO_IN_TICKS` (15) and `PHOTO_OUT_TICKS` (12) live there | FR-007's one module; the render must not import `ui/` (layering kept: `ui/` may import `render/` pure modules, as `speed-lines-dom.ts` does) |
| D2. The line tick (review note) | Between the sign and the place the state is 036a's (`over = spoiled ∨ shown > 120`) and the metres `max(0, ⌈(place − distance)/10⌉ × 10)`, the same rounding as 036a's row (D7 of plan 036: up, so the first tick after the sign reads 300 m, the stretch's first 100 m). On the line tick, where 036a has cleared the stretch and `nextTrap` is the next day's, the look is taken from `lastPass` when `lastPass.tick === tick`: `over = lastPass.top > 120`, metres 0, then gone | The review's note: reading the speed then would show green for a frame on an over pass; the spec's "rounded down" is corrected to the code's rounding (036a changed it after its self-review; spec 037's clarification text predates that) |
| D3. Into the pose | `poseBetween` (loop) writes `pose.radar` from the current state (shared object, written in place, `shown: false` while watching, on the title drive and without traffic). The stage reads it in `placeTrap`: the beam shows when `pose.radar.shown`, `carShown`, and its road day is the drawn trap's | The beam changes on the first frame drawn after the state changes (clarification); computing it in `main.ts`'s `onFrame` would lag a frame, since `onFrame` runs before the steps |
| D4. The beam's geometry | `render/radar-beam-mesh.ts`: in the trap's frame (x across, + left, z along, + ahead, the place at z = 0), the apex on the ground under the gun (officer 4.0 m before and 7.0 m right, gun 0.16 m and 0.5 m off: x −6.84, z −4.5), the far side on the left barrier (x = `barrierOffset` 8.0) from z −1.5 to +1.5 (`BEAM_FAR_WIDTH` 3 m, raised from 2 m after the first screenshots, where it read as a line at 36 m); 4 rows from the apex out × 5 columns across, vertex colours white with a darker core column (shade 0.55) and transparent outer columns; lifted 0.06 m with a polygon offset of −6 (beyond the road's lines and the stretch mark's −4) | FR-001; the review's note on the apex: a fan from the gun lying on the road starts under it; a fan sloping down from 1.32 m was rejected (it rises toward the horizon near the far barrier and z-fights nothing to gain) |
| D5. The beam's material | `MeshBasicMaterial({ vertexColors, transparent, depthWrite: false, side: DoubleSide, NormalBlending })`, `applyBend(…, { fog: 'fade', fogReach: 60/90 })`, no snow tint: the same program as the canister beam. `color` set per draw to the palette's `player1` red (#ff6b5e) or `player4` green (#7ee08a); `opacity` the strength: `RADAR_BEAM_STRENGTH` 0.85 dipping to 80 % once a second, steady at full strength with Reduce effects (information, not decoration). `castShadow`/`receiveShadow` false | FR-001, FR-002, FR-007: no new program; unlit so night does not darken it; fog reach 60/90 so it reads in fog at 30 to 40 m |
| D6. The warning's place | `ui/radar-sign-layout.ts` `radarSignLayout(viewport, safe, horizonY, discs)`: full form (a 56 px round sign with "120" at 22 px, "RADAR · {n} m" at 14 px under it on a dark plate, 128 × 84 px) when the sky between `safe.top + 6` and `horizonY − 6` holds it, else the compact form (48 px sign, "RADAR" 13 px over "{n} m" 16 px beside it, 116 × 52 px). Centred at x = width / 2, vertically centred in the sky's free band. When a visible disc (circle of the backdrop layout, radius + 4 px) touches the rect, it scans outward 2 px at a time both ways along the same line and takes the nearest clear x inside the safe area and the 30 % cap; recomputed every frame from the discs, so it follows a disc while pushed and returns to the centre once the disc has passed (review note) | FR-004; sizes chosen from the review's measured skies (126, 148 even under a 47 px notch, 68 px) |
| D7. The warning's look | One element made at load: a white disc with a thick ring in the state's colour and "120" in the night colour, a round badge on its upper right with "!" or "✓" on the state's colour, and "RADAR" with "{n} m" in white on the plate; `is-over` / `is-within`, `is-compact`. `role="img"` with `aria-label` "Radar 120 · {n} m" (036a's text, `text.radarWarning`), its children `aria-hidden`, no live region. Shown only while `pose.radar.shown` on the player's own race (never while watching, a ghost, the title drive) | FR-003; the review's wording note: it reads 036a's row text |
| D8. The scoreboard row goes | `scoreboard-dom.ts` loses the radar row, `ScoreboardTexts` its `radar`, `radarText`, `radarMetres`; the snapshot's `scoreboard.radar` goes, replaced by the top-level `radarSign` | FR-003 |
| D9. The photo's picture | The stage gets `setPhotoTarget(context)` (the photo's 2D canvas, 240 × 160 backing pixels, made at load) and, in `draw()` right after `renderer.render`, when the pose's `fine` is new (another object than the last taken), its tick is at most `PHOTO_TICKS` old and the own car is shown, copies the car's screen box (`carBoxAt` of the drawn car, widened to the photo's 3:2 around its centre, at least 2.2 car widths) from the WebGL canvas in device pixels with one `drawImage` | FR-005: the frame the player sees, copied in the draw's own task (the drawing buffer is not preserved), so no second render and no render target (which would compile programs) |
| D10. The photo's look and timing | `ui/photo-dom.ts`: one frame element made at load (a white print border, the canvas, a caption row "{speed} km/h" and "+{added}" in the fine's red), plus one visually hidden `aria-live="polite"` span set to "Fined: {speed} km/h, +{added}" / "Multado: …" once per fine. Shown from the fine's tick for `PHOTO_TICKS` race ticks of the drawn tick (so a pause freezes it); the slide is a wipe inside its own box (`clip-path: inset`) over the first `PHOTO_IN_TICKS` (0.25 s) and back out over the last `PHOTO_OUT_TICKS`, so it never covers anything outside its place on its way; with Reduce effects no wipe (`moving` false). A capped fine reads "+0" as recorded: the overtakes really added (the spec's rule; the owner's issue shows "+10" as the usual case) | FR-005; a slide across the screen was rejected (it would pass over the road or the board) |
| D11. The photo's place | `ui/photo-layout.ts` `photoLayout(area, sweep, board, avoid, roadAhead, notice)`: sizes from the full picture 168 × 112 down to 96 × 64 in steps, each with a 4 px border and its caption under the picture or, where only a short band is free (390 × 844 with touch, under the scoreboard), beside it (texts 16 px down to 12 px at the smallest); for each size a scan of places 4 px apart below the horizon line inside the safe area, nearest to the board first, clear (with `SWEEP_MARGIN`) of the board, the touch buttons, the notice and the road ahead; the car's sweep is not avoided on a portrait phone only below the car's nose (the road behind, as the spec allows), elsewhere avoided. The road ahead is the stage's new `roadAheadBands()`: for every 8 px band of screen height, the widest x range covered by the road from the car's nose to the horizon line at every heading of the sweep (±`MAX_HEADING_DEG`) and on straights and 200 m curves both ways, barriers at 0 and 3.5 m high (a truck's height), computed on resize like the sweep. Computed when a photo appears and on resize; the fine-notice place ("Radar: OK", "You got away!") then avoids the photo | FR-006 and the review's measurements; drawn vehicles ahead are on the road ahead, so covering none of it covers none of them |
| D12. Award notice waits | `awardPlace()` returns null while the photo shows (as for a tip), so an achievement earned on the fine's tick ("Say cheese") shows after the photo, whole | Review note: at 390 × 844 with touch they would compete for the band under the board |
| D13. The flash and the sound | Unchanged (`flashAt`, `sound.fine` on the fines' rise) | FR-005 |
| D14. Debug snapshot | `radarBeam` (`shown`, `colour`, `rect`, `steady`, `strength`, `veil`), `radarSign` (`shown`, `state`, `mark`, `text`, `metres`, `form`, `rect`, `abovePx`, `overDisc`, `px`), `photo` (`shown`, `ticksLeft`, `rect`, `pictureRect`, `text`, `moving`, `taken`), `view.roadAheadBands`; `scoreboard.radar` removed; see [contracts/debug-api.md](./contracts/debug-api.md). `view.roadAhead` keeps its meaning (review note) | FR-008 |
| D15. Docs and addresses | `docs/game-design.md` trap row, `CLAUDE.md` trap and debug lines (the rounding is up, the new blocks), `README.md` (how to play, the radar, roadmap Done), quick addresses re-found on the build: by day `?debug=1&day=2&seed=9` (fined at 15 130), clean `?debug=1&day=3&seed=9&nitro=0` with the brake script (26 314, +1 nitro), night: an address whose line falls between 132 s and 165 s of its day (found by a script on the build; `&tod=0.8` only shifts the picture's clock, the trap's time of day is the race's), fog `?debug=1&day=3&seed=19` (30 594) | FR-008, the 036a QA notes |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No screen, dependency, asset or service; three small DOM pieces and one mesh | Pass |
| II. Original content | The fan, the round sign, the print frame are original, built in code from the palette | Pass |
| III. Deterministic core | No `src/core` change; everything reads the race state and writes nothing to it | Pass |
| IV. Spec-driven | Issue #153 (`factory`), spec 037 approved (review PASS at c39c3eb) | Pass |
| V. Proof of done | CI, Code Reviewer, Web QA at desktop and phone sizes (label `ui`) | Pass |
| VI. Proportionate rigor | One test per acceptance case; layout tests at the three sizes | Pass |
| VII. Desktop and touch | The photo avoids the touch buttons; texts ≥ 12 px; nothing allocated per frame | Pass |
| VIII. Living horizon | The warning stands in the sky, never crossing the horizon line, never over the sun or the moon, at most 30 % of the width; the beam lies flat on the road | Pass |

## Project Structure

```text
specs/037-radar-visuals/   plan.md, research.md, data-model.md, quickstart.md, contracts/debug-api.md, tasks.md
src/render/radar-look.ts         (new, pure)
src/render/radar-beam-mesh.ts    (new)
src/render/stage.ts              (beam, photo copy, roadAheadBands, skyDiscs)
src/loop.ts                      (pose.radar)
src/ui/radar.ts                  (deleted: moved into radar-look.ts)
src/ui/radar-sign-layout.ts, radar-sign-dom.ts   (new)
src/ui/photo-layout.ts, photo-dom.ts             (new)
src/ui/scoreboard-dom.ts, format.ts, text.ts, fine-layout.ts (row gone, strings)
src/main.ts, src/debug/*         (wiring, snapshot)
src/style.css
tests/render/radar-look.test.ts, radar-beam-mesh.test.ts; tests/ui/radar-sign-layout.test.ts, photo-layout.test.ts
```

## Complexity Tracking

None.

## Analyze (2026-12-27)

Run over spec, plan and tasks; no CRITICAL finding. HIGH, fixed in spec.md: (1) FR-003, its clarification, the context and US1 scenario 1 said the metres round down ("290 m"), against 036a's code and plan D7 (up, "300 m"); now up. (2) US1 scenario 4, SC-003 and the notes gave `?tod=0.8` as the night address, which draws the morning at those traps (036a QA); now the quickstart's `&tod=0.42` address (research R7). MEDIUM, fixed: the notes named `view.roadAhead`, which is taken; now `view.roadAheadBands`. LOW, kept: US3 has no unit test task (Web QA once, SC-006); the photo avoids "Radar: OK" by the notice avoiding the photo (same outcome). Coverage: every FR and SC maps to a task (FR-001/002 T004-T005, FR-003/004 T006-T009, FR-005/006 T010-T013, FR-007 T005/T010/T018, FR-008 T014-T016).
