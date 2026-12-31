# Feature Specification: Overtakes beyond the day's target carry over to the next day

**Feature Branch**: `dudusotero/spec-041-overtake-carryover`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #167, "Overtakes beyond the day's target count for the next day", with the decisions the owner approved on 2026-12-30 ("What the owner approved" and "Details to keep" are decided and not reopened here) and the owner's layout note in the issue's comments (the achievement notice over the scoreboard on upright phones). It depends on #166 (spec 039, merged). It replaces spec 007's rule that overtakes past the target do not carry over.

**Context** (read in the code of `main` at `34755de`): the race days are `src/core/days.ts`. A day's target is `dayTarget(day, first)`: `DAY_ONE_TARGET` 60, `TARGET_STEP` 15 more each day, up to `TARGET_CAP` 150 (60, 75, 90, 105, 120 on days 1 to 5). `DayState` is `{ number, target, left, met, firstTarget }` with 0 ≤ `left` ≤ `target`; `startDay(number, firstTarget)` starts a day with `left = target`; `countDay(day, passes, passedBy)` takes the tick's passes first (never below 0, `met` at 0), then puts back the vehicles that passed the player (never above the target), and returns a met day unchanged, so every pass after the target is lost today. In `stepRace` (`src/core/race.ts`) the day's count runs after the tick's overtakes, then the radar's line (`passTraps`: on an unmet day a fine adds 10 left, never above the target; never on a met day; a clean stretch gives its nitro on every day), then the close passes, then the sunrise (`tick % DAY_TICKS === 0`, 10 800 ticks): a met day turns into `startDay(number + 1)`, an unmet one ends the race with `resultNow` (`days`, `distance`, `overtakes`, `endTick`, `reason`). The scoreboard (`scoreboardTexts` in `src/ui/format.ts`) shows "Overtakes left" / "Faltam" over the number left, and on a met day an empty label and "Target met" / "Meta cumprida" in the number's place; the target met plays `sound.target` and the turn of the day `sound.dayTurn` (`raceEvents`, `src/audio/race-mix.ts`). There are 23 achievements (`ACHIEVEMENTS` in `src/core/achievements.ts`, `nervesOfSteel` last), read from the race's states before and after each tick and kept beside the race. Online, a page's 100-byte status carries `left` (the other players' rows show it, `playerRows`), and the state sent when a page hides is checked by `isAwayState` (`src/net/protocol.ts`, `isDay`) and rebuilt by `awayRace` (`src/net/ghost.ts`), which keeps only `left` of the day and rebuilds the rest. The debug flag `?target=<n>` (with `?debug=1`, 1 to 150) sets day 1's target, so `?target=1` gives targets 1, 16, 31, …; `?day=<n>` starts at day n's sunrise. The game runs at 60 ticks a second.

## Clarifications

### Session 2026-12-30

- Q: Before the target is met, how far can vehicles overtaking the player raise the overtakes left on a day that started with a head start? → A: Up to the day's target, as today: the target does not change, so the cap does not either (FR-001). (auto-answered by agent)
- Q: On the tick the target is met, do that tick's vehicles overtaking the player take from the surplus? → A: Yes: the passes first, the rest beyond the target going to the surplus, then that tick's vehicles overtaking the player take from the surplus, never below 0 and never undoing the target (FR-001). (auto-answered by agent)
- Q: What does the count-down show beside the number when the surplus is larger than the new day can take (only reachable with a debug target)? → A: The amount actually taken off, target − left, so the sum always reads right ("16 − 15"); "Head start" reads the whole surplus carried (FR-002, FR-004, FR-006). (auto-answered by agent)
- Q: What does the board show while watching another player online, whose status has no surplus? → A: The surplus and the count-down are the driver's own, like the nitro tanks: while watching, a met day reads "Target met" in the number's place as on `main` today, and a new day shows its overtakes left at once (FR-003, FR-007). (auto-answered by agent)
- Q: How is "On a roll" counted when the tracking starts in the middle of a race (a debug start day)? → A: From the sunrises the tracking sees: each sunrise that carries 1 or more adds one, a sunrise that carries 0 starts again at 0, and the third in a row earns it on its sunrise tick (FR-006). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Overtakes after the target are worth something (Priority: P1)

A player meets day 1's target with a minute of daylight left. The board now reads "Target met" in small letters over a large "+0" with "for tomorrow" in two small lines beside it; each car passed makes it "+1", "+2", …, and a car that slips past the player takes one back. At sunrise the day-2 number starts at 75 with "− 22" beside it and runs down to 53 in about a second, and the player starts day 2 with a head start.

**Why this priority**: it is the point of the issue: the end of a met day matters, and later days come within reach.

**Independent Test**: seeded core tests of the rule (SC-001) and, in the browser, a target met, the surplus growing, a vehicle overtaking the car and the sunrise count-down in real time (SC-005).

**Acceptance Scenarios**:

1. **Given** a day with 1 overtake left, **When** one tick brings 1 pass, **Then** the target is met with a surplus of 0 and the board reads "Target met", "+0" and "for tomorrow" beside it, with the target cue and the board's box and number exactly as before; **When** one tick instead brings 3 passes, **Then** the surplus is 2.
2. **Given** a met day with a surplus of 5, **When** a vehicle overtakes the player, **Then** the surplus is 4 and the target stays met; with a surplus of 0 it stays 0.
3. **Given** day 1 met with a surplus of 22, **When** the sunrise comes, **Then** day 2 has target 75 and 53 left in the rules on that tick, and the board shows the number running from 75 down to 53 over about 1 s with a smaller "− 22" beside it that drains to nothing at the same time, once, with the sunrise cue. *Replaced in part by spec 049 FR-005: day 2's target is 60, so 38 left, the board running from 60 down to 38 with "− 22".*
4. **Given** day 1 met with a surplus of 0, **When** the sunrise comes, **Then** day 2 starts at 75 left with no count-down and no "− 0". *Replaced in part by spec 049 FR-005: day 2 starts at 60 left.*
5. **Given** a debug target (`?target=1`, so day 2's target is 16) and a surplus of 30 at the sunrise, **Then** day 2 starts with 1 left.

---

### User Story 2 - Achievements for a head start (Priority: P2)

The player finds two new achievements in the list, which now counts 25: "Head start" for starting a day with 20 or more overtakes carried over and "On a roll" for carrying overtakes into 3 days in a row.

**Why this priority**: they tell the player the surplus exists and give a reason to keep passing after the target.

**Independent Test**: unit tests of each achievement at its limit and one short of it (SC-002).

**Acceptance Scenarios**:

1. **Given** a met day with a surplus of 20, **When** its sunrise comes, **Then** "Head start" is earned on that tick; with 19 it is not.
2. **Given** day 2 and day 3 each started with a surplus carried over, **When** day 4 starts with 1 or more carried, **Then** "On a roll" is earned on that sunrise tick; when day 4 starts with 0 carried it is not, and the run starts again.

---

### User Story 3 - Online, the surplus comes back with the page (Priority: P3)

In an online room each player has their own surplus. A player hides or reloads the page on a met day with "+9 for tomorrow"; when the page comes back the race goes on with the same surplus, and the other players' rows keep showing that player's overtakes left (0 on a met day).

**Why this priority**: the surplus is race state; losing it on a return would be a bug any phone player meets.

**Independent Test**: a JSON round trip of the state in a unit test, and one online race with two pages, one reloaded with a surplus (SC-006).

**Acceptance Scenarios**:

1. **Given** an online race where this player's day is met with a surplus of 9, **When** the page is reloaded and comes back to the room, **Then** its race resumes with the surplus 9, and the relay and the other page accepted its state.

### Edge Cases

- A sunrise tick that brings passes: they count for the day that ends (as today), so a pass on that tick can meet the target or add to the surplus before the discount.
- An overtake or a vehicle overtaking the player during the count-down: the number shown changes at once with it, and the count-down still ends on the rules' number.
- A race that ends at a sunrise, by a bust or by giving up on a met day: the result is as today and the surplus is not shown anywhere.
- A speed trap on a day started with a head start and not yet met: a fine adds 10 left, never above the day's target, as today; on a met day there is still no fine, and a clean stretch still gives its nitro on every day.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the surplus, in the rules)**: On a day whose target is met, each further pass MUST add 1 to the day's surplus and each vehicle that overtakes the player MUST take 1 from it, never below 0 and never undoing the met target. On the tick the target is met, the passes beyond those still needed MUST go to the surplus, and then that tick's vehicles overtaking the player take from it. Before the target is met the count stays as today (−1 per pass, +1 per vehicle overtaking the player, never above the day's target). The rule MUST live in `src/core/days.ts` with the day's target and count, with deterministic arithmetic only, the surplus in `DayState` as a plain JSON-safe integer (0 from a day's start until its target is met), so the same seed and commands give the same race. This replaces spec 007's FR-001 sentence "Overtakes beyond the target do not carry over to the next day.", its edge case "Vehicles passed after the target is met: … they do not carry over; the next day starts with its full target." and its assumption "Overtakes past the target do not carry over to the next day".
- **FR-002 (the discount at sunrise)**: When a met day turns at sunrise, the new day MUST keep its own target (`dayTarget`, unchanged) and start with `left = max(1, target − surplus)`, with no cap on the surplus, so at least 1 overtake is always left at a day's start; the new day's surplus starts at 0 and it MUST keep the amount carried (the whole surplus of the day that ended, 0 on day 1 and on a day started by `?day`). The sunrise tick's own passes count for the day that ends, before the discount. The result MUST NOT change: days completed, distance and total overtakes, as `resultNow` gives them today; the surplus of the day on which a race ends is not shown on the result, the standings or anywhere else.
- **FR-003 (the met day on the scoreboard)**: Once the target is met, the board MUST read "Target met" / "Meta cumprida" as a small label (in the place of "Overtakes left" / "Faltam") over a large "+{n}" (the surplus, "+0" until the first extra pass), with "for tomorrow" / "para amanhã" beside the number in two lines of 14 px ("for" / "tomorrow", "para" / "amanhã"), never on a line of its own under it (all in `src/ui/text.ts`). The change at the target met MUST come with today's target cue and leave the board's box and the number's size exactly as they are on `main` today for a day not yet met at the same distance shown (`main`'s own met view, with "Target met" in the number's place, 131 px high, is not the reference); each change of the number is at once, as today's count. This view is the driver's own race only: while watching another player the board shows a met day as on `main` today ("Target met" in the number's place) and a new day's overtakes left at once, with no count-down.
- **FR-004 (the sunrise count-down)**: At a sunrise that carries a surplus of 1 or more, the board's number MUST start at the new day's full target and run down evenly to what is left over 60 race ticks (about 1 s), with the discount at 20 px beside it, in the place of "for tomorrow" ("75 − 22", the minus sign U+2212, the discount being the amount taken off, target − left at the sunrise); the discount drains into the number as it runs down ("75 − 22", "64 − 11", "54 − 1", then 53), so the number less the discount is what is left at every tick, and the number stands in the middle of the board with the discount hanging beside it, so it does not move when the discount is gone; it plays once, with today's sunrise cue (`sound.dayTurn`) and no cue of its own, is frozen by the player's pause, and never delays the rules, which hold the final number from the sunrise tick. The number shown is the rules' overtakes left plus the part of the discount not yet run down, so a pass or a vehicle overtaking the player during the count-down shows at once. A day that starts with nothing carried shows no count-down and no "− 0". With Reduce effects nothing runs: the board reads "75 − 22" for the same 60 race ticks and then 53. A bust or the end of the race ends it at once.
- **FR-005 (layout)**: The board MUST keep its place and stay clear of the road ahead, the car's sweep and the touch buttons at 1280 × 720, 844 × 390 and the upright phone sizes 390 × 664, 393 × 659, 360 × 640, 412 × 732 and 390 × 844, in both languages, with "Target met" / "+{n}" / "for tomorrow" for a surplus of up to three digits ("+107 for tomorrow" takes 124 px and "+107 para amanhã" 116 px of the 143.5 px inside the board on day 1, 153 px from 10 km) and with the count-down's widest text ("150 − 107": the number in the middle and the discount hanging beside it reach 75 px right of the middle, of the 76.5 px there from 10 km, where a three-digit target always is). At all seven sizes, before and after the target is met and during the count-down, the board's box and the number's size MUST be exactly those of a day not yet met on `main` today at the same distance shown, in the same language (on `main` at `34755de` the board is 147 px high with the number at 36 px at all seven sizes; its width follows the speed and distance row: 171.5 px while the distance shown is under 10 km, which is all of day 1, 181 px from 10.0 to 99.9 km and 190.5 px from 100 km, a fraction of a pixel less in Portuguese; the owner's 181 × 147 px is a board past 10 km). The owner's layout note: at those five upright sizes, an achievement's notice (`awardLayout`, `src/ui/award.ts`) MUST never cover any part of the scoreboard (including its bottom edge, the day's progress line and the tanks), with a layout test at each of them.
- **FR-006 (two achievements)**: Two achievements MUST follow `nervesOfSteel`, bringing the list to 25, earned only from the race's states on the ticks the player drives: `headStart`, "Head start" / "Largada adiantada", "Start a day with 20 or more overtakes carried over" / "Comece um dia com 20 ou mais ultrapassagens de sobra", on the sunrise tick of a day whose amount carried is 20 or more; `onARoll`, "On a roll" / "No embalo", "Carry overtakes into 3 days in a row" / "Leve sobra para 3 dias seguidos", on the sunrise tick that is the third in a row the tracking sees to carry 1 or more (a sunrise that carries 0 starts the run again). All names and conditions in `src/ui/text.ts`. The conditions of "Done by sunset" (`beforeSunset`), "Just in time" (`lastSeconds`) and "Pure engine" (`pureEngine`) MUST stay as they are, even though a head start makes them easier, and the Dawn trophy (`days5`, 5 days completed) keeps its rule.
- **FR-007 (online)**: Online each player MUST have their own surplus. The 100-byte status stays unchanged and the other players' rows keep showing the overtakes left (0 on a met day). The state a page sends when hidden and gets back on its return MUST carry the surplus and the amount carried; every page and the relay MUST accept it, checked with bounds in the shared check (`isAwayState`, `src/net/protocol.ts`) and kept by the rebuild (`awayRace`, `src/net/ghost.ts`), which today keeps only `left`.
- **FR-008 (debug, quick addresses and docs)**: With `?debug=1` the snapshot MUST expose the day's surplus and amount carried (`race.day`), the board as drawn (its label, number and the words beside it, the discount shown, and the count-down: shown, ticks left, from and to), and the achievements' progress toward "On a roll"; the plan fixes the names in a debug contract. The plan MUST find and pin with tests quick addresses (`?debug=1&seed=<n>`, with `?target=<n>` and `?day=<n>` where they help) to see in one pass a target met, the surplus growing, a vehicle overtaking the car on a met day and the sunrise count-down. The build PR MUST update `docs/game-design.md` (User Story 4, FR-021 and FR-032 for the surplus and the discount, FR-037's count of achievements to twenty-five citing this spec, and the table of section 8), the README (how a day works and the count of achievements) and the agent guide (`CLAUDE.md`), and give those quick addresses.

### Key Entities

- **Day state** (in `RaceState`, plain data): the day's number, target, overtakes left, met, day 1's target, and now the surplus (0 until met, then grows and shrinks, never below 0) and the amount carried into this day (fixed at its sunrise).
- **Board look** (beside the race, presentation only): the label, the large number, the words beside it, the discount and the count-down's progress, all derived from the day state and the drawn tick.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002; seeded unit tests): the target met with exactly 0 and with 2 overtakes to spare on the same tick gives a surplus of 0 and 2; a vehicle overtaking the player with a surplus of 0 leaves 0 and with a surplus above 0 takes 1, the target staying met; a surplus larger than the next target (with a debug target) starts the next day with 1 left; passes on the sunrise tick count for the day that ends; a surplus of 22 at day 1's sunrise gives day 2 target 75 and 53 left; the result of a race is the same as `resultNow` gives today; the same seed and commands give the same state, also after a JSON round trip of the state mid-race.
- **SC-002** (FR-006; unit tests): "Head start" is earned at a carry of 20 and not at 19; "On a roll" is earned at the third sunrise in a row that carries and not at the second, nor when the third carries 0; the list has 25 entries in both languages.
- **SC-003** (FR-003 to FR-005; layout tests): in English and Portuguese, with touch on and off, at the seven sizes of FR-005, the board's box and the number's size are exactly those of a day not yet met on `main` today at the same distance shown (compared with `main`, not with one fixed width; the watching view, which keeps `main`'s met view, is outside this check), before and after the target is met and during the count-down, with the widest texts of FR-005 fitting inside it, and the board never overlaps the road ahead, the car's sweep or a touch button; at the five upright sizes an achievement's notice never overlaps the board.
- **SC-004** (balance; reported in the build PR): days completed on at least 6 roads with the standard test driver, before and after this change, next to the issue's 3, 4, 2 and 2 before and 6, 6, 4 and 6 after (with #166). No road may complete fewer days after than before; if one does, the build goes to the owner.
- **SC-005** (FR-003, FR-004, FR-005; Web QA, each once): in real time, not only with `step()`, at 1280 × 720 with the keyboard and at 390 × 664 and 360 × 640 by touch, with one screenshot at 844 × 390: a target met ("Target met", "+0", "for tomorrow", the cue), the surplus growing, a vehicle overtaking the car taking one back, and the sunrise count-down with its discount; the pause freezes the count-down; with Reduce effects the board stands still at the target and the discount for the same time, then reads what is left; screenshots and console output of each.
- **SC-006** (FR-007; Web QA once): one online race with two pages, one of them reloaded on a met day with a surplus: it comes back with the same surplus, the relay and the other page accepted its state, and the other page's row of it shows 0 left.

## Assumptions

- The owner's decisions of 2026-12-30 in issue #167 (the surplus with no cap, the discount at sunrise with at least 1 left, the result unchanged, "Target met" over "+N" and "for tomorrow", the "75 − 22" count-down of about 1 s, the two achievements and 25 in all, the transitions, Reduce effects, the sizes, each player's own surplus online) and the numbers behind them (targets 60, 75, 90, 105, 120; 107, 120, 131, 139 and 152 vehicles; 10, 10, 5, 2 and 0 of 10 roads; days 3, 4, 2, 2 against 6, 6, 4, 6; 3, 4, 4, 4 with a cap of 15) are taken as written and not reopened. *Replaced in part by spec 049 FR-005: with its targets the example reads "60 − 22" on day 2; the rule is unchanged.*
- Before the target is met, vehicles overtaking the player can raise the overtakes left up to the day's target, as today, also on a day that started with a head start: the target does not change, so neither does its cap. (auto-answered by agent)
- On the tick the target is met, the passes come first and the rest goes to the surplus; that tick's vehicles overtaking the player then take from the surplus, in the order `countDay` already takes them. (auto-answered by agent)
- The discount shown starts at the amount actually taken off (target − left at the sunrise) and drains with the number (owner's look decision on issue #167), equal to the surplus in normal play; only a debug target makes it smaller. "Head start" reads the whole surplus carried. (auto-answered by agent)
- "About 1 s" is 60 race ticks, so the pause freezes it; the count-down's number runs down evenly in whole steps. (auto-answered by agent)
- While watching another player online, whose status has no surplus, the board shows a met day as on `main` today and no count-down, as the nitro tanks are the driver's own. (auto-answered by agent)
- "On a roll" counts the sunrises the tracking sees in the race the player drives; a day started by `?day` carries 0. (auto-answered by agent)
- The achievements' conditions take a capital first letter, as every condition in the list does; the words are the issue's. (auto-answered by agent)
- SC-004's gate (no road completing fewer days) follows from the rule: with the same driving the overtakes left are never more than before, so a road completing fewer days would point to a bug. (auto-answered by agent)
- A new required part of the hidden page's state is refused or dropped by a page loaded before the release, as spec 033's `nitro` was; pages and relay ship together, so a room runs one version. (auto-answered by agent)
- The layout is the owner's decision recorded on the issue ([issue #167 comment](https://github.com/dudusotero/dawn-stint/issues/167#issuecomment-8213880385)): "for tomorrow" / "para amanhã" beside the number in two lines of 14 px and the count-down's discount at 20 px in the same place, so the board keeps exactly today's box and 36 px number; this replaces "with 'for tomorrow' under it" in point 3 of the issue's description. (owner's decision)
- On the upright phones the achievement's notice has no room for its 40 px under the unchanged board, so it goes in the sky above the horizon line, where the photo of a fine is printed (spec 038), and waits while the photo shows (owner's decision on the same comment; the plan places it, see Notes for the plan).
- Release: the owner approved working through this and the next issues of the queue overnight (2026-12-30); this issue gets a version of its own and nothing waits for it to be published. (from the issue)

## Changes to earlier specs

- Spec 007 FR-001, its edge case on vehicles passed after the target and its assumption on carrying over (named in FR-001): replaced by the surplus and the discount. Its scoreboard's met view ("Target met" in the number's place) becomes FR-003's for the driver's own race.
- Spec 021 / 027 / 033 / 036 / 039 and `docs/game-design.md` FR-037: 25 achievements instead of 23. Spec 027's `beforeSunset`, `lastSeconds` and `pureEngine` keep their conditions; the Dawn trophy keeps its rule.
- Spec 036: unchanged (no fine on a met day, a fine never above the target on an unmet one, a clean stretch's nitro on every day).
- Specs 013 / 014 (online): the status and the rows unchanged; the hidden page's state carries the surplus and the amount carried.
- Spec 038: its upright sizes are FR-005's; the photo's places are unchanged.
- `docs/game-design.md` User Story 4, FR-021, FR-032 and section 8: updated in the build PR (FR-008), carrying the owner's decision of 2026-12-30 (constitution IV).

## Notes for the plan

- Hooks: `DayState`, `startDay`, `countDay` (`src/core/days.ts`) and the sunrise in `stepRace` (`src/core/race.ts`); `passTraps` returns the day, so it must keep the new fields; `scoreboardTexts` and `ScoreboardTexts` (`src/ui/format.ts`: `label`, `text`, `met`), `scoreboard-dom.ts` and `scoreboard-layout.ts` (the words beside the number in two 14 px lines and the 20 px discount in the same place, within today's box); `raceEvents` (`target`, `dayTurn`); `trackTick` and `Tracking` (`src/core/achievements.ts`, whose comment says "twenty-three", and the tests pinning 23); `isDay`, `isAwayState` and `awayRace`; `awardLayout` (`src/ui/award.ts`) for the owner's layout note: on the upright phones the notice goes in the sky above the horizon line, in the photo's place (`skyPhotoLayout`, spec 038), and waits while the photo shows; under the board its 40 px do not fit.
- Risk: high (it changes the day count in `src/core/days.ts`, the overtakes left every later day reads, and the online away state); labels `ui` and `core`; one slice.

## Later

- Reading a hidden page's state from before the release (a missing surplus taken as 0).
- Showing other players' surpluses on their rows, their ghosts or the standings.
- Showing the surplus or the amount carried on the result screen.
- A cap on the surplus (the owner chose none; the issue measured a cap of 15).
- A count-down cue of its own or a tip about the surplus.
