# Feature Specification: Traffic, crashes and the count of overtakes

**Feature Branch**: `dudusotero/spec-4-traffic`

**Created**: 2026-12-17

**Status**: Draft

**Input**: GitHub issue #4, "Traffic, crashes and the count of overtakes" (roadmap slice 4 of `docs/game-design.md`, section 12: the traffic of User Story 1). Cars, vans and trucks go the same way as the player, each always in its lane; trucks are longer and slower (design section 4, Traffic; section 8 for the speeds). No oncoming traffic, no lane changes, no motorcycles. Traffic is a function of the seed and the race time only, and never reacts to the player, also after a crash (`CLAUDE.md`, One world for every player). A crash only costs speed and an instant of control; the race goes on. The counter of overtakes: passing a vehicle counts one, and a vehicle that passes the player takes one back. A first, small scoreboard shows the counter. Out of scope: the day target and the end of the race (slice 5).

## Clarifications

### Session 2026-12-17

Every answer below was chosen by the agent from the issue, `docs/game-design.md`, the constitution, specs 001 to 004 and the code on `main`, with no one asked; each is an assumption the Code Reviewer or the owner may overturn.

- Q: Design section 8 says a crash makes the "speed drop to 30%": 30% of what? → A: 30% of the top speed (12 m/s with today's 40 m/s), as spec 002 reads the shoulder's "drops down to 35%"; a car already slower keeps its speed, so a crash never speeds a car up. Control is lost for 0.5 s (30 ticks), and the design's "short protection interval" against a second penalty is 1 s from the crash. (auto-answered by agent)
- Q: Since the traffic never reacts to the player, what happens to the player's car when it touches a vehicle, so it neither drives through it nor pushes it? → A: The player's car is moved along the road out of the vehicle, to the vehicle's end nearer to the car's centre (just behind it when the car's centre is behind the vehicle's, just ahead of it otherwise), and a car ahead of a faster vehicle is carried along just ahead of it at its speed until it steers out or pulls away; the vehicle never changes speed, lane or place. The design does not say this; it follows from FR-025 and keeps the counter from being gained by contact. (auto-answered by agent)
- Q: With no day target until slice 5, what does the counter show, when does a vehicle count as passed, and how low can it go? → A: It counts overtakes up from 0 for the whole race: +1 when a vehicle last wholly ahead of the player's car is next found wholly behind it, −1 the other way round, nothing while alongside, never below 0. The floor of 0 is the design's "never above the day's target" seen from the other side; slice 5 turns the count into the overtakes left per day. (auto-answered by agent)
- Q: How much traffic is there, since the design gives the speeds but no density for day 1? → A: About one vehicle every 25 m of road over the three lanes (32 to 50 per kilometre averaged over 5 km): a car kept at top speed meets about 115 vehicles in a 180 s day, nearly twice the day-1 target of 60 that slice 5 brings, which leaves room for crashes and new players. It is a starting value to tune by playing; the growth per day is slice 10's. (auto-answered by agent)
- Q: Where does the scoreboard go and how big is it, so it is readable but covers neither the horizon nor the road ahead? → A: Anywhere inside the screen with no part above the top of the player's car's on-screen box and never over the car, from barrier to barrier, at 1280 × 720, 390 × 844 and 844 × 390; the number at least 28 CSS px high and the label at least 14 CSS px, in the game's typeface; the label "Overtakes" / "Ultrapassagens" from the text table. The exact place is the plan's. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Overtake the traffic and watch the count go up (Priority: P1)

The player starts a race and, within a few seconds, cars, vans and trucks come up from behind the horizon ahead, each in its own lane, all going the player's way but slower than the player's top speed; trucks are longer and slower than the rest. The player steers between them and leaves them behind, and a small scoreboard at the bottom of the screen counts one more overtake for each vehicle left behind. A player who slows down sees vehicles come up from behind and pass, and each one that passes takes one overtake back.

**Why this priority**: it is the game itself (design User Story 1); every later slice (the day's target, touch, night, difficulty, online) is built on traffic and the count.

**Independent test**: start a race with `?race=1&debug=1&seed=1`, drive for a minute with the keys, and compare the scoreboard and the snapshot's counter with the vehicles left behind and the vehicles that passed.

**Acceptance Scenarios**:

1. **Given** the start of a race, **When** the car accelerates, **Then** within the first 10 seconds vehicles come into view from behind the horizon ahead, none appears or vanishes in the middle of the screen, and none is close enough to hit during the start.
2. **Given** the traffic, **When** the player watches it, **Then** there are cars, vans and trucks, each always in the middle of the same lane through every curve, all going the player's way and slower than the player's top speed; trucks are longer and slower than cars and vans.
3. **Given** a vehicle ahead, **When** the player passes it without touching it and it is wholly behind the player's car, **Then** the counter goes up by 1, once, also for a truck.
4. **Given** the player slowed down by braking, **When** a vehicle comes up from behind and gets wholly ahead of the player's car, **Then** the counter goes down by 1, never below 0.
5. **Given** a vehicle the player passed and that later passed the player, **When** the player passes it again, **Then** the counter goes up by 1 again.
6. **Given** any moment of the race, **When** the player looks at the road, **Then** the traffic never fills all three lanes at the same point of the road: there is always a lane the car fits through.

---

### User Story 2 - A crash costs speed and an instant of control, and the race goes on (Priority: P1)

The player misjudges a gap and runs into the back of a van. The car loses most of its speed at once and, for half a second, does not answer the keys while it visibly shakes; the van drives on as if nothing happened, pulling away, and the player's car stays behind it, never inside it. Then the keys work again, the car accelerates by itself and the race goes on. Slowed down, the player may be caught by a vehicle coming from behind in the same lane: it does not drive through the car, it shoves it ahead until the player steers out of the way or pulls away.

**Why this priority**: without crashes the traffic is scenery; the crash is the cost that makes dodging matter (design US1 scenario 4, FR-004), and keeping the car out of the vehicles is what makes the count fair.

**Independent test**: with `?race=1&debug=1&seed=1`, paused, step the race with no key held until the car runs into the vehicle ahead in its lane, and read the crash, the speed, the control and the positions in the snapshot tick by tick.

**Acceptance Scenarios**:

1. **Given** the car at speed behind a vehicle in its lane, **When** it touches the vehicle, **Then** its speed drops at once to 30% of the top speed (or stays where it was if already lower), the steering and the brake have no effect for 0.5 s, the car is kept just behind the vehicle, and the race goes on.
2. **Given** a crash that just happened, **When** the car touches a vehicle again within the next second, **Then** there is no second loss of speed or control, and the car still never overlaps the vehicle.
3. **Given** the car slower than a vehicle coming up from behind in its lane, **When** the vehicle reaches it, **Then** it is a crash, and the car is carried just ahead of the vehicle, at the vehicle's speed, until it steers out of the lane or pulls away; the vehicle keeps its speed and lane.
4. **Given** any crash, **When** the race goes on, **Then** every vehicle is exactly where it would have been without the crash, and the counter changes only by the passing rule of User Story 1.

---

### User Story 3 - Web QA and the owner check the traffic exactly (Priority: P2)

Web QA opens a race with a fixed seed in debug mode, pauses it and steps it, reading from the snapshot the vehicles near the car (kind, lane, place, speed, length), the overtake counter and the last crash, and compares them with the screen and the scoreboard at the three Web QA sizes.

**Why this priority**: races are hard to verify by watching (constitution III); the snapshot is how each scenario above is measured.

**Independent test**: open `?race=1&debug=1&seed=1`, step 600 ticks and check that every vehicle the snapshot lists ahead within the horizon distance is drawn in its lane, and that the scoreboard shows the snapshot's counter.

**Acceptance Scenarios**:

1. **Given** `?debug=1`, **When** the race runs or is stepped, **Then** the snapshot lists the vehicles near the car, the counter and the crash state, updated every tick.
2. **Given** the same seed opened twice and driven differently, **When** both reach the same tick, **Then** the snapshot lists the same vehicles at the same places with the same speeds.

---

### Edge Cases

- The player stands still or drives very slowly: the traffic comes from behind and passes, each one taking an overtake back until the counter reaches 0, where it stays (design edge cases).
- A vehicle comes up from behind a player who is braking or slowed by a crash: User Story 2 scenario 3; the player is carried ahead, never passed through.
- The player hits a vehicle while scraping the barrier or from the shoulder: the crash and the barrier both apply; the barrier keeps the car inside as in spec 002 and the crash takes the speed and the control as in User Story 2.
- The player swerves into the side of a vehicle while alongside it: a crash; the car leaves the vehicle along the road toward whichever end it is closer to, and the counter follows the passing rule (wholly ahead or wholly behind), so a crash never counts an overtake that the positions do not show.
- A faster vehicle closes on a slower one in the same lane (a car behind a truck): it falls in behind it at its speed, never overlapping it and never changing lane.
- The race is paused (debug pause) or the tab is hidden: the traffic stops with the race and resumes from the same tick.
- The window is resized or the phone rotates mid-race: the traffic, the counter and the crash state do not change; the scoreboard is laid out again within 1 second.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the vehicles and how they move; design FR-020, FR-023, FR-024, section 8, US1 scenario 7, issue): The traffic MUST be cars, vans and trucks, all going the same way as the player, with no oncoming vehicles and no motorcycles. Each vehicle MUST keep to the centre of one lane for its whole life, following the road's curves, and never change lane. Each vehicle has its own steady speed drawn from the seed: cars and vans between 50% and 75% of the player's top speed (20 to 30 m/s with today's top speed of 40 m/s), trucks between 40% and 55% (16 to 22 m/s). Trucks MUST be the longest vehicles, at least 1.5 times the player's car's length (3.83 m today, so at least 5.745 m), and the length the rules use for each vehicle MUST match the length drawn. Vehicles never overlap one another: a vehicle that closes on a slower one in its lane falls in behind it at the slower one's speed, keeping a gap of at least twice the player's car's length, so the player's car always fits between them.
- **FR-002** (how much traffic, the start and a way through; design FR-022, edge cases, US3 scenario 7): The traffic MUST be spread along the whole road, ahead of and behind the player, about one vehicle every 25 m of road counting all three lanes (between 32 and 50 vehicles per kilometre, averaged over 5 km). At the start of a race no vehicle is within 50 m ahead of the player's car and at least one is between 50 and 120 m ahead, and a player who does not brake is not reached by any vehicle from behind during the first 10 seconds. At every tick and at every point along the road, at least one lane MUST be free of vehicles over a stretch of one player's car length centred on that point, so the traffic never closes all three lanes at once; a truck counts as one vehicle.
- **FR-003** (one world for every player; design FR-012, FR-025, FR-081, constitution III, `CLAUDE.md`): The traffic MUST be game rules in the core and a function of the seed and the race time only: the same seed and tick give the same vehicles (kind, lane, place along the road, speed, length) on every browser, whatever the player did before, crashes included; different seeds give different traffic. The traffic never reads the player's car, input or counter, and it is plain serializable data advanced in the core's fixed ticks. The work per tick and the memory held MUST NOT grow with the race time or the distance driven.
- **FR-004** (the crash; design FR-004, section 8, US1 scenario 4, edge cases): The player's car crashes when its footprint on the road touches a vehicle's. On a crash its speed MUST drop at once to 30% of the top speed (12 m/s today), or stay as it is if already lower, and for 0.5 s (30 ticks) the steering and the brake have no effect: the car goes straight in the road's direction and accelerates by itself as usual; then control returns. For 1 s from a crash, further contacts cause no new loss of speed or control. The race never ends because of a crash, and there is no damage. A crash is distinct from the barrier of spec 002, which keeps working as it does (speed falling little by little to 20%, no instant without control); both may apply at once.
- **FR-005** (no passing through and no pushing; issue, design FR-025): The player's car MUST never overlap a vehicle and never move one. When their footprints would overlap, the player's car is moved along the road out of the vehicle, to the end of the vehicle nearer to the car's centre: just behind the vehicle when the car's centre is behind the vehicle's centre, just ahead of it otherwise. A car placed ahead of a faster vehicle is carried along just ahead of it, at its speed, until it steers out of the lane or pulls away. The vehicle keeps its speed, lane and place in every case.
- **FR-006** (the overtake counter; design FR-021, US1 scenarios 3 and 5, issue): The game rules MUST keep a count of overtakes for the race, starting at 0. A vehicle is behind the player when it is wholly behind the player's car along the road, ahead when wholly ahead, and alongside otherwise. Each time a vehicle that was last ahead of the player is next found behind, the count goes up by 1; each time a vehicle that was last behind is next found ahead, the count goes down by 1, never below 0; being alongside changes nothing, so a vehicle counts once per pass, whatever its length, and again on every re-pass. The count follows the positions only: a crash, the shoulder or the barrier change it only through where the car ends up. The count is part of the player's small race status.
- **FR-007** (what is drawn and the scoreboard; design FR-031, FR-056, FR-060, US3 scenario 7, constitution II, VII and VIII): Every vehicle MUST be drawn at its place, in its lane, facing the way it goes, with the model the asset manifest gives its kind (from Kenney Car Kit 3.1, already in the repo), its drawn length matching its length in the rules, lit by the scene's light and casting shadows like the player's car, and at night as readable as the rest of the scene (no headlights or tail lights until slice 7). Vehicles come up from behind the horizon and leave by the bottom of the screen; none appears or vanishes in the middle of the screen. During the 0.5 s without control the player's car visibly shakes. A scoreboard MUST show the overtake count with a label ("Overtakes" in English, "Ultrapassagens" in Portuguese, from the game's text table), in the game's typeface, updated in the frame after the count changes, only on the race screen. At 1280 × 720, 390 × 844 and 844 × 390 it lies inside the screen, no part of it above the top of the player's car's on-screen box (so it never covers the horizon or the road ahead of the car), never overlapping the car with the car anywhere from barrier to barrier, its number at least 28 CSS px high and its label at least 14 CSS px. Vehicle models and textures are loaded once and reused, and only the vehicles near the car are drawn, so the work per frame and the geometries and textures held do not grow with the race time. Everything specs 001 to 004 require of the race screen keeps holding. The title screen's drive stays without traffic.
- **FR-008** (the debug view; constitution III): With `?debug=1`, the read-only snapshot MUST also report, updated every tick: the vehicles from 40 m behind to 120 m ahead of the player's car, each with a stable id, its kind, its lane (0 left, 1 middle, 2 right, as the car's), its place along the road and its gap to the player's car in metres, its speed in m/s, its length, and whether it is behind, alongside or ahead of the player; the overtake count, and the totals of passes and of times passed; whether the car has control and is protected; and the last crash, if any, with its tick, the speed before and after it, the tick control returns and the tick protection ends, and the vehicle touched. It MUST also report the scoreboard's rectangle in CSS px and the text it shows. No debug call places or moves a vehicle: Web QA reaches a pass, a crash and being passed by choosing the seed and stepping with the existing `pause()` and `step(ticks)` while holding keys. The plan fixes the field names in the snapshot contract.

