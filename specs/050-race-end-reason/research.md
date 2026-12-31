# Research: The end of a race says why

Every decision below is presentation only; no rule changes.

## R1. The notices in the fine notice's place

- **Decision**: `policeNotices(police, result, tick)` in `ui/fine-layout.ts` gives `{ main, second }`. While `start ≤ tick < end` of the latest pursuit and the race has not ended at or before `tick` (`result.endTick > tick` or no result), `main` is `{ kind: 'pursuit', seconds: ⌈(end − tick) ÷ 60⌉ }` and `second` is the newest of a fine's notice and "Radar: OK" inside their time (or null). Otherwise `main` is spec 028's newest-in-the-one-place pick (`policeNotice`, unchanged) and `second` is null. On a race ended by a bust the pursuit notice is gone from the end tick (`result.endTick ≤ tick`); spec 028's `getawayTicksLeft` already gives no getaway when the race ended on `end`. `pursuitSeconds(pursuit, tick)` is exported for the tests.
- **Rationale**: one pure function keeps the two places consistent and testable (SC-001); spec 028's rule is kept untouched outside a pursuit.
- **Alternatives**: a fourth kind in `policeNotice` (would lose the fine during the pursuit, against the clarification).

## R2. The box that does not change width

- **Decision**: `fine-dom.ts` measures, once per language, the text "Police! Don't crash: 15" / "Polícia! Não bata: 15" and "You got away!" / "Escapou!" and fixes the main element's width at the wider of the two while a pursuit or its getaway shows; the digits use `font-variant-numeric: tabular-nums`, so "15" is as wide as any two digits and a single digit leaves room. The place is laid out for that width, so the number changing never moves the box, and the getaway that follows keeps the same rectangle (the layout keeps the place while it is still clear, like the tips' `keep`).
- **Rationale**: FR-002 asks for no change of width and no move at the turn into the getaway.

## R3. The fade and Reduce effects

- **Decision**: the main element gets the class `is-entering` (a 200 ms CSS opacity animation from 0) on the first frame of each pursuit (keyed by its `start`), as spec 047's warning fades; with Reduce effects the class is never set (a pure `noticeEntering(firstFrame, reduced)` in `fine-layout.ts`, tested). The number and the turn to the getaway change text only. A bust, the race's end, a watched race and leaving hide it at once (`hidden`). A pause freezes it because it reads the drawn race tick.
- **Alternatives**: a JS opacity ramp (needs per-frame state; CSS is simpler).

## R4. The second place

