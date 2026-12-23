# Implementation Plan: Police pursuit polish

**Branch**: `dudusotero/028-police-polish` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

One small rule and a body of presentation. The rule (FR-001): `PoliceState` gains `outOfRace`, the ids of every vehicle whose crash started a pursuit; `stepRace` leaves them out of the contact (from the tick after the hit) and out of the overtake count (from the hit tick itself), and the traffic is untouched. Everything else is presentation computed beside the race, never stored in it: a pure pursuer stepper (`src/render/pursuer.ts`) that the loop steps on every race tick, as it steps spec 010's lively details, takes the hit car from its place, offset and speed at the hit through the start, the chase and the getaway within FR-002's per-tick limits; a pure arrest scene (`src/render/arrest.ts`) counted in the loop's ticks after a busting tick moves the car to the shoulder and stops the pursuer behind it; the page shows the result (or, online, the notice and the watching view) only after the scene, while the best is saved and the end is reported at the crash as today. The vehicles' drawing skips the ids out of the race on the player's own page, so one police car shows. The siren fades in over 60 ticks and winds down over the scene; "You got away!" takes the fine notice's slot for 180 ticks.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency.

**Storage**: unchanged keys and shapes; the best result is saved on the frame after the busting tick, as today.

**Testing**: Vitest: the rule (`tests/core/out-of-race.test.ts`, SC-001, and the nine updated tests named in the spec's Notes for the plan), the pursuer stepper replaying every hit of the spec's table (`tests/render/pursuer.test.ts`, SC-002), the arrest scene and its audio, layouts and skip (`tests/render/arrest.test.ts`, `tests/ui/arrest-layout.test.ts`, `tests/ui/getaway-layout.test.ts`, `tests/audio/siren.test.ts`, `tests/ui/arrest-flow.test.ts`, SC-003), the away state's parse (`tests/net/protocol.test.ts`) and the online order (`tests/net/standings.test.ts`, SC-006's unit part); Web QA for SC-004 to SC-006.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game with the online relay; the relay is unchanged (it never parses the away state's police; `isAwayState` runs on the pages).

**Performance Goals**: no allocation per frame: the pursuer and the scene are a few numbers stepped in place; the drawn traffic skips ids by a lookup in a list of at most a handful; nothing created during a race.

**Constraints**: the traffic and spec 011's day-one fingerprints unchanged; deterministic arithmetic only in `src/core/`; the status message gains no field; the away state's exact parse accepts at most 256 ids; at most 3 lights, no new shader program, no new draw object.

**Scale/Scope**: about 1 400 changed lines outside tests, docs and generated files (research R11); one slice, `Risk: high` (research R12).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Where the ids live | `PoliceState.outOfRace: readonly number[]`, in the order the pursuits started; `afterCrash` appends the hit id when it starts a pursuit | FR-001, Key Entities. Inside `police` rather than a new `RaceState` field: `awayRace` already copies `police`, the away parse already checks it exactly, and every hand-made state in tests that spreads `createPoliceState()` keeps working (research R1) |
| D2. Order in `stepRace` | The contact's `before` and `now` lists (traffic and trap cars) drop the ids of `state.police.outOfRace` (the list before this tick, so the hit tick's own contact is resolved as today); after `afterCrash`, the overtake count's `near` drops the ids of the new list (so the hit vehicle never counts again from the hit tick, and `sides` forgets it) | FR-001, Clarifications 2 and 3; research R1 |
| D3. Traffic untouched | `trafficBetween`, `vehicleAt` and the plan are not changed; the filter is a `filter` in `race.ts` and the drawing; a test compares seeds 1 to 20 over days 1 to 5 tick for tick with `main`'s traffic functions | FR-001, SC-001 |
| D4. Away state | `isPoliceState` in `protocol.ts` accepts `outOfRace`: an array of at most `MAX_OUT_OF_RACE` (256) distinct integers in the traffic's or the trap's id range; more is refused like any malformed away state (the page drops it, `awayRace` returns null) | FR-001; review note (research R2) |
| D5. Drawn traffic | `vehicles.update` gets the ids out of the race and skips them, also from `drawnVehicles`; the snapshot's `race.traffic.vehicles` filters them likewise; both only for the player's own race (the stage gates the list with `carShown`, as it gates the pursuit today), so the watching view and the other pages keep the car | FR-002, FR-007, SC-004 |
| D6. Pursuer stepper | `src/render/pursuer.ts` (pure, no Three.js): `PursuerState` (stage, place, offset, speed, lean, lateral acceleration, the previous tick's values for interpolation, the lagged offset, the hit kind), `startPursuer(hit vehicle, car, tick)`, `stepPursuer(state, car, race tick, pursuit, frameFit)`; the loop steps it in `tick()` beside `stepLively` and resets it with the drive; the stage draws `pose.pursuer` interpolated between ticks. Its per-tick limits are enforced by clamps at the end of each step (along ≤ 1.0 m, across ≤ 0.2 m, speed 0 to 50 m/s, Δspeed ≤ 0.5 m/s), and a footprint guard keeps it out of the car's footprint (research R3, R4) | FR-002 to FR-004; presentation beside the race (Clarification 5). Rejected: a closed form of the pursuit's tick (cannot follow the player's lane changes with a lag nor start from any hit kind continuously) |
| D7. The start | By hit kind (`behind`, `side`, `ahead`, `trap`, from the contact's relation at the hit, read from the race states): behind brakes at the cap and moves aside away from the car until its footprint clears, then lets the car by; side holds its lane and slows until wholly behind; ahead drops back; trap pulls out from the shoulder once behind. Then every kind closes on the chase slot (gap 8 m, the lagged offset) and is `chase` once within 0.5 m across, 7 to 9 m behind and within 4 m/s of the car's speed (`SETTLE_SPEED`). The pursuer never reverses: when the player stops ahead of the pursuer's nose, it stops beside, clear of the car, and settles within 150 ticks (180 for a trap) of the car's centre passing its own (research R5). In every stage its centre stays at most 7 m from the road's centre line (`SHOULDER`, the car's own reach toward a barrier), so moving aside may take it onto the shoulder | FR-002, review note on braking after a rear hit |
| D8. The chase | Gap `8 + 0.5 sin(2π t / 420 ticks)` (span 1 m, never under 7.5), never closer than 7 m when the car brakes (the speed clamp lets it brake at 30 m/s² against the car's harder stop only down to the 7 m floor, research R6); offset: the car's offset delayed through a first-order lag of 0.25 s, eased toward the centre by spec 026's `pursuerOffset` on a narrow screen; lean `0.4° × lateral acceleration`, at most 3°, at spec 010's 12°/s | FR-003, SC-002 |
| D9. Getting away | From the clean end, the bar dark and the pursuer slows at 0.25 m/s per tick below the car's speed (within the limits), out of the drawn view (spec 026's −26 m stretch) well within 120 ticks; it is dropped then | FR-004 |
| D10. Siren | `sirenShare`: `min(1, (tick − start + 1) / 60)` for `start ≤ tick < end`; the 120-tick fade after a clean end as today; during the scene `share at the bust × max(0, 1 − k / 90)`; engine, wind and tyres `× max(0, 1 − k / 120)`, the ambience unchanged | FR-002, FR-005, SC-002, SC-003 |
| D11. Arrest scene | `src/render/arrest.ts` (pure): `ArrestState` = `{ bustTick, k (0 to 180), skipped, car start (place, offset, speed), shoulder side, pursuer }`; `stepArrest` advances `k` and the pursuer (stage `arrest`, target 7 m behind the car at the car's offset eased by `pursuerOffset`); the car's place and offset are closed forms of `k` (speed `v₀(1 − k/120)` until 120, where `v₀` is the car's speed before the busting crash (`crash.last.speedBefore`), so the drawn car never stops dead in front of a pursuer that cannot brake as hard as a crash does, offset a smoothstep to ±6.5 m by 120). Counted by the loop's ticks: offline, the race drive returns the same ended state, so the loop's `tick()` advances the scene instead (frozen by `pause()` and a hidden page, advanced by `step(n)`); online, `k = roomTick − bustTick` clamped to 180 | FR-005, Clarification 8 (research R7) |
| D12. Camera and world in the scene | The pose's car is the scene's car; the camera's aim point is the drawn car's place, never moving back, at most 1.0 m per tick (it slows with the car); traffic, sky and weather are drawn at `bustTick + k` (the pose's `tick`), the rules' state staying the bust tick's | FR-005 |
| D13. Page flow | `checkRaceEnd` (offline) saves the best at once as today, then, for `reason === 'busted'` and not `?race=1` skipped, starts the scene instead of `showResult`; at `k = 180` or on a skip, `feed({ kind: 'raceEnded' })` and `showResult()` with the panel's 300 ms fade (CSS class), the tap guard after a pointer skip and held keys ignored as the result screen does today. `?race=1` plays the scene and keeps its last picture. Online `onOwnEnd` for a `busted` end of the own car waits for the scene, then shows the notice and starts watching (or the standings when the race is over); a hidden page shown after the scene's end goes straight on. A room's `start` during the scene ends it at once and `setUpOnlineRace` runs as today (research R8). The pause and the race menu are not opened during the scene: Esc and P skip like any key | FR-005 to FR-007 |
| D14. Caption | `src/ui/arrest-layout.ts` (pure): "Busted!" / "Preso!" at least 32 px, over the road ahead of the car, inside the safe area, below the horizon line, clear of both cars' screen rects; opacity `clamp((k − 60) / 30, 0, 1)`; drawn by `src/ui/arrest-dom.ts` | FR-005, SC-003 |
| D15. Getaway notice | `text.gotAway` "You got away!" / "Escapou!"; the fine notice's slot (`fine-layout.ts`), shown for 180 race ticks from a clean `pursuit.end` unless a newer fine took the slot, not while watching; its `fineLayout` already clears the sweep, touch controls, pause button and award notice | FR-004, SC-003 |
| D16. Debug | [contracts/debug-api.md](./contracts/debug-api.md) | FR-008 |
| D17. Docs | `docs/game-design.md`: User Story 10's introduction (line 192, the copies identical except for the police car that chases a player, review note), scenario 12 (line 209), section 8's "Police pursuit" row and FR-081 (constitution 1.3.1); `CLAUDE.md`'s architecture lines for the police; `README.md` if it describes the pursuit | FR-008 |

## Points the spec review raised (non-blocking), settled here

- **Braking after a rear hit (FR-002's deadline)**: the pursuer never reverses; when the player stops with the police car still ahead of them, it stops beside the car, clear of it, and FR-002's settle deadline counts from the tick the car's centre passes the pursuer's (research R5). SC-002's no-key replays are unaffected; a scripted braking test covers the case.
- **The 256-id cap**: unreachable in a real race (pursuits start at least 901 ticks apart, so 256 need more than 21 race days of back-to-back hits with no bust); a state with more is refused like any malformed away state (research R2).
- **Design line 192**: updated with the three lines FR-008 names (D17).
- **A Rematch during the scene**: a new race's `start` ends the scene at once and goes to its countdown, as `setUpOnlineRace` does today (research R8).

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | Asked for by the owner (#127); no new screen, setting, dependency or relay change | PASS |
| II. Original content | No new asset; one new string pair, the game's own | PASS |
| III. Deterministic core | 1.3.1 allows exactly D1 to D3: the player's own race takes the chasing police car out of its contacts and count by a rule of that race; the traffic stays a function of the seed and the race tick (tested tick for tick and by spec 011's fingerprints); the ids are plain data; the pursuer, the scene and the notice are presentation, never read by a rule nor sent | PASS |
| IV. Spec-driven | Issue #127, spec merged in #128, amendment 1.3.1 merged in #129 with the owner's approval; the design document changes in the build's PR (FR-008, D17) | PASS |
| V. Proof of Done | CI, Code Reviewer, Web QA SC-004 to SC-006 | PASS |
| VI. Proportionate rigor | 8 FRs, 6 SCs; unit tests per acceptance scenario and the replays SC-002 names | PASS |
| VII. Desktop and touch | Pursuer, caption and notice laid out at 1280 × 720, 390 × 844 and 844 × 390; a tap skips; nothing created per frame | PASS |
| VIII. Living horizon | The horizon stays on screen through the scene (the camera's fixed orientation, its aim point moving forward only); caption and notice below the horizon line | PASS |

Checked again after the design (Phase 1): no violation; Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/028-police-pursuit-polish/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/debug-api.md
```

### Source Code

```text
src/core/police.ts             PoliceState.outOfRace, MAX_OUT_OF_RACE, afterCrash appends, isOutOfRace
src/core/race.ts               contact and count lists filtered (D2)
src/net/protocol.ts            isPoliceState accepts outOfRace (D4)
src/render/pursuer.ts          new (pure): the pursuer stepper (D6 to D9)
src/render/arrest.ts           new (pure): the arrest scene (D11, D12)
src/render/police-look.ts      flashing for the pursuer's stages; pursuerGap replaced by the stepper
src/render/vehicles.ts         skip ids out of the race; pursuer drawn from its state with its lean
src/render/stage.ts            pose.pursuer, pose.arrest, the camera's aim in the scene, the police view
src/loop.ts                    steps the pursuer and the scene beside the drive
src/audio/race-mix.ts          sirenShare fade-in and scene wind-down; scene fades of engine, wind, tyres
src/audio/race-audio.ts        takes the scene tick
src/ui/text.ts                 gotAway (en, pt)
src/ui/arrest-layout.ts        new (pure); src/ui/arrest-dom.ts new
src/ui/fine-dom.ts             also the getaway notice
src/main.ts                    checkRaceEnd and onOwnEnd after the scene, the skip, the result's fade, the room start
src/debug/api.ts               snapshot fields (contract)
src/style.css                  the caption, the result's fade
docs/game-design.md, CLAUDE.md, README.md
```

**Structure Decision**: the existing single project; one rule in the core, the rest adapters and pure presentation modules beside the race (as spec 010's lively details).

## Complexity Tracking

None.

## Validation

[quickstart.md](./quickstart.md).