### Key Entities

- **Traffic vehicle** (core, plain data): a stable id, its kind (car, van or truck), its lane, its place along the road, its speed and its length; a function of the seed and the race time only.
- **Overtake count** (core, part of the player's race status): the race's count of overtakes, never below 0, and each vehicle's last relation to the player (behind or ahead) that it is counted from.
- **Crash state** (core, part of the player's car): whether the car has control and until which tick, until which tick it is protected, and the last crash (tick, speed before and after, vehicle).
- **Scoreboard** (presentation): the label and the count, drawn on the race screen.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-003; determinism): Unit tests of the game rules step two races from the same seed with different input commands (one held at full speed in the middle lane, crashing into whatever is ahead; one braking and steering from barrier to barrier) and find the traffic state deep-equal at ticks 600, 3600 and 10 800; a third run of the first race gives the same bits; another seed gives different traffic; the traffic module imports nothing from outside the core.
- **SC-002** (FR-001, FR-002; the traffic's rules): Unit tests over the first 10 800 ticks (one race day) of seeds 1 to 10, sampled every 10 ticks, find every vehicle at the centre of one lane that never changes, cars and vans between 20 and 30 m/s and trucks between 16 and 22 m/s while unobstructed and never faster than that, every truck at least 5.745 m long (1.5 × 3.83 m) and longer than every car and van, all three kinds present, no two vehicles overlapping and same-lane gaps of at least 7.66 m, at every sampled point of the road at least one lane free over one car length, between 32 and 50 vehicles per kilometre averaged over the 5 km ahead of the place a top-speed car would be, and FR-002's start conditions at tick 0 and over the first 600 ticks of a race held at full speed.
- **SC-003** (FR-004 to FR-006; the crash and the count): Unit tests cover: a car at top speed running into a vehicle drops to 12 m/s or lower at the crash tick, ignores steering and brake for 30 ticks, never overlaps the vehicle and ends behind it with the count unchanged; a second contact within 60 ticks of a crash causes no new loss; a slow car reached from behind is carried just ahead of the vehicle with no overlap and the count unchanged; a pass gives +1 once (also for a truck), being passed −1, a re-pass +1, being passed at 0 leaves 0; a crash while alongside changes the count only by the final relation; and the vehicle's state in each case equals that of a race without the player's car.
- **SC-004** (US1 scenarios 1 to 5, FR-006, FR-007): In Web QA at 1280 × 720 with the keyboard, `?race=1&debug=1&seed=<n>` (Web QA picks the seed from the snapshot), the snapshot lists a vehicle ahead within the first 10 s and the screenshot shows it in its lane; the player passes a vehicle without touching it and the counter rises by 1 in the snapshot and on the scoreboard; holding the brake until a vehicle passes lowers both by 1 (or keeps 0 at 0); passing it again raises both by 1; screenshots show a car, a van and a truck within the first 3 minutes. Unit tests cover the text table's two labels.
- **SC-005** (US2, FR-004, FR-005): In Web QA at 1280 × 720, paused and stepped with no key held until the car runs into the vehicle ahead in its lane, the snapshot shows the crash tick, the speed at or below 30% of the top speed, the steering having no effect for 30 ticks while a steering key is held, the car's gap to the vehicle never negative, the vehicle's speed and lane unchanged, and the race running afterwards; a screenshot during the 0.5 s shows the car shaking (judged by eye).
- **SC-006** (FR-007; the scoreboard and the picture): At 1280 × 720, 390 × 844 and 844 × 390, in English and in Portuguese, the snapshot's scoreboard rectangle lies inside the viewport, its top at or below the car box's top, not overlapping the car box with the car in the middle lane and against each barrier, with the number at least 28 CSS px and the label at least 14 CSS px high; the horizon share stays between 0.15 and 0.20. A screenshot with `?tod=0.8` shows the vehicles as readable as the rest of the night scene (judged by eye). A 3-minute race ends with the renderer's geometry and texture counts no higher than the highest seen in its first 30 seconds and no console errors; frame rates measured in headless Chromium are information only.

## Assumptions

- Decided by the owner in the issue and kept as written: cars, vans and trucks going the player's way, each always in its lane; trucks longer and slower; no oncoming traffic, no lane changes, no motorcycles; traffic a pure function of the seed and the race time that never reacts to the player, also after a crash; a crash costs only speed and an instant of control and the race goes on; passing a vehicle counts one and a vehicle passing the player takes one back; a first, small scoreboard shows the counter; the day's target and the end of the race are out (slice 5).
- The design's numbers are used exactly: cars and vans at 50% to 75% of the top speed and trucks at 40% to 55% (section 8); a crash drops the speed to 30% with 0.5 s without control (section 8). "Drops to 30%" is read as 30% of the top speed, as spec 002 reads the shoulder's 35%, and never raises a slower car's speed.
- Not in the design, chosen here as starting values to tune by playing: the density of about one vehicle per 25 m of road (a car kept at top speed closes on the traffic at about 16 m/s, so it meets about 115 vehicles in a 180 s day, nearly twice the day-1 target of 60 that slice 5 brings, leaving room for crashes and for a new player, design SC-002); the protection of 1 s from a crash (design edge cases ask for "a short protection interval"); trucks at least 1.5 times the player's car's length; the following gap of twice the car's length; the start's clear 50 m; the scoreboard's minimum text sizes.
- Contact rule (the issue's decision that traffic never reacts, applied to the player): the player's car is moved out of the vehicle along the road to its nearer end, and carried ahead when a faster vehicle reaches it from behind, so driving through a vehicle is impossible and the counter cannot be gained by contact. The design document does not say what happens on contact beyond the crash's cost; this is the agent's choice.
- The counter in this slice counts overtakes up from 0 for the whole race, with a floor of 0. The design speaks of "overtakes left" counting down from the day's target, never above the target and never undoing a target met (design FR-021, edge cases); with no target until slice 5, the floor of 0 is that same rule seen from the other side, and slice 5 turns the count into the overtakes left per day. This is a difference of presentation, not a contradiction, and is noted for slice 5.
- Which Kenney Car Kit model plays a car, a van and a truck, and at what scale, is the asset manifest's and the plan's choice; the kit's models are 2.55 to 3.25 units long, so a truck of at least 5.745 m needs a larger scale than the player's car's 1.5. No new asset is added, so `CREDITS.md` does not change.
- The title screen's car keeps driving on an empty road: its autopilot does not dodge, and traffic behind the menu is not asked for.
- Verification: unit tests in `src/core` for the traffic function, the crash and the counter (SC-001 to SC-003); Web QA plays SC-004 to SC-006 once each on the production build (label `ui`, which PROJECTS.md routes to Web QA), at 1280 × 720 with the keyboard and at 390 × 844 and 844 × 390 for the scoreboard (touch driving comes with slice 6, so the phone sizes are only watched), using `pause()` and `step(ticks)`.

## Later

Not in normal use on a real device, or not asked for in this slice, so neither built nor tested here:

- The day's target, "overtakes left", the target met, the counter per day and the end of the race (slice 5); the full scoreboard with day, distance, speed and the day's progress (slice 5).
- Headlights, tail lights and brake lights, and vehicles showing only by their tail lights at night (slice 7); wheels that spin and the other lively details of design FR-071 (slice 9).
- Crash, horn and tyre sounds (slice 11); the traffic density growing day by day (slice 10) and any density tuning beyond this spec's starting value.
- Very long races with thousands of vehicles passed, many crashes in a row, a car wedged between three vehicles at once, and the counter's behaviour after hours of play.
- Traffic behind the title screen's menu; a debug call that places or moves a vehicle.
- Frame-rate gates on a real mid-range phone or in a browser with GPU flags, and a Web QA run in WebKit, until a run or the owner's device shows a problem.
