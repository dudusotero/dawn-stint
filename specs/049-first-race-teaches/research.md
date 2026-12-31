# Research: A first race that teaches itself

Read on `main` at `e83e6c8` (spec 049 merged on top of v0.34.0). Every decision below was checked against the code it names; the review of PR #221 (Verdict PASS on `9af9609`) and the owner-side correction on issue #210 (comment of 2026-12-31, "Correction of three details by the owner's assistant") are the inputs besides the spec.

## R1. The rolling start in the rules, with no new state

- **Decision**: a new constant `COUNT_TICKS` (180) and `ROLL_SPEED` (30 m/s, 150 km/h shown) in a small core module `src/core/count.ts`, with `inCount(day, tick)`: true when the race has a day (`day !== null`) and the tick being stepped is at most `COUNT_TICKS`. `createRace` creates the car at `ROLL_SPEED` when it starts at tick 0 with a target (the title drive, `target: false`, keeps speed 0; a `?day` start keeps its top-speed start). `stepCar` gains one optional argument, the road's cap (`roadCap`, default `TOP_SPEED`), which `stepBody` sets to `ROLL_SPEED` on a counting tick; the shoulder and the barrier keep their own lower caps and the brake works as always, so a car braked during the count accelerates back up to 30 m/s at `ACCELERATION` and no higher. A nitro press on a counting tick is dropped before `pressNitro` (the tank is kept, nothing is remembered for "Go!").
- **Rationale**: a `?day` start begins at tick `(d − 1) × 10 800` > 180, so "tick ≤ 180 with a day" is exactly "a race that started at tick 0 with a target": no field in `RaceState` or the status (FR-001). The cap is applied on the steps to ticks 1 to 180, so the car shows 150 km/h on ticks 0 to 180 and, accelerating at 40/4.5 m/s² from tick 181, reaches 40 m/s on tick 180 + ceil(10 × 4.5 × 60 / 40) = 180 + 68 = 248 by the formula's rounding; the reviewer measured 200 km/h *shown* (m/s × 5 rounded) on tick 247 on every road, which is the speedometer's rounding. SC-001's test reads `speedShown` at tick 247.
- **Alternatives**: a `rolling` flag in `RaceState` (a new field in the state, the away state and its strict parse; FR-001 forbids it); starting the race at tick −180 (the day clock and every closed form of the tick would move).

## R2. Nothing can be hit during the count

- **Decision**: no traffic change. SC-001's test drives seeds 1 to 100 with no key and with the brake held from tick 1 and finds no contact on ticks 1 to 180; the build may extend it to the reviewer's 638 roads in the by-hand balance run.
- **Rationale**: the reviewer measured no hit on 638 roads (seeds 1 to 300, 338 daily seeds); the earliest hit with the brake held is tick 223 (seed 105), after the count. `tests/core/fixtures/day-one-main.json` fingerprints only the road and the traffic, so it stays (spec 011 FR-008).

## R3. The new targets

- **Decision**: `days.ts` holds one table `TARGETS = [40, 60, 80, 100, 120, 135, 150]` and `TARGET_CAP` 150; `dayTarget(day, first = 40)` = min(150, `TARGETS[min(day, 7) − 1]` + (first − 40)). `DAY_ONE_TARGET` becomes 40 and `TARGET_STEP` is removed. `race.ts`'s `firstDay` sets day 1's target back by the table's difference: `first = own − (dayTarget(startDay) − DAY_ONE_TARGET)`, so with `?day=d&target=n` day d's target is n and the others shift with it.
- **Rationale**: SC-002: `?target=1` gives 1, 21, 41, 61, 81, 96, 111, 111 (the reviewer checked it). The cap only bounds from above; a negative shift is debug only.
- **Alternatives**: a per-day step table (two tables for one rule).

## R4. The online idle count during the count

- **Decision**: `stepIdle` takes one more argument, `counting`: on a counting tick the count stays 0 whatever the command, while `ever` and the mark follow a command as always (a command during the count counts as driving and moves the mark). `stepRace` passes `inCount`. With no command at all the first idle tick is 181 and the race ends `stopped` on tick 1 980 (180 + 1 800), on a seed whose untouched car is not busted first (the reviewer found 59 of seeds 1 to 60 stop at 1 980; tests use seed 1).
- **Rationale**: FR-006 and spec 047's rule "1 800 idle ticks end the race" kept as written, counted from "Go!".

