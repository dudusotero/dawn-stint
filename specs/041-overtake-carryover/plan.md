# Implementation Plan: Overtakes beyond the day's target carry over to the next day

**Branch**: `feat/041-overtake-carryover` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

A rule in the deterministic core plus its presentation. `DayState` (`src/core/days.ts`) gains `surplus` (0 until the target is met, then +1 per pass and −1 per vehicle overtaking the player, never below 0) and `carried` (the whole surplus of the day before, fixed at its sunrise). `countDay` sends the passes beyond those still needed to the surplus and keeps counting on a met day; a new `nextDay(day)` turns a met day at sunrise into the next day with `left = max(1, target − surplus)`. `stepRace` calls `nextDay` in place of `startDay(number + 1)`; `passTraps` is untouched (it spreads the day, so the new fields survive, and it never fines a met day). The result is unchanged (`resultNow` reads only the day's number). The achievements gain `headStart` and `onARoll` (25 in all), read at the sunrise tick from `after.day.carried`, with a run counter in `Tracking`. The away state's day is checked with exact keys including the two new fields and `awayRace` keeps them. On screen, a met day of the driver's own race reads "Target met" as the label over "+{n}" with "for" / "tomorrow" beside the number in two 14 px lines, and a sunrise that carried something runs the number down from the new target to what is left over 60 race ticks with "− {taken}" at 20 px in the same place; the new part of the number row has CSS inline-size containment, so the board's box and number size are exactly `main`'s for a day not yet met. On the three small upright phones the achievement notice moves to the sky (the photo's band) and waits while the photo or the radar warning shows.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset, no sound.

**Storage**: none changed. Achievements are an array of ids, so the two new ids need no migration; the best result keeps its shape.

**Testing**: Vitest. New `tests/core/carryover.test.ts` (SC-001: the rule cases on `countDay`/`nextDay`, the sunrise in `stepRace` on seeded races, passes on the sunrise tick, a debug target's 1 left, determinism and a JSON round trip mid-race, the quick addresses pinned); `tests/core/achievements-carryover.test.ts` (SC-002); `tests/ui/board-carryover.test.ts` (the board texts, the count-down's numbers, Reduce effects, the pause by tick, watching); `tests/ui/award-sky.test.ts` (FR-005's owner note: the notice never over the board at the five upright sizes, with and without spec 040's safe-area insets, in the sky at the three small ones, under the board at the two large ones); updated `tests/net/protocol*.test.ts` and `tests/net/ghost.test.ts` (FR-007), the tests pinning 23 achievements and spec 007's day tests whose expectations the rule replaces. By hand: `tests/balance/carryover-balance.test.ts` (`CARRYOVER_BALANCE=1`) for SC-004.

**Target Platform**: browsers on desktop and phones; the relay runs the same `isAwayState`.

**Project Type**: static web game with the online relay.

**Performance Goals**: the core adds a few integer operations per tick; the board writes at most two more text nodes on change (no per-frame allocation); the sky notice's place is computed with the same fixed handful of candidates as the warning.

**Constraints**: `src/core/` deterministic (integer `+`, `−`, `Math.max`/`Math.min` only); spec 005's count and spec 036's fines unchanged; the status message and the ghosts unchanged; day 1's fingerprints untouched (they hash the road and the traffic only); the horizon stays uncovered (the sky notice sits in the band the photo and the warning already use, above the horizon line with 6 px clear).

