# Feature Specification: Harder days and the trophy

**Feature Branch**: `dudusotero/spec-10-harder-days`

**Created**: 2026-12-17

**Status**: Draft

**Input**: GitHub issue #10, "Harder days and the trophy" (roadmap slice 10 of `docs/game-design.md`, section 12: User Story 8, harder every day). Each day the target grows, the traffic gets denser and the curves get tighter and more frequent, by a table and up to a cap (design FR-037, section 8). Completing 5 days gives a trophy on the result screen. The target's growth (60 on day 1, 15 more a day, up to 150) is already in the game since spec 007 (its FR-001) and is not specified again: this slice adds the traffic density, the curves and the trophy.

## Clarifications

### Session 2026-12-17

- Q: Does a day's harder road and traffic switch on at each player's own sunrise, or lie along the road for everyone? → A: Along the road, at the pace of a car kept at top speed from the start: day N's road begins at (N − 1) × 7.2 km and day N's density holds for the vehicles such a car meets on day N (FR-002). Constitution III and design FR-012 and FR-025 require the road and the traffic to be the same for every player and never to depend on what a player does, and a switch at each player's sunrise would make vehicles appear on screen; a player at top speed meets each day's values at its sunrise, a slower one later. (auto-answered by agent)
- Q: On which day do the density and the curves stop growing? → A: On day 5, the trophy day; the target keeps spec 007's growth to 150 on day 7. A cap on day 5 keeps the hardest road and traffic tested by the trophy, and the target alone makes days 6 and 7 harder until every race ends (FR-001). (auto-answered by agent)
- Q: How much denser does the traffic get, since the design gives no numbers? → A: 10% of day 1's density more each day, up to × 1.40 on day 5 (about 38 to 54 vehicles per km), so a car at top speed meets about 107, 118, 129, 140 and 150 vehicles on days 1 to 5 against targets of 60 to 120; the curves' lengths shrink to 0.9, 0.8, 0.7 and 0.6 of day 1's and the sharpest radius goes from 250 m to 200 m, still followable in the snow. Starting values to tune by playing (FR-001, FR-003, Assumptions). (auto-answered by agent)
- Q: Is the trophy saved, and is it shown anywhere besides the result screen? → A: It is not saved on its own: the player has it while the saved best result has 5 or more days, and the title screen's best line then shows the trophy mark; design FR-034's list of saved data does not grow (FR-006). (auto-answered by agent)
- Q: How does Web QA reach day 5 and the trophy without driving four days of overtakes? → A: With a debug-only URL flag `?day=<n>` (with `?debug=1`, 1 to 20) that starts every race of the page at the sunrise of day n, at the place and speed of a car kept at top speed, with n − 1 days counted as completed; with `?day=6`, stepping one day with no key held ends the race with 5 days completed. Spec 007's `?target` then sets the target of that first day (FR-007). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every day is harder than the one before (Priority: P1)

The first day is the road and the traffic the game has today. Each day after it, the player meets more vehicles on the road and more, sharper curves, together with the larger target spec 007 already brings, up to a cap reached on day 5. The road and the traffic are the same for every player of a seed: the harder road lies further along the road and the denser traffic among the vehicles met later, so a player at top speed meets day N's difficulty at day N's sunrise and a slower player a little after it.

**Why this priority**: the growing difficulty is what makes every race end and gives the record its value (design User Story 8); without denser traffic the later days' targets (105 on day 4, 120 on day 5) cannot be met at all, since a car at top speed meets only about 107 vehicles in a day of today's traffic.

**Independent test**: with the same seed, start a race on day 1 and on day 5 with the debug start of FR-007, and compare the day's row of the table, the curves ahead and the vehicles met in the snapshot; the unit tests prove the table, the road and the traffic over many seeds.

**Acceptance Scenarios**:

