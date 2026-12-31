# Research: Arrest scene with no vehicle drawn through the player's car or the police car

**Feature**: `054-arrest-no-overlap` | **Date**: 2026-12-31 | **Status**: prototype done; decided (R7: the parked trap car is pushed on, the player's car hit from behind rolls on at the speed the crash gave it, a 12-tick search grid)

This is the time-boxed prototype that the spec review asked for (PR #243, round 2, notes on FR-004 and SC-004). It measures FR-005's choice of shoulder against SC-001, including spec 030's roll past (the police car beside or ahead at the bust) and the officer's bust, and it measures SC-004's cost of the real search. The prototype code is throwaway and is not committed. It was a copy of `src/render/arrest.ts` with the plan's shoulder and wait added, plus one module for the traffic's reactions and the search. It is described here so the build can redo it cleanly.

## R1. The measure

- Busts: `toBust` of `tests/render/arrest-helpers.ts` with the pursuer stepped as the loop steps it. Day 1, seeds 1 to 160, scripts `none`, `brake45`, `brake90` and `brakeRight` give 252 arrests (ahead 92, side 48, behind 112). Day 2, seeds 1 to 80, the same scripts, keeping only officer busts, give 47 arrests. The kind is the spec's Clarification (side when the stretches overlapped along on the tick before the bust).
- Overlap: the spec's depth (the smaller of the along and across reach into each other) of every drawn vehicle (window −26 to +116 m around the scene's car, without `outOfRace` and the pursuer, plus parked trap cars) against the player's car (1.95 × 3.83 m) and the police car (2.1 × 4.2 m), on every scene tick from 0. Ticks over 0.25 m are counted in total.
- Sanity check: with the reactions off, the prototype reproduces the spec's Context exactly: seed 143 2.17 m over 80 ticks, seed 142 2.24 m over 66, seed 102 1.96 m over 68, seed 55 1.87 m over 79, and officer seeds 5 (1.70 m) and 38 (1.85 m).

## R2. The approach prototyped

Decision: one plan chosen at the bust by a search over (wait, shoulder). Each candidate is run ahead on copies with the traffic reacting, and the traffic of the scene's 301 ticks is queried once. The numbers in R3 are from the first run; R7 records the decision that followed and the final numbers, which supersede R3 and R4.

1. **Traffic once**: `trafficBetween` for each of the 301 scene ticks over the car's place −160 m to +360 m, kept as per-vehicle arrays of place, offset (`vehicleOffset`) and speed. Parked trap cars are added at their fixed place. Every candidate reads these arrays and never queries the traffic again.
2. **Candidates**: waits 0, 6, 12 … 120 ticks (21 values) × {own shoulder, other shoulder}, in the order FR-005 sets (by wait, own shoulder first), so at most 42 runs. For each one, spec 030's search runs as today with the shoulder and the wait given. The cross is eased from the wait to the stop, and the stop moves out to `max(stop, wait + ceil(1.5 × Δ / 0.2))`, Δ being the metres to the chosen shoulder, so the cross never exceeds 0.2 m a tick. A plan with the own shoulder and no wait is spec 028's or spec 030's scene unchanged.
3. **Winner**: the first candidate with no tick over 0.25 m after frame 0 that ends as spec 030 FR-001 sets. Otherwise the candidate that ends so with the fewest ticks over 0.25 m (ties go to the earlier candidate). **Branch and bound**: a run stops as soon as its count of ticks over reaches the best count found so far, since it can no longer win. This changes no result and cuts the cost by about 4 to 5 times.
4. **Reactions** (front to back each tick, after both cars have moved):
   - *Pushed on* (FR-002): a vehicle with a car behind it in its way, touching by less than 0.6 m along, is placed `CLEAR` (0.05 m) ahead of that car at the car's speed. Once the car falls back, it takes its own speed again and keeps the metres it was pushed.
   - *Brake and go round* (FR-004): a vehicle with a car in its way ahead (across gap under `hw + 0.3` m, within `hl + 1.2 s × closing speed + 2 m`), or a vehicle already inside one, goes round on the side away from the plan's shoulder. Its target offset is the car's offset ± (`hw + 0.3`), clamped to ±7 m. It moves at up to 0.2 m a tick with no ramp (the ramp is R4). It brakes at up to 0.5 m/s a tick only as much as needed not to reach a car or a moved vehicle ahead in its way (`v ≤ v_ahead + √(2 · 30 · (gap − 0.3))`). For a car it is already inside it does not brake: only moving across gets it out. It holds its offset while the move across would overlap another vehicle more. Once wholly 2 m ahead of both cars, it eases back to its own offset and keeps the metres it lost.
   - *Followers*: a vehicle with a moved vehicle ahead in its lane brakes behind it the same way.
   - *The cars wait for their way*: in spec 030's roll past, the rolling car's step across and the police car's step aside (`waitingOffset`) are held while they would overlap a drawn vehicle. Both are reactive holds on top of the plan's wait. On spec 028's eased scene, the car also dodges at 0.2 m a tick toward the plan's shoulder while a parked trap car is in its way ahead.

Alternatives considered:

- **The owner's assistant's simulator** (`prisao-plano`): its vehicle behind is clamped to the car's tail, which is a stop far above 0.5 m/s a tick, and it moves across at 0.067 m a tick. It does not model the roll past or the officer's bust. Its 5 of 111 figure cannot be compared to FR-006's limits.
- **A ramp on the move across** (0.04 m a tick², i.e. 0 to 0.2 m a tick in 5 ticks): it puts 19 of 112 hits from behind over 15 ticks (limit 5). FR-006 limits only the step (0.2 m a tick), so the ramp is dropped.
- **A wait step of 1 tick** (242 candidates): it costs about 6 times more, and the 6-tick grid found the same winners in every case looked at.

## R3. First results (SC-001), before the decision of R7

The prototype's last state is no ramp, the bound on, and the trap car never moving (as FR-003 says now). Ticks are counted in total.

| Kind | Arrests | Today: over 0.25 m | Prototype: over 0.25 m after frame 0 | More than 15 ticks | More than 36 ticks | Most ticks | Other shoulder | Median wait | Longest scene | SC-001 limit | Fits |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ahead | 92 | 89 | **0** | 0 | 0 | 0 | 0 | 0 | 180 | none | yes |
| side | 48 | 20 | **0** | 0 | 0 | 0 | 19 | 0 | 220 | none | yes |
| behind, all | 112 | 112 | 87 | **5** | **0** | 23 | 67 | 0 | 230 | ≤ 5 over 15, none over 36 | yes, at the limit |
| behind, police car behind | 46 | | 38 | 2 | 0 | 23 | 27 | 0 | 180 | | |
| behind, police car beside or ahead (roll past) | 66 | | 49 | 3 | 0 | 18 | 40 | 0 | 230 | | |
| officer | 47 | 19 | **2** | 1 | 0 | 25 | 3 | 0 | 285 | none after frame 0 | **no** |

- **Police car ahead included**: the roll past is in the behind numbers above (66 of the 112). On its own it gives 3 over 15 ticks and at most 18 ticks. Without the roll past (police car behind) it gives 2 over 15 ticks and at most 23 ticks.
- **The shoulder choice is the lever that matters**: the other shoulder wins in 67 of the 112 hits from behind and in 19 of the 48 side crashes. The wait is 0 in the median and used in 20 of the 299 arrests (the most was 102 ticks). Reactions without the search (own shoulder, no wait, everything else on) leave 106 of the 112 hits from behind over 0.25 m and 20 of the 48 side crashes. The search brings the side crashes to 0.
- **The 5 hits from behind over 15 ticks** (16 to 23 ticks, all `brakeRight`: seeds 117, 129, 141, 146, 148) are frame-0 wedges. The car has been steered toward the shoulder and the police car is beside it or just behind, so the hitter is inside one of them on frame 0 and every way out crosses the other car's footprint. No candidate does better.
- **The two officer busts that fail**: day 2, seed 59 `none` (bust 14 390) and seed 43 `brake90` (bust 19 466). Both are officer hits **during a pursuit** (the pursuer is the chasing car, not the trap car). The car rolls on at 20 to 24 m/s from about −5.7 to −7.0 m across, with the parked trap car only 5.4 to 6.1 m ahead on the same shoulder. To pass it, the car needs 1.2 to 2.5 m across within about 2 m along: at 0.2 m a tick that takes 6 to 13 ticks, and the gap closes in 4 to 5. Stopping short needs a fall of about 1/3 m/s a tick over 60 to 70 ticks. Seed 59 also has a van beside it on the left. So with the parked trap car fixed and spec 030 FR-002's limits on the car, no plan can keep them apart (25 ticks over 0.25 m in seed 59, 5 in seed 43, up to 1.91 m). The cause is geometry, not the search.
- **Option measured**: if the parked trap car may be **pushed on like any vehicle** (owner's rule 1), and then slow at 0.5 m/s a tick and keep its new place, the officer busts go to **0 of 47** and nothing else changes (ahead 0, side 0, behind 5 over 15 ticks and none over 36). That is against the spec's Clarification "A trap's police car parked on the shoulder … Neither: a parked trap car never moves" and against FR-003's "A parked trap car on a shoulder is never moved". That Clarification was auto-answered by the spec agent, not decided by the owner, and the owner's rule 1 does not exclude the trap car. Other ways out: let those busts overlap after frame 0 within an allowance like the hit from behind's, or let the car step across faster than spec 030 FR-002 allows. Each one changes the spec, so the plan stops here (task rule: the spec's limits are not changed by the plan).

## R4. First cost (SC-004), before the decision of R7

- With the search as above and best of 7 runs warmed, Node on the factory machine, unoptimized prototype code (arrays sorted and copied per tick), the largest times are: side 11.6 ms, behind 9.9 ms, officer 8.5 ms, ahead 2.0 ms. All are under the 16 ms budget. With the trap car pushed (one run, not best of 7) the largest was 14.6 ms.
- Without the bound, the same code takes up to 54 ms. The bound is needed.
- The build has headroom: no sorting or array copying per tick, the near vehicles kept in a fixed list, and the traffic arrays reused.

## R5. FR-006 notes from the prototype

- A vehicle pushed on takes the car's speed at once (FR-002's exemption). Measured pushes go up to about 8 m ahead of the vehicle's own place.
- The first run broke a per-tick limit in 3 of the 299 arrests (one side, two behind) and drew a moved vehicle into another vehicle over 0.25 m in 2 (one officer, one behind). The final run (R7) breaks a per-tick limit in 4 (one side, three behind) and draws no moved vehicle into another. In those cases the move across was held after the step was taken, or a follower was faster than the room left. The build's per-tick checks (`playScene`'s, extended to moved vehicles) must catch these, and the fix is local (hold before stepping, brake earlier).

