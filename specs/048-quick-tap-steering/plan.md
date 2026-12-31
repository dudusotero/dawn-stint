# Implementation Plan: Quick-tap steering and a softer shoulder

**Branch**: `dudusotero/209-quick-tap-steering` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/048-quick-tap-steering/spec.md` (issue #209, merged as 15ad167), the Code Reviewer's notes on PR #216 and the Spec Analyst's notes, all settled below without a spec change.

## Summary

Four tuning changes to the car's rules and the keyboard adapter, all as named constants: a key starts at 6 of the 15 steps and adds 3 a tick (`STEER_FIRST`, `STEER_STEP` in `src/input/keyboard.ts`); the car turns at 45°/s at full steering and top speed (`YAW_RATE_MAX`), never under 60% of that while it moves (`LOW_SPEED_STEER`, applied to the speed's share by the new `speedSteerShare`/`turnRate`); a release turns the car back to the road's direction at 45°/s on a dry road (`RELEASE_RATE`), the lower of that and 16°/s ÷ cover in the snow (`releaseRate`), through the existing `CarState.slideTo`; the shoulder's floor is 50% (`SHOULDER_SPEED_SHARE`), the 3 s becomes `OFFROAD_SECONDS`, and the one off-road slowing rate follows (6.67 m/s²). The title drive's driver and the test drivers invert `turnRate`, so they keep the low-speed floor. The debug snapshot reports the release as a turn everywhere. Tests that pinned the old handling or seeded race ticks are rewritten to spec 048 on purpose; docs and the agent guide follow.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: none added.

**Storage**: unchanged. The race of the day's saved ghost track keeps its format (research R8).

**Testing**: Vitest: a new `tests/core/quick-steering.test.ts` with one test per acceptance scenario and per SC-001 to SC-004 row, on a straight dry road built in the test (research R2); rewritten spec 002, 009 and 018 handling tests; re-pinned seeded addresses and fixtures; a by-hand balance test `tests/balance/steering-balance.test.ts` (`STEERING_BALANCE=1`, SC-006). Web QA plays the build in real time (spec's Build PR requirements).

**Target Platform**: current desktop and mobile browsers.

**Project Type**: static web game (core rules, Three.js view, input adapters).

**Performance Goals**: unchanged; per tick one more `max` and one more `min`.

**Constraints**: deterministic core (only `+ − × ÷`, comparisons; no `Math.max` reliance is needed but it is allowed and already used); `CarState`, `InputCommand`, the status, the away state and the relay messages keep their shape (FR-006).

**Scale/Scope**: about 60 changed lines in `src/` (car.ts, keyboard.ts, autopilot.ts, main.ts, debug/api.ts), about 400 in `tests/` (new tests, rewrites, re-pinned ticks, re-recorded fixtures), docs. **One slice.**

## Notes settled (no spec change)

| Note | Settled by |
|---|---|
| Code Reviewer: SC-003 key-hold length and shoulder start tick | R3: the shoulder test starts the car at top speed with its centre 1 cm past the edge line and `surface` `road` (the tick it crosses), so the slowing starts on its 2nd tick; reads at ticks 60, 120, 180 (167, 134, 101, all within ± 1) and 240 (100). The barrier test starts at the barrier's floor, parallel, `surface` `barrier`, the key toward the road held from tick 0 through the 200 km/h reading (217 ticks, ramp 6, 9, 12, 15); the car's centre is back on the road at tick 67 (1.12 s) and stays on it (offset −4.86 m at 3.62 s, inside the far edge line at −5.25 m). |
| Code Reviewer: order of snow share and low-speed floor | R1: the floor applies to the speed's share only (`speedSteerShare`), then `steerShare(cover)` multiplies: rate = 45°/s × steer/15 × `steerShare(cover)` × max(0.6, speed/40) while moving. Multiplication commutes, so the order never matters; full snow at low speed turns at 0.5 × 0.6 × 45 = 13.5°/s. |
| Code Reviewer: name the off-road 3 s | `OFFROAD_SECONDS` in `src/core/car.ts`. |
| Code Reviewer / Analyst (e): `steerTo` and the test drivers need the low-speed share | `turnRate(speed)` exported from `car.ts`; `autopilot.ts`, `tests/core/nitro-helpers.ts` (`steerTo`), `tests/core/trap-seeds.ts` (`keepOffset`) and `tests/core/places-race.test.ts` divide by it. |
| Code Reviewer: `docs/game-design.md` line 143 | Reworded: in the snow the car answers more slowly and turns back to the road's direction more slowly after a release, the whiter the road; section 8 gains the steering row and the 50% shoulder. |
| Analyst (a): US2 AS1, US3 AS2, SC-002, SC-003 only on a straight road | R2: all row tests use a straight road built in the test (as `tests/core/car.test.ts` does), dry unless the row is a snow row. |
| Analyst (b): spec 002 FR-002/FR-004/SC-001 and specs 009/018 dry release | R5: `tests/core/car.test.ts` ("keeps the offset on release" under 0.05 m; the 35% shoulder) and `tests/core/snow-handling.test.ts` (the dry release at once) are rewritten to spec 048: the release moves the car by the bounded turn (8° at 45°/s: at most 0.45 m at top speed) and then keeps its offset; the shoulder's floor is 50%. |
| Analyst (c): `places-race-main.json` | Re-recorded from this build with its driver using `turnRate` (R6); the test still checks that places change nothing, now against this build's own race. |
| Build finding: a nitro's end shared the off-road rate | R4: on `main` the road's ease from 280 back to 200 km/h used `OFFROAD_DECELERATION` too; at 6.67 m/s² it would take 143 ticks, against spec 033 SC-002's 115. It keeps 8.67 m/s² as `NITRO_EASE_DECELERATION`, so spec 033 is unchanged (Complexity Tracking). |
| Analyst (d): the barrier slows at the shared rate | R4: the barrier's floor (20%), its limit and its parallel turn are unchanged; its slowing rate is the shared off-road rate, 8.67 → 6.67 m/s², so top speed to the barrier's floor takes 4.8 s instead of 3.7 s. Stated here and in the build's release notes. |

## Constitution Check

*GATE: passed before Phase 0, re-checked after Phase 1.*

- I. Simplicity: constants and two small pure functions; no dependency, no screen, no string. Pass.
- II. Original content: numbers of the owner's own issue; no asset. Pass.
- III. Deterministic core: the rules stay in `src/core/car.ts`, a function of the state, the command and the cover; only `+ − × ÷` and comparisons (lint-enforced); `CarState` keeps its fields (`slideTo` now also set on a dry road), the command and the online data keep their shape; the snapshot reports the handling. Pinned seeds are re-pinned to their new ticks, never loosened (SC-005). Pass.
- IV. Spec-driven factory: spec merged (#216); the shoulder change of `docs/game-design.md` section 8 is the owner's approved decision of 2026-12-30 (issue #209) and goes in this build PR. Pass.
- V. Proof of done: unit tests for every scenario and SC-001 to SC-005; Web QA in real time per the spec; label `ui`. Pass.
- VI. Proportionate rigor: 8 FRs, 6 SCs; one test per scenario; the balance is by hand. Pass.
- VII. Desktop and touch: the keyboard gets the ramp; the joystick stays proportional (unchanged code) and gains the turn and the release; QA at the phone sizes. Pass.
- VIII. Living horizon: nothing drawn changes. Pass.

## Project Structure

### Documentation (this feature)

```text
specs/048-quick-tap-steering/
├── spec.md
├── plan.md              # this file
├── research.md          # R1 to R8
├── data-model.md        # constants and the release turn
├── quickstart.md        # how to check it (unit, debug addresses, Web QA)
├── contracts/debug-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/core/car.ts            # constants, speedSteerShare, turnRate, releaseRate, stepCar
src/core/autopilot.ts      # divides by turnRate
src/input/keyboard.ts      # STEER_FIRST, STEER_STEP, nextSteer
src/main.ts                # handling snapshot: release 'turn', releaseRate
src/debug/api.ts           # handling types
tests/core/quick-steering.test.ts      # new: spec 048's scenarios and rows
tests/core/car.test.ts, snow-handling.test.ts, road-days.test.ts, input tests   # rewritten to spec 048
tests/core/*.test.ts with seeded ticks, fixtures                               # re-pinned
tests/balance/steering-balance.test.ts # by hand, SC-006
docs/game-design.md, CLAUDE.md          # docs
```

**Structure Decision**: the existing layout; no new module in `src/`.

## Risk

High tier (dawn-stint: `src/core` determinism, collisions and the overtake count change through the car's path). Every seeded race moves; the tests re-pin their addresses on purpose (SC-005).

## Complexity Tracking

| Addition | Why | Simpler alternative rejected |
|---|---|---|
| `NITRO_EASE_DECELERATION` (one constant, one branch in `stepCar`) | keeps a nitro's end as spec 033 measured it, since spec 048 changes only the shoulder | sharing the new off-road rate would slow the ease to 2.4 s and break spec 033 SC-002 |

## Build decisions

- **Barrier**: the barrier shares the shoulder's slowing rate (`OFFROAD_DECELERATION`, derived from `SHOULDER_SPEED_SHARE` 0.5 over `OFFROAD_SECONDS` 3, so 6.67 m/s² instead of 8.67), so the barrier slows the car more gently too: from top speed down to its floor (`BARRIER_SPEED_SHARE` 0.2, 40 km/h shown) takes about 4.8 s instead of 3.7 s. Kept on purpose: one off-road rate, as on `main`.
- **A nitro's end**: on `main` a nitro's end eased the car from 280 km/h back to 200 km/h at the shared off-road rate. At 6.67 m/s² that would take 143 ticks, past spec 033 SC-002's 115, so the road's ease keeps 8.67 m/s² as `NITRO_EASE_DECELERATION` (see Complexity Tracking); the shoulder and the barrier use the new rate.

- **Protocol version**: `PROTOCOL_VERSION` goes from 47 to 48 (as spec 047 did), since a page steps the others' away cars (`stepAwayCar`) with its own car rules; the relay refuses a page of the old version, which a reload brings up to date.

## Release notes

Steering answers a quick tap at once and the car turns faster (45° a second at top speed, never under 60% of that while moving), then straightens smoothly over a fraction of a second instead of snapping back. The shoulder now slows the car to 100 km/h instead of 70 km/h. Because the barrier shares the shoulder's slowing rate, the barrier also slows the car more gently: from top speed down to its 40 km/h floor takes about 4.8 s instead of 3.7 s. A nitro's end is unchanged. Online rooms under way when the update arrives may end, and a tab opened before it must be reloaded to play online again.
