# Implementation Plan: The day's target, the end of the race and the result

**Branch**: `007-day-target-result-impl` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/007-day-target-result/spec.md` (issue #5, roadmap slice 5). The target's growth per day may still change by an owner decision; the rule lives in one function so a change is a one-line edit (research R1).

## Summary

The race gets a goal and an end. A new pure core module (`src/core/days.ts`) holds the day's target (`dayTarget`, the only place the growth rule lives), the overtakes left per day, the turn of the day and the result; `stepRace` drives it from the passes it already counts and from its tick (`tick % DAY_TICKS === 0` is a sunrise), and a race whose target is not met at sunrise stops there with a plain `RaceResult`. The title drive is created without a target and never ends. The scoreboard grows to the day, the overtakes left (or "Target met"), the speed, the distance and a bar of the day's progress, still placed by the same pure layout. Two tips show on a first race. The screen machine gains a `result` screen with Race again and Menu, drawn by the menu's DOM adapter with a result panel beside it; the best result is saved under its own storage key, so saved settings keep loading unchanged, and shown on the title screen. Every race after the first of a page load gets a new random seed unless `?seed` fixes it; `?target=<n>` (debug only) sets day 1's target for Web QA.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: none new

**Storage**: a new key `dawn-stint.best` in `localStorage` holding `{"days":n,"distance":m,"overtakes":k}`; the settings key `dawn-stint.settings` and its format are untouched, so old saved settings load as before (research R6)

**Testing**: Vitest for the core rules (`days.ts`, `race.ts`), the best result's parse and store, the scoreboard texts, the tips, the screen machine, the menu layout and the text table; Web QA with Playwright on the production build ([quickstart.md](./quickstart.md))

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS

**Project Type**: static browser game (Vite)

**Performance Goals**: nothing allocated per frame beyond the scoreboard's short strings, written to the DOM only when they change; the progress bar is one `transform` write; nothing grows with the race's length

**Constraints**: the core stays deterministic (seed and ticks only); every new string in English and Portuguese in `src/ui/text.ts`; nothing drawn during the race covers the horizon (constitution VIII); readable at 1280 × 720, 390 × 844 and 844 × 390

**Scale/Scope**: one slice. New: `src/core/days.ts`, `src/save/best-store.ts`, `src/ui/format.ts`, `src/ui/tips.ts`, `src/ui/tips-dom.ts`, `src/ui/result-dom.ts`. Changed: `src/core/race.ts`, `src/core/title-drive.ts`, `src/ui/screens.ts`, `src/ui/menu-layout.ts`, `src/ui/menu-dom.ts`, `src/ui/scoreboard-layout.ts`, `src/ui/scoreboard-dom.ts`, `src/ui/text.ts`, `src/debug/flags.ts`, `src/debug/api.ts`, `src/render/stage.ts` (scenery from the path's seed), `src/main.ts`, `src/style.css`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No dependency; one new screen (the result), which the design requires (FR-033); the best result is the only new saved data | PASS |
| II. Original content | Texts, layout and look are the project's own (the menu's colours and Barlow Condensed); no asset added | PASS |
| III. Deterministic core | The target, the overtakes left, the turn of the day, the end and the result are pure functions of the race's tick and its passes in `src/core/`; no clock, randomness or storage; the debug day offset is never read; the new seed per race is picked in `main.ts`; state stays plain data (JSON round trip test); unit-tested | PASS |
| IV. Spec-driven | Issue #5 labeled `factory`; spec merged in #45; no decision of `docs/game-design.md` changes; the pending owner decision on the growth rule is kept to one function | PASS |
| V. Proof of Done | Unit tests for the rules and the best result; one Web QA check per acceptance scenario (SC-002 to SC-006); `ui` label | PASS |
| VI. Proportionate rigor | About 8 FRs as specified; the spec's Later items (pause, trophy, cues, same-tick orderings) are not built | PASS |
| VII. Desktop and touch | The result screen's buttons are menu buttons (≥ 48 px, keyboard, mouse and touch); the scoreboard keeps clear of the brake button; the tips name the controls in use; checked at the three sizes in both orientations | PASS |
| VIII. Living horizon | The tips lie below the horizon band; the scoreboard keeps its bottom places; the race never stops for a new day (the day turns at sunrise without a cut) | PASS |

Post-design re-check (after research, data model, contract and quickstart): PASS. No Complexity Tracking entry.

## Decisions the spec left to the plan

- **The rule in one place** (R1): `dayTarget(day, first)` in `src/core/days.ts` is `min(150, first + 15 × (day − 1))`; the three numbers are named constants beside it.
- **Overtakes left from the passes** (R2): `stepRace` takes the tick's new passes and new passed-by from spec 005's counters, applies the passes first, then the passed-by; nothing in `overtakes.ts` changes.
- **The end** (R3): `RaceState.result` is `null` while running; once set, `stepRace` returns the same state, so `step()` and the loop do nothing to it.
- **Scoreboard** (R4): one column (day and bar, label, the big number, speed and distance), sized by the same layout with a third size, the values at the label's size plus 4 px; fixed-width numbers so the board is laid out again only when a text's length changes.
- **Tips** (R5): centred under the horizon band, at 18 px (16 px at least), wrapping within the screen's width less the margins.
- **Best result** (R6): its own key; any value that does not parse counts as none.
- **Result screen** (R7): a `result` screen in the screen machine with `raceAgain` and `menu`; its texts in a panel above the buttons in portrait and over the left column in landscape.
- **Seeds** (R8): a new random seed for every race after the first of a page load; the stage draws the scenery from the road's own seed.
- **`?race=1`** (R9): an ended race stays on screen with its result in the snapshot; no result screen (that mode has no menu) and nothing saved.
- **Snapshot names**: [contracts/debug-api.md](./contracts/debug-api.md).

## Design

### Pure

- `src/core/days.ts` (new): `DAY_ONE_TARGET`, `TARGET_STEP`, `TARGET_CAP`, `dayTarget`, `DayState`, `startDay`, `countDay`, `RaceResult`, `isBetterResult`.
- `src/core/race.ts` (changed): `RaceOptions.target`, `RaceState.day` and `RaceState.result`, the day's rules in `stepRace`.
- `src/core/title-drive.ts` (changed): `createRace(seed, { traffic: false, target: false })`.
- `src/ui/format.ts` (new): the speedometer's km/h, the km on screen with the language's decimal mark, the days with their plural.
- `src/ui/tips.ts` (new): `TIP_TICKS`, `tipAt`, `tipText`, `tipLayout`.
- `src/ui/screens.ts`, `src/ui/menu-layout.ts`, `src/ui/scoreboard-layout.ts`, `src/ui/text.ts`, `src/debug/flags.ts` (changed) as in [data-model.md](./data-model.md).
- `src/save/best-store.ts` (new): `BEST_KEY`, `parseBest`, `serializeBest`, `loadBest`, `saveBest`.

### Adapters

- `src/ui/scoreboard-dom.ts` (changed): the new rows, `update(texts)`.
- `src/ui/tips-dom.ts` (new), `src/ui/result-dom.ts` (new): one element each, created once.
- `src/ui/menu-dom.ts` (changed): the result screen's buttons and the title's best line.
- `src/render/stage.ts` (changed): scenery from `path.seed`.
- `src/main.ts` (changed): the race's end, the best result, Race again and Menu, the seeds, the tips, the snapshot blocks.
- `src/debug/api.ts` (changed): the contract's types.
- `src/style.css` (changed): the scoreboard's rows and bar, the tip, the result panel, the best line.

## Project Structure

### Documentation (this feature)

```text
specs/007-day-target-result/
├── spec.md
├── plan.md              # this file
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── debug-api.md
├── checklists/
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/        days.ts (new); race.ts, title-drive.ts (changed)
├── save/        best-store.ts (new)
├── ui/          format.ts, tips.ts, tips-dom.ts, result-dom.ts (new); screens.ts, menu-layout.ts, menu-dom.ts, scoreboard-layout.ts, scoreboard-dom.ts, text.ts (changed)
├── render/      stage.ts (changed)
├── debug/       api.ts, flags.ts (changed)
├── main.ts, style.css (changed)
tests/
├── core/        days.test.ts (new); race.test.ts, title-drive.test.ts (changed)
├── save/        best-store.test.ts (new)
├── ui/          format.test.ts, tips.test.ts (new); screens, menu-layout, scoreboard-layout, text tests (changed)
└── debug/       flags.test.ts (changed)
```

**Structure Decision**: the existing single-project layout.

## Complexity Tracking

None.
