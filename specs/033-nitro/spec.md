# Feature Specification: Nitro: collect canisters and go over the top speed for a moment

**Feature Branch**: `dudusotero/spec-144-nitro`

**Created**: 2026-12-23

**Status**: Draft

**Input**: GitHub issue #144, "Nitro: collect canisters and go over the top speed for a moment", approved by the owner on 2026-12-23. A friend of the owner found the driving a little monotonous: the car reaches its top speed by itself and the player only steers and brakes. The owner approved a nitro: canisters stand on the road, the player collects them (starts with 1, keeps at most 2) and uses one with Space or a touch button to go to 280 km/h on the speedometer for 3 s, then back gradually to 200; four new achievements; the look (flames, a slightly wider view, speed lines), a collect cue and a nitro sound the owner picks by ear. This changes a rule of `docs/game-design.md` (no boost, nothing to collect), which the owner approved for the nitro alone, in the same pull request as the feature; still no other items, no fuel and no damage.

**Context** (read in the code of `main` at `52cfae6`, and measured with a prototype of these rules on that code; the measurements are marked as such): the car's top speed is 40 m/s, shown as 200 km/h (the speedometer shows m/s × 5), it accelerates by itself at 8.89 m/s², brakes at 16 m/s² and, above the limit of where it is (the shoulder's), slows at 8.67 m/s² (`src/core/car.ts`). A race day is 10 800 ticks (180 s at 60 ticks a second) and a road day 7 200 m (spec 011). The speed traps fine a pass above 120 km/h shown, whatever the speed (spec 026, spec 031), and a pursuit lasts 900 ticks (15 s). The achievements are fifteen pure reads of the race's states (spec 021, spec 027). An online page sends its race status as a fixed-length message that already carries the car's speed (spec 013), and the relay and the pages accept a status, an end report or a table entry only if its distance is within reach of a car that went at top speed since the start, plus 100 m.

## Clarifications

### Session 2026-12-23