**Scale/Scope**: about 450 changed lines outside tests and docs (core days and race ~60, achievements ~35, protocol and ghost ~25, format and text ~70, scoreboard DOM and CSS ~60, award layout ~50, main and debug ~90, docs-like comments excluded). One slice, Risk: high, labels `ui` and `core`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. State | `DayState` gains `surplus: number` and `carried: number`, both plain integers. `startDay(number, firstTarget)` gives both 0 (day 1, a `?day` start, and `createRace`'s first day) | FR-001, FR-002, FR-007: an away car stepped by another page must carry the same surplus, so it is race state. Two fields in the day rather than a new top-level field keep `passTraps`'s generic `D` and `resultNow` unchanged |
| D2. The count | `countDay(day, passes, passedBy)`: on an unmet day, the passes first: `after = left − passes`; if `after ≤ 0` the day is met with `left 0` and `surplus = max(0, −after − passedBy)`; else `left = min(target, after + passedBy)` as today. On a met day: `surplus = max(0, surplus + passes − passedBy)`. A no-op tick returns the same object | FR-001 and its two clarifications (the tick's passes before its vehicles overtaking the player; never above the target before it is met; never below 0 after). Rejected: counting a met day's passes in the race's overtakes (they are already there, spec 005) |
| D3. The sunrise | `nextDay(day)`: `const next = startDay(number + 1, firstTarget)` then `{ ...next, left: max(1, next.target − day.surplus), carried: day.surplus }`. `stepRace`'s sunrise check calls it where it called `startDay(day.number + 1, …)`, after the tick's count, `passTraps` and `chargeClose`, so the sunrise tick's passes count for the day that ends | FR-002. `carried` is the whole surplus (what "Head start" reads); the count-down's discount is `target − left` at the sunrise, which the board derives as `min(carried, target − 1)` (D6) |
| D4. Radar (unchanged) | `passTraps` keeps `if (!day.met)` and `min(day.target, left + 10)`; on a day started with a head start a fine raises `left` up to the target, as the spec's edge case says | Spec 036 unchanged; review note 5 of #180 (a head start can be worn down) is the spec's explicit choice |
| D5. Achievements | `headStart` and `onARoll` after `nervesOfSteel`. `Tracking.roll` (sunrises in a row that carried ≥ 1, as the tracking saw them, 0 at `trackRace`). On a tick with `after.day.number > before.day.number`: `roll' = carried ≥ 1 ? roll + 1 : 0`; `headStart` when `carried ≥ HEAD_START_NEEDED` (20); `onARoll` when `roll < ROLL_NEEDED (3) ≤ roll'`. `roll` is a race field carried over the sunrise's tracking reset (with `hundred`, `traps`, …) | FR-006, SC-002. Earned on the sunrise tick from states only; a `?day` start carries 0, so its first sunrise counts from 0 |
| D6. The board | `scoreboardTexts` gains `beside: readonly [string, string] \| null` (the two 14 px lines), `discount: string` ('' or "− {n}", U+2212) and `countdown: { ticksLeft, from, to } \| null`. Own race, met day: `label` = "Target met" / "Meta cumprida", `text` = "+{surplus}", `beside` = ["for", "tomorrow"] / ["para", "amanhã"]. Own race, `carried ≥ 1`, `elapsed = tick − (number − 1) × DAY_TICKS` in `[0, COUNTDOWN_TICKS)` (60), no result: `taken = min(carried, target − 1)`, `remaining = reduced ? taken : taken − floor(taken × elapsed / 60)`, `text = min(target, left + remaining)`, `discount` = "− {text − left}", so the two always read as what is left (with Reduce effects both stand still for the same 60 ticks). Watching (`own = false`): `main`'s met view ("Target met" in the number's place, no label), no count-down | FR-003, FR-004. From the race tick, so the player's pause freezes it and `step()` follows it; a bust or end (`result !== null`) ends it at once; a pass during it shows at once since `left` is read every tick. The clamp to `target` keeps a vehicle overtaking the player during the count-down from showing above the target |
| D7. The board's box | The number moves into a `scoreboard-row` (flex, centred, `align-self: stretch`, `contain: inline-size`) holding the number and a `scoreboard-beside` span (two 14 px lines at line height 1, 28 px tall; 6 px gap; weight 600 upright, no letter spacing). The 20 px discount takes no width: it hangs beside the number, which stands in the middle and does not move when the discount is gone. Inline-size containment means the row adds nothing to the board's shrink-to-fit width, so the width is set by the other rows exactly as on `main`; the row's height stays the number's 36 px line (28 px beside it). The label row keeps its height ("Target met" at 16 px instead of "Overtakes left") and is narrower than the speed row in both languages, so the box is `main`'s for a day not yet met at the same distance. `scoreboardLayout` is unchanged, so the number stays 36 px wherever it is today | FR-003, FR-005, the owner's decision on #167. Rejected: an absolutely placed side text (it would hang off-centre and out of the 143.5 px inside on day 1 for "+107 for tomorrow"); a third line (the owner's comment: 163 px tall or a 24 px number) |
| D8. Layout test against `main` | The box is the same for the same rows because the new content is contained: `tests/ui/board-carryover.test.ts` checks `scoreboardLayout` gives the same result for the met, count-down and not-met texts with the same measure at the seven sizes (the measure is a function of the speed and distance texts only), and checks the widest texts against the inside widths with the fonts' measured advances (the review of #182: "+107" 69.8, "tomorrow" 48.2, "amanhã" 39.8, "150" 54.5, "− 107" 41.3 px). Web QA measures the drawn box against `main` (171.5 × 147 on day 1) at the seven sizes | SC-003. Vitest has no fonts or DOM layout, so the pixel box is Web QA's and the containment rule is the unit test's |
| D9. The notice on upright phones (owner's note) | `awardLayout(area, width, sweep, board, avoid, discs)` on a portrait screen tries, as on `main`, under the board, then beside it under the car's sweep, each clear of the board, the sweep and the touch buttons; where none is clear (390 × 664, 393 × 659, 360 × 640) it goes in the sky (`skyAwardLayout`): `y = ceil(max(0, safe.top) + 6)`, centred, else the nearest place along that line 4 px clear of every sun or moon disc that counts (spec 037's `nearDisc`, the discs of the frame), returned with `where: 'sky'`; only with no 40 px band in the sky either (`horizonY − 6 − y < 40`) the old last resort at the bottom. `awardInSky(area, sweep, board, avoid, width)` (the notice's width, or the widest name's 218 px while none is drawn) tells `main.ts` where it would go | FR-005's owner note; review of #182 (only the three small sizes need it). The sky band holds 100 to 136 px between the 6 px margins there. The sky replaces the old last resort, which covered the board; a board in a corner (other phones) still leaves its place beside the board under the sweep |
| D10. Sharing the sky with the warning and the photo | While the notice's place is the sky, `awardPlace()` returns null (the notice waits, and a notice already showing is hidden and shown again whole afterwards, spec 021's rule) whenever the radar warning is shown or the photo is on (the photo already makes every notice wait). The warning and the photo never move for the notice | The owner: "if the photo is showing, the notice waits for it"; the warning is the same kind of race information (a fine coming) and at 360 × 640 86 + 40 px cannot stack in 100 px. A notice waits at most one stretch (about 8 to 10 s). Rejected: the compact warning under the notice (a second layout and a jump of the warning) |
| D11. Safe-area insets (spec 040) | The board already uses `area.safe` (`scoreboardLayout`'s `safe`) and the notice `area.safe`; the sky notice's top is `safe.top + 6`. `tests/ui/award-sky.test.ts` runs every upright size with the insets 47 / 34 px (390 × 844) and 20 / 0 px, plus none | Review note 2 of #180 |
| D12. Away state (FR-007) | `isDay` checks exact keys (`number`, `target`, `left`, `met`, `firstTarget`, `surplus`, `carried`), `surplus` and `carried` integers in 0 to `MAX_SURPLUS` (10 000, far above any day's passes: a day is 10 800 ticks and a pass needs the car to clear a vehicle), `surplus` 0 unless `met`. `awayRace` keeps `surplus` (0 unless `left === 0`) and `carried` from the message | FR-007; same pattern as spec 033's `isNitroState` and spec 039's `isCloseState` |
| D13. Mixed versions (review note 4 of #180) | Accepted, as specs 033 and 039: a page loaded before the release accepts a new away state (its `isDay` checks no exact keys) and its `awayRace` keeps only `left`, dropping the surplus; the new relay and pages refuse an old state without the two fields. Release note (below) | Spec Assumptions and Later |
| D14. Events and sound | `raceEvents` unchanged: the target met still plays `sound.target` (the met flag), the sunrise `sound.dayTurn`; no cue for a pass after the target or for the count-down | FR-003, FR-004 |
| D15. Debug | `race.day.surplus`, `race.day.carried` (the snapshot spreads the day), `scoreboard.beside` (the two lines or null), `scoreboard.discount`, `scoreboard.countdown` (`shown`, `ticksLeft`, `from`, `to`), `achievements.progress.roll`, `achievements.notice.where` (`under`, `sky` or `landscape`). See [contracts/debug-api.md](./contracts/debug-api.md) | FR-008 |
| D16. Quick addresses | Found and pinned by `tests/core/carryover.test.ts`, listed in [quickstart.md](./quickstart.md) and the agent guide | FR-008 |
| D17. The list of 25 | `MIN_ITEM_PX` in `src/ui/achievements-layout.ts` goes from 42 to 40 px, so the 13 rows of two columns still show at once at 1280 × 720 (533 px of room; spec 021 FR-007's test); the two texts of a row need 35.2 px. Phones scroll as before | FR-006 with spec 021's list |

## Review notes on the spec, settled

- PR #180 review 6557052153, inline notes: (1) the notice on the three small upright sizes: D9 and D10 (the owner's later comment picked the sky); (2) spec 040's insets: D11; (3) SC-004's driver: spec 033's standard driver on whole races at the real targets, seeds 1 to 12, see SC-004 below; the issue's numbers are context, not a target; (4) mixed versions: D13 with the release note; (5) a head start worn down before the target: the spec's explicit choice (D4); (6) more sentences of spec 007 to the same effect (FR-001 "Each day starts with its overtakes left equal to its target", the clarification "frozen once the target is met", SC-001's "being passed changes nothing until the next sunrise"): all replaced by this spec, and the tests pinning them are updated (tasks); (7) `docs/game-design.md` FR-031 ("overtakes left (or target met)") and section 9 (race length) are updated with the five places FR-008 names.
- PR #182 review 6557195484: the box is `main`'s for a day not yet met at the same distance and language (171.5 / 181 / 190.5 × 147), not a fixed 181 (D7, D8); the watching view keeps `main`'s met view (D6); the sky notice only at the three small sizes and its sharing with the warning (D9, D10); the text style is pinned (D7: weight 600 upright at 14 and 20 px, no letter spacing, 6 px gap).

## SC-004 (balance)

Spec 033's standard driver (`tests/balance/carryover-balance.test.ts`, smart nitro, whole races from day 1 at the real targets, seeds 1 to 12). Before this change (`main` at `c27c72c`): every road completes 1 day (1,1,1,1,1,1,1,1,1,1,1,1). After: 1,2,2,2,2,2,2,2,2,1,1,3; no road completes fewer days. Table in [balance.md](./balance.md).

## Release note (relay restart)

For the release notes of the version that ships this: "Online rooms open during the deploy may refuse a returning page's state for a few minutes: a page loaded before the update and one loaded after cannot hand a hidden race back to each other (the day now carries the overtakes kept for tomorrow). Reload the page after the update; a room created after the deploy is not affected. The relay's Durable Objects pick up the new code within about 5 minutes."

## Constitution Check

| Principle | Check |
|---|---|
| I. Simplicity | Two integer fields and one function in the core; no dependency, asset, sound, screen or tip. Pass |
| II. Original content | Own words and layout; no asset. Pass |
| III. Deterministic core | The rule in `src/core/days.ts` with integer arithmetic only; plain JSON-safe state; traffic untouched; unit-tested with seeded races and a JSON round trip. Pass |
| IV. Spec-driven | From issue #167 (`factory`), spec 041 merged; `docs/game-design.md` updated in the build PR with the owner's decision of 2026-12-30. Pass |
| V. Proof of done | CI, unit tests, Web QA (label `ui`) at the sizes the task names. Pass |
| VI. Proportionate rigor | One test per scenario, no statistical runs; SC-004 by hand once. Pass |
| VII. Desktop and touch | The board and the notice laid out at the seven sizes, touch on and off; Reduce effects only drops the count-down's motion. Pass |
| VIII. Living horizon | The sky notice stays above the horizon line with 6 px clear and off the discs, in the band the photo and the warning already use, for 4 s; nothing covers the horizon. Pass |

Post-design re-check: unchanged, pass. No Complexity Tracking entries.

## Project Structure

### Documentation (this feature)

```text
specs/041-overtake-carryover/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── balance.md          # SC-004, written in the build
├── contracts/debug-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/core/days.ts            # surplus, carried, countDay, nextDay
src/core/race.ts            # nextDay at sunrise
src/core/achievements.ts    # headStart, onARoll, Tracking.roll
src/net/protocol.ts         # isDay exact keys
src/net/ghost.ts            # awayRace keeps surplus and carried
src/ui/text.ts              # forTomorrow lines, achievements' texts
src/ui/format.ts            # scoreboardTexts: beside, discount, countdown
src/ui/scoreboard-dom.ts    # row and beside span
src/style.css               # row containment, beside styles
src/ui/award.ts             # awardInSky, skyAwardLayout
src/ui/achievements-layout.ts # rows of at least 40 px (25 entries)
src/main.ts                 # board feed, notice wait, snapshot
src/debug/api.ts            # snapshot types
tests/core/carryover.test.ts, tests/core/achievements-carryover.test.ts
tests/ui/board-carryover.test.ts, tests/ui/award-sky.test.ts
tests/balance/carryover-balance.test.ts
docs/game-design.md, README.md, CLAUDE.md
```

**Structure Decision**: the existing single project; no new module beyond tests.
