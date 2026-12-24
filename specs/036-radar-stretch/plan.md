# Implementation Plan: Controlled radar stretch and the radar's nitro

**Branch**: `dudusotero/036a-radar-stretch` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

A rule change in the deterministic core plus its presentation. Each trap gets a controlled stretch of `STRETCH_LENGTH` (100 m) before its place. `RaceState.police` gains `stretch` (the stretch under way: its road day and the highest speedometer reading so far, or null), and `TrapPass` gains `top` (the stretch's highest reading) and `reward` (the nitros the line added, 0 or 1). `fineTraps` becomes `passTraps`, which opens the stretch, reads every tick of it and, on the line tick only, fines an over stretch as before (with `lastFine.shown` the top) or adds `TRAP_REWARD` (1) nitro to a clean one when fewer than 2 are kept, on every day. It keeps today's place in `stepRace` (after the canister pickup and the day's count, before the sunrise), so a bust still returns before it. The achievements read the recorded pass: "By the book" counts a clean top, "Say cheese" the line reading, and the new twentieth, `goodDeal`, counts the nitros really added (`RADAR_NITROS_NEEDED` 3). The away-state checks accept the new keys. On screen: the scoreboard row reads "Radar 120 · {n} m" and stays red once the stretch is over; "Radar: OK" follows the top; a radar nitro fills its tank over 30 ticks and plays the collect cue through its own event; a code-built red and white band lies across the road at each stretch's start. A by-hand balance test gives SC-006's table.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset.

**Storage**: none changed: achievements are stored as an array of ids, so the new id needs no migration (spec FR-005).

**Testing**: Vitest. New `tests/core/radar-stretch.test.ts` (SC-001's nine cases, the bust, SC-002's two runs); `tests/core/achievements-radar.test.ts` (SC-004); updated `tests/core/traps.test.ts`, `tests/core/achievements-more.test.ts` (seed 1's and seed 16's day-2 addresses become fined), `tests/net/protocol*.test.ts` (SC-003), `tests/ui/radar.test.ts`, `tests/ui/fine-layout.test.ts`, `tests/ui/nitro-tanks.test.ts`, `tests/audio/race-mix.test.ts`, `tests/ui/text.test.ts` (twenty achievements in both languages). By-hand `tests/balance/trap-balance.test.ts` (`TRAP_BALANCE=1`). The day-one fingerprints (`tests/core/day-one-unchanged.test.ts`) are untouched.

**Target Platform**: browsers on desktop and phones, as before; the relay (Cloudflare Worker) runs the same `isAwayState`.

**Project Type**: static web game with the online relay.

**Performance Goals**: the stretch costs one `trapsBetween` over at most two road days per tick (already done by `fineTraps`); the road mark is one mesh made at load and moved per draw, sharing the trap's existing material (no new program); the row writes its text only when the metres change (every 10 m).

**Constraints**: `src/core/` stays deterministic (no `Math.*` beyond what lint allows, integer reads of the speedometer); day 1 has no trap, so its fingerprints and states are unchanged except the new `stretch: null` field; the status message, its caps and the ghosts are unchanged; the horizon unchanged.

**Scale/Scope**: about 500 changed lines outside tests and docs (police ~80, race ~10, achievements ~40, protocol ~20, radar/format/text ~50, fine-layout ~5, nitro-tanks ~25, audio ~20, stretch mark mesh and stage ~110, debug and main ~90); one slice, Risk: high, labels `ui` and `audio`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. State | `PoliceState.stretch: TrapStretch \| null` with `TrapStretch { roadDay, top }`; `TrapPass` gains `top` and `reward`; `Fine` unchanged in shape, its `shown` becomes the stretch's top. `createPoliceState()` gives `stretch: null` | FR-004: an away car stepped by another page must play the same stretch, so it must be in `RaceState`. A count of over ticks or a list of readings was rejected: the top alone decides the fine and the notice |
| D2. The rule | `passTraps(police, day, nitro, seed, from, to, speed, tick)` in `police.ts` replaces `fineTraps` and returns `{ police, day, nitro }`. With `shown = speedShown(speed)`: the trap whose `place > from` and `place − STRETCH_LENGTH ≤ to` (at most one: traps are ≥ 3 900 m apart) opens the stretch when `stretch` is null or of another road day (`top = shown`), else raises `top`; when `to > place` (the line tick, `trapsBetween(from, to)` as today) it closes: `over = top > limit`; over and the day not met → fine as today with `shown: top`; not over → `reward = 1` when `nitro !== null && nitro.count < NITRO_MAX` (count + 1); `lastPass = { tick, roadDay, shown, top, reward }`; `stretch = null` | FR-001 to FR-003 literally: every tick from the first whose centre is at or beyond the start through the line tick is read. The nitro is passed in so the count and the pass are written together; adding it in `stepRace` was rejected (two places that must agree) |
| D3. Order in `stepRace` | `passTraps` runs where `fineTraps` ran: after the canister pickup (so the line rewards only a free place, edge case 2) and the day's count, before the sunrise. A busting tick returns earlier (no fine, no reward, no pass; the open `stretch` stays in the ended state, which no longer changes). On a line tick that is also a sunrise the line acts first, with the ending day's `met`, and a missed sunrise on the line tick still records the pass: 1 tick in 10 800, the spec's "Notes for the plan" keep this order (review note on spec line 85) | Unchanged order keeps every existing test's tick; the review's single-tick cases are outside normal play (constitution VI) |
| D4. Constants | `STRETCH_LENGTH` 100 and `TRAP_REWARD` 1 in `police.ts`; `RADAR_NITROS_NEEDED` 3 in `achievements.ts`; each the only place of its value | FR-008 |
| D5. Achievements | `ACHIEVEMENTS` gains `goodDeal` after `sayCheese`. `trackTick` reads the pass recorded on this tick (`after.police.lastPass?.tick === tick && after.police.lastPass !== before.police.lastPass`): `byTheBook` counts it when `top ≤ SPEED_LIMIT_SHOWN`, `sayCheese` when its line `shown > CHEESE_SHOWN`, and `Tracking.radarNitros` adds its `reward`; `goodDeal` is earned on the tick it reaches 3, kept across sunrises like `traps`. The helpers `trapsCounted` and `trapsSnapped` go | FR-005: one source of truth (the core's own record) instead of re-deriving passes from distances; a bust never records a pass, as before |
| D6. Online | `protocol.ts`: `isPoliceState`'s keys gain `stretch` (null or exactly `roadDay` int 2 to 1000 and `top` int 0 to `MAX_SHOWN`); `isTrapPass`'s keys gain `top` (int 0 to `MAX_SHOWN`) and `reward` (int 0 to `TRAP_REWARD`). The relay imports the same function. The status message is untouched | FR-004; `MAX_SHOWN` is already the nitro speed's 280 |
| D7. The row | `radarWarning(seed, distance, speed, ended, stretch)` gains the metres `toLine = floor((place − distance) / 10) × 10` and `over = (stretch?.roadDay === trap.roadDay && stretch.top > limit) \|\| shown > limit`. `text.radarWarning` becomes "Radar 120 · {n} m" in both languages; `ScoreboardTexts.radarText` is the filled text. `scoreboardTexts` reads `race.police?.stretch`. The row is still hidden while watching | FR-006 as written (rounded down: the first stretch tick reads "90 m"; the review's note on spec line 25 is wording, and rounding down never shows a distance larger than the truth) |
| D8. "Radar: OK" | `okTicksLeft` tests `pass.top` instead of `pass.shown` | FR-002, spec 031 FR-005 changed: OK means a wholly clean stretch |
| D9. The tank fill | `tanksView(out, nitro, tick, lastFullPass, reduced, rewardTick)`: for `0 ≤ tick − rewardTick < REWARD_FILL_TICKS` (30, in `nitro-tanks.ts`) and not reduced, the tank at `count − 1` fills `(tick − rewardTick + 1) / 30`; `rewardTick` is `lastPass.tick` when `lastPass.reward > 0`, from `scoreboardTexts` | FR-002 asks for the fill; the review notes a pickup fills at once, so this animation is the radar's own (kept: the spec's MUST, one line of arithmetic) |
| D10. The cue | `raceEvents` gains `radarNitro` (a new `lastPass` with `reward > 0`); `race-audio.ts` gains the cue kind `radarNitro` keyed to `sound.canister`, counted in `events.radarNitro` and `played.radarNitro` | The review's note: the collect cue follows `lastTaken`, which a radar nitro does not change; a separate count is what FR-008 asks |
| D11. The road mark | `render/stretch-mark-mesh.ts`: one geometry made at load, 12 blocks across the three lanes (each `laneCount × laneWidth / 12` wide, 1.2 m along, alternating the palette's `player1` red and `paper` white, 0.02 m thick, its top 0.07 m above the ground, over the lane lines at 0.04) in vertex colours; `stage.ts` draws it with the trap sign's lit material (the night light floor, no snow tint, fog `mix` like the lane lines) and places it in `placeTrap` at `trap.place − STRETCH_LENGTH` along the centre line, turned to the road, parked under the ground otherwise. Its screen rect comes from projecting its four corners | FR-007: built in code, one mesh, nothing new compiled; flat on the road, so never near the horizon |
| D12. Debug snapshot | `race.police.stretch` (`roadDay`, `start`, `top`, `over`, `toLine`) or null; `race.police.lastPass.top`, `.reward`; `scoreboard.radar.metres`; `police.stretchMark` (`shown`, `ahead`, `rect`); `achievements.progress.radarNitros`; `audio.race.events.radarNitro`, `played.radarNitro`; see [contracts/debug-api.md](./contracts/debug-api.md) | FR-008 |
| D13. Balance | `tests/balance/trap-balance.test.ts` (`TRAP_BALANCE=1`), spec 033's standard driver without nitro presses, seeds 1 to 100, days 2 to 5 from their sunrise with the day's own target, three behaviours (fast, brake at the line, clean), each run once on the new rules; the old rule's fine is computed on the same run from the line reading (`lastPass.shown`), the new one is the race's own. Writes `trap-balance.md` | SC-006. Driving without presses keeps the rewarded nitros from changing the drive, so one run gives both rules |
| D14. Docs and addresses | `docs/game-design.md` (trap row, FR-007 sources of nitro, FR-037 twenty achievements), `README.md` (trap paragraph, "nineteen" → "twenty" twice), `CLAUDE.md` (trap lines, the seed 1 and seed 16 addresses, the new snapshot fields, quick addresses), `src/core/achievements.ts`'s header. Quick addresses re-found by a core test on the real build | FR-008 |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No screen, dependency, asset or service; one new mesh file and fields on existing state | Pass |
| II. Original content | The band, the row and the rule are original and built in code from the palette; the cue is the game's own | Pass |
| III. Deterministic core | The stretch is integer readings of the speedometer and comparisons of distances, plain data in `RaceState`; same seed and commands give the same race (SC-002 test); traffic untouched; the road mark is presentation read by no rule | Pass |
| IV. Spec-driven | Issue #153 (`factory`), spec 036a approved (review PASS at `de58bda`) | Pass |
| V. Proof of done | CI, Code Reviewer, Web QA at desktop and phone sizes (labels `ui`, `audio`) | Pass |
| VI. Proportionate rigor | One test per acceptance case; the review's single-tick sunrise cases stay as today and are not tested; balance by hand | Pass |
| VII. Desktop and touch | The row keeps its place and length class (measured room by the review); the mark is seen at every size | Pass |
| VIII. Living horizon | The band lies flat on the road; nothing rises toward the horizon | Pass |

Re-checked after design: no change.

## Project Structure

### Documentation (this feature)

```text
specs/036-radar-stretch/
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
src/core/police.ts             # STRETCH_LENGTH, TRAP_REWARD, TrapStretch, passTraps
src/core/race.ts               # passTraps in place of fineTraps, with the nitro
src/core/achievements.ts       # goodDeal, radarNitros, byTheBook/sayCheese from lastPass
src/net/protocol.ts            # stretch, top, reward in the away state
src/ui/radar.ts, format.ts, text.ts, fine-layout.ts, nitro-tanks.ts
src/audio/race-mix.ts, race-audio.ts
src/render/stretch-mark-mesh.ts (new), stage.ts
src/debug/api.ts, src/main.ts
tests/core/radar-stretch.test.ts (new), tests/core/achievements-radar.test.ts (new), touched tests
tests/balance/trap-balance.test.ts (new, by hand)
docs/game-design.md, README.md, CLAUDE.md
```

**Structure Decision**: the existing single project.

## Size estimate and slicing

About 500 changed lines outside tests and docs, under the 1 500-line bound: one slice, Risk: high (core rules, the overtake count's fines, achievements, the online away state).

## Complexity Tracking

None.
