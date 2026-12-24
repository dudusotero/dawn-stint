# Feature Specification: Controlled radar stretch and the radar's nitro

**Feature Branch**: `dudusotero/spec-radar-stretch`

**Created**: 2026-12-24

**Status**: Draft

**Input**: GitHub issue #153, "Speed trap redesign: beam on the road, large warning, photo of the fine, controlled stretch and a nitro reward", approved by the owner on 2026-12-24, depending on #152 (spec 035, merged). The owner finds the speed trap hard to see, its fine easy to miss and without challenge: braking from 200 km/h only in the last 60 m avoids the fine, and respecting the limit gives nothing back but a count toward one achievement. The issue is cut in two specs. **This spec (036a)** is the rule the player feels: the speed counts over the last 100 m before the trap (the controlled stretch), clearly marked on the road; above 120 km/h at any moment of it means the fine, applied once at the trap's line; a whole stretch at 120 km/h or less gives 1 nitro, nothing more with both tanks full; the new achievement "Good deal" / "Bom negócio" and "By the book" by the new rule; and a minimal warning on the scoreboard. **Spec 036b** (next) draws the radar beam on the road, the large warning in the sky and the photo of the fine; see "Covered by the next spec (036b)".

**Context** (read in the code of `main` at `a39626e` and in the merged specs): the traps are `src/core/police.ts` (specs 026 and 031): one per road day from day 2, 600 to 4 200 m into its road day from the seed and the road day only, the sign 300 m before it (`SIGN_BEFORE`), the limit 120 shown (`SPEED_LIMIT_SHOWN`), the fine 10 overtakes left (`FINE`) never above the day's target and never on a day whose target is met. Today `fineTraps` reads only the tick the car's centre passes the trap's place (the line tick), with `speedShown` = the speedometer's reading (m/s × 5, rounded) after that tick; it records every pass as `lastPass` (`tick`, `roadDay`, `shown`) and a fine as `lastFine` (`tick`, `roadDay`, `added`, `shown`). In `stepRace` it runs after the contact, the overtakes, the canister pickup and the day's count, before the sunrise; a busting tick (a crash in a pursuit, the officer) returns before it. The nitro (`src/core/nitro.ts`, spec 033) keeps 1 to start and at most 2 (`NITRO_MAX`); spec 035 draws them as tanks and says "FULL" / "CHEIO" at 2. The scoreboard shows "Radar 120" from the sign to the pass, red with a warning mark while the speedometer reads above 120, green with a check at 120 or less (`src/ui/radar.ts`, spec 031 FR-002); a fine shows "{speed} km/h: +{added}" for 180 ticks with the flash and the camera sound, a pass at 120 or less "Radar: OK" for 120 ticks (spec 031 FR-004, FR-005). Online, a page sends its whole `RaceState` as `away` when hidden, and every page and the relay check it field by field with exact key lists (`isAwayState`, `isPoliceState`, `isTrapPass` in `src/net/protocol.ts`; the relay runs the same function in `worker/room-object.ts`), then step it with `stepRace`. "By the book" counts traps passed at 120 or less at the line (spec 027); "Say cheese" a trap passed above 250 (spec 033). The achievements are nineteen.

## Clarifications

### Session 2026-12-24

