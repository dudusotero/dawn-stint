# Implementation Plan: Police pursuit and speed traps

**Branch**: `026-police-pursuit-plan` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

The police become a rule of the core. `src/core/police.ts` says which traffic vehicle is a police car (the hash the drawing uses today, moved from `render/vehicle-fit.ts` into the core), where each road day's speed trap stands (an integer hash of the seed and the road day), and how a pursuit and a fine step. `RaceState` gains one plain field, `police` (the pursuit, the fines); `stepRace` starts a pursuit on a crash with a police car, busts the player on a crash during one (a `RaceResult` with the end reason `busted`, before the sunrise is resolved), fines a passing shown above 120 km/h, and hands the parked trap car to `resolveContact` so it is solid; the traffic is untouched. The render flashes the light bars as two more lamps per flashing car in the lamps' existing `InstancedMesh` and glow `Points` (no new draw object, light or program), draws the pursuer and the trap car as police clones of the vehicles' pool, the sign as one more instance of the landscape's blank road sign with its text as a DOM label placed on its face (no shader program, readable at night and in fog by construction). The siren is generated at 44.1 kHz exactly as the issue sets it and loops beside the race's other sounds; the fine has a short generated cue and a 3 s notice beside the scoreboard. Online, `busted` is a new end kind in the race table, the `e` message and the standings. The design document records the one exception to "a crash never ends the race".

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency.

**Storage**: unchanged keys. The best result saved by spec 007 keeps its shape (days, distance, overtakes); the end reason is not saved.