- Q: When does "during a single nitro" (Full send) end? → A: From the press until the speed is back at 200 km/h shown, a new press or the nitro's end; with the 3 s alone the achievement would be met in about 0.5 % of nitros, with the return in about 19 % (measured) (auto-answered by agent)
- Q: Does pressing the brake end a nitro? → A: Yes, on that tick, like a crash (auto-answered by agent)
- Q: Does a press on the shoulder use a nitro? → A: Yes, it uses one and gives nothing there, as the issue says (auto-answered by agent)
- Q: Should the ghosts' flames come from a new field in the status message? → A: No: from the speed the status already carries (above 200 km/h shown), since the status is a fixed-length array and a 9th value breaks every older page of the room (auto-answered by agent)
- Q: Should the day's overtake target rise? → A: No: the measured gain is 0.3 to 2.3 overtakes a day (under 4 %) while the crashes double; the build re-measures and raises it only at 5 % or more on some day (SC-004) (auto-answered by agent)
- Q: How long and how fast is the boost? → A: 280 km/h shown for 3 s from the press, reached within about 1 s, then a gradual return to 200 km/h of about 2 s; shoulder and barrier limits unchanged; a crash, the brake or a bust ends it at once (auto-answered by agent)
- Q: How many canisters, kept how? → A: 8 per road day (the owner's decision of 2026-12-23 on issue #144, which doubled the first 4) from the seed and the road day only, in one of the three lanes, never on the shoulder, each reachable; start with 1, keep at most 2, carried over between days; with 2 kept a canister gives nothing and stays drawn (auto-answered by agent)
- Q: Where is the touch button? → A: Directly above the brake on the brake's side, the pause, menu and messages buttons moving to a clear place the plan fixes, nothing overlapping at 390 × 844 and 844 × 390 on either side (auto-answered by agent)
- Q: Which sound does the nitro make? → A: The one the owner picks by ear in a comment on #144; the spec does not choose, and the plan asks the owner if the comment is missing; the collect cue is a short code-made cue in the style of the existing ones (auto-answered by agent)
- Q: Does "Say cheese" read the speed of the trap's pass? → A: Yes, the speed shown on the tick the car passes the trap, more than 250 km/h (auto-answered by agent)
- Q: Do the design document, the README or the constitution change in this spec's pull request? → A: No: the build's pull request updates `docs/game-design.md` and `README.md` (FR-008); this pull request commits only `specs/`, and the constitution needs no amendment (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Collect a canister and use the nitro (Priority: P1)

During a race the player sees a nitro canister standing in a lane ahead, sometimes in a lane that is risky to take, steers over it and the scoreboard's count goes up. On a clear stretch they press Space (or the nitro button on a phone): flames burst from the exhaust, the view widens a little, speed lines streak past at the sides, and the speedometer climbs to 280 km/h, holds it until 3 s from the press, then falls back gradually to 200. A crash or the brake ends it at once.

**Why this priority**: it is the feature: something to collect and something to use now and then.

**Independent test**: a seeded race with `?debug=1`: read the next canister from the snapshot, steer into its lane, check the count; press Space and step tick by tick, reading the speed and the nitro's state.

**Acceptance Scenarios**:

1. **Given** a race with 1 nitro kept, **When** the car drives over a canister, **Then** the count shows 2 and that canister is no longer drawn; **Given** 2 kept, **When** it drives over another, **Then** the count stays 2 and the canister stays drawn.
2. **Given** 1 or 2 kept, the car on the road at 200 km/h with control, **When** Space is pressed, **Then** one nitro is used, the speedometer reaches 280 km/h within about 1 s, stays there until 3 s after the press, and then falls back to 200 km/h over about 2 s; a second press while the 3 s run uses nothing.
3. **Given** a nitro under way, **When** the car crashes or the brake is pressed, **Then** the nitro ends on that tick and the car's speed follows today's rules.
4. **Given** the car on the shoulder, **When** Space is pressed, **Then** one nitro is used and the speed stays under the shoulder's limit; the barrier's limits also hold.
5. **Given** a phone at 390 × 844 or 844 × 390, the brake on either side, **When** the race shows, **Then** the nitro button stands directly above the brake on its side, overlapping no other control and not the scoreboard.

---

### User Story 2 - The nitro with the police, the traps and the achievements (Priority: P2)

A player who passes a speed trap on nitro is fined like any other pass above 120 km/h, and above 250 km/h earns "Say cheese". In a pursuit the nitro helps to get through the traffic, but the 15 s stay the same and a crash still busts. Five overtakes in one nitro earn "Full send", meeting a day's target with no nitro in that day earns "Pure engine", and a nitro used in a pursuit that ends clean earns "Turbo getaway".

**Why this priority**: they give the nitro its reasons to be used, or saved, and keep the police's rules as they are.

**Independent test**: seeded races with no key but a press of Space at a chosen tick (measured examples under Assumptions), stepping to the tick the condition is met and reading the achievements.

**Acceptance Scenarios**:

1. **Given** a trap ahead on a day whose target is not met, **When** the car passes it on nitro at 269 km/h shown, **Then** it is fined as spec 031 says and the notice reads "269 km/h: +3" (or the overtakes actually added); above 250 km/h "Say cheese" is earned on that tick.
2. **Given** a pursuit under way, **When** a nitro is used and the car does not crash until the pursuit's 15 s run out, **Then** "Turbo getaway" is earned on the tick the pursuit ends, together with spec 027's "Clean getaway".
3. **Given** a nitro under way, **When** the fifth overtake of that nitro is counted before the speed is back at 200 km/h, **Then** "Full send" is earned on that tick.
4. **Given** a race day in which no nitro was used, **When** its target is met, **Then** "Pure engine" is earned on that tick.

---

### User Story 3 - Online with nitro (Priority: P3)

In an online room every player meets the same canisters at the same places, and taking one never takes it from the others. A player sees flames on the ghost of another player who is on nitro. The race ends with the same table on every page.

**Why this priority**: online play must keep working with a car that goes faster than it could before.

**Independent test**: two pages of one room; one uses nitros; compare the canisters both snapshots list and the final tables.

**Acceptance Scenarios**:

1. **Given** two pages in one race, **When** one takes a canister, **Then** the other still sees it and can take it.
2. **Given** a ghost whose speed is above 200 km/h, **When** it is drawn, **Then** it shows flames; at 200 km/h or less it shows none.
3. **Given** a race in which one page used several nitros, **When** it ends, **Then** both pages show the same standings.

### Edge Cases

- A nitro under way at sunrise goes on into the new day; it counts for the day it was pressed in (FR-006).
- A canister taken on the same tick as a crash is still collected; on a busted tick nothing is collected.
- A press with no nitro kept, or without control (during a crash's 30 ticks), does nothing.
- The car leaves the road during a nitro: the shoulder's limit holds while it is there; back on the road before the 3 s are over, it may go up to 280 km/h again until they are.
- During the return to 200 km/h a press starts a new nitro (the 3 s are over).
- The player's pause holds the nitro with the race; after the resume only a fresh press of Space counts. While the online race menu is open, Space presses the menu's button, never the nitro.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the boost)**: Using a nitro MUST raise the car's limit on the road to 280 km/h shown (56 m/s) for 3 s (180 ticks) from the tick of the press, the car gaining speed at 16 m/s² (the rate at which its brake slows it, nearly twice its normal acceleration) so that it reaches 280 km/h about 1 s after a press at 200 km/h. After the 3 s the limit is 200 km/h again and the speed MUST come back gradually, at the rate at which the car loses speed above the shoulder's limit today (about 1.85 s from 280 to 200 km/h). The shoulder's and the barrier's limits MUST hold during a nitro as today. A crash, a press of the brake or the end of the race (busted, or a sunrise with the target missed) MUST end the nitro on that tick. Steering, contacts and crashes keep today's rules at every speed.
- **FR-002 (using one)**: The nitro MUST be part of each player's per-tick input command, like steering and braking: a press on a tick uses one nitro when the car has control, at least one is kept and none is in its 3 s; any other press uses nothing. A press on the shoulder uses one and gives nothing there. The same seed and the same commands MUST give the same race, tick for tick, on every browser. The title screen's drive has no canisters and no nitro. *Replaced in part by spec 049 FR-001: a press during the race's 3 s count (ticks 1 to 180) also uses nothing.*
- **FR-003 (the canisters and the count)**: Each road day (7 200 m) MUST have 8 canisters, one in each eighth of it, placed from the seed and the road day alone, each at the centre of one of the three lanes, never on the shoulder, at least 300 m apart; the number is one constant, easy to tune; nothing static stands in a lane, so each one can be reached (vehicles only pass over its place). Driving over one (the car's footprint touching the canister's 0.8 m square at any moment of a tick's movement, so none is skipped at 280 km/h) collects it: with fewer than 2 kept the count rises by 1 and the canister is no longer drawn; with 2 kept it gives nothing and stays drawn. Every race starts with 1 nitro kept; the count never exceeds 2 and unused nitros carry over from day to day.
- **FR-004 (controls and scoreboard)**: On the keyboard, Space MUST use a nitro during a race, a held key's repeats counting for nothing and the page never scrolling. On touch, a nitro button of at least 64 px MUST stand directly above the brake on the brake's side, following the brake side setting, overlapping neither the joystick's area, the brake, the pause, menu and messages buttons (which move to a new clear place under the horizon that the plan fixes and tests at 390 × 844 and 844 × 390 on both sides; today's rule finds no clear place beside the brake at 390 × 844, because the joystick ring's overhang blocks it) nor the scoreboard, at 390 × 844 and 844 × 390 on either side. The scoreboard MUST show the number of nitros kept and, while a nitro's 3 s run, the time left of them. The first race's tips MUST name the nitro's control. Every new text MUST exist in English and Portuguese.
- **FR-005 (the look and the collect cue)**: A nitro under way MUST show flames at the car's exhaust, a slightly wider camera view eased in and out that keeps the horizon on screen at the top (constitution VIII), and speed lines at the sides of the screen only, never over the road and the traffic ahead; with Reduce effects on, all three MUST be softer (no flame glow, fewer and fainter lines, a smaller widening), with no rule changed. A canister MUST be a code-built object, bright and with a glow, unlike any vehicle in shape and colour, readable by day, at night, in snow and in fog wherever a vehicle at the same distance is. Collecting one MUST play a short cue made in code in the style of the existing cues, following the volume and the mute. The nitro's own sound MUST be the one the owner picks in a comment on issue #144, made in code from its recipe; this spec does not choose it.
- **FR-006 (police and achievements)**: The traps MUST read the speed as always: a pass above 120 km/h shown on nitro is fined, its notice giving the speed shown (for example "269 km/h: +3"); a pursuit still lasts 15 s and a crash during it still busts. Four achievements MUST be added after the fifteen, kept, listed and announced like them (nineteen in all), each earned once, on the tick its condition is met, read from the race's states without entering them (spec 021, spec 027), online too for the player's own race: **Full send / Pé embaixo**, 5 overtakes counted during a single nitro (from its press until the speed is back at 200 km/h shown, a new press or its end); **Pure engine / Motor puro**, a race day's target met with no nitro used in that day (a nitro used on the shoulder counts as used; a race joined in the middle of a day gives the day up, as spec 021's clean day does); **Turbo getaway / Fuga turbinada**, a nitro used while a pursuit is under way and that pursuit reaching its 15 s end with the race still on; **Say cheese / Sorria para a foto**, a speed trap passed at more than 250 km/h shown. The fifteen existing achievements MUST be earned exactly as today.
- **FR-007 (online)**: The canisters MUST be the same for every player of a room, and taking one MUST NOT take it from the others. Another player's ghost MUST show flames while its speed in the status is above 200 km/h shown, the flames growing with the speed above it; this uses the speed the status already carries and adds no field to any message. Every page and the relay MUST accept the statuses, end reports and tables of a car that used nitros (their distance within reach of a car at 280 km/h since the start, plus today's slack, and a trap's speed shown up to 280 km/h), so that a race with nitro ends with the same table on every page.
- **FR-008 (the design's texts)**: The build's pull request MUST update, in the same pull request as the feature, `docs/game-design.md` (the "Pure driving" row in section 2 at line 30, the achievements' count at FR-037 line 271, the summary at line 396 "the player steers and brakes", FR-054 and FR-055 at lines 290 and 291 and the controls at lines 414 and 415 gaining the nitro, FR-007 at line 241 allowing the nitro alone, the player's top speed at line 366 "200 km/h, 280 with a nitro", the list of what the game does not have at line 400) and `README.md` (line 13 and line 38 "fifteen" to "nineteen", line 14 "Pure driving" with "No items, boosts, fuel or damage", the controls table at lines 33 to 36 and the touch paragraph at line 40 and the pause button's place at line 44). Still no other items, no fuel and no damage. The constitution is not changed.

### Key Entities

- **Canister**: a place along the road (road day, its number 0 to 7 in the day), a lane, an offset across; a function of the seed and the road day.
- **Nitro state** (part of the race's state, plain data): the number kept (0 to 2), the tick the current or last nitro started and its 3 s end, and the last canister taken.
- **Input command**: steering, brake and now a nitro press, one per tick per player.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-002, FR-003; unit tests): The same seed and the same commands give identical race states tick for tick, also with nitro presses; the canisters' places, lanes and ids depend on the seed and the road day only (the same for two races of one seed whatever is driven, different between seeds), 8 per road day, at least 300 m apart, never on the shoulder, none under a static object.
- **SC-002** (FR-001 to FR-003; unit tests on pinned seeds): A press at 200 km/h reaches 280 km/h shown within 61 ticks, holds the limit until tick press + 180, and is back at 200 km/h within 115 ticks after that; a crash and a brake press end it on their tick; on the shoulder the speed never exceeds the shoulder's limit; a press with none kept, without control or during the 3 s uses nothing; the count starts at 1, never exceeds 2, and a canister met with 2 kept leaves it at 2 and stays listed as not taken.
- **SC-003** (FR-006; unit tests on pinned seeds): Each of the four new achievements is earned on exactly the tick its condition is met on a pinned seed and command script, and not one tick earlier; the existing tests of the fifteen pass unchanged; the list has nineteen identifiers, the fifteen first in today's order.
- **SC-004** (balance; the build pull request): The build repeats the before/after measurement below with the real core and the same standard driver (200 seeds, each of days 1 to 5) and shows the table in its pull request. The day's target stays 60, +15 a day, up to 150, unless on some day the mean overtakes with nitro exceed those without by 5 % or more; then the build raises day 1's target by the largest day's mean gain rounded up to a whole overtake, keeping the +15 step and the 150 cap, and updates the design's numbers.
- **SC-005** (Web QA on the production build, each scenario once): With the keyboard at 1280 × 720 and by touch at 390 × 844 (and 844 × 390 for the button's place, the brake on both sides), in English and in Portuguese, by day, at night (`?tod=0.8`), in snow and in fog (seed 7's snow from 20 s and fog from 153 s): a canister is found by reading the snapshot's canisters ahead (the build's hashes move the study's seeds) and collected; Space or the button uses a nitro with flames, the wider view and the speed lines, the horizon staying on screen; the scoreboard shows the count and the time left; the 3 s, the return to 200 km/h, the limit of 2 and the end on a crash behave as FR-001 to FR-003 say; the canister is told from the traffic in each light and weather; the console shows no error.
- **SC-006** (FR-007; Web QA): Two pages of one room on `pnpm preview:online` (the host `?debug=1&target=12`, the second joining with `?debug=1&room=<CODE>`, as spec 014 and spec 023 open their rooms): both snapshots list the same canisters ahead at the start; one page takes a canister that the other still lists; the nitro page's ghost shows flames on the other page while above 200 km/h; one page uses several nitros and the other holds the brake until it is out; the final standings are the same on both pages.

## Balance (measured)

Measured on the study's prototype of FR-001 to FR-003 on `main` at `52cfae6` (not the build's core), 200 seeds, each of days 1 to 5 driven alone from its sunrise with the target set to 1 and 1 nitro at the start, by a standard driver: it keeps a lane, moves to the adjacent lane with at least 10 m more clear road, steers to the lane's centre like the autopilot, brakes when the gap ahead falls under 2 m + 0.6 s of closing speed, and goes for a canister in its lane or the next one when that lane is clear. "Once" presses Space whenever a nitro is kept; "smart" only with at least 120 m clear ahead. Overtakes are spec 005's count over the day, as means per day run.

| Day | Overtakes, no nitro | With nitro (once) | With nitro (smart) | Crashes no / once / smart | Nitros used once / smart | Canisters taken once / smart |
|---|---|---|---|---|---|---|
| 1 | 71.4 | 73.1 | 73.7 | 0.0 / 0.6 / 0.2 | 2.5 / 2.0 | 1.5 |
| 2 | 68.0 | 68.4 | 70.3 | 0.5 / 1.3 / 0.8 | 2.4 / 1.5 | 1.4 / 1.2 |
| 3 | 62.1 | 62.5 | 62.6 | 0.6 / 1.2 / 1.0 | 2.1 / 1.2 | 1.1 / 1.0 |
| 4 | 54.4 | 54.7 | 55.5 | 0.6 / 1.2 / 1.1 | 2.0 / 0.9 | 1.0 / 0.9 |
| 5 | 49.3 | 50.0 | 50.7 | 0.8 / 1.3 / 1.2 | 1.9 / 0.6 | 0.9 / 0.8 |

The nitro adds 0.3 to 2.3 overtakes a day (at most 3.4 %, under SC-004's 5 %), while the crashes about double and 2 to 4 of the 200 day runs of "once" end busted (none without nitro): the game did not become easier, so the target does not change.

## Assumptions

- The constants of FR-001 and FR-003 (56 m/s, 180 ticks, the 16 m/s² gain, the shoulder's slowing rate for the return, the 0.8 m square) are the study's, chosen to match the issue's numbers; the canisters' hash and their layout are the study's proven approach for the plan, not requirements. The study had 4 per road day, each in its quarter 300 to 1 500 m into it (at least 600 m apart); the owner doubled them to 8 on 2026-12-23 after playing (issue #144), each in its eighth 150 to 750 m into it, which keeps them at least 300 m apart.
- "During a single nitro" (Full send) counts from the press until the speed is back at 200 km/h shown, a new press or the nitro's end. Measured with the standard driver: with the 3 s alone, 5 overtakes happen in about 0.5 % of nitros; with the return, in about 19 %. The owner may change this.
- The brake ends a nitro (the issue names only the crash); a press on the shoulder uses a nitro and gives nothing there (the issue's words); with 2 kept a canister stays drawn; a crash on the tick of a pickup does not undo it.
- The ghosts' flames come from the speed already in the status, with no new field: the status is a fixed-length array that the pages and the relay check by its length (8 values from a page, 9 from the relay), so a 9th value would make every older page drop every status of the room. Older pages simply show no flames.
- "Risky" lanes come from the traffic as it is: the canisters never read the traffic (constitution III); measured with the standard driver, a vehicle stands within 6 m behind to 45 m ahead of the canister in its lane when the car gets there for 2.2 to 2.5 of the about 3 canisters met a day, and 8 % of the canisters are under a moving vehicle at the moment a car at top speed from the start reaches them, none for good.
- The standard driver of the balance is the study's, since the autopilot follows the road and never avoids the traffic; the issue allows "a similar standard driver".
- "Pure engine" on day 1 can be earned by simply keeping the starting nitro; that is the issue's rule as written.
- Measured examples on the prototype (to be re-pinned on the build's core, which may shift them by some ticks): with no key, seed 27 takes a canister at tick 748 (count 1 → 2), seed 70 at 1057, seed 22 at 1536 (re-pinned on the build's core with 8 canisters a day: with no key, seed 20 takes canister 8 at tick 367, seed 33 at 412, seed 22 at 1505; seed 29 holding the left lane at 570, `tests/core/nitro.test.ts`); seed 55 with Space at tick 500 has its pursuit (from the hit at 445) end clean at 1345 (Turbo getaway); seed 9 from `?day=2` with Space at 15 070 passes its trap at 15 121 at 269 km/h, fined +3 (Say cheese).
- Release (the issue): the approval request gives the preview link and addresses that reach a canister, a trap within reach of a nitro and a pursuit quickly, re-pinned from the examples above.

## Changes to earlier specs

These merged specs are not edited; this feature supersedes the following of their statements.

- Spec 001 and `docs/game-design.md` FR-007 and "Pure driving": a nitro and its canisters exist (FR-008 lists the lines).
- Spec 006, spec 015 and spec 017: the pause and messages button no longer takes the place above the brake, which the nitro button takes; it takes a clear place the plan fixes (today's rule finds none at 390 × 844).
- Spec 013: the reach of a status, an end report and a table entry follows 280 km/h, and a trap's speed shown is accepted up to 280.
- Spec 021 and spec 027: nineteen achievements instead of fifteen.

## Notes for the plan

- Slices: (1) the core, the input, the scoreboard, the tips, the texts, the snapshot and the design's texts (risk high: determinism, collisions, the count); (2) the look and the sounds (the canister, the flames, the wider view, the speed lines, the collect cue and the nitro sound), labels `ui` and `audio`; (3) the achievements and online (the four identifiers, the protocol's reach and caps, the ghosts' flames). Only the nitro sound waits for the owner's comment on #144; if it is missing when the plan starts, the plan asks the owner and does not choose.
- The away state (a hidden page's whole race state, stepped by the others with no input) carries the nitro's state; its check accepts it.
- New snapshot fields QA reads (the debug contract): `race.nitro` (`count`, `active`, `ticksLeft`, `start`, `end`, `lastTaken`), `race.canisters` (from 20 m behind to 300 m ahead: `id`, `place`, `lane`, `offset`, `gap`, `taken`), `race.lastCommand.nitro`, `nitro` as drawn (`flames`, `speedLines`, `fovDeg`), `touch.nitro`, `scoreboard.nitro`, `achievements.progress` gaining the nitro's tracking, and online each ghost's `flames`.
- The hud's places are laid out from the normal view; the plan checks the horizon at the widest view.
- Risk high.

## Later

- Rooms that mix pages from before and after this feature (after a release, until every page reloads).
- The snow's look-ahead and the debug view distance at nitro speed; the engine's revs above top speed (unless the owner's nitro sound asks for them).
- Space skipping the arrest scene when pressed as it starts.
- Showing the followed player's nitros and taken canisters while watching (the watched race draws every canister).
- A canister drawn under a ghost.
- Other items, nitros above 2, a longer or stronger nitro.
