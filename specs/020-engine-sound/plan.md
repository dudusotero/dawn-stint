# Implementation Plan: A natural engine sound

**Branch**: `dudusotero/83-engine-sound` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Summary

The recipe of issue #83 is rendered once per page into 8 short loops at 4 numbers of revs. All play together during a race, each at the rate that brings it to the engine's revs, and how much of each is heard follows the revs and the load. The gear, the revs and the load are stepped beside the race, once per tick, by a pure function that no rule reads.

## Technical Context

TypeScript, Web Audio, Vitest and Playwright as in spec 012; no new dependency, asset, text, option or saved value, and `RaceState` does not change. One slice, about 500 changed lines outside tests and docs. Risk normal.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Gear, revs, load | `src/audio/engine-drive.ts`: `settledEngine(engine, speed)` and `stepEngine(engine, state, before, after)`, from the speeds before and after a tick alone. `race-audio.ts` steps it in `tick` and settles it in `begin`, unless the race goes on after a pause | FR-001 to FR-003. Every tick already reaches `tick`, also the many of one frame and those a hidden page catches up with. Not in `RaceState`: no rule reads it |
| D2. The character | `EngineCharacter` in the same file: idle, revs per m/s, change speeds up and down, and the script's `seed`, `fire`, `gain`, `pipes`, `form`, `hiss`, `drive` and `bright`. `ENGINE_A` is the only one shipped; `createRaceAudio` takes another as data | FR-006. Nothing else is tuned per engine: the loops' revs and the levels are derived from the block |
| D3. The loops | `src/audio/engine-sound.ts`, 24 kHz: at the idle's revs two takes of the load at rest; at the middle (the geometric mean of idle and top), at top speed's revs and at the highest revs one loop at load 0.1 and one at load 1. Each holds a whole number of engine cycles; its firings and its noise come round with it, and the recipe runs over the loop's end before the loop is kept, so it closes with no seam | Sharing between two neighbours in revs and two loads meets the bands of SC-002 for A and C. Rejected: filters and shapers playing live (dearer on a phone), and one source per firing (sources created all the time) |
| D4. Nothing repeats | At a steady speed at least two loops of different lengths and irregularities are heard together | FR-005. Two loops with their own irregularities add up a little duller than one, so the loops open 1.25 times as much as the recipe |
| D5. In step | One signal plays every loop: a looped "flutter" buffer (1 ± some thousandths, the recipe's unsteadiness) through one gain whose value is the revs, then through a gain of `1 ÷ own revs` per loop into its `playbackRate`, whose own value is 0. All start at the same time, 50 ms ahead | Loops that drift apart would beat. With a schedule per loop, the audio thread could apply them in different blocks and the error would grow for the whole race; with one signal it cannot |
| D6. Loudness | Every loop has the same loudness (RMS) and the one gain of `sound.engine` is the level: the recipe's loudness at the loops around the current revs and load, against a steady top speed, × 0.5. Differences are brought together by the power 0.4, which is what the script's own levelling does at steady revs | FR-004, FR-008: the level in the debug view follows the loudness heard, for any character, with no table. It is never below 0.22 |
| D7. Written per frame | The level and the loops' shares with a time constant of 30 ms as today, the revs with 5 ms | The revs are already smooth; more delay would put the note up to 2% behind while accelerating in first gear |
| D8. Sources | 8 loops and the flutter: 9 engine sources started in `begin` and stopped with the others, about 1.4 MB | Below the bounds of 16 and 3 MB. Prepared in `build`, with the other sounds, once per page; about as long as all of them together |
| D9. A file | One loop at top speed's revs into the same gain, played by the same signal | FR-006 |
| D10. The recordings | `tests/audio/fake-audio.ts`, the race sounds' stand-in, now mixes: sources with linear interpolation and a rate read every 128 samples, gains and scheduled values followed sample by sample, connections from nodes to params, and a clock that moves only when told. `tests/audio/recording.ts` writes the sounds once per frame and holds the spec's measures. SC-002 to SC-004 run on it in `pnpm test` | The review's second note. Checked once against Chromium: the same code in an `OfflineAudioContext` over the same profile gives every loudness and band of SC-002 within 0.1 dB |
| D11. Margins | SC-003 is tested at 0.9, not only 0.95 | The review's first note |
| D12. Other places | `race-sounds.test.ts`, `race-mix.test.ts`, `src/debug/api.ts`, `CLAUDE.md`, the contract of spec 012, User Story 9 of `docs/game-design.md`, and a note at each replaced criterion of specs 012, 016, 017 and 019 | The review's third note and the spec's Assumptions |

The two riskiest points, the renderer of D10 and engine C from data alone, were tried before the tasks were written, and both hold.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | Asked for by the owner; no option, text or dependency | PASS |
| II | The sound is made by the repository's own code; no asset, and the manifest key stays | PASS |
| III | `src/core/` untouched; the gears are a pure function of the ticks outside the rules, unit tested; the debug view reports them | PASS |
| IV, V | Issue #83, spec merged in #91; the design edit is the one the spec names; CI, Web QA (label `ui`) and the Code Reviewer before merge | PASS |
| VI | Tests of the pure logic and of SC-001 to SC-004 only | PASS |
| VII | The same on keyboard and touch; fixed work per frame, nothing created during a race | PASS |
| VIII | Nothing is drawn | PASS |

Checked again after the design: no violation, no complexity to justify.

## Files

New: `src/audio/engine-drive.ts`, `src/audio/engine-sound.ts`, `tests/audio/engine.test.ts`, `tests/audio/fake-audio.ts`, `tests/audio/recording.ts`. Changed: `src/audio/race-audio.ts`, `race-mix.ts`, `synth.ts`, `src/debug/api.ts`, `tests/audio/race-sounds.test.ts`, `race-mix.test.ts` and the documents of D12. The debug fields are in [contracts/debug-api.md](./contracts/debug-api.md). Research, data model and quickstart are left out: the decisions are above, nothing is stored, and SC-005 and SC-006 are the validation guide.
