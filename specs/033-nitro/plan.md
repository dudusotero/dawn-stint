# Implementation Plan: Nitro: collect canisters and go over the top speed for a moment

**Branch**: `dudusotero/feat-nitro-boost` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

A rule and its presentation. The rule: every race (not the title drive) holds a nitro state in `RaceState` (`count` 0 to 2, starting at 1; the current or last nitro's `start` and `end`; the `lastTaken` canister). The input command gains `nitro`, true on the one tick of a fresh press (Space, or a finger landing on the new touch button). A press with control, at least one kept and none in its 3 s starts a nitro: for 180 ticks the car's limit on the road is 56 m/s (280 km/h shown) and it gains speed at 16 m/s²; after them the limit is 40 m/s again and the speed comes back at today's off-road slowing rate (8.67 m/s², 111 ticks from 56 to 40). The shoulder's and the barrier's limits hold. A crash, the brake or the end of the race ends it on that tick. Eight canisters per road day (the owner's decision of 2026-12-23 on #144, at first four) stand at lane centres, a closed form of the seed and the road day (`src/core/nitro.ts`); the car collects one when its footprint swept over the tick touches the canister's 0.8 m square. The four achievements are new reads in `achievements.ts`. Online, the reach bound, the report clamp and the trap's shown cap follow 280 km/h in the pages and the relay (the relay parses with `protocol.ts`), and the ghosts' flames come from the status's speed. Presentation: the canister mesh, the touch button and the pause/menu/messages buttons' new place, the scoreboard's count and time left, the tips, the texts, the snapshot, then the flames, a camera pulled back by up to 10 %, the speed lines, the collect cue and the owner's nitro sound.

One pull request (see the size estimate): the playable rule (core, input, touch layout, scoreboard, tips, texts, canister mesh, collect cue, achievements, online, snapshot, docs), then the look of the boost (flames on the car and the ghosts, the wider view, the speed lines) and the nitro sound from the owner's pick on #144 (sound A, Turbo whoosh). It was first cut in two slices; slice 1 came out at +873/−71 lines, so the coordinator kept the second slice in the same pull request under the 1 500-line bound.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset file (the canister and the flames are built in code; the sounds are generated in code).

**Storage**: unchanged keys. `dawn-stint.achievements` gains four identifiers; older files still parse (unknown identifiers are already kept, and the list is read by identifier).

**Testing**: Vitest. Core: `tests/core/nitro.test.ts` (new: SC-001, SC-002, US1 scenarios 1 to 4, determinism with presses), `tests/core/achievements-nitro.test.ts` (new: SC-003, US2 scenarios 1 to 4), the existing achievement tests unchanged. Input and UI: `tests/input/keyboard.test.ts` and `tests/input/touch.test.ts` (the press), `tests/ui/online-layout.test.ts` and `tests/ui/touch-layout.test.ts` (US1-5: the nitro button and the moved buttons at 390 × 844 and 844 × 390 on both sides), `tests/ui/scoreboard-layout.test.ts` (the avoided box). Net: `tests/net/protocol.test.ts` (a status, a report and an away state of a nitro car accepted), `tests/net/standings.test.ts` (US3-3). Render: `tests/render/arrest.test.ts` (a bust at 56 m/s), `tests/render/nitro-look.test.ts` (slice 2). Balance: `tests/balance/nitro-balance.test.ts`, skipped unless `NITRO_BALANCE=1` (research R9). Web QA for SC-005 and SC-006.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game with the room relay; the relay's code changes only through `protocol.ts`'s bounds.

**Performance Goals**: nothing created per frame: two canister meshes and their glow made at load (canisters are at least 300 m apart, so at most two are in the 320 m draw window; the pool is derived from the gap); one flame pair per car and per ghost made at load (slice 2); the speed lines one 2D canvas or one `LineSegments` made at load (slice 2); the collect cue rendered once per page. The canister test in `stepRace` reads at most two canisters per tick.

**Constraints**: `src/core/` deterministic and pure; spec 011's day-one fingerprints (road and traffic) unchanged; the scene keeps 3 lights; no field added to any relay message (FR-007); the horizon line stays where it is at every nitro (constitution VIII, research R5).

**Scale/Scope**: about 2 100 changed lines outside tests and docs (estimate below, corrected by the last five features' actual/estimate ratio of about 1.3); one pull request, `Risk: high`, labels `ui` and `audio`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The boost's numbers | `nitro.ts`: `NITRO_SPEED` 56 (280 shown), `NITRO_TICKS` 180, `NITRO_ACCELERATION` = `BRAKE_DECELERATION` (16 m/s²), `NITRO_MAX` 2, `NITRO_START` 1. `stepCar(car, command, previousSteer, path, cover, boost = false)`: with `boost` and the previous tick's surface `road`, the cap is 56 and the gain 16 m/s²; everything else (shoulder, barrier, the slowing above the cap at `OFFROAD_DECELERATION`, steering, contacts) as today | FR-001; a press at 40 m/s reaches 56 at press + 59 (≤ 61), the return takes 111 ticks (≤ 115) (research R1) |
| D2. The nitro state | `RaceState.nitro: NitroState \| null` (null for a race with no target: the title drive): `{ count, start, end, lastTaken }`, `start`/`end` null before the first nitro; a nitro is under way on tick `t` when `start ≤ t < end`; an early end sets `end` to its tick | FR-002, the spec's entity; plain data for the away state (research R2) |
| D3. The command | `InputCommand.nitro?: boolean`; `normalizeCommand` gives `nitro: true` only for `true`. The adapters send `true` on the one tick after a fresh press (keyboard: a `keydown` of Space that is not a repeat; touch: a finger landing on the button), so the core needs no edge detection and a held key or finger uses one | FR-002, FR-004; optional so that every existing caller and test stays valid (research R3) |
| D4. The order in `stepRace` | (1) a press with control uses one; (2) the effective brake ends one under way; (3) `stepCar` with `boost`; (4) an officer bust ends the race and the nitro; (5) a crash outside the protection ends the nitro, a bust ends the race; (6) the canisters swept from the previous car to the car after the contact; (7) a missed sunrise ends the race and the nitro | FR-001 to FR-003 and the edge cases (busted tick collects nothing, a crash tick still collects) (research R2) |
| D5. The canisters | `nitro.ts`: `CANISTERS_PER_DAY` 8 (the one number to tune; at first 4), `CANISTER_SIZE` 0.8; canister `k` of road day `d` at `(d − 1) × 7200 + k × 900 + 150 + h % 601` m (each in its eighth, a sixth of it kept clear at both ends, all derived from `CANISTERS_PER_DAY`), lane `(h >>> 12) % 3`, offset `laneCentre(lane)`, id `d × 8 + k`, `h` an unsigned 32-bit mix of the seed, `d` and `k` with the canisters' own salt; `canistersBetween(seed, from, to)`. Gap ≥ 300 m (`CANISTER_MIN_GAP`) by construction | FR-003; the study's layout; nothing static stands in a lane (the trap car and officer are on the shoulder) (research R4) |
| D6. The pickup | The car's footprint swept over the tick: the box from the previous tick's place to the place after the contact's push (a car held behind a vehicle does not reach what it never passed), widened by the canister's half size, with the officer's `EPSILON`; with fewer than 2 kept the count rises and `lastTaken` is set; with 2 kept nothing changes. Canisters ahead cannot have been taken and those behind only matter while drawn, so `lastTaken` alone tells the drawing and the snapshot which one is gone | FR-003 and the review's note on the swept movement (research R4) |
| D7. Full send's window | From the press until the first tick after its 3 s whose speed shown is 200 or less, or until a crash, a brake press or a new press ends it; the passes of the opening and closing ticks count | The review's wording, the spec's clarification (research R6) |
| D8. The other three achievements | `pureEngine`: a day's target met (the same `met` as `beforeSunset`) with no press used since that day's sunrise, the day given up when the tracking starts mid-day; `turboGetaway`: a press used while `pursuitUnderWay(pursuit, tick)`, and that same pursuit (`start`) reaching its `end` with the race on; `sayCheese`: a trap passed on the tick with `speedShown > 250` (the same trap read as `byTheBook`'s, never on a bust's tick) | FR-006 (research R6) |
| D9. The online bounds | `reachAt(tick)` uses `NITRO_SPEED`; `report`'s clamp follows it (it calls `reachAt`); the trap passes' and fines' `shown` accepted up to `speedShown(NITRO_SPEED)` (280); the away state's `nitro` parsed exactly (`count` 0 to 2, `start`/`end` ticks with `end − start ≤ 180`, `lastTaken` a canister id or null) and `lastCommand.nitro` an optional boolean; `awayRace` carries `nitro`. The relay imports `parseClient`, so it changes with the pages | FR-007 and the review's note; pages and relay move together in one PR (research R7) |
| D10. The touch button and the moved buttons | `touch-layout.ts` `nitroRect(area)`: 64 px, centred over the brake, 12 px above it. `quickButtonLayout` (pause in a solo race, messages online, and through it the Menu) always avoids the nitro button and tries in order: (a) above the nitro button, centred on it, 8 px above; (b) today's scan beside the brake on its bottom line; (c) up the brake's column from (a) to 8 px under the horizon, the first clear place; else (a). At 390 × 844 the pause lands at (a) on both sides (608 px, 6 px under the sweep's bottom at 598.5 with `SWEEP_MARGIN` 6); at 844 × 390 at (a) too | FR-004, US1-5; the review's finding that today's rule falls onto the nitro's place (research R8) |
| D11. The scoreboard | Its `avoid` box is the union of the brake and the nitro button (a column on one side); a row "Nitro" with the count as marks, and "Nitro 2.4 s" while one is under way | FR-004 and the review's note (4.8 px at 390 × 844 with the brake on the right) |
| D12. The camera's wider view | The drawn camera moves back along its fixed orientation by up to 10 % of its distance (5 % with Reduce effects), scaled by `clamp((speed − 40) / 16, 0, 1)` of the drawn car's speed, so it eases in over the gain and out over the return; `frameFor` solves the field of view so the horizon stays at 17.5 % of the height. The car's sweep (and every layout made from it) is measured from the normal frame. `nitro.fovDeg` and `nitro.widen` (1 to 1.10) are reported | FR-005 and the review's note: "slightly wider" is pinned at +10 % camera distance; the horizon line never moves, so nothing placed from `horizonY` needs the widest view (research R5) |
| D13. Flames and speed lines | Flames: two additive cones (a hot inner cone in each) and one glow sprite at the exhaust of the player's car while a nitro is under way and during the return, size by the same share; the ghosts' by `clamp((speed − 40) / 16)` above 0; Reduce effects: no glow sprite, flames 60 %. Speed lines: thin streaks in the outer 12 % of each side, below the horizon line, count and opacity by the share (24 lines, 10 with Reduce effects, half the opacity) | FR-005, FR-007 |
| D14. The canister as drawn | Code-built: a short cylinder 0.45 m across and 0.8 m tall in the new palette colour `nitro` (electric cyan, unlike every vehicle) with a white band, through the shared bent Lambert material with the car's light floor at night, plus one additive glow point; fog as the traffic's (`fade` the same as a vehicle at that distance); hidden once it is `lastTaken` | FR-005; readable like a vehicle in every light and weather |
| D15. The pursuer and the arrest | The drawn pursuer's `MAX_SPEED` rises from 50 to 60 m/s so it keeps up with a car on nitro (`MAX_SPEED_STEP` 0.5 m/s per tick already exceeds the 16 m/s² gain); `planArrest` gives spec 028's scene a later stop above 40 m/s (`ceil(speed ÷ CAR_FALL_STEP)`, 168 at 56 m/s) so the car's speed never falls faster than spec 030 allows, the same scene tick for tick up to 40 m/s, and a new test busts at 56 m/s and checks the scene ends 6 to 8 m behind | The review's note; a pursuer left behind would read as an escape the rules do not give |
| D16. The race menu, the pause and the result | `main.ts` drops the command's `nitro` while the online race menu is open; `keyboard.release()` (the resume) drops a pending press; the result screen's buttons ignore a key `repeat`, so a Space held from the race never presses them (a fresh press does) | FR-004 edge cases, the review's note |
| D17. The collect cue and the nitro sound | `raceEvents` gains `canister` (the count rose); `synth.ts` renders `sound.canister`, a 0.25 s two-note rising chime in the style of the target cue; `sound.nitro` is the owner's recipe from #144, rendered in code, slice 2 (asked, research R10) | FR-005 |
| D18. Balance | `tests/balance/nitro-balance.test.ts` (skipped unless `NITRO_BALANCE=1`): the spec's standard driver on the real core, 200 seeds × days 1 to 5 from `?day`-style starts with the target 1, three runs (no nitro, once, smart); the table goes in the PR; SC-004's rule decides the target | SC-004 and the review's +4.7 % on day 1 (research R9) |
| D19. Docs | `docs/game-design.md` and `README.md` as FR-008 lists; FR-053 and SC-004's "1 s ahead at top speed" say "at 200 km/h"; CLAUDE.md's architecture and debug notes | FR-008 |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new screen, dependency, asset file or service; one more control, owner-approved (#144) | Pass |
| II. Original content | Canister, flames and speed lines built in code from the game's palette; the sounds generated in code, the nitro's from the owner's own recipe | Pass |
| III. Deterministic core | The canisters are a closed form of the seed and the road day and never read the traffic; the nitro is plain data in `RaceState`, driven by the per-tick command; no `Math.random`, clock or engine math; the traffic untouched; the look reads the drawn state only | Pass |
| IV. Spec-driven | Issue #144, spec 033 merged (#148); `docs/game-design.md` changes in the build PR, as the owner approved in the issue | Pass |
| V. Proof of Done | Core unit tests and one test per acceptance scenario; Web QA (label `ui`) at 1280 × 720, 390 × 844 and 844 × 390 | Pass |
| VI. Proportionate rigor | The balance script is skipped in CI; the button places tested at the spec's two sizes and both sides; no sweep beyond them | Pass |
| VII. Desktop and touch | Space on the keyboard, a 64 px button by touch on the brake's side; the moved buttons tested clear of the joystick's area, the brake, the scoreboard and the sweep | Pass |
| VIII. Living horizon | The wider view pulls the camera back with a fixed orientation and a fixed horizon line; the speed lines stay below the horizon; no interface over it | Pass |

Post-design re-check: unchanged, Pass.

## Size estimate (changed lines outside tests, docs and generated files)

| Area | Files | Slice 1 | Slice 2 |
|---|---|---|---|
| Core | `nitro.ts` (new), `car.ts`, `race.ts`, `achievements.ts` | ~330 | |
| Input | `keyboard.ts`, `touch.ts`, `touch-layout.ts` | ~80 | |
| UI | `online-layout.ts`, `scoreboard-layout.ts`, `scoreboard-dom.ts`, `format.ts`, `tips.ts`, `touch-dom.ts`, `text.ts`, `palette.ts`, `style.css` | ~260 | |
| Online | `protocol.ts`, `ghost.ts` | ~45 | |
| Render | canister mesh and placement (`canister-mesh.ts` new, `stage.ts`), `pursuer.ts` | ~170 | |
| Render | flames, camera, speed lines, ghosts' flames (`nitro-look.ts` new, `stage.ts`, `ghosts.ts`) | | ~380 |
| Audio | collect cue (`synth.ts`, `race-mix.ts`, `race-audio.ts`) | ~60 | |
| Audio | the nitro sound (`nitro-sound.ts` new, `race-mix.ts`, `race-audio.ts`) | | ~120 |
| Wiring and debug | `main.ts`, `loop.ts`, `debug/api.ts` | ~200 | ~60 |
| **Total** | | **~1 145** | **~560** |

About 1 700 lines as listed, about 2 100 with the last five features' actual/estimate ratio (spec 031: 1 270 estimated, 1 691 built): over the 1 500-line bound for one PR. First proposed split (later merged into one pull request, since slice 1 came out at +873/−71): slice 1 (Risk: high) is everything a player needs to collect and use a nitro and everything that touches determinism, collisions, save data and online; slice 2 (Risk: normal, labels `ui` and `audio`) adds the flames, the wider view, the speed lines, the ghosts' flames and the nitro sound, which waits for the owner's pick on #144 anyway. Slice 1 alone meets US1 scenarios 1 to 5 except the look, US2 and US3 scenarios 1 and 3; slice 2 meets FR-005's look and US3-2.

## Project Structure

### Documentation (this feature)

```text
specs/033-nitro/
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
src/core/nitro.ts             # constants, canisters, nitro state and its tick (new)
src/core/car.ts               # boost cap and gain
src/core/race.ts              # nitro in RaceState, the command, the order of the tick
src/core/achievements.ts      # four identifiers and their tracking
src/input/keyboard.ts, src/input/touch.ts
src/ui/touch-layout.ts        # nitroRect
src/ui/online-layout.ts       # quickButtonLayout's new candidates
src/ui/scoreboard-layout.ts, src/ui/scoreboard-dom.ts, src/ui/format.ts
src/ui/tips.ts, src/ui/touch-dom.ts, src/ui/text.ts
src/assets/palette.ts, src/style.css
src/net/protocol.ts, src/net/ghost.ts
src/render/canister-mesh.ts   # the canister built once (new)
src/render/stage.ts, src/render/pursuer.ts
src/render/nitro-look.ts      # pure: flames share, camera widen, speed lines (new, slice 2)
src/render/ghosts.ts          # slice 2
src/audio/synth.ts, src/audio/race-mix.ts, src/audio/race-audio.ts
src/audio/nitro-sound.ts      # the owner's recipe (new, slice 2)
src/main.ts, src/loop.ts, src/debug/api.ts
tests/core/nitro.test.ts, tests/core/achievements-nitro.test.ts (new)
tests/balance/nitro-balance.test.ts (new, skipped in CI)
docs/game-design.md, README.md, CLAUDE.md
```

**Structure Decision**: the existing single project; new pure modules beside their neighbours.

## Complexity Tracking

None.
