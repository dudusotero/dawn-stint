# Implementation Plan: Nitro tanks on the scoreboard, canisters dimmed while both are full

**Branch**: `dudusotero/nitro-tanks-152` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only. The scoreboard's text "Nitro {n}" / "Nitro {n} · {s} s" becomes a row of two drawn tanks in the canister's cyan (a third only while a nitro drains with 2 kept) and "FULL" / "CHEIO" while 2 are kept, built once in the scoreboard's DOM and updated in place, with an accessible text in the page's language. While the player's own race keeps 2 nitros, the canisters on the road are drawn still, dimmed and without their beam, through material values only. A canister the car starts to touch while full (the one just taken excepted) is a "full pass", found from two consecutive race states with the core's exported canister helpers: it blinks the tanks 3 times over 54 ticks (a still ring with Reduce effects) and plays a new quiet code-built cue, `sound.canisterFull`. A debug-only `?nitro=<0-2>` sets the start count of the page's offline races, for the quick preview address. Nothing in `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset.

**Storage**: none touched.

**Testing**: Vitest. New pure module tests `tests/ui/nitro-tanks.test.ts` (the tanks view of each state, the third tank, full, the blink's 54 ticks, the still highlight, the full pass once per canister over a touch of several ticks and none with fewer than 2 kept, the accessible text in both languages); `tests/ui/format.test.ts` updated for the scoreboard's nitro field; `tests/audio/race-mix.test.ts` gains the `canisterFull` event and level below the collect cue's; `tests/debug/flags.test.ts` (or the existing flags test) gains `?nitro`. Everything drawn is Web QA's (SC-001 to SC-006).

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game; the relay is untouched.

**Performance Goals**: the tanks row (3 tanks, each an outline and a fill, a label) is made once with the scoreboard; per frame only a class, a transform and texts change when they change. The dimmed look writes values of the canister's existing materials (body colour and emissive, glow opacity, beam opacity, angle): no program is compiled, `renderer.programs` stays constant. No growing allocation per frame.

**Constraints**: `src/core/` untouched (Risk: normal); the scoreboard keeps its place and stays clear of the car's sweep, the brake, the nitro button and the pause button at 1280 × 720, 390 × 844 and 844 × 390 in both languages; the horizon unchanged.

**Scale/Scope**: about 350 changed lines outside tests and docs (nitro-tanks ~110, scoreboard DOM and CSS ~90, canister mesh and stage ~40, audio ~40, main, loop, flags and debug ~70); one slice, one pull request, labels `ui` and `audio`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. One pure module | `src/ui/nitro-tanks.ts`: `BLINK_TICKS` 54, `BLINK_STEP` 9, `createTanksView()` and `tanksView(out, nitro, tick, lastPass, reduced)`, which writes into a view the caller made once (no allocation per frame, FR-008), and `fullPass(before, after)`. The view gives `count`, `inUse`, `share` (ticks left ÷ 180), `full` (count = `NITRO_MAX`), `tanks` (2, or 3 while one drains with 2 kept) and `fills` (a fixed array of 3 numbers 0 to 1, of which the first `tanks` are drawn: the kept ones 1, then the draining share, then 0) and `highlight` (`blinking`, `still` or `none`) with `blinkOff` (the tanks hidden on this tick of the blink) | FR-001 to FR-004 testable without the DOM; one place for the owner's numbers; analyze finding I1: a fresh object and array per frame would break FR-008 |
| D2. The full pass | `fullPass(before, after)` is true when `after.nitro.count = NITRO_MAX` and a canister of `canistersBetween(seed, …)` around the step, not `after.nitro.lastTaken`, is touched by the swept footprint (`touchesCanister(before.car, after.car, c)`) and was not by the previous place alone (`!touchesCanister(before.car, before.car, c)`). `stepRace` presses before it collects, so a press and a pickup on one tick leave the count at 2 with `lastTaken` the canister, which is excepted | FR-003 as fixed in the spec review (`3e77d75`); the reviewer's probe gave one pass per canister met while full on seeds 1, 2, 3, 5 and 7, a stopped or crashed car included. It builds the canister list of the step once per race tick (not per frame), bounded like the core's own `collectCanisters`. Recording it in `src/core/` was rejected: it would make the build Risk: high for no rule |
| D3. Where the pass is counted | `raceEvents` gains `canisterFull: fullPass(before, after)`, so `race-audio.ts` counts it in `events.canisterFull` and plays the cue once (`played.canisterFull`), as every cue; `main.ts`'s `raceTick` (every tick of a race this page drives, `step(n)` and online included) keeps `lastFullPass`, the tick of the latest pass, reset with each new race | The collect cue's own pattern; the blink and the sound come from the same function, so they never disagree |
| D4. The drawn tick | The tanks' drain and the blink read the race state's tick that the scoreboard already writes (`loop.state().tick`), so a paused race (player's or debug) holds them still; the scoreboard draws once a frame after that tick is stepped, so a change shows on the first frame drawn at or after its tick | FR-001, FR-003, the spec review's note on SC-003's "next frame": the precise wording is FR-002's "first frame drawn at or after the tick" |
| D5. The tanks in the DOM | `scoreboard-dom.ts` replaces the nitro text with a row `span.scoreboard-nitro` (`role="img"`, `aria-label` the accessible text, children `aria-hidden`) holding 3 tanks made once (an outlined box 0.6 em × 1 em of the row's 20 px value font, a fill scaled by `transform: scaleY(fill)` from the bottom) and a label `span` ("FULL" / "CHEIO"). The third tank and the label are `hidden` when unused. The row always has a 2 px border, transparent, turned cyan for the still highlight; the blink sets `visibility: hidden` on the tanks (not the label) on its off ticks. Neither changes the row's size | FR-001, FR-004, FR-005, FR-006: a tank is as tall as the row's text line (1 em); state by shape (a full fill, an empty outline, a part fill), not colour alone |
| D6. Relayout (review note) | `update` lays the board out again whenever the row is shown or hidden, the number of tanks changes or the label shows or goes (as well as when a text's length changes, today's rule), and `main.ts` then marks the touch controls and the quick messages stale as today | The spec review's note on spec line 88: the board is laid out again only on a text-length change |
| D7. Dimmed canisters | `canister-mesh.ts`'s `update` takes `dimmed`: the body material's colour and emissive at `DIM_BODY` (0.5) of their lit values, the glow's opacity at `DIM_GLOW` (0.3) of 0.7, the beam's opacity 0 (the beam meshes stay drawn, so their program stays compiled) and the angle 0. `DIM_BODY` and `DIM_GLOW` live in `canister-look.ts`. `CanisterView` and the snapshot gain `dimmed` | FR-002, FR-008: material values only, instant, no new program; the beam's absence and the brightness tell it, not colour |
| D8. Dimming follows the own race (review note) | The loop's pose gains `nitroFull` (the current state's `nitro.count = NITRO_MAX`); the stage dims only while `pose.nitroFull` and the own car is shown (`setCarShown`). While watching, the drawn state carries the own player's final nitro, but the car is hidden, so the canisters are lit | The spec review's note on spec line 77; spec 034's "lit while watching" |
| D9. The full cue | `synth.ts` renders `sound.canisterFull`: one soft low blip, 0.2 s, a sine at 330 Hz falling to 247 Hz with a short attack and an exponential decay, so it reads as "nothing" next to the collect cue's two bright rising notes; `CUE_LEVELS.canisterFull` 0.2 (`FULL_LEVEL`), under the master volume and mute as every cue; manifest key `sound.canisterFull` with no file | FR-003, FR-008: original, code-built, quieter than 0.45 |
| D10. Strings | `text.ts`: `nitroFull` "FULL" / "CHEIO", `nitroAria` "Nitro {n} of 2" / "Nitro {n} de 2", `nitroAriaLeft` "Nitro {n} of 2, {s} s left" / "Nitro {n} de 2, faltam {s} s", `nitroAriaFull` "Nitro 2 of 2, full" / "Nitro 2 de 2, cheio", `nitroAriaFullLeft` "Nitro 2 of 2, full, {s} s left" / "Nitro 2 de 2, cheio, faltam {s} s"; `nitroKept` and `nitroLeft` go. The seconds are written as today (one decimal, a comma in Portuguese). `ScoreboardTexts.nitro` becomes the accessible text and `ScoreboardTexts.tanks` the view (null where no nitro is shown) | FR-005; the screen reader reads it on demand (no live region) |
| D11. The quick address | `?nitro=<0-2>` with `?debug=1` sets the start count of every offline race the page creates (`newRace` in `main.ts`, on the plain state after `createRace`); ignored without debug and online. Seed 20 with no key passes its first canister (157 m, middle lane) at tick 367 with no crash before: `?debug=1&seed=20&nitro=2`, Play, then drive with no key (or `pause()`, `step(367)`) | FR-007: debug only, normal play unchanged; found by a probe of seeds 1 to 60 |
| D12. The snapshot | `scoreboard.nitro` the accessible text; `scoreboard.tanks` (`count`, `inUse`, `share`, `full`, `tanks`, `fills`, `label`, `highlight`, `blinkOff`, `rect`); `canisterLooks[].dimmed`; `audio.race.events.canisterFull` and `audio.race.played.canisterFull`; see [contracts/debug-api.md](./contracts/debug-api.md) | FR-005 |
| D13. Docs | README's nitro paragraph names the tanks, "FULL" and the dimmed canisters; CLAUDE.md's nitro note names `ui/nitro-tanks.ts`, `sound.canisterFull`, `?nitro` and the snapshot fields | The factory's README rule; the spec's Assumptions |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No screen, dependency, asset or service; one small pure module; DOM spans, no canvas | Pass |
| II. Original content | Tanks, dimmed look and cue built in code from the palette's cyan and a synthesized blip | Pass |
| III. Deterministic core | Nothing in `src/core/` changes; the full pass and the view read race states and are never written back; the debug start count edits the plain state before the first tick, debug only | Pass |
| IV. Spec-driven | Issue #152, spec 035 approved (review PASS at `3e77d75`) | Pass |
| V. Proof of done | CI and Web QA at the three sizes (labels `ui`, `audio`) | Pass |
| VI. Proportionate rigor | One unit test file for the pure logic plus the touched tests; drawn scenarios are Web QA's, once each | Pass |
| VII. Desktop and touch | The board stays clear of the touch controls and the pause button in both languages; Reduce effects swaps the blink for a still ring without recompiling | Pass |
| VIII. Living horizon | The horizon and the sky are unchanged; dimmed canisters lose their beam, nothing new rises above the road | Pass |

Re-checked after design: no change.

## Project Structure

### Documentation (this feature)

```text
specs/035-nitro-tanks/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/ui/nitro-tanks.ts          # new, pure: tanksView, fullPass, BLINK_TICKS
src/ui/format.ts, text.ts      # ScoreboardTexts.tanks, the accessible text, FULL / CHEIO
src/ui/scoreboard-dom.ts       # the tanks row, its highlight and relayout
src/style.css                  # the tanks' look
src/render/canister-look.ts    # DIM_BODY, DIM_GLOW
src/render/canister-mesh.ts    # the dimmed look
src/render/stage.ts            # pose.nitroFull while the car is shown; canisterLooks[].dimmed
src/loop.ts                    # pose.nitroFull
src/audio/race-mix.ts, race-audio.ts, synth.ts, src/assets/manifest.ts  # the full cue
src/debug/flags.ts, api.ts, src/main.ts                                  # ?nitro, lastFullPass, the snapshot
tests/ui/nitro-tanks.test.ts (new), tests/ui/format.test.ts, tests/audio/race-mix.test.ts, tests/debug/flags test
README.md, CLAUDE.md
```

**Structure Decision**: the existing single project; the change sits in `src/ui/`, `src/render/` and `src/audio/` with the snapshot plumbing.

## Size estimate and slicing

About 350 changed lines outside tests and docs, far under the 1 500-line bound, and no change to `src/core/`, the save data or online messages: one slice.

## Complexity Tracking

None.