- **Decision**: `fineSpot(…)` is `fineLayout`'s search returning null where nothing is clear; `fineLayout` keeps its clamped fallback for the main place. The second notice is placed with `fineSpot` with the main notice's rectangle added to its avoid list; where it returns null the second notice waits (hidden) until a place clears or its time is over (the reviewer's fallback for 640 × 280). This is a runtime safety net only: SC-001's test requires both notices together at all eleven sizes, and a size that fails is reported in the PR instead of hidden.
- **Rationale**: the pursuit notice must never be hidden; a fine's text is less urgent and its photo or sound already told the player.

## R5. What the pursuit notice keeps clear of

- **Decision**: the present fine notice list (the car's sweep, the scoreboard, the brake, the pause or Menu button, the quick messages button, the photo's place, an achievement's notice) plus the touch nitro button and spec 049's tip box as drawn (its check uses the same box). The close-pass word already keeps clear of the drawn notice (its avoid list gains the second notice too). The radar warning and the photo in the sky stand above the horizon line and the notice 8 px under it, so they never meet. The count and the goal are not in the list (Later, as the reviewer suggested).
- **Test**: SC-001's layout test runs the tip layout (`startLayout`, tip alone, with the R14 margin) and then the main and second notices at the eleven sizes, keys and touch with the brake on each side, both languages, steer and brake tips (keys and touch forms); 0 overlaps.

## R6. Spec 049's tips during a pursuit (FR-002)

- **Decision**: in `stepTips`, `pursuing = pursuit !== null && start ≤ tick < end && result === null`. Before the control rule (step 3), a nitro or quick tip shown and not in its check is dropped with no check when pursuing; `stepped` nitro or quick is kept but not brought back while pursuing; `nextTip` returns neither while pursuing. The quick tip's `quickTicks` only grow while it is on screen, so they cannot grow during a pursuit. From `end` the normal rules bring a tip not done back. Steer and brake are untouched.
- **Rationale**: the reviewer noted this refines spec 049 FR-003 too: a pursuit starts on a crash tick, which also takes control away; the drop happens on that tick regardless.

## R7. The reason and the tip (FR-003)

- **Decision**: `ui/end-reason.ts`:
  - `endReason(state)`: null with no result or a `stopped` one; `busted` with `police.officerHit !== null` → `officer`; other `busted` → `pursuit`; `sunrise` → `target` with `n = day.left`, `d = day.number`.
  - `CrashDay { day, count }`, `countCrashes(count, before, after)`: resets when `after.day.number` differs from `count.day`, adds 1 when `after.crash.last?.tick === after.tick` and `before.crash.last?.tick !== after.tick` (a crash in the rules starts only outside the protection, so contacts in it and the barrier never count). Kept in `main.ts` beside the race, stepped in `raceTick` (offline and the online own race), reset at each race's start.
  - `endTip(state, crashes)`: the first of `pursuit` (reason `pursuit`), `trap` (reason `officer`), `crashes` (`crashes.count ≥ 6` on the end day), `nitro` (`nitro.count ≥ 1`), `close` (`close.passes === 0`), else null.
  - `reasonText(reason, language)`, `tipText(id, language)`.
- **Rationale**: pure, from the states alone, unit-tested (SC-002).

## R8. The result panel (FR-004)

- **Decision**: the result's text column holds the heading, the reason, the tip, the four rows, the mark and the award line. `menuLayout('result')` reserves for the reason and the tip the lines the longest reason and the longest tip of either language take at the panel's inner width (`wrapLines`: greedy word wrap at 0.55 em a character, generous for Barlow Condensed 600, whose average is under 0.5 em), and picks the text size from 22 px down to 16 px:
  - **stacked**: where the panel fits all those lines at 16 px or more (1280 × 720 and the five upright phones with two button rows; 844 × 390 with spec 044's one row, since two rows leave too little height);
  - **side**: where even one row leaves too little height (800 × 280, 740 × 280, 640 × 280, 667 × 331): the rows' panel narrows to its rows' width at their present size (`ROW_EMS`), and a second box (`side`) beside it to the safe area's edge holds the reason under the heading's line and the tip; the buttons' row spans both. The tip shows where the reason's and the tip's estimated lines fit the side box, else it is left out (`tipLeftOut`), never shrinking the rows.
  - The reason and the tip are inside the result element, so they enter with its 300 ms fade (at once with Reduce effects, as the panel already does), after the arrest scene as before.
- **Alternatives**: buttons beside the panel at 844 × 390 (spec 047's `beside` standings form): more code for the same room.

## R9. "New best!" (FR-005)

- **Decision**: `newBestFlag(before, result) = before !== null && isBetterResult(result, before)` in `end-reason.ts`; `saveIfBest` sets `newBest` with it and still saves when `isBetterResult(result, best)` (true with no best). The `best` variable in memory is the visit's best where storage is blocked. The race of the day's "New best of the day!" already needs a day's best (`dailyEnd.beat`); with no device best its first try shows neither. The standings and the out notice read the same `newBest`.

## R10. The online out notice (FR-006)

- **Decision**: `noticeTexts` gains `reason` and `tip` (empty for `stopped` and where the own state is not the ended one). `onOwnEnd` reads the own race state (still the loop's drive then) and the crash count, so the scene's wait does not lose them. The notice's length: `NOTICE_TIP_MS` 8 000 with a tip, `NOTICE_MS` 4 000 without, from its first frame (`until` set on that frame); the standings end it on their first frame (`stopWatching` already clears it). `noticeLayout` takes the extra lines: the box grows by the reason's line and the tip's wrapped lines (`wrapLines` at its 17 px); where the box with the tip would reach a touch button, the quick messages button or choice, or the safe area's bottom, the tip is left out (the reason always shows). Stated consequence (reviewer): an achievement notice won while watching and the watching bar with its touch Menu wait for the notice, up to 8 s; Esc and P open the race menu throughout (spec 023), and leaving works.

## R11. The last-player line (FR-007)

- **Decision**: `updateLines` draws no line while `sceneNow() !== null` (the busted page's arrest scene) and reports `waitsForScene`; the line's avoid list gains the out notice's drawn rectangle (reviewer). Its box is sized from the text itself: `online-lines-dom.ts` measures the text's width in ems (one span made once, the line's typeface at 100 px) and the best two-line split (the split at a space whose wider half is narrowest), and `missingLineLayout` takes those ems in place of `MISSING_LINE_EMS` and `MISSING_TWO_LINE_EMS` (kept as the bound for the tests of spec 047). One line wherever one has a clear place, two only where not; the two-line box's width is the wider half, which the browser's wrap never exceeds.

## R12. Addresses re-pinned on the build (FR-008)

- **Decision**: `tests/core/end-addresses.test.ts` runs the core with no key (and the scripts named) and pins: a clean getaway, a pursuit bust, an officer hit, a missed target, and one race per tip; the agent guide and the quickstart list them. Seeds from the agent guide after spec 049 (seed 450's clean getaway, seed 55's bust, `?day=2` seed 5's officer) are checked first; the others are searched over seeds 1 to 400.

## R13. The two missing sizes in the layout fixture

- **Decision**: 740 × 280 and 640 × 280 are measured on the production build (the horizon, the car's sweep, the road ahead's bands and the three boards, as spec 047 measured the nine) and added to `tests/ui/fixtures/online-lines-screens.json`; spec 049's tests keep their nine sizes by name.

## R14. Spec 049's tip, count and goal 8 px under the top (Coordinator's extra task)

- **Decision**: `start-layout.ts`'s preferred point near the top (`nearTop`, and the tip-alone point) is `area.safe.top + TOP_GAP_PX + height / 2`, `TOP_GAP_PX` 8. The search region is unchanged, so where the box does not fit there (low landscape screens, a disc just under it) the nearest clear place is found, higher if need be. Sizes and every clearance rule stay. Test: at the nine sizes the steer tip alone stands 8 px or more under the safe area's top wherever a place there is clear.