## R6. Slicing and tier

- One slice: the scene's plan and its traffic reactions (`src/render/arrest.ts`, a new pure `src/render/arrest-traffic.ts`), drawing the moved vehicles (`vehicles.ts`, `lamps.ts` brake lamps for traffic), the debug fields, the tests and the docs. Estimate: well under 1,500 changed lines outside tests and docs.
- Risk tier: **normal**. It touches no `src/core/` rule, collision, overtake count, fixed-tick loop or save data. It only reads the core's closed-form traffic. `loop.ts` changes only in passing the scene what it needs, not in the tick logic.

## R7. Decision after the first results, and the final numbers

The owner's assistant decided, within the owner's autonomy for this feedback (2026-12-31):

1. **The parked trap car is pushed on like any vehicle** (owner's rule 1): touched by either car, it takes that car's speed, then slows at no more than 0.5 m/s a tick and stays where it stopped, to the scene's end. No allowance is added for officer busts, and the car steps across no faster than before.
2. **The player's car hit from behind is pushed too**, as in every race crash: in `bustCar` (`src/render/arrest.ts`), when the crash is on the busting tick, the scene's start speed is `Math.max(last.speedBefore, last.speedAfter)`. Other crashes are unchanged, because their `speedAfter` is below `speedBefore`. The car that was hit therefore rolls away from the hitter at the speed the crash gave it, and the frame-0 wedges open by themselves. With only that line changed on `main`, `tests/render/arrest.test.ts` passes whole (18 tests, run in this worktree).
3. **Search grid of 12 ticks**: waits 0, 12 … 120 (11 values) × 2 shoulders, and spec 030's stops 120, 132 … 240 (`STOPSTEP` 12). This grid did not worsen any SC-001 number. A grid of 1 tick for the stops and 6 for the waits costs up to 113 ms.
4. **The spec follows in the slice PR**, in a task of its own (tasks.md T001). The trap-car Clarification, the last sentence of FR-003 and the matching Assumption go. FR-002 gains the parked trap car (stops at no more than 0.5 m/s a tick, stays where it stopped) and the player's car hit from behind. In SC-002, "tick for tick" holds from the new start speed for rear-end crashes. The limits of SC-001 and SC-004 do not change.

Final numbers, confirmed with this prototype plus both changes (`ACC=0.4 PUSH=1 PUSH_TRAP=1 BOUND=1 STOPSTEP=12 WAITSTEP=12 REPS=5`: the move across uncapped below FR-006's 0.2 m a tick, so with no ramp). The sweep has 299 arrests, and times are the best of 5 warmed runs, Node on the factory machine:

| Kind | Arrests | Today: over 0.25 m | Final: over 0.25 m (any tick) | More than 15 ticks | More than 36 ticks | Most ticks | Over 1 m | Other shoulder | Median wait (most) | Scene length median (max) | Largest choice time | SC-001 | Fits |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ahead | 92 | 89 | **0** | 0 | 0 | 0 | 0 | 0 | 0 (0) | 180 (180) | 2.2 ms | none | yes |
| side | 48 | 20 | **0** | 0 | 0 | 0 | 0 | 19 | 0 (108) | 180 (226) | 8.2 ms | none | yes |
| behind, all | 112 | 112 | 50 (46 after frame 0) | **2** | **0** | 28 | 13 | 71 | 0 (120) | 210 (264) | 13.7 ms | ≤ 5 over 15, none over 36 | yes |
| behind, police car behind | 46 | | 31 | 0 | 0 | 15 | | 24 | | (223) | 7.6 ms | | |
| behind, police car beside or ahead | 66 | | 19 | 2 | 0 | 28 | | 47 | | (264) | 13.7 ms | | |
| officer | 47 | 19 | **0** | 0 | 0 | 0 | 0 | 0 | 0 (0) | 180 (288) | 2.9 ms | none after frame 0 | yes |

- The two hits from behind over 15 ticks are both `brakeRight` with the police car beside or ahead: seed 52 (28 ticks) and seed 117 (21 ticks). The median over those over 0.25 m is 4 ticks.
- **SC-004**: the largest choice time is 13.7 ms (the owner's assistant measured 13.0 ms with the same files; the difference is timing noise), under the 16 ms budget, with branch and bound and unoptimized code. Officer busts take at most 2.9 ms (today 4.25 ms); day-1 busts take at most 13.7 ms (today 0.43 ms). The build keeps the bound and the 12-tick grid. Its leaner loops (no per-tick sort or copy) give it margin, and its PR measures SC-004 again (tasks.md).
- The 4 arrests with a broken per-tick limit (R5) are for the build's per-tick checks to catch and fix locally.
