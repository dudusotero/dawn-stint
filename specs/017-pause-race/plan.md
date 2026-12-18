# Implementation Plan: Pause a single-player race

**Branch**: `dudusotero/46-pause-race` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Summary

The pause is a state of the screen machine, beside the race and never in it: two new screens, `pause` and `giveUp`, and a `paused` mark that Options keeps while it is open over a race. Pausing holds the loop with the same `hold` that Play's camera move uses, so nothing ticks and nothing is caught up; resuming releases it and drops every key and finger held until then. The race's sounds get a silence that keeps their counts. The pause button is one more finger in the touch reducer.

## Technical Context

TypeScript, Three.js, Web Audio, Vitest and Playwright as in the features before; no new dependency, saved value or asset. `src/core/` gains one pure function, the result of a race as if it ended now. One slice, about 450 changed lines outside tests, docs and generated files. Risk high (it touches the loop, the input and the sounds of every race).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Where the pause lives | `ScreenState` in `src/ui/screens.ts`: the screens `pause` and `giveUp`, and `paused`, true on both and on Options opened from them. Options' Back goes to `pause` while `paused`, else to `title`. The actions `pause` and `resume` hold and release the loop in `main.ts` | One pure owner, tested without a browser. A flag in `RaceState` would break FR-003 |
| D2. When a race may be paused | `racing` in `ScreenState`, set by `main.ts` on every input it feeds from the pure `mayPause` (`src/ui/pause.ts`): the race is on top, not a room's, not `?race=1`, past Play's camera move and not ended. Esc or P on the race, the button and a hidden page all pass through it | Read live, not once per frame, so an Esc between the last tick and the next frame cannot pause an ended race |
| D3. Standing still | `loop.hold(true)`, unchanged: no tick, no `step()`, the picture drawn at the current tick, independent of the debug `pause()` | It already has FR-008's meaning. Play's camera move and a pause never overlap, so they can share it |
| D4. Reviewer's note 1, held keys that repeat | `keyboard.release()` at the resume: it drops the held keys and the steering ramp, and from then on a key steers only after a `keydown` that is not a repeat. Lifted and pressed again it behaves as always. The touch adapter drops its fingers at the pause and takes no new one until the race is back on top; a finger that landed before is not tracked, so its moves do nothing | Confirmed in the code: `held.add` runs for repeats too, so clearing the set alone would steer again at the next repeat |
| D5. Reviewer's note 2, a page hidden during Play's camera move | Taken: while the page is hidden, and on the first frame after, Play's start moment is moved on by the frame's time, so the camera goes on from where it stopped | Four lines, and the race also stays on tick 0 where frames go on running while hidden, as in SC-005's simulated hiding |
| D6. Reviewer's note 3, the sounds | `RaceAudio.hold()`: the loops and any cue under way fade and stop, the queue is cleared, and the counts stay. The next `begin()` after a hold starts the loops at the tick's pitch without resetting the counts; after a `stop()` it resets them as today. With the page hidden the hold cuts at once, so no tail is heard when the context resumes | Confirmed in the code: `stop()` leaves one-shot sources running and `begin()` zeroes the counts |
| D7. Spec 016's per-frame call | While `paused`, `updateRaceSound` calls `raceHold` in place of `raceBegin`, so the per-frame call cannot start the sounds again; the first frame after the resume calls `raceBegin` as ever. Nothing changes online, and spec 016's tests stay untouched | `begin()` also disconnects loops still fading out, or a resume within a second would play two engines |
| D8. Double taps | On a screen of the pause, and on the screen that follows one, a pointer press that starts within 400 ms of its opening does nothing, and the pause button ignores a lift in that time. A press acts 100 ms after its lift, so this covers second taps up to 500 ms after the first. On the question, Back and Give up take the places of Resume and Options, so nothing lies where Give up was | The place alone (FR-005) protects only the question; the pause button lies over Options on a portrait phone, and the title's buttons appear under the question's. Keys need no guard: a held key is ignored until it is lifted, and Back is the question's highlight |
| D9. The layout | `menuLayout` places both screens inside the safe area and under the race's horizon line: a text and a column of buttons up to 300 px wide, 16 px apart, centred; at the bottom in portrait, in the middle of the room in landscape. The text is sized to fit the heavy fallback font | 300 px and 16 px keep a lifted and tilted button clear of its neighbours. The left column of the title is kept for screens whose car stands right of centre |
| D10. The pause button's place | Spec 015's `quickButtonLayout` (above the brake, else beside it), avoiding the car's sweep, the scoreboard and the joystick's ring at the inner edge of its half; hit-tested by the touch reducer | The place is free in a single-player race, and the reducer already keeps one finger per control |
| D11. Giving up | `resultNow(race)` in `src/core/days.ts` gives the result, also used by `stepRace` at a race's end; `saveIfBest`, then the same way to the title as Menu | One definition of a result |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | Pausing and giving up are in the design (FR-035); no setting or dependency is added | PASS |
| II | The two bars are drawn in CSS; no asset | PASS |
| III | The core gains one pure function; the pause is outside the race's state; the debug view reports it | PASS |
| IV, V | Issue #46, spec merged in #76; unit tests, CI, Web QA and the Code Reviewer before merge | PASS |
| VI | One test per acceptance scenario a unit test can reach, and SC-001's cases; nothing from Later | PASS |
| VII | Keyboard, mouse and touch, portrait and landscape; the button is 48 px and only with touch on | PASS |
| VIII | Everything new lies below the horizon line; Options keeps its layout (the spec's assumption) | PASS |

## Files

New: `src/ui/pause.ts`, `tests/ui/pause.test.ts`. Changed: `src/ui/screens.ts`, `menu-layout.ts`, `menu-dom.ts`, `text.ts`, `touch-layout.ts`, `touch-dom.ts`, `src/input/keyboard.ts`, `touch.ts`, `src/audio/race-audio.ts`, `audio.ts`, `src/core/days.ts`, `race.ts`, `src/debug/api.ts`, `src/main.ts`, `src/style.css`, their tests, `README.md` and `CLAUDE.md`. The debug fields are in [contracts/debug-api.md](./contracts/debug-api.md). Research, data model and quickstart are left out: the decisions and the state are above, and SC-002 to SC-006 are the validation guide.
