# Implementation Plan: Harder days and the trophy

**Branch**: `011-harder-days-trophy` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/011-harder-days-trophy/spec.md` (issue #10, roadmap slice 10), the Code Reviewer's notes on PR #58 (the day of a segment or vehicle that straddles a sunrise, the `?day` start's heading, how often the free lane switches at the cap, whether day 5 stays winnable) and the Coordinator's plan notes: a segment or vehicle that straddles a day boundary takes the day where it starts, so the first 7 200 m stay identical to `main` (proved by a test against `main`'s output for the same seed), and the `?day` start gives the car the road's heading at its place, not 0.

## Summary

One pure table (`src/core/difficulty.ts`) gives each day's density factor, the straights' and curves' length ranges and the sharpest radius, capped at day 5; the target stays `dayTarget` (spec 007). The difficulty lies along the road at the pace of a car kept at top speed from the start (40 m/s, so 7 200 m a day):

- **Road** (`road-path.ts`): each new segment draws its length (and a curve its stretch limit) from the ranges of the day of its start place, `floor(start / 7200) + 1`. The RNG draws stay the same in number and order, so every segment that starts before 7 200 m is bit-identical to `main`'s.
- **Traffic** (`traffic.ts`): each vehicle slot gets the day on which the pace point meets its nominal place, `floor(nominal / (40 − laneSpeed) / 180) + 1` (day 1 for a slot behind the start). The slot's fill threshold grows with that day (the same hash, a higher threshold, so a slot filled on day 1's terms stays filled), and the middle lane gets a second slot family half a slot (36 m) after the first, filled from day 2 on. Day 1's slots use exactly `main`'s thresholds and the extra family is empty there, so every vehicle met on day 1 is unchanged. Everything stays closed form in the seed and the tick: no vehicle appears or vanishes.
- **Debug start** (`createRace` option `startDay`, `?day=<n>`): the race starts at tick `(n − 1) × 10 800`, the car at `(n − 1) × 7 200` m in the middle lane at top speed, heading along the road there, day n with its target (or `?target`'s), so the result counts n − 1 days more.
- **Trophy** (presentation): the result screen shows a flat trophy mark (an inline SVG in the palette's swatches) and "Trophy! 5 days completed" / "Troféu! 5 dias completos" when the result has 5 or more days; the title screen's best line shows the mark when the saved best has 5 or more days. Nothing new is saved.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Three.js 0.187 (already in use); none new

**Storage**: none new; the saved best (`dawn-stint.best`) is read for the trophy, its format is unchanged

**Testing**: Vitest: the table (days 1 to 8), the road per day over seeds 1 to 100 (ranges, sharpest radius, ±7°, curves per km and peak sharpness ratios, three curves in every 1 200 m), day 1 identical to `main` (golden fingerprints of `main`'s road and day-1 traffic captured before the change), the traffic (pass ratios over seeds 1 to 100, lanes, speeds, overlaps and the way through over seeds 1 to 10 every 10 ticks for 6 days, persistence of every sampled vehicle, same traffic for different inputs), the `?day` start, the flag, the trophy text and layout. Web QA plays SC-004 and SC-005 on the production build ([quickstart.md](./quickstart.md)).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS

**Project Type**: static browser game (Vite)

**Performance Goals**: unchanged frame budget. The vehicles' clone pool grows from 9 to 11 per model (at most 3 vehicles in each outer lane and 5 in the middle lane fit the 142 m draw window), all created at load; nothing is created per frame.

**Constraints**: the core stays deterministic and pure; the road ahead never changes once generated; `RaceState` gains no field (the difficulty is a function of the day number and the place); two strings are added in both languages; the horizon is untouched.

**Scale/Scope**: one slice. New: `src/core/difficulty.ts`, `src/ui/trophy.ts`. Changed: `src/core/road-path.ts`, `src/core/traffic.ts`, `src/core/race.ts`, `src/render/traffic-window.ts`, `src/debug/flags.ts`, `src/main.ts`, `src/ui/text.ts`, `src/ui/format.ts`, `src/ui/result-dom.ts`, `src/ui/menu-dom.ts`, `src/ui/menu-layout.ts`, `src/style.css`, `README.md`, `CLAUDE.md`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No dependency, screen, option or saved field; one table module and one mark; the trophy is read from the saved best | PASS |
| II. Original content | The trophy mark is an original shape drawn by the game in the palette's swatches; the table's numbers are this game's own | PASS |
| III. Deterministic core | The road and the traffic stay functions of the seed and the race time only (the day of a place or a slot comes from fixed pace arithmetic, never from a player); integer hashes and plain arithmetic (division, floor), no engine math; `?day` is an adapter option creating a plain state | PASS |
| IV. Spec-driven | Issue #10 `factory`; spec merged in #58; no decision of `docs/game-design.md` changes (target table unchanged, density and curves by a table to a cap, trophy for 5 days) | PASS |
| V. Proof of Done | Unit tests for the table, road and traffic; one test per acceptance scenario; Web QA plays SC-004 and SC-005; `ui` label | PASS |
| VI. Proportionate rigor | 7 FRs, 5 SCs as specified; the spec's Later list is not built | PASS |
| VII. Desktop and touch | Nothing input-specific; the trophy and its text are laid out at every Web QA size; the vehicle pool stays fixed (11 per model) | PASS |
| VIII. Living horizon | The result and title screens keep their layout regions; the race screen is unchanged | PASS |

Post-design re-check: PASS. No Complexity Tracking entry.

## Decisions the spec and the review left to the plan

- **The day of a straddling segment or vehicle** (R1, review note 1, Coordinator note a): a road segment takes the day of its start place; a vehicle slot takes the day of the instant the pace point reaches the slot's nominal place (its jitter-free centre), so a vehicle met exactly at a sunrise belongs to the new day. Because segments that start before 7 200 m and slots met before 180 s use day 1's values with `main`'s arithmetic, the first 7 200 m of road and the day-1 traffic are bit-identical to `main`; a test compares them with fingerprints captured from `main` for seeds 1 to 100.
- **The `?day` start's heading** (R5, review note 2, Coordinator note b): the car starts with `heading = headingAt(path, (n − 1) × 7200)` and offset 0 (the middle lane), at top speed, so it follows the road on the first tick even in a curve of up to 7°.
- **How the density grows** (R2): four slot families (left, middle, middle half a slot later, right) at the cap all fill 0.966 of their slots (3.864 vehicles per 72 m = 1.40 × 2.76); between day 1 and day 5 the three original families' fill goes linearly from 0.92 to 0.966 and the extra family's from 0 to 0.966. The pass rate stays proportional to the vehicle count because the lane speeds step evenly (the review's note).
- **The way through at the cap** (R3): removing vehicles never breaks the way through (a group's subsets are groups whose stretch lies inside it), so the full four-family layout is the worst case; the review checked it numerically and the unit tests check it over seeds 1 to 10 for 6 days.
- **Ids of the extra vehicles** (R2): `id = 2²⁴ + slot × 3 + 1`, so the original vehicles keep their ids and no two ids collide for any slot within ±2.7 million.
- **Snapshot names and the flag**: [contracts/debug-api.md](./contracts/debug-api.md).
- **Trophy layout** (R4): the result panel gets one more line (the trophy line, 1.5 lines high); `PANEL_LINES` grows from 6.5 to 8 lines, which still fits the smallest Web QA panel (844 × 390) at 16 px or more. The title's best line holds the mark after its text, 1 em wide, inside the same rect.

## Project Structure

```text
src/core/difficulty.ts      the table, the pace, the day of a place or a meeting time
src/core/road-path.ts       segment lengths and stretch limit by the day of the start place
src/core/traffic.ts         fill by the day of the meeting, the extra middle family
src/core/race.ts            startDay option (debug start)
src/debug/flags.ts          ?day=<n>
src/ui/trophy.ts            the trophy mark (inline SVG) and the trophy test of a result
src/ui/result-dom.ts        the trophy line
src/ui/menu-dom.ts          the mark on the title's best line
src/main.ts                 snapshot fields, wiring
tests/                      unit tests
```

**Structure Decision**: the existing single-project layout; the table is its own core module because the road, the traffic and the snapshot all read it and `road-path.ts` must not import `car.ts` (which imports it).

## Complexity Tracking

None.
