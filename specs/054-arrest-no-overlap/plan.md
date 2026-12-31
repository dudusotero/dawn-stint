# Implementation Plan: Arrest scene with no vehicle drawn through the player's car or the police car

**Branch**: `plan/054-arrest-no-overlap` (build: `dudusotero/054-arrest-no-overlap`) | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

This change is presentation only. The arrest scene (`src/render/arrest.ts`, specs 028 and 030) gets a plan chosen once at the bust. The plan picks the shoulder (own or other) and the wait (0 to 120 ticks) together with spec 030's stop. The choice comes from a search that runs each candidate ahead on copies, with the drawn traffic reacting under the owner's three rules:

- A vehicle ahead is pushed on. The parked trap car is pushed too, and it then stops at no more than 0.5 m/s a tick.
- The cars wait for their way.
- A vehicle that would run into either car from behind brakes and goes round, away from the shoulder.

The traffic of the scene's 301 ticks is read once from the core's closed form, `trafficBetween`. The same pure stepper that the search runs on copies then runs live beside the ended race. The stage draws the moved vehicles at their moved place, offset and brake lamps. The player's car hit from behind starts the scene at the speed the crash gave it (`Math.max(speedBefore, speedAfter)`).

The prototype (research R2, R7) measures every SC-001 limit as met: ahead 0 of 92, side 0 of 48, officer 0 of 47, and behind 2 of 112 over 15 ticks with none over 36. The search costs at most 13.7 ms against SC-004's 16 ms. No rule, no race state, no save data, no network message and no part of the fixed-tick loop's logic changes.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency.

**Storage**: unchanged (no save data touched).

**Testing**: Vitest. `tests/render/arrest-traffic.test.ts` covers the reactions, the plan and SC-001 to SC-003 over the sweep. `tests/render/arrest.test.ts` keeps spec 030's sweep, now with the plan's shoulder. `tests/ui/arrest-flow.test.ts` covers the skip and the frozen moved places. The shared drivers and the overlap measure go in `tests/render/arrest-helpers.ts`. SC-004 is measured by an opt-in timing test (`ARREST_TIMING=1`) and reported in the PR. Web QA covers SC-006.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game; the relay is untouched.

**Performance Goals**: the plan is chosen on the busting tick in at most 16 ms (SC-004; prototype at most 13.7 ms). After that, each scene tick steps at most a few dozen near vehicles with no allocation. Everything the scene keeps is sized at the bust and dropped with the scene.

**Constraints**:
- `src/core/` is unchanged and only read: `trafficBetween`, `vehicleOffset`, `trapsBetween`, `trapVehicle`.
- A scene whose plan is the own shoulder with no wait and the police car wholly behind stays spec 028's tick for tick, from the start speed of D1 (SC-002).
- Both cars keep spec 030 FR-002's per-tick limits. Moved vehicles keep FR-006's limits.

