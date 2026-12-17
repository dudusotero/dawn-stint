# Research: The day's target, the end of the race and the result

No `NEEDS CLARIFICATION` remained in the Technical Context; each item below records a design choice and the alternatives set aside.

## R1. The target's growth rule in one place

**Decision**: `src/core/days.ts` exports `DAY_ONE_TARGET = 60`, `TARGET_STEP = 15`, `TARGET_CAP = 150` and `dayTarget(day, first = DAY_ONE_TARGET) = min(TARGET_CAP, first + TARGET_STEP × (day − 1))`. Nothing else computes a target: the race stores day 1's target (`first`, 60 or `?target`'s n) in its day state and asks `dayTarget` at every sunrise.

**Rationale**: the owner may still pick another growth rule; with one function a change is a one-line edit and the unit test of SC-001 names the new numbers.

**Alternatives**: a table of targets per day (harder to change for a different cap); the target computed in the adapter (would break constitution III).

## R2. The overtakes left, from spec 005's counters

**Decision**: `stepRace` compares spec 005's `passes` and `passedBy` before and after the tick and calls `countDay(day, passes, passedBy)`: unless the target is met, the passes are taken first (never below 0; at 0 the target is met), then the passed-by are put back (never above the target). Once met, nothing changes until the next sunrise. `overtakes.ts` is not changed; its `count` stays the race's total overtakes.

**Rationale**: the passes are already decided by the positions only (spec 005 FR-006); deriving the day's number from the same counters keeps one source of truth. Several passes in one tick are outside normal play (spec Later), so their order is a plain convention.

**Alternatives**: a second tracker of sides for the day (duplicates spec 005); resetting spec 005's count each day (the spec keeps it as the result's total).

## R3. The turn of the day and the end

**Decision**: after the tick's counts, `tick % DAY_TICKS === 0` (the day clock's sunrise without the debug offset, which the core never sees) turns the day: with the target met, `startDay(number + 1, first)`; without it, `result = { days: number − 1, distance, overtakes: count, endTick: tick }`. `RaceState.result` is `null` while the race runs; `stepRace` returns its input unchanged once it is set, so the loop and `step()` do nothing more and the state stays deep-equal. A race created with `target: false` (the title drive) has `day: null` and never ends.

**Rationale**: the overtakes counted on the sunrise tick count for the ending day (FR-002, SC-001); a single `result` field avoids a status that could disagree with it.

## R4. The scoreboard's rows

**Decision**: one column, centred: the day ("Day 2", text font) with a thin bar of the day's progress under it; the label ("Overtakes left", hidden once met); the big number, or "Target met" in the big font; then the speed and the distance ("200 km/h · 12.3 km"). Three sizes: the big number (36 → 28 px), the label (16 → 14 px) and the values (label + 4, so 20 → 18 px). `scoreboardLayout` keeps its places and steps; its `Measure` is unchanged (the DOM applies the third size from the label's). The speed and the distance use tabular figures with a minimum width, so the board is laid out again only when a text's length changes (a new digit of distance, the label's change at "Target met", a language change). The texts come from the pure `scoreboardTexts` in `src/ui/format.ts`: speed `round(5 × speed)`, distance `floor(distance / 72) / 10` with the language's decimal mark, progress `timeOfDay(tick).share` (the rules' day, no debug offset).

**Rationale**: the measured car sweeps of spec 005 leave 227 px under the car at 390 × 844 and 178 px of height at 844 × 390, enough for about 120 px of board; one column keeps the width under the 300 px of the landscape corner beside the brake button.

**Alternatives**: two boards (one per corner) would need a second layout and could cover the brake's corner.

## R5. The tips

**Decision**: `tipAt(tick, due)` gives `'controls'` for ticks 0–239, `'target'` for 240–479 and `null` after, or always `null` when the tips are not due. `due` is decided when the race is created: no best result in memory (saved or kept for the visit). `tipText` picks the keyboard text with touch off, the touch text naming the joystick's side with touch on, and fills `{n}` with the race's day-1 target. `tipLayout` centres the tip under `max(horizonY, 0.2 × height) + 8` px, at most 560 px wide and the viewport less 2 × 12 px, at 18 px; the DOM wraps the text. It ignores pointers (`pointer-events: none`).

**Rationale**: under the horizon band and above the car's sweep there are about 280 px at 390 × 844 and 120 px at 844 × 390 (sweep top 199.5, band bottom 78), enough for three lines at 18 px; the scoreboard and the brake are at the bottom.

## R6. Saving the best result

**Decision**: a key of its own, `dawn-stint.best`, holding `{"days":n,"distance":m,"overtakes":k}`; `parseBest` gives `null` for a missing value, text that is not JSON, or a field that is not a non-negative finite number (days and overtakes whole); `loadBest` and `saveBest` catch every access as the settings store does. `isBetterResult(result, best)` lives in the core: more days, or as many days and more distance. The settings key and format are untouched.

**Rationale**: separate keys keep old saved settings loading exactly as before and keep the best result's validation apart; blocked storage keeps the best in memory for the visit (the tips stop after the first race of the visit, as the spec says).

**Alternatives**: a field inside the settings JSON (would mix validation and rewrite saved settings).

## R7. The result screen

**Decision**: `ScreenId` gains `'result'` with the buttons `raceAgain` and `menu`; the input `{ kind: 'raceEnded' }` opens it (Race again highlighted, keys held now ignored until released, as `open` does). Actions: `raceAgain` opens `race`, `menu` opens `title`; Esc presses Menu. The layout (`menuLayout('result', …)`) puts the two buttons as the title's column puts its rows (portrait: at the bottom; landscape: the left column, at the bottom) and gives a `panel` rect above them for the texts, from the top margin to the buttons; the result DOM fits its seven rows (heading, days completed, distance, overtakes, best, the new-best mark) in it, scaling its font between 16 and 22 px. The race's last picture stays behind it (the loop keeps drawing the ended race). `main.ts` turns `raceAgain` into a new race on the race camera at once (no handover) and `menu` into the title drive, the title camera and the theme. The title screen's best line is a `best` rect under the logo, reserved in the title layout (portrait: under the logo; landscape: the stack is centred under it).

**Rationale**: the screen machine already gives the press rules of spec 003 (fresh key presses, pointers armed on the same screen, held keys ignored at open), which are the spec's edge cases.

## R8. A new seed for every race

**Decision**: `main.ts` keeps `raceSeed`: the load's seed for the first race; every later race (Race again or Play) picks `crypto.getRandomValues` unless `?seed` is given. The snapshot's `seed` is the seed of the race on top (the load's seed before any race). The stage draws scenery from `path.seed` instead of the seed given at creation, so the trees follow the road of the race drawn.

## R9. `?race=1` and `?target`

**Decision**: `?race=1` has no menu, so an ended race stays on screen: its snapshot reports `status: 'ended'` and the result, nothing is saved and no result screen opens. `?target=<n>` is read only with `?debug=1`, a whole number 1 to 150 (digits only); otherwise ignored. It sets `first` for every race of the page; the snapshot's `race.day.firstTarget` reports it.
