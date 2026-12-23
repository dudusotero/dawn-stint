# Research: Police pursuit polish

Read in the code of `main` at `89f0d98` (spec 028 merged, constitution 1.3.1). "Read" means the code or the merged specs; the spec's measured numbers are its own and the build confirms them (SC-001).

## R1. Where the ids out of the race live, and the order in `stepRace`

**Decision**: `PoliceState.outOfRace: readonly number[]` (in the order the pursuits started), appended by `afterCrash` when it starts a pursuit. In `stepRace`, the contact's `before` and `now` lists, traffic and trap cars alike, leave out `state.police.outOfRace` (the list as it stood before this tick); after `afterCrash`, the overtake count's `near` leaves out the new list. `isOutOfRace(police, id)` is a linear `includes` over a list that holds one id per pursuit (at most a few per race).

**Rationale**: Clarification 2 says the hit tick's own contact is resolved as today and the count drops the vehicle from the hit tick: filtering the contact with the list before the tick and the count with the list after it gives exactly that. `updateOvertakes` rebuilds `sides` from the vehicles it is given, so a vehicle left out of `near` is forgotten at once and can never count +1 or −1 again; spec 027's tracking reads `overtakes.sides`, so it never sees it either. `awayRace` (`src/net/ghost.ts`) copies `police` whole, so the away state carries the ids with no new code path. The bust check runs before `afterCrash`, so a busting crash appends nothing (the race ends there).

**Alternatives**: a top-level `RaceState.outOfRace` (one more field to copy in `awayRace`, in `isAwayState`'s keys and in every hand-made state of the tests); filtering inside `trafficBetween` (would change the traffic's functions, which FR-001 forbids and other pages use).

## R2. The away state's cap

**Decision**: `isPoliceState` accepts `outOfRace` as an array of at most `MAX_OUT_OF_RACE` = 256 distinct integers, each a traffic id (the range `isInt(…, −0x7fffffff, 0x7fffffff)` already used for `pursuit.vehicleId`) and, when `pursuit` is not null, its `vehicleId` the last element. A state with more, or a malformed one, is refused like any malformed away state: the page drops it and `awayRace` returns null, so that car's ghost goes on from its last status as spec 013 does today.

**Rationale**: review note on PR #128. 256 is unreachable: pursuits start at least 901 ticks apart (`afterCrash`), so 256 need over 21 race days of back-to-back police hits with no bust; 256 ids add about 2.3 KB, well inside `AWAY_LIMIT` (8 192).

## R3. The pursuer as a stepper beside the race

**Decision**: `src/render/pursuer.ts`, pure, stepped by the loop on every race tick (in `tick()`, beside `stepLively`) from the race state after the tick, and reset when the drive changes. It reads the pursuit from `state.police`; on the hit tick (`pursuit.start === state.tick`) it starts from the hit vehicle as the traffic gave it on that tick (`vehicleAt(plan, id, tick)` for a traffic car, `trapVehicle(trapOf(seed, id − TRAP_ID))` for a trap car), with its place, its offset (`vehicleOffset`) and its speed. The pose carries the previous and the current tick's pursuer, and the stage interpolates between them as it does the car, so frames between ticks never jump. During the online watching view and on ghosts there is no pursuer (as today).

**Rationale**: Clarification 5 makes the path presentation; a closed form of the tick cannot follow the player's lane changes with a lag, nor leave each kind of hit continuously. A stepper beside the race is the pattern spec 010 proved (`lively.ts`): the race state is the same with or without it.

**Per-tick limits**: every step ends with clamps in this order: speed to `[0, 50]` m/s and within ±0.5 m/s of the last tick's; place advanced by speed / 60 (≤ 0.83 m per tick, under FR-002's 1.0 m); offset within ±0.2 m of the last tick's. The getaway's drop-back and the arrest scene use the same clamps.

**Hit kind**: from the two race states around the hit: `trap` for a trap id; else from the contact the rules resolved, read from the hit vehicle's place and offset against the car's at the end of the hit tick: more than 2.0 m across → `side`; else ahead of the car → `behind` (the player ran into it), behind the car → `ahead` (it ran into the player). The spec's measured places (4.0 m ahead after a hit from behind, 2.32 m across after a side or trap hit, 4.0 m behind after a hit carried ahead) separate the kinds with margin.

## R4. Never through the player's car

