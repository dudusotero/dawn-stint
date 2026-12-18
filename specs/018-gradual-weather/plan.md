# Implementation Plan: Snow and fog come and go gradually

**Branch**: `dudusotero/82-gradual-weather` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Summary

The rules gain one pure function, `snowCover(plan, tick)`, a number from 0 to 1 that rises and falls evenly over 10 s around the start and the end of each snow stretch. The car's steering and release, the picture and the tyres' sound all read it. The picture shows the same function 0 to 3 s later with the distance ahead, so there is no front; the fog's amount becomes an even 8 s ramp at fixed distances. The stretches themselves do not move.

## Technical Context

TypeScript, Three.js, Web Audio, Vitest and Playwright as in the features before; no new dependency, asset, text, option or saved value. `RaceState` does not change, so the messages of an online room do not either. One slice, about 350 changed lines outside tests, docs and generated files. Risk high: the car's handling is a deterministic rule.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The numbers to tune | `SNOW_RAMP_SECONDS` 10, `FOG_RAMP_SECONDS` 8 and `LOOK_AHEAD_SECONDS` 3 stand together in `src/core/weather.ts`; the ramps' places, the 120 m (3 s at top speed), the shader's slope and the tests' key ticks are derived from them | The owner tunes them by playing, in one place. The fog's number and the look-ahead are only read by the picture, but beside the snow's they are found |
| D2. The cover | `snowCover(plan, tick)`: the smaller of `(tick − start) ÷ ramp + 0.5` and `(end − tick) ÷ ramp + 0.5`, kept within 0 and 1; 0 with no plan. It also takes a fractional tick, for the picture | A closed form of the seed and the tick, only `+ − × ÷` and comparisons, so every browser and every online peer gets the same bits. Nothing is stored in the state |
| D3. The handling | `stepCar` takes the cover in place of the snow flag. The steering share is `1 − (1 − SNOW_STEER_SHARE) × cover`; a release turns at `SLIDE_RATE ÷ cover` each tick and at once at cover 0 | At cover 0 and 1 the arithmetic gives exactly the dry and the snow car of today (tested against a copy of the old formula). `slideTo` stays, so a turn under way follows the cover of each tick and ends before the road is clear |
| D4. The picture ahead | The shader gets the two ramp lines at the car (`uSnowIn`, `uSnowOut`, not yet kept within 0 and 1) and the rise per metre ahead; the cover at `d` is the smaller of `in + d × slope` and `out − d × slope`, `d` kept within 0 and 120 m. `coverAhead` in `weather-look.ts` is the same formula for the tracks and the debug view | Exactly the rules' cover `d ÷ 40` s later, with no texture and no table. Distances are measured along the road's heading at the car, as the fronts were. An eased or blurred front is still a front |
| D5. The flakes | Their number follows the cover 3 s later, by the draw range of the one `Points`; a flake is always fully opaque | The spec asks for the number. The flakes' places are random, so any first `n` of them are spread evenly |
| D6. The barriers (review note 1) | The outer half of the rails' tops keeps `steel`; the inner half, the sides and the posts turn to `tracks`, fully from cover 1/4 on. The mix of `applyBend` may therefore exceed 1 and the product with the cover is kept within 1 | Checked: today's barrier falls to a contrast of 1.03. Darkening the whole barrier only moves that moment: a colour that starts lighter than the ground and ends darker must match it once (1.00 to 1.04 at every speed tried). With two tones one part always stands out: at least 1.6 against the ground and the shoulder at every cover, which is what full snow has today, and over 5 in full snow. No swatch is added. The top is split because the first screenshots showed the left barrier, seen mostly from above, still vanishing with its whole top in steel |
| D7. The fog | `fogLook` gives only the amount; the clear and hidden distances are the constants 15 and 25 m, set once in the shared uniforms | FR-004 |
| D8. Tracks and dust | A track's opacity is today's times `coverAhead` at its place; `stepLively` gets "white at the car" from the cover, 0.5 or more | FR-003 |
| D9. The tyres | `raceMix().tyres` has `snow` (level) and `dry` (`kind`, `level`), and its `kind` and `level` are those of the louder one, the snow's when equal; `kind` is none while both are silent. `dry.kind` is what a clear road would sound like, also while full snow silences it | FR-005, FR-007. The sounds already have a source and a gain each, so nothing is created |
| D10. `weatherAt` | Stays as it is, read only by the debug view and the tests | FR-001 |
| D11. `docs/game-design.md` (review note 2) | User Story 6 scenarios 3 to 6, FR-044 to FR-046, the edge case and the two rows of section 8 describe the gradual arrival and say "full snow" and "full fog" where they speak of daylight and night | The issue asks for it; no other decision changes |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | Asked for by the owner; no option, text or dependency; one rule less in effect, since a front and its timing go away | PASS |
| II | No asset; the colours are swatches the palette has | PASS |
| III | The cover is a pure function of the seed and the race tick in `src/core/`, unit tested; the fog and the look-ahead are presentation; the debug view reports both sides | PASS |
| IV, V | Issue #82, spec merged in #84; the design edit is the one the issue asks for; CI, Web QA and the Code Reviewer before merge | PASS |
| VI | The rules' tests of SC-001 and SC-002 and one test per acceptance scenario a unit test can reach; the rest is Web QA's | PASS |
| VII | The same on keyboard and touch; Reduce effects changes only the flakes; the work per frame is fixed and nothing is created when the weather comes | PASS |
| VIII | The horizon stays; only fog hides it, now evenly | PASS |

Checked again after the design: no violation, no complexity to justify.

## Files

Changed: `src/core/weather.ts`, `car.ts`, `race.ts`, `src/render/weather-look.ts`, `bend.ts`, `stage.ts`, `snowfall.ts`, `dust-trail.ts`, `props.ts`, `src/loop.ts`, `src/audio/race-mix.ts`, `race-audio.ts`, `src/debug/api.ts`, `src/main.ts`, their tests, `docs/game-design.md`, `README.md` and `CLAUDE.md`. The debug fields are in [contracts/debug-api.md](./contracts/debug-api.md). Research, data model and quickstart are left out: the decisions are above, nothing is stored, and SC-003 to SC-006 are the validation guide.