## R5. The relay's earliest `stopped`, both branches (open point 1)

- **Decision**: `room.ts`'s `earliestStop` moves both branches: with no status, `countEnd(race) + IDLE_OUT_TICKS`; with a status, `max(last.tick, countEnd(race)) + IDLE_OUT_TICKS − last.idle`, where `countEnd(race)` is `COUNT_TICKS` for a race that starts at tick 0 (`startTickOf(race) === 0`) and `startTickOf(race)` for a host `?day` room (no count, FR-001).
- **Rationale**: verified at `src/net/room.ts:390-391`: the second branch is `last.tick + IDLE_OUT_TICKS − last.idle`. A status sent during the count has `idle` 0 at some tick t ≤ 180, so without the `max` the relay would accept a proxy's `stopped` from t + 1 800, before 1 980. After the count `idle ≤ tick − 180`, so the `max` changes nothing there. Honest pages never send an early `stopped`; this keeps the relay's check exact.

## R6. The online start: the race at the press

- **Decision**: `room.ts`'s `start` goes straight to phase `race` with `startAt = now`; `COUNTDOWN_MS`, the phase `countdown` (`Phase`, the protocol's room phase parse, `advance`'s countdown branch, the worker's 1 s timer condition) and the `start` message's `in` field are removed; the page's race clock starts when it receives `start` (tick 0 there) and a page joining or reconnecting later catches up from `welcome.elapsed` as today. `MIN_ELAPSED_MS` becomes 0 (no negative elapsed exists any more). `session.countdown()`, `online-dom.ts`'s `.online-countdown` element and its CSS are removed; its look (Barlow Condensed 800 italic, `#ffd4a3`, shadow `0 4px 0 #1d2550`) moves to the count's element. `PROTOCOL_VERSION` 48 → 49.
- **Rationale**: FR-006: nobody waits twice; the count is the race's own ticks. The version keeps pages of the previous version (old start, old targets, a car at rest) out of the new rooms with today's `no-room` refusal.
- **Alternatives**: keep `in` at 0 (a dead field and a dead phase in the relay).

## R7. Play's handover while the race ticks (open point 2)

- **Decision**: Play's press starts the race ticking at once: `startHandover` no longer calls `loop.hold(true)`, and the handover only fades the title's picture and moves the camera on the menu clock (`transitionAt` drops `raceMayTick`). `raceShown()` is true from Play's press, so the count, the goal, the scoreboard, the steer tip and the touch controls show (and the touch controls work) under the fading picture and through the camera move, laid out for the race's frame (R9). Three settled points:
  - **Pause**: `mayPause` loses its `mayTick` input, so Esc, P, the pause button and a hidden page pause from Play's press. A pause during the handover ends the handover at once (the title picture hidden, the camera at the race's frame), then the race holds as any pause; the resume finds the race camera. With the page hidden the handover no longer stands still on its own: the hidden page pauses the race, which ends the handover.
  - **`step()`**: works from Play's press (only the first screen and an online race refuse it). The debug `pause()` stays sticky: a race created by Play while paused sits at tick 0 under the camera move, and `step(n)` moves it. The agent guide's "step() does nothing … during the handover" line is changed in the build PR.
  - **Offline sounds**: start at race tick 0, from Play's press (`updateRaceSound` calls `raceBegin` on the first frame the race is shown, now the press's frame); the title music's fade at Play is unchanged. Online the sounds also start at tick 0 (the `counting` exception in `updateRaceSound` goes with the countdown).
- **Rationale**: FR-002 ("the race ticks from Play's press, so the count runs under the crossfade and the camera move") and the edge case "a pause or a hidden page during the count freezes it". Ending the handover on a pause is the simplest rule that keeps the camera move and the paused race from disagreeing. A new player sees "3" mostly while the camera still moves, which the reviewer found acceptable.
- **Alternatives**: freeze the handover's camera behind the pause screen and resume it after (two clocks to keep in step for 1.25 s); keep the race held under the handover (contradicts FR-002).