**Decision**: a footprint guard after the clamps: the pursuer's 2.1 × 4.2 m footprint (spec 005's car footprint, which `trapVehicle` uses) and the car's are separated if `|Δplace| ≥ 4.2` or `|Δoffset| ≥ 2.1` (the road is treated as straight over a few metres, as `contact.ts` does). While they would overlap, the step keeps the pursuer's last offset gap from the car (moving aside, away from the car) and matches the car's along-motion until it clears. The tests replay every hit of the spec's table from the hit tick − 1 to the end + 120 and assert no overlap and the limits (SC-002).

**Rationale**: the car's hardest deceleration outside a crash is under 30 m/s² (`BRAKE_DECELERATION` 16 m/s², the off-road slowing 8.7 m/s², `src/core/car.ts`), so the pursuer can always match it within the 0.5 m/s per tick cap; a crash during the chase busts and moves to the scene (R7), where the car slows evenly.

## R5. The start, by kind, and braking after a rear hit

**Decision**:

- `behind` (the police car 4.0 m ahead, same lane): it brakes at the cap and moves aside toward the lane away from the car's side of it (toward the road's centre when the car is centred, its centre never more than 7 m from the road's centre line (`SHOULDER`, the car's own reach toward a barrier)), 0.2 m per tick, until `|Δoffset| ≥ 2.1`; the car then goes by.
- `side` (alongside, 2.32 m across): it keeps its offset and slows until its front is behind the car's rear (`Δplace ≤ −4.2`).
- `ahead` (4.0 m behind): it slows; it is already behind.
- `trap` (parked, speed 0, 6.5 m right, nose at the car's tail): it accelerates at the cap once the car is past it, staying on the shoulder until wholly behind.

Then every kind closes on the chase slot (gap per D8, the lagged offset): the along speed is the car's plus a correction toward the slot, capped. It is `chase` from the first tick within 0.5 m of the lagged offset and 7 to 9 m behind, which the replays show by the hit + 150 (+ 180 for a trap).

**Braking after a rear hit (review note)**: the pursuer never reverses. If the player brakes and stops with the police car still ahead (the car stops about 15.5 m after the hit with the brake held, while the police car needs about 10 m to stop from 24 m/s at the cap), the pursuer stops beside the car, clear of it, and waits; FR-002's deadline then counts from the tick the car's centre passes the pursuer's. Settling within 150 ticks of the hit cannot be met without reversing in that case, and a police car backing up past the player looks wrong; the case is covered by a scripted unit test (brake held from the hit) that asserts no overlap, the limits, and settling within 150 ticks of the pass. A bust during such a start goes to the scene from wherever the pursuer stands (R7). This is the plan's reading of FR-002 for a case the spec's no-key seeds never reach (`/speckit-analyze` F1); the spec's requirements are unchanged.

## R6. The chase

**Decision**: gap `8 + 0.5 · sin(2π · (tick − settle) / 420)` (a span of 1 m over 420 ticks, so at least 0.5 m over any 300 ticks, and 7.5 to 8.5 m); the pursuer's speed is the car's plus `k(gap error)` capped by the limits, and the gap is floored at 7 m: when the car brakes, the pursuer brakes too (up to 30 m/s², more than the car can). The lagged offset is a first-order lag of the car's offset with time constant 0.25 s (after a 3.5 m step the gap falls under 0.3 m at about 0.6 s, inside FR-003's 0.3 to 1.5 s, tested), then the 0.2 m per tick clamp, then spec 026's `pursuerOffset` easing on a narrow screen (applied as a target, so the easing too moves within the clamp). The lean: lateral acceleration from the offset's second difference plus the road's curvature × speed², `0.4°` per m/s², at most 3°, changed by at most 12°/s, as `lively.ts` leans the player's car (`LEAN_PER_ACCEL`, `LEAN_MAX`, `LEAN_RATE` reused).

`Math.sin` is allowed here: `src/render/` is not the core.

## R7. The arrest scene's clock and the page's flow

**Decision**: `ArrestState` is created by the loop on the tick a race ends with `reason === 'busted'` (offline and online) from the car's place and offset at the bust, its speed before the busting crash (`crash.last.speedBefore`, not the crash's capped speed, so the drawn car never stops dead in front of a pursuer that cannot brake as hard as a crash does) and the pursuer's state then. Offline, the race drive keeps returning the same ended state, so each further loop tick advances `k` by one up to 180; the debug `pause()` stops ticks and a hidden page stops the loop (as today), and `step(n)` advances it. Online, the drive is clocked: `k = min(180, ⌊roomTick⌋ − bustTick)`, the pursuer stepped once per whole tick reached, so a page shown again after 180 ticks finds it over at once. The car: speed `v₀ · (1 − k / 120)` until 120 then 0, place its integral, offset `o₀ + (±6.5 − o₀) · smoothstep(k / 120)` with the side of `o₀` (right at exactly 0); its change per tick stays under 0.2 m across for every bust offset from −5.65 to +5.82 m only if the smoothstep's slope `1.5 / 120 × Δ` ≤ 0.2, true for any Δ ≤ 16 m. The pursuer: stage `arrest`, target 7 m behind the car's drawn place at the car's offset eased by `pursuerOffset`, within the limits and the footprint guard; stopped from scene tick 120. The camera's aim point is the drawn car's place, moving forward only.