- Q: When exactly is a moment of the stretch "above 120 km/h"? → A: The stretch of a trap is the road from 100 m before its place to its place. It begins on the first tick whose car centre, after the tick, is at or beyond 100 m before the place, and ends on the line tick (included). Every one of those ticks is read; the stretch is over if any reading of the speedometer is above 120 (121 or more shown), the same reading and limit as today's fine. At 280 km/h a tick moves 0.93 m, so no part of the stretch is skipped. (auto-answered by agent)
- Q: Is the reward given when the day's target is already met? → A: Yes, on every day, as the issue says; the fine is still never applied on a met day, so an over stretch on a met day gives nothing. (auto-answered by agent; from the issue)
- Q: What does a crash inside the stretch do? → A: Nothing of its own: only the speed readings count. A crash at 120 or less keeps the pass clean and still rewards; being carried above 120 by a faster vehicle hitting from behind makes it over, as "at any moment" says. (auto-answered by agent; assumption, measured in "Balance")
- Q: What does a nitro under way inside the stretch do? → A: Nothing of its own: the nitro lifts the speed above 120 within a few ticks, so the stretch is over and the line fines (on a day not met). Pressing the nitro inside the stretch stays allowed. (auto-answered by agent)
- Q: What happens when the race ends inside the stretch (busted by a pursuit crash or the officer, or a missed sunrise)? → A: The race ends on that tick as today, before the line: no fine, no reward, nothing recorded for that trap. (auto-answered by agent)
- Q: Which speed does the fine notice show? → A: The stretch's highest reading (its top), not the line's, so a late braker reads the speed that fined them (for example "164 km/h: +10", never "102 km/h: +10"). "Say cheese" keeps its condition on the line tick's reading above 250. (auto-answered by agent; assumption)
- Q: On a met day, is the scoreboard's warning red while over? → A: Yes, by the same rule as on any day: the fine is not at stake but the nitro is. (auto-answered by agent; assumption)
- Q: How is the reward shown? → A: The new nitro's tank fills on the scoreboard over 30 ticks (at once with Reduce effects) and the canister's collect cue plays once; "Radar: OK" shows as today. With both tanks full nothing is added, nothing fills and no cue plays; the tanks already show "FULL" / "CHEIO" (spec 035). (auto-answered by agent)
- Q: What does the scoreboard's "{n} m" count? → A: The metres from the car's centre to the trap's place, rounded up to a multiple of 10, from the sign (300 m) to the line, so the stretch begins at "100 m"; the row reads "Radar 120 · {n} m" in both languages. (auto-answered by agent)
- Q: Does a nitro from a radar change anything else of spec 033 or 035 (the canisters, `lastTaken`, the full pass, "Full send", "Pure engine", "Turbo getaway")? → A: No: no canister is taken, so the canisters, the last canister taken and spec 035's full pass are unchanged; once kept it is a nitro like any other, used and counted by those achievements as today. (auto-answered by agent)
- Q: What does a screen reader read of the row? → A: The row's text as shown ("Radar 120 · 240 m"), as the row is read today (its mark stays hidden from screen readers); it is not announced live on every change. (auto-answered by agent)
- Q: Is the issue split into 036a and 036b? → A: Yes, as the Spec Analyst recommended (the full issue is about 12 requirements, over constitution VI's budget); 036a carries every rule change and the high-risk review, 036b only reads 036a's state. Until 036b merges, the fine notice and the camera sound stay as spec 031 has them. (auto-answered by agent; the owner decided the split on issue #153 on 2026-12-24)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Hold the limit through the stretch, or pay at the line (Priority: P1)

From day 2, the player passes the sign 300 m before the trap; the scoreboard counts the metres down. At 100 m a band across the road marks the controlled stretch. Above 120 km/h at any moment from there to the trap and the line fines, once; braking only in the last metres no longer saves the player.

**Why this priority**: it is the challenge the owner asked for, met once per road day in every race that reaches day 2.

**Independent Test**: seeded core tests of each acceptance case (SC-001); in the browser, the quick addresses of "Notes for the plan", reading `race.police.stretch`, `race.police.lastFine` and `scoreboard.radar` while stepping.

**Acceptance Scenarios**:

1. **Given** a race on road day 2 or later, **When** the car passes the whole stretch with the speedometer at 120 or less on every tick, **Then** the line gives no fine and "Radar: OK" shows.
2. **Given** the speedometer at 130 at the stretch's start and the car braked to 110 within its first 40 m, **When** the car passes the line, **Then** it is fined on the line tick, once, and the notice shows 130 km/h.
3. **Given** the stretch at 120 or less until the line tick, **When** the line tick's reading is above 120, **Then** it is fined.
4. **Given** the car at 200 km/h braking to 120 or less only in the last 60 m (today's dodge), **When** it passes the line, **Then** it is fined.
5. **Given** an over stretch, **When** the day's target is met, **Then** no fine is applied.
6. **Given** a stretch over for more than 100 ticks, **When** the line is passed, **Then** the fines rise by exactly 1, on the line tick.

---

### User Story 2 - A clean pass pays a nitro (Priority: P1)

A player who holds 120 km/h or less through the whole stretch gets 1 nitro at the line, seen filling a tank, on every day, also when the day's target is met. With both tanks full nothing is added and the tanks keep saying "FULL".

**Why this priority**: it is the reward that makes respecting the limit a choice, and the only gain on a met day.

**Independent Test**: seeded core tests with the start counts 0, 1 and 2 (`?nitro=`), and Web QA at a clean quick address reading `race.nitro.count`, `race.police.lastPass.reward` and `scoreboard.tanks`.

**Acceptance Scenarios**:

1. **Given** 0 or 1 nitro kept, **When** the car passes a clean stretch, **Then** the count rises by 1 on the line tick, the new tank fills on the scoreboard and the collect cue plays once.
2. **Given** 2 kept, **When** the car passes a clean stretch, **Then** the count stays 2, nothing fills, no cue plays and the tanks show "FULL" / "CHEIO".
3. **Given** a day whose target is met, **When** the car passes a clean stretch with fewer than 2 kept, **Then** it gets the nitro.
4. **Given** a crash inside the stretch at 120 or less, **When** the line is passed, **Then** the pass is clean and rewarded; **Given** the car carried above 120 by a vehicle hitting it from behind inside the stretch, **Then** it is fined.
5. **Given** a nitro under way inside the stretch, **When** the line is passed on a day not met, **Then** it is fined and no nitro is given.

---

### User Story 3 - "Good deal" and "By the book" (Priority: P2)

Earning 3 nitros from radars in one race earns "Good deal" / "Bom negócio"; "By the book" counts clean stretches.

**Why this priority**: it rewards the new habit across a race, but needs several road days.

**Independent Test**: core unit tests of the achievements' tracking on driven races (SC-004); Web QA reads `achievements.progress.radarNitros` at a clean quick address.

**Acceptance Scenarios**:

1. **Given** 2 nitros already earned from radars in the race, **When** a third clean pass adds a nitro, **Then** "Good deal" is earned on that line tick.
2. **Given** clean passes at full tanks, **When** they add nothing, **Then** they do not count toward "Good deal"; canisters never count.
3. **Given** a stretch over only before the line, **When** the line is passed at 120 or less, **Then** it does not count toward "By the book".

### Edge Cases

- A sunrise inside the stretch: the stretch goes on; the line fines or rewards by the race day in force on the line tick (a new day's target is never met at its start), as the fine does today.
- A canister picked up inside the stretch, or on the line tick: it fills first; the line rewards only if a place is still free, and records only what it really added.
- A pursuit started by a crash with a police car inside the stretch: no rule of its own; the crash's speed is read as any other.
- A nitro from a radar is a nitro like any other once kept: no canister is taken and spec 035's full pass is unchanged.
- Online: each page shows only its own player's row, notices and reward; while watching another player the row is not shown, and the road mark is drawn for everyone, as the sign is.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the controlled stretch and one fine)**: Each trap MUST have a controlled stretch: the road from `STRETCH_LENGTH` (100 m) before the trap's place to its place. From the first tick whose car centre after the tick is at or beyond the stretch's start to the line tick included (the line tick is today's pass: the centre goes beyond the place), every tick MUST read the speedometer as the fine does today; the stretch is over if any reading is above 120 (121 or more shown). On the line tick, exactly once per trap, an over stretch MUST fine as today (10 overtakes left, never above the target, never on a met day) and a clean stretch MUST NOT; nothing is applied anywhere else in the stretch. The fine's recorded speed (`lastFine.shown`) MUST be the stretch's highest reading. The limit, the fine's size, one trap per road day from day 2, the sign 300 m before, the parked police car, the officer and the arrest stay as specs 026, 028, 030 and 031 have them.
- **FR-002 (the reward)**: On the line tick of a clean stretch, on every day (met or not), the race MUST add `TRAP_REWARD` (1) nitro when fewer than 2 are kept, and nothing with 2 kept. The line acts after the tick's canister pickup, so what it adds is what was really added (0 or 1), recorded with the pass. The page MUST show a nitro added by the line as the new tank filling over 30 ticks (at once with Reduce effects) and play the collect cue (`sound.canister`) once; with 2 kept it shows and plays nothing new, the tanks already saying "FULL" / "CHEIO" (spec 035). "Radar: OK" MUST show for 120 ticks after every clean stretch, on any day, as spec 031 FR-005 does.
- **FR-003 (crash, nitro and the end inside the stretch)**: Inside the stretch a crash, a contact or a nitro MUST have no rule of their own: only the speed readings count (a crash at 120 or less keeps the stretch clean; a vehicle carrying the car above 120 from behind, or a nitro under way, makes it over). A race that ends inside the stretch before its line tick (busted by a pursuit crash or the officer, or a missed sunrise) MUST end on that tick as today, with no fine, no reward and no pass recorded for that trap.
- **FR-004 (state, determinism and online)**: The stretch under way (its road day and highest reading so far, or none outside a stretch) MUST be part of the race's plain state, and each recorded pass MUST hold its stretch's highest reading and the nitros it added, so the same seed and commands give the same race tick for tick, and an away car stepped by another page or checked by the relay plays the same stretch. Every page and the relay MUST accept these new fields in an away state with exact checks (the stretch's reading and the pass's top from 0 to the 280 shown at nitro speed, the reward 0 or 1, the road day from 2), and refuse anything else as today. The status message, the caps and the ghosts MUST NOT change (the fine already travels as the overtakes left, the reward as nothing a ghost shows). Each player's fine and reward come from their own race only. Day 1, which has no trap, MUST stay bit-identical (spec 011's day-one fingerprints of the road and the traffic, and the day-one tests).
- **FR-005 (the achievements)**: "Good deal" / "Bom negócio", condition "Earn 3 nitros from radars in one race" / "Ganhe 3 nitros de radares em uma corrida", MUST be added after the nineteen (twenty in all), earned on the line tick the nitros added by clean stretches in the driven race reach 3 (`RADAR_NITROS_NEEDED`), counted across sunrises; only nitros really added count (a pass at full tanks and canisters never do), and like the others it is earned only in a race the player drives. "By the book" MUST count a trap whose whole stretch was clean (its highest reading 120 or less), its condition becoming "Pass 5 radar stretches at 120 km/h or less in one race" / "Passe 5 trechos de radar a até 120 km/h em uma corrida". "Say cheese" keeps its condition (the line tick's reading above 250). Saved achievements need no migration.
- **FR-006 (the scoreboard's warning and the notices)**: From the sign to the line, in the player's own race only, the scoreboard's row MUST read "Radar 120 · {n} m" in both languages, `{n}` the metres from the car's centre to the trap's place rounded up to a multiple of 10 (100 on the stretch's first tick, 10 just before the line). Its state MUST be over (red with the warning mark) while the stretch is over or the speedometer now reads above 120, and within (green with the check mark) otherwise, on every day, so an over stretch stays red to the line even after braking. The row keeps spec 031's place and never covers the car's sweep, the touch controls or the pause button at 1280 × 720, 390 × 844 and 844 × 390 in both languages. The fine notice keeps its text, place, 180 ticks, flash and camera sound (spec 031 FR-004), showing the stretch's highest reading as `{speed}`.
- **FR-007 (the road mark)**: The start of each stretch MUST be marked on the road: a band across the three lanes at the stretch's start, built in code in the game's palette and style (for example red and white blocks about 1 m along), lying on the road surface, made once at load and placed per draw (one trap at most is within the drawn road), presentation only (no rule reads it). It MUST be seen from 40 m ahead by day, at night (with a light floor, as the sign's) and in full snow (not whitened by the snow's tint), and in fog wherever the lane lines at the same distance are seen; it never reaches above the road or toward the horizon line.
- **FR-008 (single constants, debug and docs)**: `STRETCH_LENGTH`, `TRAP_REWARD` and `RADAR_NITROS_NEEDED` MUST each be one constant, the only place its value lives. With `?debug=1` the snapshot MUST give the stretch under way (road day, its start place, highest reading, over, metres to the line, or null), each pass's highest reading and reward, the row's metres and state, the road mark as drawn (shown, rect), the radar nitros toward "Good deal" in the achievements' progress and the count of rewards' cues played; the plan fixes the names in the debug contract. The build MUST update `docs/game-design.md` (the trap row, FR-007's source of nitros and FR-037's count of achievements), `README.md` (the trap paragraph and the count of achievements) and the agent guide's trap lines and pinned addresses, and MUST give quick preview addresses for a trap by day, at night and in fog, found again on the real build.

### Key Entities

- **Stretch under way**: part of the race's police state: the trap's road day and the highest speedometer reading so far; none outside a stretch; cleared on the line tick.
- **Trap pass**: the record of the last line crossed: tick, road day, the line's reading (as today), the stretch's highest reading and the nitros added (0 or 1).
- **Fine**: as today, its recorded speed the stretch's highest reading.
- **Radar nitros**: the count beside a driven race (never in the race's state) of nitros added by clean stretches, toward "Good deal".

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001 to FR-003; unit tests, one per acceptance case of the issue): Seeded core tests driving `stepRace` with scripted commands show: (1) a clean stretch: no fine, +1 nitro; (2) over only at the stretch's start: fined at the line, `lastFine.shown` the start's reading; (3) over only on the line tick: fined; (4) braking from 200 km/h only in the last 60 m: fined; (5) a crash inside at 120 or less: clean and rewarded; carried above 120 from behind: fined; (6) a nitro under way inside: fined, no nitro; (7) start counts 0, 1 and 2: counts 1, 2 and 2 after a clean stretch, rewards 1, 1 and 0; (8) a met day: an over stretch is never fined, a clean one still rewards; (9) a stretch over for more than 100 ticks: fines +1 exactly, on the line tick. A bust inside the stretch records nothing.
- **SC-002** (FR-004): The same seed and commands give the same race state on every tick in two runs, through a fined and a rewarded stretch; every existing core test passes, those pinned to the old line rule (spec 031's "Radar: OK" address, seed 1 with the brake script from day 2, now fined at 17 382 with a top of 164) updated to the new rule, and spec 011's day-one fingerprints unchanged.
- **SC-003** (FR-004; unit tests and Web QA once): The protocol's tests accept an away state holding a stretch under way and a pass with its top and reward, and refuse one with an unknown key or a value out of range; online with two pages (`pnpm preview:online`), a page hidden while its car is inside a stretch is shown as away on the other page with its away car still stepped (its away state accepted by the page and the relay, not dropped), each page's fine notice, "Radar: OK" and reward show on its own page only, and both pages' standings agree at the end.
- **SC-004** (FR-005; unit tests and Web QA once): A unit test earns "Good deal" on the exact line tick of the third nitro added by radars in a driven race and not on clean passes at full tanks or on canisters; "By the book" counts only wholly clean stretches; the other nineteen are earned as before (their existing tests pass); the list shows twenty with both languages' texts. Web QA reads the radar nitros rise by 1 at a clean quick address.
- **SC-005** (FR-002, FR-006, FR-007; Web QA, each shot once): At the quick addresses, at 1280 × 720 with the keyboard and 390 × 844 by touch: the row reads "Radar 120 · {n} m" counting down to the line, red once the stretch is over and staying red after braking, green at a clean pass; the road mark is seen at 40 m ahead by day, at night (`?tod=0.8`), in snow and in fog where the lane lines are; a clean pass with 1 kept shows "Radar: OK", the tank filling and one collect cue (`played`); with `?nitro=2` nothing fills; a fined pass shows the stretch's top speed in the notice; the row's rect overlaps none of the car's sweep, the touch controls and the pause button, also at 844 × 390.
- **SC-006** (balance; by-hand test, numbers in the build PR): A by-hand balance test (`TRAP_BALANCE=1`, like `tests/balance/nitro-balance.test.ts`) drives spec 033's standard driver on seeds 1 to 100, each of days 2 to 5 alone from its sunrise with that day's target, once ignoring traps (fast) and once braking to 120 km/h by the stretch's start and holding it to the line, one lane right when clear (clean), under the line rule and the stretch rule; it reports per day the overtakes, the overtakes added by fines, the net, the share fined, the nitros rewarded, crashes, busted runs, the seconds lost 300 m past the trap and the share of seeds on which each behaviour nets more. The build PR posts the table; neither behaviour may net more on every seed of a day, and if one does, the PR proposes a stretch length or reward to the owner.

## Balance (measured by the study, the expected baseline)

Measured on `main` at `373eca2` with the rule simulated around the real `stepRace`, 100 seeds, days 2 to 5 each alone from its sunrise, one trap per run, spec 033's standard driver. Net = overtakes − overtakes added by fines; "lost" = seconds behind the fast run 300 m past the trap (same seed).

| Day | Old rule: fast net | Old rule: brake at the line net (lost s) | New rule: fast net | New rule: clean net (lost s) | Clean: fined % / nitros per trap | Clean better / fast better / tie |
|---|---|---|---|---|---|---|
| 2 | 61.1 | 68.7 (1.0) | 60.5 | 66.0 (2.4) | 10 / 0.75 | 77 / 19 / 4 % |
| 3 | 56.0 | 62.9 (0.6) | 54.4 | 60.0 (1.7) | 13 / 0.60 | 77 / 16 / 7 % |
| 4 | 48.9 | 56.0 (0.4) | 47.1 | 54.3 (1.0) | 14 / 0.54 | 78 / 9 / 13 % |
| 5 | 44.2 | 50.9 (0.2) | 42.2 | 48.8 (0.6) | 16 / 0.48 | 76 / 12 / 12 % |

Crashes per day: fast 1.9 / 2.4 / 2.7 / 2.7, clean 2.7 / 3.1 / 3.2 / 3.4 (slowing to 120 among faster traffic in the left and middle lanes). Busted runs of 100: clean 1 / 3 / 4 / 5, fast 1 / 0 / 2 / 4. Braking only for the line is fined 92 to 98 % of the time under the new rule (0 to 2 % today). Stretch length on day 2 (50 seeds): 60 m, clean fined 0 %, lost 1.9 s; 100 m, 10 to 14 %, 1.9 to 2.4 s; 200 m, 30 %, 3.8 s, clean better on only 56 % of seeds. Neither choice always wins: passing clean nets about 6 overtakes a day more on average, because the fine outweighs the clean pass's 0.6 to 2.4 s, but fast wins on 9 to 19 % of seeds (mostly when the clean driver is rear-ended and fined anyway or crashes); on a met day the choice is real (fast costs nothing, clean gives a nitro for 1 to 2 s). Proposal: keep the issue's 100 m and reward 1.

## Assumptions

- Being carried above 120 by a faster vehicle hitting the car from behind inside the stretch fines, as the issue's "at any moment" says; it happens on about 10 % of careful passes (7 of the 10 fines of a careful driver on 100 seeds of day 2 came from it), and keeping to the right lane, the slowest, is the counter-play. (auto-answered by agent)
- Spec 031's pinned "Radar: OK" address (seed 1 from `?day=2` with the brake script, 102 km/h at the line at tick 17 382) is rear-ended in its stretch (top 164) and becomes fined; the build re-pins a clean address instead (the study found `?day=3&seed=9` with the brake script: line 26 314, top 111). (auto-answered by agent)
- The existing fine notice shows the stretch's highest reading, not the line's: the photo of 036b will show the same number. (auto-answered by agent)
- The row is red on a met day while over, since the nitro is at stake there. (auto-answered by agent)
- The reward's tank fill (30 ticks) and the reuse of the collect cue are the agent's defaults, tunable; "Radar: OK" keeps spec 031's look. (auto-answered by agent)
- The stretch's start is read from the car's centre, as the line is today; the road mark stands at that place. (auto-answered by agent)
- The new state lives in the race's police state because other pages step an away car with the same rules; leaving it out would let an away car fine differently from its own page. (auto-answered by agent)
- The split into 036a and 036b is the owner's decision of 2026-12-24 on issue #153.
- A race that ends on the line tick itself (a missed sunrise on that tick) passes the line first, as the fine does today, since the line keeps its place in `stepRace` before the sunrise; FR-003's "ends inside the stretch" means before the line tick. Likewise a line on a sunrise tick reads the ending day's target. Each is 1 tick in 10 800. (auto-answered by agent, from `/speckit-analyze` finding A1)
- The build is `Risk: high` (it changes `src/core`, the online away state and the achievements); labels `ui` and `audio` (the row, the mark and the reward's cue are seen and heard). (auto-answered by agent)

## Changes to earlier specs

- Spec 026 FR-006 and spec 031 FR-004: the fine reads the whole stretch, not only the line tick, and its `{speed}` is the stretch's highest reading.
- Spec 031 FR-002: the row gains the metres to the line and stays red once the stretch is over.
- Spec 031 FR-005: "Radar: OK" means a wholly clean stretch.
- Spec 027 "By the book": a trap counts when its whole stretch is clean.
- Spec 033 / `docs/game-design.md` FR-007: a clean stretch is a second source of a nitro, still at most 2 kept.

## Covered by the next spec (036b)

These items of issue #153 are not dropped; spec 036b specifies them and reads this spec's state:

- The radar beam: a flat fan of light from the officer's radar gun across the three lanes at the trap's place, red while the player would be fined, green while they would pass clean, seen by day, at night, in snow and in fog.
- The large warning at the top: a round "120" sign with "RADAR" and the distance counting down, in the sky above the horizon line, never crossing it nor covering the sun or the moon, telling over and within by a mark as well as colour; it replaces this spec's scoreboard row.
- The photo of the fine: the player's own car at that moment sliding in with the speed and "+10" for about 2 seconds (`PHOTO_TICKS`, a single constant), with today's camera sound, never covering the road, the traffic, the horizon line, the scoreboard or the touch controls at 1280 × 720, 390 × 844 and 844 × 390, with no visible stutter, no flash and no movement with Reduce effects; it replaces the fine notice.
- Web QA of the beam, the warning and the photo by day, at night, in snow and in fog, desktop and phone, and one online race with two pages.

## Notes for the plan

- One slice; `Risk: high`; labels `ui`, `audio`. The line's order in `stepRace` stays where `fineTraps` is today (after the canister pickup and the day's count, before the sunrise), so a bust returns before it.
- Quick addresses from the study (with the brake script of spec 031: hold the brake from the sign while above 110 km/h, release under 100; re-pin on the real build): by day, over: `?debug=1&day=2&seed=9`, no key, line at tick 15 130 at 200 km/h, fined; by day, clean: `?debug=1&day=3&seed=9`, brake script, line at 26 314, top 111 (add `&nitro=2` for full tanks, `&nitro=0` for +1); at night: the same with `&tod=0.8`; in snow: `?debug=1&day=2&seed=17`, no key over at 13 797, brake script clean at 13 980; in fog: `?debug=1&day=3&seed=19`, no key, over at 30 594, and `?debug=1&day=3&seed=23`, brake script, clean at 29 492 (top 87); rear-ended in the stretch: `?debug=1&day=2&seed=1`, brake script, line at 17 382, line reading 102, top 164, fined.
- The online checks change in `src/net/protocol.ts` only (the relay imports the same function); the status message and its caps stay.

## Later

- An away state sent by a page of the version before this one is refused by an updated page or relay (the key lists differ); rooms mix versions only around a release.
- A different reward per day, or a reward for several clean stretches in a row.
- Showing another player's fine or reward on their ghost.
