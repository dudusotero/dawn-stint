# Implementation Plan: Race sounds after a reload in an online race

**Branch**: `dudusotero/69-reload-race-sounds` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Summary

`updateRaceSound` in `src/main.ts` asks for a race's sounds once and then remembers, in `raceSoundOn`, that they were started. On a page with no press yet there is no audio context, so `audio.raceBegin` does nothing, but the flag is set all the same and the sounds are never asked for again during that race. The fix removes the flag: the page asks on every frame while the race is shown, and the race's sounds, which already know whether they are on, start only when they are not.

## Technical Context

TypeScript, Web Audio, Vitest and Playwright as in spec 012; no new dependency, setting, text, saved value or snapshot field. About 15 changed lines outside tests and docs, in one slice. Risk normal. Per frame the cost is one call that returns at once.

## Decisions

| Point | Decision | Why |
|---|---|---|
| Where "have this race's sounds started?" lives | In `RaceAudio` (`src/audio/race-audio.ts`): `begin(state)` does nothing while its `on` is true; `stop()` sets it false, as today. `raceSoundOn` goes away | One owner of the fact, reached by a unit test through `createAudio`. With no context there is no `RaceAudio`, so nothing can be wrongly remembered |
| The first press | `unlock()` is unchanged; the next frame's `raceBegin` finds a `RaceAudio` that is off and starts it at the race's current state | The levels are always computed from the state of the last tick, so they are right for the moment of the press (FR-001) |
| A watching page | The frame calls `raceBegin`, `raceWatch`, `raceFrame` in this order, as today; `raceWatch` follows `begin` before any gain is written | The ambience alone is heard (FR-001) |
| Events before the press | Nothing to add: with no `RaceAudio` a tick's events reach nobody, and `begin` clears the counts and the queue | FR-002 |
| Rejected | Setting the flag in `main.ts` only when a context exists (the issue's proposal) | It works, but the decision stays where no unit test loads it |

The race's end, a rematch and Race again need no change: every one of them passes through at least one frame with no race shown (result screen or countdown), where `raceStop` turns the sounds off, exactly where `raceSoundOn` was cleared.

## Tests

`tests/audio/race-sounds.test.ts`, with a small stand-in for `AudioContext` that records every source started and stopped and every gain's target. A helper makes the same calls per frame as `updateRaceSound`, before the press and after it, one test per acceptance scenario plus SC-001's race begun after the press and mute. To show that the tests catch the fault, the old flag is put back for one run, inside `createAudio`.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I, II | Less code, no new content or dependency | PASS |
| III | `src/core/` untouched; audio stays an adapter that reads the race | PASS |
| IV, V | Issue #69, spec merged in #75; unit tests, CI and Web QA (label `ui`) | PASS |
| VI | One test per acceptance scenario and the cases SC-001 names; the spec's Later list is not built | PASS |
| VII, VIII | The press rules for keyboard and touch are unchanged; nothing is drawn | PASS |

## Files

`src/audio/race-audio.ts`, `src/audio/audio.ts` (comment only), `src/main.ts`, `tests/audio/race-sounds.test.ts`, `CLAUDE.md`. Research, data model, contracts and quickstart are left out: the decisions are above, no data or interface changes, and SC-002 and SC-003 are the validation guide.
