# Implementation Plan: Race of the day

**Branch**: `dudusotero/plan-043-race-of-the-day` (the build's slice branch takes these docs) | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

A race whose seed comes from the device's local calendar date, the same for everyone on that date, with the day's best try saved and raced again as a ghost. The core gains one pure module, `src/core/daily.ts` (the date's seed by an integer hash, the record's transition `nextDaily`, the two achievements' decision `dailyEarned`), and two ids in `ACHIEVEMENTS` (29); `RaceState` is unchanged. The adapter (`main.ts`) reads the date when a race of the day is created and keeps it beside the race, records the car's places each tick into a keyframed track (`src/save/ghost-track.ts`, 5 cm keep rule, delta-coded centimetres), saves the day's best under `dawn-stint.daily` (`src/save/daily-store.ts`, strict parse) when a try ends, and draws the saved try as a spec 013 ghost labelled "Best" / "Melhor" at the loop's interpolated tick. The build starts by applying two tested patches: `ghost-fade.patch` (a ghost is not drawn over the player's own car: `clearShare`, `GhostDraw.share`, also for online ghosts) and `screens.patch` (the owner's title and result layout: seven buttons in today's number of rows, Share | Menu, the 400 ms guard on the result, 100 ms button stagger). On top come the actions, the date, the recording and store, the ghost's branch with the end fade (last 30 ticks), the result rows and marks, Share (share sheet, else clipboard with "Copied"), the `?daily=1` link, the achievements, the debug block and the docs.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, asset or sound. Web Share API and Clipboard API are used where the browser has them (feature-detected).

**Storage**: a new key `dawn-stint.daily` (one record, one date, about 5 to 10 kB for a one-day try, about 110 kB for ten days); the other keys unchanged. Achievements are an array of ids, so the two new ids need no migration.

**Testing**: Vitest. New `tests/core/daily.test.ts` (SC-001, SC-003's transitions and achievements), `tests/save/ghost-track.test.ts` (SC-002 precision and size), `tests/save/daily-store.test.ts` (SC-003 store), `tests/ui/share-text.test.ts` or additions to `tests/ui/format.test.ts` (SC-004 texts); the patches' tests (`tests/ui/menu-layout.test.ts`, `tests/ui/screens.test.ts`, `tests/ui/menu-anim.test.ts`, `tests/net/ghost.test.ts`) plus `endFade`; the tests pinning 27 achievements move to 29. Web QA per [quickstart.md](./quickstart.md).

**Target Platform**: current desktop and mobile browsers (constitution).

**Project Type**: static web game (the relay is untouched).

**Performance Goals**: recording is a few comparisons per tick against the last kept tick (the in-between ticks are checked against the candidate line, at most 60 a check; bounded); the ghost is one more `GhostDraw` in the existing pool of 7, so no new mesh, material or program; no per-frame allocation that grows.

**Constraints**: `src/core/` deterministic (integer hash with `Math.imul` and shifts; `isBetterResult` reused); no clock in the core; the date read once in the adapter; `RaceState`, the status message, the relay and the online protocol unchanged; the horizon never covered (the title's rows stay as many as today; the ghost's label and marker use spec 013's places).

**Scale/Scope**: about 1 040 changed lines outside tests and docs (research R10), about 700 of tests, about 120 of docs. One slice.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Seed | `dailySeed({ year, month, day })` in `src/core/daily.ts`: `n = year × 10 000 + month × 100 + day`, two rounds of xorshift-multiply (`Math.imul`) with a salt of its own, `>>> 0` | FR-001, SC-001 (R1). Rejected: a debug date flag (Playwright's `setFixedTime` fixes `Date` while the frames keep real time) |
| D2. The race on top | `newRace({ daily })` in `main.ts`: with `daily` the date is read (`new Date()`, local), the seed is `dailySeed(date)`, `?seed`, `?day`, `?target`, `?nitro`, `?close` are ignored; `daily` state beside the race holds the date, the seed, the ghost record that existed at the start and the recorder. `act('daily')` starts it through Play's handover; `act('raceAgain')` on a race of the day reads the date again (owner decision: after midnight, the new date's race); `feed({ kind: 'daily', on })` tells the screen machine (Share and the guard on its result). A room's race never sets `daily` | FR-001, FR-002 |
| D3. Recording | `createRecorder()` / `record(car, tick)` / `finish(tick)` in `src/save/ghost-track.ts`, fed from `raceTick(before, after)` only for a race of the day the player drives (never online, never watched); keep rule 5 cm along or across, at most 60 ticks, start and end kept; integers in cm and mrad; delta-coded parallel arrays. `trackAt(track, tick)` interpolates | FR-003, SC-002 (R3). Rejected: input commands (break on a new version), fixed rate (misses 10 cm at crashes) |
| D4. Store | `src/save/daily-store.ts`: `parseDaily` strict, `serializeDaily`, `loadDaily(storage, date)`, `saveDaily(storage, record)` (every access caught); `main.ts` keeps `dailyBest` in memory, loaded at start and replaced on save, so blocked storage keeps it for the visit. `nextDaily(saved, try)` (core, plain values) decides the transition | FR-005, SC-003 (R4) |
| D5. End of a try | In `checkRaceEnd()` (sunrise or busted after its scene) and in give-up (`resultNow`): `before = dailyBest of the start date or null`, `after = nextDaily(before, try)`; save when changed; `earn(dailyEarned(before, after, date))`; the device's best is compared and saved as today (`saveIfBest`); the result screen gets `daily` rows and mark (D7). A page closed mid-try saves nothing | FR-005, FR-008, edge cases |
| D6. Ghost drawn | Apply `ghost-fade.patch` (`clearShare`, `GhostDraw.share`, label opacity). Add `endFade(tick, end)` beside `clearShare` in `src/net/ghost.ts` (`clamp((end − tick) / 30, 0, 1)`). In `updateOnline()`'s no-online-race branch, when the race on top is a race of the day with a ghost and it is shown: one `GhostDraw` at `trackAt(ghost.track, min(pose.tick, race.tick))` (`player2`, `GHOST_OPACITY`, the record's car, speed from the track ×60, `share = clearShare(gap, side) × endFade`), not drawn after `end`; label "Best" / "Melhor" with opacity share × fade; out of the drawn stretch a marker `markerText(text.dailyGhost, gap)` placed by `layoutMarkers` with opacity = fade (markers gain an optional `opacity` in `online-dom.ts`). The race keeps the ghost it started with | FR-004, owner decisions 8217137653 and 8219268668 (R5). The pose's tick stands still in every pause, the hidden page and the debug `pause()`; in the arrest scene the pose's tick runs on (`loop.ts`: `bustTick + k`) while the race's tick stays the bust's, so the `min` with the race's tick holds the ghost still there (the spec's edge case) |
| D7. Result | `screens.patch` gives Race again full width and Share | Menu, smaller fonts for the halves, the 400 ms guard. `resultRows(ended, best, language, daily)` in `format.ts`: with `daily` the fourth row "Best of the day" / "Recorde do dia" with the day's best after the try; the mark "New best of the day!" when `ownRival`'s condition holds, else "New best!" when the device's best was beaten. The build checks the widest Portuguese row fits `ROW_EMS` at the result sizes and widens it only if the fit test fails | FR-006, review note 5 |
| D8. Share | `shareDaily()` called from `feed` on a fresh press of `share` (inside the gesture, as `fullScreen.press()`), never from the delayed action. `navigator.share({ text, url })`; `AbortError` → nothing; any other rejection or no share sheet → `navigator.clipboard.writeText(text + ' ' + url)` and "Copied" / "Copiado" in Share's label for 2 000 ms (`menuDom` label override, as the room's "Link copied"). Text from `shareText(language, date, dailyBest)` in `format.ts`, of the day's best | FR-007 (R7) |
| D9. Link | `?daily=1` in `flags.ts` (`daily: boolean`, not a debug flag). At load, when no room link or saved room applies: `openTitle()` and `feed({ kind: 'highlight', button: 'daily' })` (a new screen input that sets the highlight). The link written is `location.origin + location.pathname + '?daily=1'` | FR-007 |
| D10. Achievements | `ownRival`, `thirdTimeLucky` after `cityLights` (29), texts in `ACHIEVEMENT_TEXT` in both languages | FR-008 (R8) |
| D11. Debug | The `daily` block, `online.ghosts[].share`, buttons `daily` and `share`, `result.daily` per [contracts/debug-api.md](./contracts/debug-api.md) | FR-008 |
| D12. Docs | `docs/game-design.md`: FR-033 (the result's day's best row and Share), FR-034 (saved data), FR-037 (twenty-nine, specs 042 and 043), section 7 without "a ghost of the player's own record", section 9's "each player's ghost, always visible" (a ghost seen from the player's own car fades over it), a key entity for the race of the day and its ghost; README (how to play, achievements count, Roadmap); `CLAUDE.md` (architecture and debug lines) | FR-008, review note 1 |

## Constitution Check

*Against constitution 1.4.0. Pre-research and post-design: PASS.*

| Principle | Check | Result |
|---|---|---|
| I. Simplicity | One button under Play, one more result button; no server, account, ranking or dependency; Share only on the player's press | PASS |
| II. Original content | Own texts, layout from the owner's decision, no asset | PASS |
| III. Deterministic core | The seed is a pure integer function in `src/core/daily.ts`; the date is read in the adapter; `RaceState` unchanged; the ghost and the recording live beside the race and touch no rule; unit tests for seed, transitions, achievements | PASS |
| IV. Spec-driven | Issue #172 (`factory`), spec 043 merged (`45bf4ba`); the owner's later decisions (issue comments 8217137653, 8218062861, 8219268668) are folded into the spec in this branch's docs; no change to a decision of `docs/game-design.md` beyond those the spec lists (FR-008), which ship in the build PR | PASS |
| V. Proof of done | One PR with CI, Code Review (`Risk: high`) and Web QA (`ui`) at the owner's sizes | PASS |
| VI. Proportionate rigor | 8 FRs, 6 SCs; one test per scenario; the size and precision tests are the core logic's; QA each once | PASS |
| VII. Desktop and touch | Keyboard and touch on the title and result; the title and result fit at 48 px buttons and 16 px labels at the issue's and owner's phone sizes, portrait and landscape, and at 568 × 320 and 320 × 568 (checked with `screens.patch`); the ghost costs no new draw call | PASS |
| VIII. Living horizon | The title keeps today's number of rows; the ghost's label and marker use spec 013's places, under the horizon line | PASS |
| Technical constraints | Saved data: "the best try of the race of the day with its ghost until the next day's race" (1.4.0), one key, replaced by the next date's first ended try; nothing personal sent; strings in both languages in `text.ts` | PASS |

## Project Structure

### Documentation (this feature)

```text
specs/043-race-of-the-day/
├── spec.md
├── plan.md              # this file
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── debug-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── core/
│   ├── daily.ts              # NEW: dailySeed, sameDate, nextDaily, dailyEarned
│   └── achievements.ts       # + ownRival, thirdTimeLucky (29)
├── save/
│   ├── ghost-track.ts        # NEW: recorder, trackAt, encode/decode
│   └── daily-store.ts        # NEW: dawn-stint.daily, strict parse
├── net/ghost.ts              # clearShare (patch) + endFade
├── render/ghosts.ts          # GhostDraw.share (patch)
├── ui/
│   ├── screens.ts            # daily, share, highlight input (patch + build)
│   ├── menu-layout.ts        # title rows, result halves (patch)
│   ├── menu-dom.ts, menu-anim.ts   # (patch) + Copied label
│   ├── online-dom.ts         # label opacity (patch), marker opacity
│   ├── format.ts             # shareText, daily result rows
│   └── text.ts               # daily, share, copied, dailyGhost, rows, marks, achievements
├── debug/
│   ├── flags.ts              # ?daily=1
│   └── api.ts                # daily block, share in ghosts, button ids
└── main.ts                   # daily race, recording, end/save, ghost branch, share, link, snapshot

tests/
├── core/daily.test.ts                 # NEW
├── save/ghost-track.test.ts           # NEW
├── save/daily-store.test.ts           # NEW
├── net/ghost.test.ts                  # clearShare (patch), endFade
├── ui/menu-layout.test.ts, screens.test.ts, menu-anim.test.ts   # (patch) + result rows
└── ui/format.test.ts                  # share texts
```

**Structure Decision**: the repo's single-project layout; the new pure modules sit beside their peers (`best-store.ts`, `net/ghost.ts`), the core's purity lint covers `daily.ts`.

## Slicing

One slice (RULES.md: two only above about 1 500 changed lines outside tests, docs and generated files; this is about 1 040).

| Slice | Content | Changed lines (src) | Risk | Labels |
|---|---|---|---|---|
| 1/1 | everything above, these plan docs included | ~1 040 | **high** (save data, `src/core` determinism) | `ui`, `core`, `save` |

If the build finds it larger than planned, the cut stays the spec's: (a) the date's seed, the ghost and the store (US1, US2) first; (b) Share, the link and the achievements (US3, US4) second.

## Complexity Tracking

No violation to justify.