**Testing**: Vitest on the core (`tests/core/police.test.ts`, `tests/core/pursuit.test.ts`, `tests/core/traps.test.ts`), the siren and the cue with the recording stand-in (`tests/audio/siren.test.ts`), the online end kind (`tests/net/standings.test.ts`, `tests/net/protocol.test.ts`, `tests/worker/…` as spec 014's are), the pure layouts and the model agreement (`tests/render/police-lamps.test.ts`, `tests/ui/fine-layout.test.ts`); Web QA for SC-004 to SC-006.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game with the online relay (the relay accepts one more end kind).

**Performance Goals**: no work per frame that grows with the race: the traps are a closed form looked up for at most the two road days around the car; the flashing adds lamp instances to an existing buffer; nothing is created during a race.

**Constraints**: the traffic and spec 011's day-one fingerprints unchanged; deterministic arithmetic only in `src/core/` (integer hashes, `Math.round`); the player's status message gains no field; the end message stays within 100 bytes; at most 3 lights; no new shader program.

**Scale/Scope**: about 1 450 changed lines outside tests, docs and generated files (research R10), in two slices (research R11).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Police identity | `isPolice(v)`: `v.kind === 'car' && carModelIndex(v.id) === POLICE_CAR_INDEX` (4 of 6) in `src/core/police.ts`; `carModelIndex` is today's `modelIndex` hash moved to the core, and `render/vehicle-fit.ts` re-exports it, so the drawing and the rule share one function. A test reads the manifest's `vehicle.car` list and checks that `police` stands at `POLICE_CAR_INDEX` and the list has `CAR_MODEL_COUNT` models | FR-001, SC-001 (research R1). A flag in `Vehicle` was rejected: it would change the traffic's data and the fingerprint test's inputs for nothing |
| D2. Race state | `RaceState.police: PoliceState` = `{ pursuit: Pursuit \| null, fines: number, lastFine: Fine \| null }`, plain data; `Pursuit` = `{ vehicleId, start, end }` with `end = start + 900`, kept after its end (for the drop-back and the siren's fade) until a new pursuit replaces it; `RaceResult.reason: 'sunrise' \| 'busted'` | FR-001, FR-002, Key Entities ([data-model.md](./data-model.md)) |
| D3. Order inside `stepRace` | car step → contact (traffic plus the trap cars in the contact window) → crash (protection as today) → bust check (a crash on a tick `start < t ≤ end` of the pursuit ends the race with `resultNow(…, 'busted')` and returns) → new pursuit (crash with a police car while none is under way) → overtakes and the day's count → the fine → the sunrise | FR-002's "before a sunrise on the same tick"; the fine after the count so a pass and a fine on one tick add up (research R2) |
| D4. The traps | `trapPlace(seed, N) = (N − 1) × 7 200 + 600 + trapHash(seed, N) mod 3 601` for N ≥ 2, `trapHash` the integer mix of `traffic.ts`'s `slotHash` with its own salt; sign at `place − 300`; the trap car a `Vehicle` built on demand (`trapVehicle`: id `TRAP_ID + N`, kind `car`, lane 2, offset −6.5, speed 0, the car footprint), passed to `resolveContact` only, never to `trafficBetween`, the overtake count or `relationOf` | FR-005, SC-002; research R3 and R4 |
| D5. The fine | On the tick the car's centre goes from `< place` to `≥ place`: if `speedShown(car.speed) ≥ 121` (`Math.round(speed × 5)`, the speedometer's own function, moved to the core) and the day is not met, `left = min(target, left + 10)`; `fines + 1`, `lastFine = { tick, roadDay, added }` | FR-006, SC-002 |
| D6. Flashing light bars | Two lamps per flashing car (red half and blue half of the bar, at the model's bar, measured from `police.glb`), added to the lamps' `InstancedMesh` and their glow to the turn signals' `Points` (spec 025, never hidden by Reduce effects, fog mode `fade`): the lit half in the palette's `policeRed` or `policeBlue`, the other dark; capacity raised by 2 × 2 lamps plus the trap car's and the pursuer's 4 each | FR-003; research R5: 0 new draw objects, at most 1 more draw call (the glow `Points` turning non-empty) the same by day and by night, no new program |
| D7. Pursuer and trap car | Two police clones reserved in `vehicles.ts`'s pool (`VEHICLE_POOL_PER_MODEL + 2` for the police model), drawn with lamps like the traffic's (headlights on), shadows as the traffic's; the pursuer at the car's lateral place, `gap = 8` m behind while under way and `8 + 0.004 × k²` m for the `k` ticks after a clean end (66 m at 120 ticks, out of view on both screens); hidden while watching and for ghosts | FR-003; research R6 |
| D8. The sign | One more instance of the landscape's `road-sign-empty` model (the `scenery.sign` set's second model) at `signPlace`, 1.75 m beyond the right barrier's outer face (spec 010's furniture band), and a DOM label "Radar 120" over its face, positioned each draw by projecting the face's centre through the bend as the ghosts' labels are, at least 12 CSS px high, white on the palette's `signRed`, its opacity `1 − 0.5 × fogAmount` at the sign's distance; `scenery.ts` leaves out any landscape object whose footprint overlaps the sign's (the trap car stands inside the barrier, where the landscape never is) | FR-005; research R7: no shader program, self-lit at night, softened but never hidden in fog |
| D9. Fine notice | `src/ui/fine-layout.ts` (pure): above the scoreboard's rect, the same text size, inside the safe area, below the horizon, clear of the car's sweep, the touch controls, the pause button and the award notice's place (moved one row further when they meet); `fine-dom.ts` draws it for the 180 ticks from `lastFine.tick` of the drawn race tick | FR-006 |
| D10. The siren | `src/audio/siren.ts` (pure): a 1 s loop at 44 100 Hz, the issue's tones, harmonics, `tanh(2.2·x)`, high-pass 0.97, low-pass 0.35, rendered twice and the second period kept so the filters' state is steady at the loop point; `SIREN_LEVEL` beside spec 012's levels, set by SC-003's loudness test (research R8); its level `sirenLevel(state)` in `race-mix.ts`: 1 under way, `1 − k / 120` for the 120 ticks after a clean end, 0 otherwise or on an ended race | FR-007, SC-003 |
| D11. Fine cue | `synth.ts` renders `fine`: 0.3 s, two short descending sine blips (880 Hz then 660 Hz), at spec 012's rate; `raceEvents` gains `fine` (the fine count grew) | FR-007 |
| D12. Online | `EndKind` gains `'busted'`; `daysOf` = `⌊(tick − 1) / DAY_TICKS⌋` for it (the day under way never counts, also on a sunrise tick); `outOf` reports the result's reason; the `e` message's kind number 2 is `busted` (any tick > 0); `ownMove` and `room.ts` treat `busted` as they treat `out` (a proxy's report a player's own page may overturn); `onlineEarned` gives nothing for `busted` (spec 021: `onlineFinish` is going out at a sunrise or winning); texts `bustedNotice`, `bustedRow`, `busted` | FR-004, SC-006; research R9 |
| D13. Away state | The whole `RaceState` sent as `away` gains `police`; `isRaceState` in `protocol.ts` checks it exactly; `AWAY_LIMIT` keeps room (about 80 more bytes) | FR-004's "others' pages step that car with no input through the same rules" |
| D14. Result heading | `result-dom` gets `text.busted` ("Busted!" / "Preso!") as heading when `result.reason === 'busted'`, else `raceOver` | FR-002 |
| D15. Debug | [contracts/debug-api.md](./contracts/debug-api.md) | FR-008 |
| D16. Manifest | `sound.siren` and `sound.fine`, `url: null` | FR-007 |

Where the build differs from these decisions (the light bar colours as lamp colours, the 1 m sign, `SIREN_LEVEL` 0.2, the recent states kept for a bust's winner, the fine notice's places) is recorded in [research.md](./research.md) R12.

## Points the spec review could not verify