1. **Given** a new race, **When** day 1 is played, **Then** the road, the traffic met and the target are those of the game before this slice, so a new player can still meet the target of 60 within a few attempts.
2. **Given** a race that reaches a new day, **When** the car drives into that day's stretch of road, **Then** the curves come more often and sharper and more vehicles are met per kilometre than on the day before, by the table of FR-001, while the target is the one of spec 007.
3. **Given** day 5 or any later day, **When** the race goes on, **Then** the density and the curves stay at day 5's values (the cap) and the target keeps growing to 150 on day 7 and stays there.
4. **Given** any day, **When** there is traffic, **Then** no vehicle changes lane, the traffic always leaves a way through, and the sharpest curve can be followed at top speed by steering only, also in the snow.

---

### User Story 2 - The trophy for five days (Priority: P2)

A player who completes 5 days in a race sees a trophy on the result screen. The trophy stays with the player's best result: once the saved best has 5 days or more, the title screen's best line shows the trophy beside it.

**Why this priority**: it rewards the record that the harder days make rare (design User Story 8, scenario 4); it adds no rule to the race.

**Independent test**: with the debug start of FR-007, start a race on day 6 and let it end at the next sunrise (5 days completed), read the trophy in the snapshot and on the result screen in both languages and at every Web QA size, then go to the title screen; a race started on day 5 that ends at the next sunrise (4 days) shows no trophy.

**Acceptance Scenarios**:

1. **Given** a race that ends with 5 or more days completed, **When** the result screen opens, **Then** it shows the trophy with the text "Trophy! 5 days completed" / "Troféu! 5 dias completos", besides spec 007's result.
2. **Given** a race that ends with fewer than 5 days completed, **When** the result screen opens, **Then** no trophy is shown, whatever the saved best.
3. **Given** a saved best of 5 days or more, **When** the title screen opens, also after a reload, **Then** the best result's line shows the trophy beside it; with a best under 5 days or no best, it shows none.

### Edge Cases

- A player slower than top speed (braking, crashes, the shoulder) is behind the place a car at top speed would be, so they meet each day's harder road and denser traffic some time after that day's sunrise; the target still changes at sunrise (spec 007). This is how the road and the traffic stay the same for every player (FR-002).
- A race that goes past day 5 keeps day 5's density and curves; from day 7 on the target stays at 150 (spec 007), so the days stay as hard as the cap.
- The title drive behind the menu runs on the same kind of road and, after 7.2 km, on the harder days' curves; it has no traffic and no target (spec 003), and its road-following driver has to keep following the curves at the cap as it does today's.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the table; design FR-030, FR-037, section 8, User Story 8): Each race day MUST have its difficulty from one table by day number, the same for every seed, which grows only through the target, the traffic density and the curves, and stops growing at a cap. The target is spec 007's, unchanged. Day 1's density and curves are the game's values before this slice (specs 002 and 005); they grow on days 2 to 4 and stay at day 5's values from day 5 on:

  | Day | Target (spec 007) | Traffic density | Straights | Curves | Sharpest curve (radius) |
  |---|---|---|---|---|---|
  | 1 | 60 | × 1.00 (about 38 vehicles per km) | 40 to 120 m | 80 to 200 m | 250 m |
  | 2 | 75 | × 1.10 (about 42 per km) | 36 to 108 m | 72 to 180 m | 237.5 m |
  | 3 | 90 | × 1.20 (about 46 per km) | 32 to 96 m | 64 to 160 m | 225 m |
  | 4 | 105 | × 1.30 (about 50 per km) | 28 to 84 m | 56 to 140 m | 212.5 m |
  | 5 | 120 | × 1.40 (about 54 per km) | 24 to 72 m | 48 to 120 m | 200 m |
  | 6 | 135 | as day 5 | as day 5 | as day 5 | as day 5 |
  | 7 and later | 150 | as day 5 | as day 5 | as day 5 | as day 5 |

  The density is the number of vehicles over the three lanes per kilometre of road, relative to day 1; the straights' and the curves' lengths are the ranges they are drawn from. Nothing else changes from day to day: the length of a day, the lanes' speeds, the kinds and sizes of the vehicles, the crash, the snow and the fog (one stretch of each a day, spec 009), the landscape's rules (spec 010) and the road's bound of ±7° from straight ahead (spec 002) stay as they are.