## R8. The count and the goal on screen

- **Decision**: a pure `src/ui/count.ts`: `countLook(tick, reduced)` gives the number shown (`3`, `2`, `1`, `go` or null) and its opacity (in over the first 9 ticks of its second, out over the last 9; 1 at once with Reduce effects); `goalLook(tick, reduced)` gives the goal's phase (`shown` on ticks 0 to 179, `shrinking` with a share 0 to 1 on 180 to 209, gone from 210; with Reduce effects it goes at once on tick 180) and the goal text "Day {d}: overtake {n}" / "Dia {d}: ultrapasse {n}" from the race's day and target. Both are fed the drawn, interpolated tick (`pose.tick`), so a pause and `pause()` freeze them and `step()` moves them. They show only for the player's own race when it counts (a day, and the race started at tick 0), never on the title drive, a `?day` start or while watching another player (a player out of the race is always past the count). `src/ui/count-dom.ts` draws the two elements (created once) and moves the goal toward the scoreboard's number box (`scoreboard-dom.ts`'s view gives the number's rect) by a CSS transform from the share.
- **Rationale**: FR-002; one DOM adapter, pure timing.

## R9. Where the count, the goal and the tips stand (open point 3: 800 × 280)

- **Decision**: a pure `src/ui/start-layout.ts` places them each frame they show (and on resize), with spec 047's `clearSpot` (moved to a shared helper, or imported from `online-layout.ts`) over two regions, in this order:
  1. **The sky**: from the safe area's top to the horizon line less 4 px, clear of the sun's and moon's discs at the drawn tick (`stage.skyDiscsAt`) — the count's number first (centred), the goal under or beside it;
  2. **Beside the road**: under the horizon line, inside the safe area, 4 px clear of `stage.roadAheadBands()`, the car's sweep (`view.carSweep`), the scoreboard, every touch button (brake, nitro, pause or Menu, the speech bubble) and the achievement notice;
  3. **Smaller**: the same two regions with the sizes stepped down to their class minimum (R10);
  4. **The tip waits**: where the count, the goal and the tip cannot all be placed, the count and the goal take the place and the steer tip waits for tick 210 (FR-003).
  The tip is placed after the count and the goal, clear of them, by the same search (sky first while the count is not there, then beside the road, nearest the top centre).
- **800 × 280 checked first** (from `tests/ui/fixtures/online-lines-screens.json`): the horizon line is at y = 49, so the sky (49 px less the safe top and 4 px) cannot hold a 40 px number's box (about 48 px); beside the road, the road bands at the horizon span x 276 to 448 and narrow toward the car, the sweep is x 345 to 475 from y 143, and the keyboard's board is the bottom-left corner (x 12 to 169, y 137 to 268). Left of the road there is a box about 260 × 76 px (x 8 to 270, y 57 to 133) above the board, and right of the road a column about 330 px wide (x 455 to 792) from y 57 down to the touch buttons: a 40 px number beside a 24 px goal of about 230 px fits on the left, and the tip (18 px text, 28 px keycaps, about 44 px high) fits on the right. The owner's assistant measured the same on v0.34.0 ("the number, the goal and a tip of these sizes fit together at all nine sizes … in the sky above the horizon or beside the road"). The build's SC-005 unit test runs the search on the fixture's nine sizes, both languages and both brake sides with real text widths taken from a width table per font (as spec 047's tests do); **if any size finds no place for the count and the goal at their minimums, the build stops and escalates** rather than covering the road.
- **The handover**: during Play's 1.25 s the elements stand where the race's frame puts them. The title's frame has its horizon lower (0.32 of the height, against the race's), so what is in the race's sky stays over sky during the glide; a place beside the road may cross the title frame's road for at most 1.25 s, which Web QA looks at but SC-005 does not measure (it measures the race's frame).
- **Web QA** adds spec 044's 740 × 280 and 640 × 280 by eye (the reviewer's note); they are not in SC-005's list.
- **Rationale**: FR-008, constitution VIII (the sky above the horizon line may be used as specs 038 and 041 do; the horizon line itself is never covered).

## R10. The sizes (the owner-side correction, point 4)

