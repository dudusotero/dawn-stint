---
description: "Tasks for spec 043, the race of the day"
---

# Tasks: Race of the day

**Input**: Design documents from `specs/043-race-of-the-day/` (plan.md, spec.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: requested by the spec (SC-001 to SC-004 are unit tests; SC-005 and SC-006 are Web QA per quickstart.md). One test per acceptance scenario and the core logic's tests, nothing more (constitution VI).

**Organization**: by user story. One slice, one PR (`Risk: high`, labels `ui`, `core`, `save`); these plan docs ship in it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US4 of spec.md

## Phase 1: Setup (the two starting patches)

- [x] T001 Apply the owner's starting patches on the slice branch, in this order, and commit each as it is: `git apply <coordinator memory>/dawn-stint-172-ghost-fade.patch` (touches `src/net/ghost.ts`, `src/render/ghosts.ts`, `src/ui/online-dom.ts`, `src/main.ts`, `src/debug/api.ts`, `tests/net/ghost.test.ts`), then `dawn-stint-172-screens.patch` (touches `src/ui/screens.ts`, `src/ui/menu-layout.ts`, `src/ui/menu-dom.ts`, `src/ui/menu-anim.ts`, `src/ui/text.ts`, `src/main.ts`, `src/debug/api.ts`, `tests/ui/menu-layout.test.ts`, `tests/ui/screens.test.ts`, `tests/ui/menu-anim.test.ts`); both apply cleanly on `3d62689` (plan research intro). The Coordinator gives the worker the two files.
- [x] T002 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` after T001; all green before any new work (the patches' 539 tests passed on `3d62689` while planning).

## Phase 2: Foundational (blocking all stories)

- [x] T003 [P] Create `src/core/daily.ts` with the `DailyDate` type (data-model.md `DailyDate.year`, `DailyDate.month`, `DailyDate.day`), `sameDate`, `dateKey` ('YYYY-MM-DD') and `dailySeed(date)` per plan D1 (integer hash with `Math.imul`, a salt of its own, `>>> 0`); no clock, no `Math.random`, nothing from outside `src/core/`.
- [x] T004 [P] Create `src/save/ghost-track.ts` per plan D3 and data-model.md Track: `createRecorder()`, `record(recorder, car, tick)`, `finish(recorder, tick)` → Track; the keep rule (0.05 m along or across against the straight line from the last kept tick, at most 60 ticks, tick 0 and the end kept); integers per data-model.md `Track.t`, `Track.d`, `Track.x`, `Track.h`; `encodeTrack` / `decodeTrack` (delta-coded parallel arrays); `trackAt(track, tick)` linear between kept ticks, clamped to `[0, end]`.
- [x] T005 Create `src/save/daily-store.ts` per plan D4 and data-model.md DailyRecord (data-model.md `DailyRecord.v`, `DailyRecord.date`, `DailyRecord.days`, `DailyRecord.distance`, `DailyRecord.overtakes`, `DailyRecord.end`, `DailyRecord.car`, `DailyRecord.improvements`, `DailyRecord.track`): key `dawn-stint.daily`, `parseDaily` strict (every listed validation of data-model.md, `car` checked with `carOr`'s list in `src/assets/cars.ts`), `serializeDaily`, `loadDaily(storage, date)` (another date → null), `saveDaily(storage, record)`, every storage access caught as in `src/save/best-store.ts`. Depends on T003, T004.
- [x] T006 Add `nextDaily(saved, tryEnd)` to `src/core/daily.ts` with plain types (no import from `src/save/`): the three transitions of data-model.md "Transitions", `isBetterResult` from `src/core/days.ts`.

**Checkpoint**: the seed, the track and the store exist and compile.

## Phase 3: User Story 1 — One race for everyone today (P1) 🎯 MVP

**Goal**: "Race of the day" under Play starts the date's race; Race again repeats it (the new date's after midnight).

**Independent test**: SC-001 unit tests; in the browser two tries with the same seed and traffic at ticks 600 and 1 200, and another seed on 31 December (quickstart steps 1 and 6).

- [ ] T007 [P] [US1] Write `tests/core/daily.test.ts` (SC-001): one date's seed is equal whatever the time zone it was read in (the test passes the same three integers that `new Date` gives in UTC−10, UTC, UTC+5:30 and UTC+13 for a local 30 December) and in both languages; neighbouring dates from 2026-01-01 to 2030-12-31 all differ; two races `createRace(dailySeed(d))` stepped with the same key script for 10 800 ticks are deep-equal at every tick; a race created with 30 December's seed keeps it whatever date is read later.
- [ ] T008 [US1] In `src/main.ts`, give `newRace()` a `daily` option per plan D2: read `new Date()` once (local `getFullYear`, `getMonth() + 1`, `getDate()`), seed `dailySeed(date)`, ignore `?seed`, `?day`, `?target`, `?nitro`, `?close`; keep `daily = { date, seed, ghost, recorder }` beside the race (null for any other race; `ghost` from `loadDaily(storage, date)` or the in-memory record of that date); never set for a room's race.
- [ ] T009 [US1] In `src/main.ts` `act()`: `case 'daily'` starts the race of the day through Play's handover (as `'play'` does, with `daily`); `case 'raceAgain'` on a race of the day starts a new race of the day (the date read again); `feed({ kind: 'daily', on })` whenever the race on top changes kind, so the result shows Share (`screens.patch`'s input).
- [ ] T010 [US1] In `src/debug/api.ts` and `src/main.ts`, add the snapshot's `daily.today` and `daily.onTop` (contracts/debug-api.md) and make `snapshot().seed` the race of the day's seed.

**Checkpoint**: US1 playable and testable on its own.

## Phase 4: User Story 2 — Racing your own ghost (P1)

**Goal**: from the second try of a date the day's best drives along as a ghost, hidden over the player's car, fading at its end.

**Independent test**: SC-002 unit tests; quickstart steps 2 to 4.

- [ ] T011 [P] [US2] Write `tests/save/ghost-track.test.ts` (SC-002): races driven by a lane-weaving, braking key script, a crash into traffic and a bust (seeds pinned in the test), recorded, encoded, decoded: `trackAt` within 0.10 m along and across of the race's car at every tick to the end; ten days (108 000 ticks) by the same lane-weaving driver under 200 000 characters (research R3's driver and fallback).
- [ ] T012 [P] [US2] Add `endFade(tick, end)` to `src/net/ghost.ts` per plan D6 and its cases to `tests/net/ghost.test.ts` (1 up to `end − 30`, falling linearly, 0 at `end`, never rising); `clearShare` is already tested by the patch.
- [ ] T013 [US2] In `src/main.ts` `raceTick()`, feed the recorder with `after.car` and `after.tick` while the race on top is a race of the day this page drives (never online, never watched); `finish` it at the end tick (T018 uses it).
- [ ] T014 [US2] In `src/main.ts` `updateOnline()`'s no-online-race branch, add the daily ghost per plan D6: one `GhostDraw` at `trackAt(daily.ghost.track, min(pose.tick, race.tick))` (the race's tick holds it still during the arrest scene, whose pose tick runs on) with `player2`, `GHOST_OPACITY`, the record's car, speed from the track, `share = clearShare(gap, side) × endFade(tick, end)`, nothing after `end`; the label "Best" / "Melhor" through `onlineDom.setLabels` with opacity share × fade; out of the drawn stretch the marker `markerText(text.dailyGhost, gap)` through `layoutMarkers` and `onlineDom.setMarkers`; cleared when no race of the day with a ghost is shown. The race keeps the ghost it started with.
- [ ] T015 [P] [US2] In `src/ui/online-dom.ts`, give markers an optional `opacity` (default 1; online markers unchanged) for the end fade.
- [ ] T016 [P] [US2] In `src/ui/text.ts`, add `dailyGhost` ("Best" / "Melhor").
- [ ] T017 [US2] In `src/debug/api.ts` and `src/main.ts`, add `daily.ghost` (contracts/debug-api.md: place, gap, end, car, drawnCar, drawn, opacity, share, fade, label, marker).

- [ ] T018 [US2] In `src/main.ts`, at the end of a race of the day (in `checkRaceEnd()` for a sunrise or a bust, and on give-up with `resultNow`) per plan D5: build the try's record (data-model.md `DailyRecord.date` the start date, `DailyRecord.days`, `DailyRecord.distance`, `DailyRecord.overtakes` from the result, `DailyRecord.end` the end tick, `DailyRecord.car` the car raced, `DailyRecord.track` from T013's `finish`, `DailyRecord.improvements` set by `nextDaily`), `after = nextDaily(before, try)`, keep it in memory and `saveDaily` when changed, then `saveIfBest` as today. A page closed mid-try saves nothing.

## Phase 5: User Story 3 — The day's best on the result, and sharing it (P2)

**Goal**: the day's best shown, "New best of the day!", Share and the `?daily=1` link.

**Independent test**: SC-003 store tests and SC-004 texts; quickstart steps 5 and 7.

- [ ] T019 [P] [US3] Write `tests/save/daily-store.test.ts` (SC-003): keeps a date's best, replaces it with a better same-date try (+1 improvement) and not with a worse or equal one, replaces the whole record with a newer date's first ended try, counts another date and each damaged text (bad JSON, missing field, wrong types, arrays of different lengths, unknown car, `t` not increasing or not ending at `end`) as no record, keeps the record for the visit with a storage that throws.
- [ ] T020 [US3] In `src/ui/format.ts` and `src/ui/text.ts`, per plan D7: `resultRows(ended, best, language, daily?)` with the fourth row "Best of the day" / "Recorde do dia" and the day's best; texts `bestOfDay`, `newBestOfDay` ("New best of the day!" / "Novo recorde do dia!"); in `src/main.ts` `showResult()`, the daily rows and the mark (day's best beaten → `newBestOfDay`, else device's best → `newBest`). Add 393 × 659 and 412 × 732 to `SIZES` in `tests/ui/menu-layout.test.ts` (FR-002, FR-006, SC-004; 390 × 844 is there) and a result fit case with the daily rows in both languages; if the row fit fails for the longest Portuguese row, widen `ROW_EMS` in `src/ui/menu-layout.ts`.
- [ ] T021 [P] [US3] In `src/ui/format.ts`, add `shareText(language, date, best)` per data-model.md "Share text"; in `src/ui/text.ts` add `copied` ("Copied" / "Copiado"); test in `tests/ui/format.test.ts` (SC-004): the issue's two examples character for character for 30 December, race day 2, 9 400 m, 133 overtakes; "1 overtake" / "1 ultrapassagem"; "Jan 5" / "05/01".
- [ ] T022 [US3] In `src/main.ts`, add `shareDaily()` per plan D8, called from `feed` on a fresh press of `share` (beside `fullScreen.press()`); `navigator.share({ text, url })`, `AbortError` does nothing, other failures or no share sheet copy `text + ' ' + url` and show "Copied" in Share's label for 2 000 ms through `menuDom` (as the room's "Link copied"); the link `location.origin + location.pathname + '?daily=1'`. Ensure the `share` action from the screen machine does nothing more.
- [ ] T023 [US3] In `src/debug/flags.ts` add `daily: boolean` (`?daily=1`, not a debug flag) with a case in `tests/debug/flags.test.ts`; in `src/ui/screens.ts` add the input `{ kind: 'highlight', button }` (sets the highlight on the screen on top) with a case in `tests/ui/screens.test.ts`; in `src/main.ts` at load, when no room link or saved room applies and `flags.daily`, `openTitle()` then `feed({ kind: 'highlight', button: 'daily' })`.
- [ ] T024 [US3] In `src/debug/api.ts` and `src/main.ts`, add `daily.saved`, `daily.share` and `result.daily` (contracts/debug-api.md).

## Phase 6: User Story 4 — Two achievements (P3)

**Goal**: "Own rival" and "Third time lucky".

**Independent test**: SC-003's achievement tests.

- [ ] T025 [US4] In `src/core/achievements.ts` append `ownRival` and `thirdTimeLucky` after `cityLights`; in `src/ui/text.ts` `ACHIEVEMENT_TEXT` their names and descriptions in both languages (FR-008's exact strings); add `dailyEarned(before, after, date)` to `src/core/daily.ts` per data-model.md "Achievements"; in `src/main.ts` T018's end calls `earn(dailyEarned(before, after, date))`.
- [ ] T026 [US4] Tests: `dailyEarned` in `tests/core/daily.test.ts` (ownRival for a better try and not for an equal or worse one or a date's first try; thirdTimeLucky at the 3rd improvement and not the 2nd); update the tests that pin 27 achievements to 29 (`tests/core/achievements*.test.ts`, `tests/ui/achievements-layout.test.ts` or wherever the count is pinned) in both languages.

## Phase 7: Polish & cross-cutting

- [ ] T027 [P] Update `docs/game-design.md` per plan D12 (FR-033, FR-034, FR-037 to twenty-nine citing specs 042 and 043, section 7, section 9's "each player's ghost, always visible", a key entity for the race of the day and its ghost).
- [ ] T028 [P] Update `README.md` (how to play the race of the day, Share, the count of achievements, Roadmap) and `CLAUDE.md` (architecture: `core/daily.ts`, `save/ghost-track.ts`, `save/daily-store.ts`, the ghost's share and end fade; debug: the `daily` block, `?daily=1`, `setFixedTime`).
- [ ] T029 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; play quickstart.md once at 1280 × 720 and 390 × 664 before opening the PR (Web QA plays the rest).

## Dependencies & execution order

- T001 → T002 → Phase 2. T003 and T004 in parallel; T005 after both; T006 after T003.
- US1 (T007 to T010) after Phase 2. US2 (T011 to T017) after T008 (the race of the day exists). T018 (the save, which the ghost of the next try needs) closes US2 after T013. US3 after T018; T020 and T021 can run beside US2. US4 after T018.
- Polish last.

## Parallel examples

- Phase 2: T003 (`src/core/daily.ts`) with T004 (`src/save/ghost-track.ts`).
- US2: T011 (test), T012 (`net/ghost.ts`), T015 (`online-dom.ts`) and T016 (`text.ts`) together.
- US3: T019 (store test) and T021 (share text) together.
- Polish: T027 and T028 together.

## Implementation strategy

One worker, one PR. MVP order inside it: Setup and Foundational, US1 (the date's race), US2 (the ghost), then US3 and US4. If the build finds the PR above about 1 500 changed lines outside tests and docs, stop after US2 and open it as slice 1/2 (`Risk: high`), with US3 and US4 as slice 2/2 (`Risk: high`, save data) — plan "Slicing".