- **FR-002** (where each day's difficulty lies, the same for every player; design FR-012, FR-025, constitution III): The road and the traffic MUST stay functions of the seed and the race time only, never of what a player does. Day N's road MUST begin at the place a car kept at top speed from the start reaches at day N's sunrise, (N − 1) × 7.2 km (40 m/s for 180 s a day), and day N's density MUST hold for the vehicles that such a car meets during day N. Every vehicle is on the road from the race's first tick to its end, so no vehicle appears or vanishes when a day turns, and the road ahead never changes once it exists. A player at top speed therefore meets each day's harder road and traffic at its sunrise and a slower player later; the same seed gives every player the same road and the same traffic. Day 1 is unchanged: for every seed the first 7.2 km of road and every vehicle a car at top speed meets on day 1 are exactly those of the game before this slice.

- **FR-003** (tighter and more frequent curves that stay drivable; design FR-010, FR-011, FR-014, User Story 2): On each day's stretch of road the straights and the curves MUST be drawn within that day's ranges of FR-001 (a curve may be longer only where its turn needs it to stay within the day's sharpest radius), no curve MAY be sharper than the day's sharpest radius, and every rule of spec 002's road still holds (no corners, gradual sharpness, ±7° of straight ahead, at least three curves in any 30 s at top speed, one to each side). The sharpest curve at the cap (200 m) MUST be followable at top speed without braking by steering only, on a dry road and in the snow: it needs 11.5° per second of turn at 40 m/s, under the 15° per second of the snow's handling (spec 009) and the 30° per second of a dry road (spec 002).

- **FR-004** (denser traffic that always leaves a way through; design FR-020 to FR-025, User Story 8 scenario 3): The traffic MUST follow each day's density of FR-001, and every rule of spec 005 MUST still hold on every day, the cap included: each vehicle stays at the centre of its lane and never changes lane, one steady speed per lane (left fastest, trucks only in the right lane), no two vehicles overlap, the start of a race is as spec 005 FR-002 sets it, and at every tick the traffic leaves a way through as spec 005 FR-002 defines it (every group of vehicles leaves one and the same lane free over its whole stretch plus one car length before and after it).

- **FR-005** (the trophy on the result screen; design FR-037, User Story 8 scenario 4, section 8): When a race ends with 5 or more days completed, the result screen MUST show the trophy: an original trophy mark drawn by the game in the palette of spec 010 and the text "Trophy! 5 days completed" / "Troféu! 5 dias completos", with spec 007's result, best and buttons unchanged. A race that ends with fewer than 5 days completed shows no trophy. At 1280 × 720, 390 × 844 and 844 × 390, in English and in Portuguese, the trophy and its text lie inside the screen, cut off nothing and overlap no other text and no button (as spec 007 FR-007 asks of the result screen), and are laid out again within 1 s of a resize or a turn of the phone. The text exists in both languages in the game's text table. *(Replaced by [spec 021](../021-achievements/spec.md), FR-006: the trophy is the achievement `days5`, announced at its sunrise, and the line is gone from the result screen.)*

- **FR-006** (the trophy kept with the best; design FR-033, FR-034): The trophy MUST NOT add anything to what the game saves: a player has it when the saved best result (spec 007 FR-006) has 5 or more days completed. The title screen's best line MUST then show the trophy mark beside it, inside the screen and overlapping no button, at every Web QA size; with a best under 5 days or no best it shows no trophy.

- **FR-007** (the debug view and a start on a later day; constitution III): With `?debug=1`, the read-only snapshot MUST also report, during a race, the race day's row of FR-001 (day, target, density factor, the straights' and curves' ranges and the sharpest radius), the day whose road the car is on, and the curves that start within 2000 m ahead of the car, each with its side, start, length and sharpest radius (spec 002's list of the first 2000 m of the road stays as it is); on the result screen whether the trophy is shown; and on the title screen whether the best line shows the trophy. A URL flag `?day=<n>`, read only with `?debug=1` (a whole number from 1 to 20; any other value is ignored), MUST start every race of the page at the sunrise of day n, as if days 1 to n − 1 had been completed: at the race tick of that sunrise ((n − 1) × 10 800), with the car in the middle lane at top speed at the place a car at top speed from the start would be ((n − 1) × 7.2 km), day n's target, and n − 1 days counted as completed in the result; the clock, the weather and the traffic are those of that tick. With `?day`, spec 007's `?target=<m>` sets the target of the race's first day (day n) instead of day 1's, the following days adding 15 up to 150. The plan fixes the field names in the snapshot contract. *(The trophy on the result screen is no longer reported: [spec 021](../021-achievements/spec.md), FR-006 and FR-008.)*

### Key Entities

- **Day's difficulty** (rules): a row of the table of FR-001 for a day number: target, density factor, the straights' and the curves' length ranges and the sharpest radius; capped at day 5 (the target at day 7). Plain data, a function of the day number only.
- **Trophy** (presentation): shown when a race's days completed, or the saved best's, are 5 or more; never saved on its own.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002; unit tests of the rules): The table's rows for days 1 to 8 are exactly those of FR-001 (day 6 and later equal to day 5 apart from the target, which is 135 on day 6 and 150 from day 7); for every seed from 1 to 100 the first 7 200 m of road are exactly the road of the game before this slice, and every vehicle a car at top speed meets on day 1 is the same vehicle at the same place at every tick; seed 3 with no key held still has its first crash at tick 921 (spec 005); two races of the same seed with different input commands have the same road and the same vehicles at every sampled tick of 6 days; no vehicle appears or vanishes: a vehicle present at one sampled tick is present, at its lane's speed, at every sampled tick of those 6 days.
- **SC-002** (FR-003; unit tests of the road): For seeds 1 to 100, on each day's stretch of road for days 1 to 6, every straight lies within that day's range, every curve is at least the day's shortest curve and no longer than its longest unless its turn needs it for the sharpest radius, no curve is sharper than the day's sharpest radius and the heading stays within ±7°; averaged over the seeds, day 5's stretch has at least 1.5 times as many curves per kilometre as day 1's and its curves' peak sharpness is on average at least 1.5 times day 1's; in every 1 200 m (30 s at top speed) of days 1 to 6 there are at least three curves, at least one to each side. At top speed, following day 5's sharpest radius needs a turn of at most 11.5° per second, and a car at full steering and top speed turns at 15° per second in the snow and 30° per second on a dry road.
- **SC-003** (FR-004; unit tests of the traffic): For seeds 1 to 100, the vehicles passed on day N by a point moving along the road at top speed from the start (no car, so no contact), divided by those it passes on day 1, average 1.10, 1.20, 1.30 and 1.40 (each ±0.05) for days 2 to 5, and the same as day 5 (±0.05) on day 6; for seeds 1 to 10, sampled every 10 ticks over days 1 to 6, every vehicle is at the centre of one lane that never changes, at its lane's one speed, no two overlap, and every group of vehicles leaves one and the same lane free over its stretch plus one car length before and after it.
- **SC-004** (US1, US2, FR-005 to FR-007; Web QA by keyboard at 1280 × 720): With `?debug=1&seed=7`, the race's snapshot reports day 1's row of FR-001 and the car on day 1's road; with `?debug=1&seed=7&day=5`, it reports day 5's row (target 120, density × 1.40, sharpest radius 200 m), the car on day 5's road, every curve listed ahead of the car with a sharpest radius of at least 200 m, and 4 days completed when the race ends at the next sunrise (pause, step 10 800 ticks with no key held), with no trophy on the result screen. With empty storage and `?debug=1&seed=7&day=6`, the same steps end the race with 5 days completed: within 1 s the result screen shows the trophy mark and "Trophy! 5 days completed" inside the screen, overlapping no text or button; Menu opens the title screen, whose best line shows the trophy, also after a reload. The console shows no errors. *(The steps that look for the trophy on the result screen are replaced by [spec 021](../021-achievements/spec.md), SC-003.)*
- **SC-005** (US2, FR-005, FR-006; Web QA by touch at 390 × 844 and 844 × 390): With `?debug=1&seed=7&day=6`, in English and in Portuguese ("Troféu! 5 dias completos"), the result screen's trophy and text lie inside the viewport, cut off nothing and overlap no text or button; turning the viewport from one size to the other lays them out again within 1 s; a tap on Menu opens the title screen, whose best line and trophy lie inside the viewport and overlap no button. The console shows no errors. *(The steps that look for the trophy on the result screen are replaced by [spec 021](../021-achievements/spec.md), SC-003 and SC-004.)*

