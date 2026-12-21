# Implementation Plan: Cars and vans signal and change lanes

**Branch**: `dudusotero/cookiecutter` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

A car or van of the traffic may visit the next lane: it eases in its own lane, signals 1.5 s, moves across in 1 s, takes the new lane's pace over 2 s, rides there, signals 1.5 s again, moves back and eases back to its own place. The visit is a closed form of the ticks since it began (`src/core/lane-change.ts`), and whether a vehicle makes one is decided per vehicle and per 30 s window of race time from integer hashes of the seed, then checked against every vehicle it may meet in two stages (research R1), so the traffic stays a function of the seed and the tick with bounded work. `Vehicle` gains its place across the road (`offset`) and its `change`; contacts, crashes and overtakes read them unchanged. The render draws each vehicle at its `offset` and two amber lamps with a glow on its signalling side, in the lamps' existing instanced mesh (capacity raised) and a second glow `Points` that Reduce effects keeps. The debug snapshot reports every change and every drawn signal. The design document says that cars and vans change lanes after signalling.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest for unit tests, Playwright for Web QA. No new dependency.

**Storage**: none (nothing saved; nothing in `RaceState`).

**Testing**: Vitest unit tests on the core (SC-001 to SC-004, one per acceptance scenario of US1 and US2) and on the pure lamp module; Web QA for SC-005 and SC-006.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game with the online relay (unchanged).

**Performance Goals**: a window's decisions near the car cost a few milliseconds once per 30 s on a desktop (measured: about 6.7 ms for the 1 400 m the SC-002 count covers, a third of that for the race's ±200 m); every later query reads the memo. The render creates nothing during a race.

**Constraints**: day 1 bit-identical to `main` (spec 011's fingerprints); no new field in `RaceState`, the status or any message; deterministic arithmetic only in `src/core/`.

**Scale/Scope**: one slice, about 900 changed lines outside tests and docs.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Concurrent changes | The two-stage check of research R1: a candidate is checked against every other vehicle at its own place; then against every other candidate of its window that passed that first check, at both of that one's places | The Code Reviewer's measurements on PR #117: checking only unchanged places overlaps (203 over 10 seeds), a fully conservative check stops the growth and fails SC-002 |
| D2. The visit | 7 s easing, 1.5 s signal, 1 s move, 3.5 s ride, 1.5 s signal back, 1 s move back, 7 s easing back: 22.5 s, pace ramps of 2 s from each move (research R2) | FR-002's bounds: the easing's extra speed is half the lanes' difference, at most 2 m/s; the speed never steps more than 0.067 m/s a tick |
| D3. How often | Windows of 1 800 ticks (six a day); each car or van tries one visit per window with the share `0.85 × growth(day)` of the race day of the window, its start drawn inside the window | SC-002 (research R3): 10.27, 21.12, 29.25, 37.26 and 36.30 per seed on days 2 to 6 over seeds 1 to 100 |
| D4. Bounded work | Decisions memoized per plan, by family, slot and window, in a module-level cache cleared when it grows past 40 000 entries; a pure function of the plan, so the cache changes no result | FR-005; research R4 |
| D5. The rules | `Vehicle.offset` (metres across) and `Vehicle.change` (null or the change at this tick); `speed` is the speed now; `vehicleOffset` reads `offset`; `contact.ts`, `crash.ts`, `overtakes.ts` and `race.ts` are unchanged | FR-004: the footprint follows the drawn place; overtakes from places along the road only |
| D6. The signals | Two lamps on the signalling side's front and rear corners in the lamps' `InstancedMesh`, capacity `4 + 4 × MAX_DRAWN_VEHICLES`; the glow in a second `Points` of the same material setup, 2.4 m, created at load and never hidden; the lit colour the palette's `amber`, the unlit a dark amber of the lamps' own table | FR-006, the review's note on capacity (research R6) |
| D7. Debug | `race.traffic.vehicles[]` gains `offset` and `change`; `race.traffic.upcoming` lists the visits about to start near the car; each drawn vehicle gains `offset` and `signal` | FR-007; [contracts/debug-api.md](./contracts/debug-api.md) |
| D8. Spec wording | The review's wording points are fixed in `spec.md` in this PR: SC-004's barrier case dropped, FR-008 names section 9 and the dated decision, "0.3 m" between footprints, the fingerprint's last tick, "ahead of or behind" | Constitution VI: wording fixes go in the next PR that touches the file |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | Asked for by the owner (#110); no new screen, setting or dependency | PASS |
| II | Signals drawn by the game in a palette colour; no asset | PASS |
| III | Changes are functions of the seed and the race tick only (integer hashes, plain arithmetic, a memo of pure results); `RaceState` and the online messages gain nothing; day 1 unchanged; unit tests over seeds | PASS |
| IV, V | Issue #110, spec merged in #117; design document changed in this PR (FR-008); CI, Code Reviewer, Web QA | PASS |
| VI | 8 FRs; one test per acceptance scenario plus the core sweeps SC-001 to SC-003 | PASS |
| VII | Lamps and glow created at load; the larger glow reads at 390 × 844; Reduce effects changes no rule | PASS |
| VIII | Nothing covers the horizon | PASS |

Checked again after the design: no violation.

## Project Structure

```text
src/core/lane-change.ts        new: a visit's timeline, shift, speed, place across, phase and signal
src/core/traffic.ts            visits: candidates, two-stage check, memo; Vehicle.offset and .change
src/render/lamps.ts            signal lamp places and colours (pure)
src/render/lamp-meshes.ts      signal lamps in the instanced mesh, the signal glow Points
src/render/vehicles.ts         drawn at the offset; DrawnVehicle/PlacedVehicle carry the signal
src/render/stage.ts            lamp capacity, signal lamps, drawn signal for the snapshot
src/debug/api.ts, src/main.ts  snapshot fields
tests/core/lane-change.test.ts, tests/core/traffic-changes.test.ts, tests/render/lamps.test.ts
docs/game-design.md, CLAUDE.md, README.md
```

## Validation

[quickstart.md](./quickstart.md).