- **Decision**: three size classes from the viewport: `computer` (landscape, at least 500 px high: 1280 × 720), `upright` (portrait: 390 × 664, 393 × 659, 360 × 640, 412 × 732, 390 × 844), `sideways` (landscape under 500 px high: 844 × 390, 800 × 280, 667 × 331). Minimums: the number 120 / 52 / 40 px, the goal 48 / 28 / 24 px, the tips' text 24 / 18 / 18 px, keycaps and control drawings at least 28 px high and at least 1.4 × the tip's text. The layout tries a preferred size first (the computer's number at 144 px, others at their minimum + 25 %) and steps down to the minimum before giving up.
- **Rationale**: issue #210's "Sizes" (updated text) overrides spec FR-003's "text at least 18 px" and FR-008's "number at least 40 px and the goal at least 24 px" on a computer and on upright phones; the sideways minimums equal the spec's.

## R11. The tips' rules (with the owner-side correction, points 1 to 3)

- **Decision**: a pure `src/ui/tips.ts` (replacing spec 007's) with a per-page `TipsState` stepped once per race tick of the player's own race, beside the race (like the achievements' tracking: `raceTick` in `main.ts`), never in `RaceState`:
  - `done`: the page's set of tips done (`steer`, `nitro`, `brake`, `quick`), never saved; `shown`: the tip on screen with its `since` tick and its `check` (30 ticks after done); `quickTicks`: ticks the quick tip has been on screen.
  - **Due** only in a race created while the device had no saved best (`tipsDue`, now also online), never while watching.
  - **Steer**: from tick 0 until the car's centre is nearest another lane's centre than the lane it started in (`laneOf(offset)` from `road.ts`'s `laneCentre`).
  - **Brake** (comes first among the later tips): on a tick where the tip on screen is none, nitro or quick (a steer tip or its check keeps the screen), a vehicle ahead of the car whose footprint overlaps the car's across (`vehicleOffset`, the kinds' widths), slower than the car, with bumper gap ÷ (car speed − vehicle speed) < 2 s (120 ticks): the brake tip takes the screen, and a nitro or quick tip on it steps back (not done; it comes back after the brake tip's check). Done when the brake is pressed or the car's lane changes. Done also if the brake was pressed earlier in the page load (its action happened first).
  - **Nitro**: "Nitro on a clear road" / "Nitro com a pista livre", due once the steer tip is done, the race's overtakes (spec 005's count, `overtakes.count`) reach 5 and a nitro is kept (`nitro.count ≥ 1`) with none under way; done when a press starts a nitro (also before it was due).
  - **Quick** (online only): due once steer and nitro are done; done when a quick message is sent from this page (the lobby included) or after 480 ticks on screen (`QUICK_TIP_TICKS`), counted only while it shows; never again in that page load.
  - A crash (no control, `hasControl`) hides the tip; a tip not done comes back when control returns. The race's end (result set, a give-up, leaving) clears the screen. One tip at a time; the check shows 30 ticks (`CHECK_TICKS`), during which no other tip but the brake tip (over a nitro or quick check) takes the screen.
- **Rationale**: issue #210's updated text and the owner-side comment: the nitro at "Go!" made simulated newcomers crash at 7 to 8.5 s against 12 to 16 s after 5 overtakes; a brake tip that waits for "no other tip" would never show to a player who ignores the nitro tip; a quick tip that stays all race is noise. "Overtaken 5 vehicles in the race" is read as spec 005's count (never below 0), the number the player sees counting.
- **Alternatives**: the brake tip over the steer tip too (the steer tip is the first thing a new player needs; the issue lets the brake replace only the nitro and quick tips).

## R12. The tips on screen

- **Decision**: `src/ui/tips-dom.ts` draws one tip element (created once): a row of keycaps (`kbd` boxes: ← →, A D; Space / Espaço; ↓, S; 1, 8) with the text for the keyboard, or for touch a small drawing of the control as it is on screen: the joystick's ring and knob (on the joystick's side, the other side from the brake), the Nitro button, the Brake button, the speech bubble button, reusing their CSS classes at a reduced scale (no new asset). The check is a ✓ glyph that replaces the controls for 30 ticks. The element takes no pointer. Touch mode turning on mid-tip redraws it in its touch form on the next frame. With Reduce effects a tip and its check appear and go at once (no fade).
- The old strings `tipKeys`, `tipTouch`, `tipTarget`, `tipSideLeft` and `tipSideRight` are removed (the reviewer noted the side strings go unused).

## R13. The achievement notice and the tips

- **Decision**: `main.ts`'s `awardPlace()` no longer returns null for a tip on screen; it still waits while the count or the goal shows (ticks 0 to 209, 3.5 s; nothing is earned that early in normal play) and while the photo shows. The tip's layout keeps clear of the notice's rectangle; where no place is clear of both, the tip is hidden while the notice shows and comes back after it.
- **Rationale**: FR-003 and spec 021 FR-004 amended; tips can now last long.

## R14. The race of the day's record, format 2 (decision stated for the owner)

- **Decision**: `serializeDaily` writes `v: 2`; `parseDaily` refuses anything but 2, so a record saved by the previous version (format 1, its ghost parked at the start and its result against day 1's 60) reads as none once: the date's next try is its first (0 improvements) and is written as format 2. The record's fields are unchanged. Saved best results (`dawn-stint.best`) and achievements are not converted.
- **Owner-visible choice** (for the build PR text): this drops at most one record, the one saved on the release date; the alternative (keep format 1 and let one day's ghost start parked and trail the whole race) was simpler but showed a wrong ghost.
- **Constitution check**: the saved data stays what the constitution lists (the best try of the race of the day with its ghost until the next day's race); the tips' done set is never saved. Nothing new is saved and nothing leaves the browser.

## R15. "Cue" is the look only (decision stated for the owner)

- **Decision**: the count enters and goes "with today's online cue", read as the online countdown's look; there is no countdown sound today (verified: `.online-countdown` in `src/style.css:1237-1249` and nothing in `src/audio/` or `main.ts` plays one), so the count adds no sound.

## R16. SC-004's margins (open point 4)

- **Decision**: no tuning. The rule's numbers (150 km/h, 3 s, the table) are the owner's and the traffic must stay bit-identical, so nothing can be tuned without changing an owner decision. The build PR runs `tests/balance/start-balance.test.ts` (`START_BALANCE=1`, by hand) with the keep driver's lane rule pinned in the test file (the lane whose next vehicle ahead is farthest, re-chosen each tick the car's centre is within 0.2 m of a lane centre, never braking, no nitro) and reports the measured figures against SC-004's thresholds, which stay as written: 200 km/h shown at 4.1 s on every road, a first-overtake median ≤ 6.8 s and a worst < 8 s over the roads with no crash before it (naming how many), a median ≥ 6 overtakes by tick 1 080, plus the third overtake's median and the standard driver's days on `main` and on the build on seeds 1 to 12.
- **Known figures**: the reviewer, building the rule literally on `main`'s core, measured a median of 6.70 s, a worst of 7.60 s over 37 roads, a median of exactly 6 by tick 1 080, a third-overtake median of 10.47 s, and 23 days on `main` against **42** (not the spec's 43) with the standard driver; on `main` the first-overtake median is 9.37 s over the 32 roads with no crash before it (the issue's 9.8 s counts all 40). The PR reports its own measure, whatever it is, and says which roads each figure counts.
- **If a threshold is missed** on the build's pinned driver, the build does not tune the rule: it reports the figure and escalates to the Coordinator (an owner decision), since the margins (0.1 s on the median, 0 overtakes on the count) are within a driver rule's noise.

## R17. Pinned addresses that move

- **Decision**: every day-1 address the agent guide and the tests pin (seed 3's first crash, the police, getaway, `cleanGetaway`, `emergencyConvoy`, `beforeSunset`, close-pass, carry-over, idle and race-of-the-day addresses) is re-measured on the build and updated; `tests/core/day-one-unchanged.test.ts`'s seed 3 crash tick and `tests/core/places-race.test.ts`'s day 3 target (16 becomes 21) change, and `tests/core/fixtures/places-race-main.json` is re-recorded if its race starts at tick 0 (it starts at seed 9's day 2, so only its targets change). `?day` addresses keep their ticks; their day 2+ targets change, so tests that read a `?day` race's target or `left` are updated.