**Scale/Scope**: about 650 changed lines outside tests and docs. One slice, `Risk: normal`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Start speed of a rear-ended car | In `bustCar`, a crash on the busting tick gives `Math.max(last.speedBefore, last.speedAfter)`. Every other crash is unchanged, since its `speedAfter` is below `speedBefore`. | The owner's assistant's decision (research R7.2): the hit car is pushed, as in every race crash, so the frame-0 wedges open. `tests/render/arrest.test.ts` passes whole with only this line changed. |
| D2. The plan | `ArrestPlan` gains `side` (1 left, −1 right) and `wait` (0 to 120). `today` is true only for the own shoulder with no wait, the police car wholly behind, and spec 028's scene ending as spec 030 FR-001 sets. The car's offset eases from scene tick `wait` to `stop`, and `stop ≥ wait + ⌈1.5·Δ/0.2⌉` (Δ = metres to the chosen shoulder), so the cross never steps more than 0.2 m a tick. A linear scene stops at that tick at the latest; the roll past keeps its bump. `stop ≤ 240`, `length = stop + 60 ≤ 300`. | FR-003, FR-005 (research R2.2). An own shoulder with no wait gives today's numbers exactly. |
| D3. The scene's traffic, read once | New pure module `src/render/arrest-traffic.ts`. `sceneTraffic(race, pursuerId, from, to)` queries `trafficBetween` for the 301 scene ticks over the car's place −160 to +360 m. It drops `outOfRace` and the pursuer, adds the parked trap cars (`trapsBetween`, `trapVehicle`), and keeps per-vehicle typed arrays of place, offset and speed. The search and the live scene read only these arrays. | Research R2.1. Querying per candidate would cost about 0.3 to 1 ms × 22 candidates. |
| D4. The reactions | `stepTraffic(moved, traffic, k, cars, side)`: front to back, after both cars stepped (research R2.4). **Push** (FR-002): a vehicle touched from behind by either car, less than 0.6 m deep along, is put `CLEAR` ahead of it at its speed. Once the car falls back it keeps the metres it was pushed: a traffic vehicle goes on at its own speed, the parked trap car slows at 0.5 m/s a tick to 0 and stays there. **Go round** (FR-004): a vehicle with a car in its way ahead, or one already inside, aims for the car's offset ± (half-widths + 0.3 m) on the side away from `plan.side`, clamped to ±7 m. It moves at up to 0.2 m a tick and brakes at up to 0.5 m/s a tick, only as needed. For a car it is already inside it does not brake. It holds its offset while that step would overlap another vehicle more. Once 2 m wholly ahead of both cars, it eases back to its own offset. **Follow**: a vehicle behind a moved one in its lane brakes behind it. `braking` is kept for the lamps. | The owner's rules 1 and 3 and FR-006. The trap car's push is the owner's assistant's decision (research R7.1). A ramp on the move across failed SC-001 (R2, alternatives). |
| D5. The cars wait for their way | In spec 030's roll past, the rolling car's step across (`rollingOffset`) and the police car's step aside (`waitingOffset`) are held while the next footprint would overlap a drawn vehicle. On a linear scene the car also steps toward `plan.side` at 0.2 m a tick while a parked trap car is in its way ahead. | FR-003 (the police car waits too). The planned wait covers the rest. |
| D6. The search | `planArrest(car, pursuer, traffic)` tries waits 0, 12 … 120, each on the own then the other shoulder (22 candidates). Each runs spec 030's stop search on a 12-tick grid (120, 132 … 240) with that shoulder and wait, then the whole scene on copies with D4 and D5. The first candidate with no tick over 0.25 m after frame 0 that ends as spec 030 FR-001 sets wins. Otherwise the one that ends so with the fewest ticks over wins, the earlier candidate on a tie. **Branch and bound**: a run stops once its ticks over reach the best so far. "Earliest stop" (spec 030 FR-002, this spec's FR-005) is read on the grid. No test of spec 030 pins a roll-past stop: the stops 171 and 230 in `tests/render/arrest.test.ts` are inputs to the marks' test. Spec 028's scene (`todayAt`, nitro stops such as 168) is not on the grid and stays exact. | FR-005. The 12-tick grid did not worsen SC-001; a grid of 1 and 6 costs 113 ms (R7.3). Without the bound the cost is 54 ms (R4). |
| D7. Live scene | `ArrestState` gains `traffic` (D3) and `moved` (a fixed list, sized at the bust, of `MovedVehicle` with `d`, `a`, `speed`, `braking`, `kind` and the previous tick's `d` and `a`). `stepArrest` steps the cars, then `stepTraffic`, with the narrow-screen `fit` applied to the pursuer, so on a narrow screen the traffic reacts to the drawn pursuer. `skipArrest` and `over` freeze everything. `startArrest(race, car, pursuer)` takes the ended race (traffic plan, seed, `outOfRace`) from `loop.ts`'s `stepPolice`. | FR-007: a moved vehicle stays put until the result covers it. On frame 0 nothing has moved. |
| D8. Drawing | `loop.ts`'s `poseBetween` hands the stage the scene's moved list with `t`. `vehicles.update` takes an optional `moved` lookup by id, interpolated between the previous and current `d` and `a`. It draws such a vehicle at place + d, offset + a, its wheels and lean from that place, its soft shadow with the clone, and its tail lamps braking while `braking`. Traffic lamps (`lamps.ts`) take the braking flag they already have for the player's car. While watching (online) the scene is dropped by `setDrive`, so nothing moved carries over. | FR-006, FR-007. Reduce effects reads nothing new (FR-007). |
| D9. Debug | `police.scene` gains `plan` (`wait`, `side` `left`/`right`, `otherShoulder`) and `moved` (`id`, `along`, `across`, `kind` `pushed`/`round`/`follow`, `braking`). Each drawn vehicle gains `place` and reports `brakeLamps` as drawn. See [contracts/debug-api.md](./contracts/debug-api.md). | FR-008 |
| D10. Spec 054 fix, in the slice PR | spec.md: remove the trap-car Clarification, FR-003's last sentence about it and the matching Assumption. FR-002 gains the parked trap car (pushed on, then stops at no more than 0.5 m/s a tick and stays where it stopped) and the player's car hit from behind (`max(speedBefore, speedAfter)`). In SC-002, "tick for tick" holds from that start speed in rear-end crashes. SC-001's and SC-004's limits stay. | The owner's assistant's decision (research R7.4). It rides in the build PR, not a PR of its own. |
| D11. Docs | `docs/game-design.md` section 8's "Police pursuit" row: no vehicle is drawn through either car in the arrest scene. `CLAUDE.md`: the arrest scene passage and the pursuit polish addresses, with quick addresses for ahead (seed 143), side (seed 142), hit from behind (from the sweep, e.g. `brakeRight` seed 102 at 9289) and the officer's bust (`?day=2&seed=5`). | FR-008 |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new screen, string, dependency or service. One new pure module. | Pass |
| II. Original content | No asset or text added. | Pass |
| III. Deterministic core | `src/core/` untouched and only read. The scene stays beside the ended race and never writes it. The race state at every scene tick equals the busting tick's, and the rules' traffic is unchanged (SC-003, tested). Nothing of the scene is sent. | Pass |
| IV. Spec-driven | Issue #240, spec 054 merged (#243). Spec fix D10 and the design row D11 ride in the build PR, as FR-008 and the decision ask; no decision of `docs/game-design.md` changes. | Pass |
| V. Proof of Done | Unit tests per acceptance scenario, SC-001 to SC-003 over the sweep, SC-004 measured; Web QA for SC-006 (label `ui`). | Pass |
| VI. Proportionate rigor | 8 FRs and 6 SCs (spec). The sweep runs once in the suite, and the timing is opt-in. QA is each scenario once. | Pass |
| VII. Desktop and touch | The skip by key or tap is unchanged. Web QA at 1280 × 720 and by touch at 390 × 664 and 360 × 640. The work per frame is bounded (D7). | Pass |
| VIII. Living horizon | The camera follows as spec 028 sets; the caption's place is unchanged. | Pass |

Post-design re-check: unchanged, Pass.

## Project Structure

### Documentation (this feature)

```text
specs/054-arrest-no-overlap/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/render/arrest.ts          # bustCar start speed, plan side and wait, search with traffic, holds, live traffic step
src/render/arrest-traffic.ts  # new, pure: scene traffic read once, the reactions, the overlap count
src/loop.ts                   # startArrest given the ended race; the moved list in the pose
src/render/stage.ts           # the moved list to vehicles.update; snapshot fields
src/render/vehicles.ts        # moved place, offset, wheels, lean, shadow, braking lamps
src/render/lamps.ts           # traffic tail lamps braking (existing flag)
src/main.ts, src/debug/api.ts # police.scene.plan and moved; drawn vehicle place and brakeLamps
tests/render/arrest-helpers.ts, tests/render/arrest-traffic.test.ts, tests/render/arrest.test.ts, tests/ui/arrest-flow.test.ts
docs/game-design.md, CLAUDE.md, specs/054-arrest-no-overlap/spec.md
```

**Structure Decision**: the existing single web project. The change stays in the arrest scene's modules, the traffic drawing and their consumers.

## Slicing

One slice (the owner's rule: one unless the PR passes about 1,500 changed lines outside tests, docs and generated files; the estimate is about 650). **Risk tier: normal.** It touches no `src/core/` determinism, collision, overtake count, fixed-tick loop logic or save data. `loop.ts` only passes the ended race to the scene and the moved list to the pose.

## Complexity Tracking

None.