## Assumptions

- Decided by the owner in the issue and the design and kept as written: the target, the traffic density and the curves grow each day by a table up to a cap; completing 5 days gives a trophy on the result screen (design FR-037, section 8's "Trophy: 5 completed days", User Story 8).
- The design's table (section 8) gives numbers only for the target, and those are already in the game with spec 007's FR-001 (60, then 15 more a day, up to 150); this spec does not change them, and spec 007 and the design agree. The design gives no numbers for the density or the curves: FR-001's are this spec's starting values, to tune by playing.
- Why these numbers: a car kept at top speed meets about 107 vehicles in a day of today's traffic (spec 005 research R2), barely more than day 4's target of 105 and fewer than day 5's 120, so without denser traffic the trophy could not be reached at all. With the density growing by 10% of day 1's a day up to × 1.40 on day 5, such a car meets about 107, 118, 129, 140 and 150 vehicles on days 1 to 5 against targets of 60, 75, 90, 105 and 120: day 5 (the trophy) asks for 4 passes in 5 at top speed, day 6 for 9 in 10 and day 7 for every vehicle with no crash and no braking, so in practice every race ends by day 7 (design User Story 8's "every race ends") while 5 days stay within a skilled player's reach. The design's race of 5 to 15 minutes is 1.7 to 5 days.
- The cap of × 1.40 (about 54 vehicles per km) is kept under what spec 005's way through allows while the lanes slide past one another: the layout of spec 005 research R2 can take one more vehicle per 72 m in the middle lane, half a slot away from its first, and fill every slot, about 55 per km, and still keep its proof. How the plan reaches the density is its own choice, as long as FR-004 holds.
- The curves grow by shorter straights and shorter curves (lengths × 0.9, 0.8, 0.7 and 0.6 of day 1's on days 2 to 5) with the sharpest radius going from 250 m to 200 m, and the road keeps its ±7° bound, which the camera, the scoreboard's place clear of the car's sweep (spec 005) and the landscape (spec 010) rely on. 200 m keeps the sharpest curve followable in the snow with about a fifth of the snow's turn rate to spare (11.5° per second needed against 15).
- Each day's difficulty is laid along the road and in the order a car at top speed meets the traffic (FR-002), not switched on at the sunrise for each player, because constitution III and design FR-012 and FR-025 require the road and the traffic to be the same for every player and never to depend on what a player does; switching them at each player's sunrise would also make vehicles appear on screen. A player at top speed meets each day's values at its sunrise exactly, as design User Story 8 scenario 2 says; a player behind that pace meets them later.
- The trophy is not saved on its own: it is read from the saved best result (5 days or more), so design FR-034's list of saved data does not grow, and it shows on the title screen's best line so the feat stays visible after the race. It is drawn by the game as a flat mark in the palette of spec 010; the design's own 3D trophy model made by script (section 10) is left for later.
- Web QA reaches the later days with the debug-only `?day=<n>` start (FR-007), since stepping through four days of overtakes by hand is not possible; with `?day=6` and no key held the race ends at the next sunrise with 5 days completed, which shows the trophy without driving. Starting at top speed at the pace place, a vehicle may be close to the car at the first tick; that is a debug start, so spec 005's clear start does not apply to it. A race started with `?day` saves its best as any other race (Web QA starts with empty storage).
- Verification: unit tests of `src/core` for the table, the road and the traffic (SC-001 to SC-003); Web QA plays SC-004 and SC-005 once each on the production build (label `ui`), at 1280 × 720 with the keyboard and at 390 × 844 and 844 × 390 with touch, in both languages where the criterion says so.

## Later

- More trophies or other feats, per-day leaderboards, and difficulty options or levels.
- The 3D trophy model made by script (design section 10) and any trophy animation or sound (sounds are slice 11).
- Days beyond the target's cap made harder in other ways, and tuning of the table after play.
- A debug start on a later day for the title drive.