- **The flashing's draw calls (spec 008 FR-008)**: the bars add instances to the lamps' one `InstancedMesh`, already drawn every frame for the player's car, and glow vertices to the turn signals' one `Points`, which Three skips while it is empty: at most one more draw call, the same in the day and the night picture of SC-004's pair, so a ratio that is at most 1.25 today stays at most 1.25 (adding the same number to both sides of a ratio above 1 lowers it); Reduce effects hides no part of it, so "no more with Reduce effects on than off" holds as today. The pursuer and the trap car add their clones' meshes by day and by night alike, and their soft shadows only while shadows show. Research R5; SC-004 measures it.
- **The sign in fog without a new program**: the board is one instance of an `InstancedMesh` that exists already (same material, same program); the text is DOM, outside WebGL; its fog softening is an opacity computed from `weather-look.ts`'s fog amount on the CPU. `renderer.programs` is compared before and after the sign shows in SC-005. Research R7.
- **The example seeds after #110**: measured on `main` at `f5f7954` (lane changes merged) with no key held and police marked by the drawing's hash: seed 55 hits a police car at 445, next crash 1546 (a police car); seed 26 runs into the same police car at 928 and 1004; seed 35's crashes before 7640 are with no police car, its first police hit is at 7640 in its fog stretch and its next crash is at 8584 (a van). Spec 025 makes no visit on day 1, so every number of the spec stands; nothing in the spec changed.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | Asked for by the owner (#111); no new screen, setting or dependency; the relay forwards one more end kind and stores nothing new | PASS |
| II. Original content | The siren is the owner's own design, generated in code; the police model is the Kenney CC0 kit already credited; "Radar 120" and the strings are the game's own | PASS |
| III. Deterministic core | Police identity, pursuit, bust, traps and fine are pure core rules of the seed and the player's commands (integer hashes, `Math.round`); the traffic is untouched and its fingerprints are tested unchanged; `RaceState` stays plain data; pursuer, flashing, sign and sounds are presentation only; debug view extended | PASS |
| IV. Spec-driven | Issue #111, spec merged in #118; the design document changes in the build's PR (FR-008); the relay change reaches players only with an approved release | PASS |
| V. Proof of Done | CI, Code Reviewer, Web QA scenarios SC-004 to SC-006 | PASS |
| VI. Proportionate rigor | 8 FRs, 6 SCs; one test per acceptance scenario plus the core sweeps of SC-001 and SC-002 | PASS |
| VII. Desktop and touch | The notice is laid out at 1280 × 720, 390 × 844 and 844 × 390, clear of the touch controls; nothing created during a race; Reduce effects changes no rule | PASS |
| VIII. Living horizon | Pursuer, sign and notice below the horizon line; nothing covers it | PASS |

Checked again after the design (Phase 1): no violation; Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/026-police-pursuit/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/debug-api.md
```

### Source Code

```text
src/core/police.ts             new: isPolice, carModelIndex, traps, trapVehicle, pursuit and fine helpers, speedShown
src/core/race.ts               RaceState.police; stepRace's bust, pursuit, trap contact and fine
src/core/days.ts               RaceResult.reason; resultNow(…, reason)
src/render/vehicle-fit.ts      modelIndex from the core
src/render/lamps.ts            light bar lamp places and colours (pure)
src/render/lamp-meshes.ts      lightBar(): lamps and glow
src/render/vehicles.ts         reserved police clones: pursuer, trap car; flashing hit car
src/core/scenery.ts            landscapeBetween leaves room for the sign (no rule reads it)
src/render/landscape.ts        the sign's board instance
src/render/stage.ts            lamp capacity, pursuer pose, drawn police for the snapshot
src/assets/palette.ts          policeRed, policeBlue, signRed
src/assets/manifest.ts         sound.siren, sound.fine
src/audio/siren.ts             new: the siren loop (pure)
src/audio/synth.ts             the fine cue
src/audio/race-mix.ts          sirenLevel, raceEvents.fine
src/audio/race-audio.ts        the siren's loop and the cue
src/ui/text.ts                 busted, bustedNotice, bustedRow, speeding, radarSign (en, pt)
src/ui/format.ts               speedKmh from the core; busted rows, notice, standings mark
src/ui/result-dom.ts           the Busted heading
src/ui/fine-layout.ts          new (pure); src/ui/fine-dom.ts new; src/ui/trap-sign-dom.ts new
src/net/standings.ts           EndKind busted, daysOf, outOf, ownMove, onlineEarned
src/net/protocol.ts            the e message's kind 2, the away state's police
src/net/room.ts                busted ends as out ends
src/main.ts, src/debug/api.ts  wiring and the snapshot
src/style.css                  the sign label and the fine notice
docs/game-design.md, CLAUDE.md, README.md
```

**Structure Decision**: the existing single project; the core module `police.ts` holds every new rule, the rest are adapters.

## Complexity Tracking

None.

## Validation

[quickstart.md](./quickstart.md).