**Page flow**: offline `checkRaceEnd` saves the best at once (Clarification 11) and, for a bust, arms the scene instead of opening the result; at `k = 180` or a skip, `feed({ kind: 'raceEnded' })`, `showResult()` and the panel's 300 ms opacity transition. Online, `onOwnEnd` for the own car's `busted` end stores the end and waits for the scene's end (or a skip), then runs today's path: the 4 s notice, then `startWatching()`, or the standings when the race is over. `?race=1`: the scene plays, the last picture stays.

**Skip**: while the scene runs, a window `keydown` that is not a repeat and whose key was not held at the bust, or a `pointerdown` anywhere, ends it and is stopped there (so neither the pause, the race menu nor the result's buttons see it); the result then takes spec 017's `TAP_GUARD_MS` after a pointer skip and ignores keys held as it opens, as today.

## R8. A new room race during the scene

**Decision**: a `start` from the room while the busted page's scene runs (a Rematch the host pressed on the standings) ends the scene at once with no result, notice or watching, and `setUpOnlineRace` replaces the race as today, going to its countdown. Review note on PR #128; the spec leaves it open, and this is the only order that keeps every page on the same countdown.

## R9. The getaway notice

**Decision**: `fine-dom.ts` draws either the fine or the getaway in the same slot of `fineLayout`: the getaway for the 180 race ticks from a clean `pursuit.end` (the race not ended at that tick), the fine for its 180 ticks; when both are inside their window, the one with the later start tick shows. Not drawn while watching. Its text `text.gotAway`: "You got away!" / "Escapou!".

## R10. Tests that change

As the spec's Notes for the plan list, measured with FR-001's rule: `tests/core/pursuit.test.ts` (seed 26 no longer busted at 1004), `tests/core/achievements-more.test.ts` (seed 26 earns `cleanGetaway` at 1828), `tests/audio/siren.test.ts` (the busting crash cue on seed 121 at 1438), `tests/net/standings.test.ts` (own bust on seed 121), `tests/net/ghost.test.ts` (the away state's new field), four in `tests/core/contact.test.ts` and the helper `overlapsAny` in `tests/core/race-helpers.ts` (skip the ids out of the race). Spec 026's `pursuerGap` tests are replaced by the stepper's.

## R11. Size

Estimated changed lines outside tests, docs and generated files:

| Part | Lines |
|---|---|
| core (`police.ts`, `race.ts`) | 50 |
| `protocol.ts` | 20 |
| `render/pursuer.ts` (new) | 300 |
| `render/arrest.ts` (new) | 140 |
| `police-look.ts`, `vehicles.ts` | 90 |
| `stage.ts` (poses, camera aim, police view) | 140 |
| `loop.ts` | 60 |
| audio (`race-mix.ts`, `race-audio.ts`) | 60 |
| UI (`text.ts`, `arrest-layout.ts`, `arrest-dom.ts`, `fine-dom.ts`, `style.css`) | 200 |
| `main.ts` (flow, skip, online, room start) | 220 |
| `debug/api.ts` and snapshot wiring | 120 |
| **Total** | **about 1 400** |

## R12. Slicing and risk

**Decision**: one slice (about 1 400 lines, under the factory's 1 500 line split threshold), `Risk: high`: FR-001 changes the collisions and the overtake count of the core and the away state's parse (PROJECTS.md's high-risk areas), and the end flow touches the saved best and the online end. Should the build run clearly past 1 500 lines, the split line is the spec's own: slice 1 = User Story 1 (Phases 2 to 3 of tasks.md and their Phase 5 tasks), slice 2 = User Story 2 (Phase 4 and the rest), each playable alone.

## R13. Quick starts for the owner's preview

From the spec's Notes for the plan (measured with no key held): `?seed=55`, Play: hit about 7 s in (tick 445), clean getaway about 22 s in (1345); `?seed=121`, Play: hit about 19 s in (1169), busted about 24 s in (1438) with the arrest scene; `?debug=1&day=2&seed=5`, Play: the trap car is hit about 37 s into day 2 (13 050) and the bust follows about 8 s later (13 542). These go into the release's approval request (FR-008) and [quickstart.md](./quickstart.md).
