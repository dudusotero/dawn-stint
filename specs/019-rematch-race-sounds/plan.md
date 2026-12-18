# Implementation Plan: Race sounds in a rematch after watching with the tab hidden

**Branch**: `dudusotero/78-rematch-race-sounds` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Summary

The sounds of a race stop only from a drawn frame (`updateRaceSound` in `src/main.ts`), and a hidden page draws none. When the race's end, the standings and the countdown of the rematch all pass while the page is hidden, `raceBegin` finds the sounds still on and does nothing, so the new race keeps the old one's `watched` state and event counts. The fix: the page stops the race's sounds where it sets up an online race, and the next frame begins the new race's own.

## Technical Context

TypeScript, Web Audio, Vitest and Playwright as in spec 012; no new dependency, setting, text, saved value or snapshot field. One call in `src/main.ts`, in one slice. Risk normal. No work is added per frame.

## Decisions

| Point | Decision | Why |
|---|---|---|
| Where the old sounds end | `audio?.raceStop()` in `setUpOnlineRace`, the issue's suggestion, checked against the code | Every online race a page shows is set up there: the start and the rematch, a race rejoined after a reload and a race only watched. A reconnection to the race already running does not pass through it (`onWelcome` in `src/net/session.ts` returns first), so it never resets that race's counts |
| The new race's sounds | Nothing to add: `begin` in `src/audio/race-audio.ts` clears `watched`, the counts and the queue, cuts the loops still fading and starts one copy of each | FR-001, FR-003. On a page that was never hidden the sounds are already off when the race is set up, and `raceStop` does nothing |
| Events while hidden (the review's note on FR-002) | The order of the first frame stays: `updateRaceSound` runs in the loop's `onFrame`, before the loop catches up, so `begin` runs at tick 0 and the ticks missed are counted after it; the next frame drops their cues because the context is suspended | FR-002. The unit tests follow this order: a frame at tick 0, every missed tick, a frame, then the press |
| Rejected | Comparing the race in `begin` with the one it began with | `begin` gets a new state object on every tick, so it would need an identity for a race that nothing else uses |

## Tests

Three tests in `tests/audio/race-sounds.test.ts`, one per acceptance scenario, on the stand-in of spec 016, which gains `suspend()`. Its page helper gains the calls a hidden page makes. `src/main.ts` is not loaded by unit tests, so that the page makes the call is checked by SC-002. The tests are run once without the stop, to see that they catch the fault.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I, II | One call; no new content or dependency | PASS |
| III | `src/core/` untouched; audio stays an adapter that reads the race | PASS |
| IV, V | Issue #78, spec merged in #87; unit tests, CI and Web QA (label `ui`) | PASS |
| VI | One test per acceptance scenario; the spec's Later list is not built | PASS |
| VII, VIII | The same on keyboard and touch; nothing is drawn | PASS |

## Files

`src/main.ts`, `tests/audio/race-sounds.test.ts`, `CLAUDE.md`. Research, data model, contracts and quickstart are left out: the decisions are above, no data or interface changes, and SC-002 is the validation guide.
