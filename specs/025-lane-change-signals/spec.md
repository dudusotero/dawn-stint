# Feature Specification: Cars and vans signal and change lanes

**Feature Branch**: `dudusotero/traffic-lane-change-signal`

**Created**: 2026-12-21

**Status**: Draft

**Input**: GitHub issue #110, "Cars and vans signal and change lanes", written by the owner on 2026-12-21 with the scope approved: cars and vans in the traffic signal and change lanes, so the player has to read the traffic instead of only steering around what holds its lane. Trucks keep the right lane. Before a change the vehicle's turn signal on that side blinks in amber for 1.5 s; the change takes about 1 s, to the next lane only. The signals are drawn by the game at the vehicle's corners, as its tail lights are (spec 008), with a glow that reads by day, at night, in fog and on a phone. A crash with a vehicle that is changing lanes counts as any other crash. A vehicle changes only into a lane with no other vehicle beside or close to it, and the road keeps a way through. A changing vehicle takes the pace of its new lane gradually. No lane changes on day 1, a few on day 2, more each day up to day 5, together with spec 011's table. When and where a vehicle changes lanes depends only on the race's seed and time. Overtakes count as today. The design document says, in the same PR as the feature, that cars and vans change lanes after signalling.

**Context** (read in the code of `main` at `9775748` and measured by a study on 2026-12-21 with a prototype of the rule and a sweep of 200 seeds × days 1 to 5 outside the repo; "measured" below means that sweep, "read" means the code or the merged specs): today a traffic vehicle's place is a closed form of the seed, its slot and the tick (spec 005), every vehicle rides the centre of its lane at its lane's one speed, and spec 011 adds density by the day the pace of a top-speed car meets each slot. A vehicle that changed lanes and kept the new lane's pace for good would drift without bound from its slot, and the traffic near the player could no longer be worked out from the seed and the tick alone, which online play and replays need (read). The study's answer, which the owner confirmed, is a visit: the vehicle signals, moves into the next lane, rides there for a few seconds at that lane's pace, signals again and moves back into its own lane and its own place.

## Clarifications

### Session 2026-12-21

- Q: Does a vehicle that changed lanes stay in its new lane, or come back? → A: It comes back. It signals 1.5 s, moves to the next lane over 1 s, takes that lane's pace gradually, rides about 5 s there, signals 1.5 s again and moves back to its own lane over 1 s, then eases back into its own place in its lane. A change for good would let a vehicle drift away from its place without bound, so the traffic could no longer be computed by every page from the seed and the race time alone (constitution III, the online room). (Owner's decision of 2026-12-21, confirming the study's design.)
- Q: Which vehicles change lanes? → A: Cars and vans of every lane, never trucks (they keep the right lane, issue), and never the middle lane's vehicle that is placed 72 m ahead of the car at the start (spec 005 FR-002 keeps it there for every seed). (auto-answered by agent; Spec Analyst's decision)
- Q: How does the number of changes grow with the days? → A: None on day 1, so day 1 stays exactly as on `main`; from day 2 the share of cars and vans that try a change follows spec 011's growth of the traffic (a quarter of the day-5 share on day 2, half on day 3, three quarters on day 4, all of it on day 5) and stays at day 5's from then on. The share follows the race day of the clock, not the place on the road, so a player behind the pace sees as many changes as one at the pace. (auto-answered by agent; Spec Analyst's decision)
- Q: When is a lane "free" for a change? → A: A change is made only if, through the whole visit (the easing, the signals, both moves and the ride), every vehicle whose footprint comes within 0.3 m of the changing vehicle's footprint across the road keeps at least 8 m of gap ahead and behind it, and no group of vehicles covers all three lanes, a vehicle in the middle of a move covering both lanes it straddles. A change that would break it is not made: the vehicle stays in its lane and may try again later. (auto-answered by agent; Spec Analyst's decision, measured safe in the study)
- Q: Does the signal keep blinking during the move? → A: Yes: it blinks for 1.5 s before the move and keeps blinking until the vehicle reaches its new lane's centre; then it stops. The same holds for the move back. (auto-answered by agent)
- Q: What does a crash with a changing vehicle do? → A: What any crash does today: the rules' footprint of a changing vehicle follows its drawn place across the road, and spec 005's contacts and crash apply unchanged. (auto-answered by agent; Spec Analyst's decision, issue)
- Q: How do the signals look? → A: Amber lamps at the front and rear corners of the signalling side, placed as spec 008 places the tail lights, blinking 1.5 times a second from the tick the signal starts (race time, so every page and every replay blinks together), lit from the first tick. Each lit lamp has a glow that shows by day too, not only at night, faded by fog exactly as its vehicle is. No real light is added. (auto-answered by agent; Spec Analyst's decision)
- Q: Does Reduce effects remove the signals or their glow? → A: No. A signal is a warning, not an effect; Reduce effects keeps the lamps and their glow. (auto-answered by agent; Spec Analyst's decision)
- Q: What does the debug snapshot add? → A: For each vehicle of the race's traffic block, its place across the road and its change (from and to lane, phase, signal side, lit or not, the tick its signal started), and for each drawn vehicle its signal as drawn, so Web QA finds a change by seed and tick. (auto-answered by agent; Spec Analyst's decision)
- Q: Who changes `docs/game-design.md`, and when? → A: The build's PR, as the issue asks ("in the same PR"); this spec PR changes only `specs/`. FR-008 gives the text. (auto-answered by agent; Spec Analyst's decision)
- Q: Does the debug time of day (`?tod`, `setTimeOfDay`) move the changes? → A: No. The changes follow the race tick alone, like the traffic and the weather; the debug offset changes only the time of day drawn, so a signal blinks at the same ticks whatever the offset (FR-005, FR-006). (auto-answered by agent)
- Q: Which day does a change belong to when the clock nears a sunrise? → A: The day on which its visit begins (its first easing). No part of any change happens on day 1: the first changes begin at or after day 2's sunrise (FR-001, SC-001). (auto-answered by agent)
- Q: Does a vehicle light its brake lamps when it slows for a change? → A: No. The traffic's brake lamps stay off as today (spec 008); the amber signal is the only warning, and a change never slows a vehicle by more than the gradual pace ramp and the easing of FR-002. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reading the traffic from day 2 on (Priority: P1)

From the second day of a race, now and then a car or van ahead blinks its amber signal, slides into the next lane, rides there a few seconds and comes back to its own lane after signalling again. The player sees each change coming 1.5 s before it starts and has to read the traffic instead of only steering around what holds a lane. The days after bring more changes, up to day 5.

**Why this priority**: it is the feature: the issue asks the traffic to move across lanes, with a fair warning, harder by the day.

**Independent test**: a seeded race started at day 2 and at day 5 (`?debug=1&seed=<n>&day=<d>`), paused and stepped; read the race's traffic block for a vehicle whose change is not null and watch it from its signal to its return.

**Acceptance Scenarios**:

1. **Given** day 1 of any race, **When** the player drives the whole day, **Then** no vehicle changes lane and the traffic is exactly as on `main`.
2. **Given** day 2 or a later day, **When** a car or van changes lane, **Then** its signal on the side of its new lane blinks for exactly 1.5 s before it starts moving, it reaches the next lane's centre 1 s later, it takes that lane's pace gradually, and after about 5 s there it signals 1.5 s toward its own lane and moves back over 1 s.
3. **Given** a race from day 2 to day 5, **When** the changes are counted per day, **Then** there are more each day, and day 6 and later have as many as day 5.
4. **Given** any day, **When** the traffic is watched, **Then** no truck changes lane, no vehicle moves into a lane where another vehicle is beside or close to it, and the road always keeps a way through.

---

### User Story 2 - A change is fair and counts like the rest (Priority: P1)

A player who ignores a signal and stays beside or behind a changing vehicle meets it as any other vehicle: a rear-end is a crash, a vehicle sliding into the car's side pushes it aside as a side contact does today, and passing a vehicle on its visit counts one overtake as passing any other.

**Why this priority**: the issue's own rules (crash as any other, overtakes as today); without them the feature is unfair or breaks the count.

**Independent test**: unit tests on the core with a car placed behind and beside a changing vehicle, and a car that passes one during its visit.

**Acceptance Scenarios**:

1. **Given** the player's car behind a vehicle that moves into its lane, **When** the car runs into it, **Then** it crashes as against any vehicle (spec 005's crash).
2. **Given** the player's car alongside a vehicle when it moves toward the car, **When** their footprints would overlap, **Then** the car is pushed aside as by spec 005's side contact, never overlaps the vehicle and never passes the barrier.
3. **Given** a vehicle on its visit to another lane, **When** the player passes it, **Then** the overtakes left drop by one, as for any vehicle, and by one only.

---

### User Story 3 - Signals that read everywhere and for everyone (Priority: P2)

The amber signals read on a computer and on a phone, by day, at night and in fog, and two players of one online room see the same vehicle signal and change lanes at the same race tick.

**Why this priority**: the warning only helps if it is seen; online play needs the same traffic on every page (constitution III).

**Independent test**: Web QA on the production build at 1280 × 720 with the keyboard and 390 × 844 with touch, by day, at night (`?tod=0.8`) and in fog; then two pages of one online room.

**Acceptance Scenarios**:

1. **Given** a vehicle signalling ahead, **When** it is seen by day, at night (outside the headlight beam too) or in fog where the vehicle itself shows, **Then** its amber lamps and their glow blink on the signalling side and can be told from its tail and brake lights.
2. **Given** two pages in one online room's race, **When** a vehicle changes lane, **Then** both pages report the same vehicle, the same lanes and the same signal start tick.

---

### Edge Cases

- A vehicle moves into the lane of a player who is closing in at top speed: the 1.5 s signal is the warning; the move itself is made only if no other vehicle is close to it (FR-003), but the player's car is never consulted (FR-005), so a player who does not react crashes or is bumped as in User Story 2.
- A player alongside a vehicle that moves toward it: the car never overlaps the vehicle and never passes the barrier (spec 005 FR-005). A car held at the barrier is never reached, since a vehicle's side stays at most 4.625 m from the centre line and the car's inner side is then at 6.05 m.
- A vehicle that leaves the player's lane opens the lane; one that comes back closes it again after its second signal.
- A watched player in an online race (spec 014): the watching view shows the followed player's traffic, changes and signals included, since the traffic is the same for every page.
- Snow does not change the traffic's changes; the title drive has no traffic and shows none.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (who, when and how often; issue): From day 2 on, cars and vans of every lane MUST change lanes now and then, each time to the next lane only (the left and right lanes' to the middle lane, the middle lane's to either side). Trucks MUST never change lane, and neither the middle lane's vehicle that is placed ahead of the car at the start (spec 005 FR-002). No part of any change MUST happen on day 1: a change belongs to the day its visit begins, and the first begin at or after day 2's sunrise. The share of cars and vans that try a change MUST grow with spec 011's growth of the traffic: a quarter of the day-5 share on day 2, half on day 3, three quarters on day 4 and all of it on day 5, and stay at day 5's from day 6 on. It MUST follow the race day of the race's clock, so a player behind or ahead of the pace sees the same rate. Expected counts, from the study (measured with its prototype; the build's own choices move them a little): among the vehicles within 400 m of a point moving at top speed from the start, about 9 changes per seed on day 2, 17 on day 3, 28 on day 4 and 42 on day 5; of those, a player at top speed sees about 2, 4, 6 and 8 a day start within its view (40 m behind to 120 m ahead), each followed by its signalled return.
- **FR-002** (the change, the visit and the return; issue, owner's decision of 2026-12-21): A change MUST go in this order, the times counted in race ticks of the race's clock (60 a second): the vehicle eases forward or back in its own lane by at most 2.5 m/s, for at most 8 s, so that it comes back to its own place at the end; its signal on the side of the new lane starts and blinks for exactly 1.5 s (90 ticks) before it moves; it moves across to the next lane's centre in 1 s, the signal blinking until it is there; it takes the new lane's pace gradually (over about 2 s from the start of the move, never at once); it rides in the new lane, in all about 5 s between reaching its centre and starting to move back; it signals again for exactly 1.5 s on the side of its own lane, moves back to its own lane's centre in 1 s (signal blinking until it is there) and takes its own lane's pace back gradually; then it eases back to its own place in at most 8 s. A vehicle MUST always stay slower than the player's top speed. The lengths of the easing and the ride MAY be tuned by the plan within these bounds; the 1.5 s, the 1 s and the gradual pace MUST hold.
- **FR-003** (never a trap; issue): A change MUST be made only if, at every moment of its whole visit (the easing, both signals, both moves and the ride), every other vehicle whose footprint comes within 0.3 m of the changing vehicle's footprint across the road keeps a gap of at least 8 m ahead of and behind it, bumper to bumper, and the traffic keeps a way through as spec 005 FR-002 defines it (no group of vehicles covers all three lanes), a vehicle in the middle of a move covering both lanes it straddles. A change that would break this MUST not be made: the vehicle stays in its lane. The check MUST count the other vehicles' own changes, and whether one change is made MUST never depend on a chain of other decisions (bounded work): each change is checked against the others' unchanged places and then against every change that passed that first check (plan research R1). Every other rule of spec 005 and spec 011 MUST still hold on every day: no two vehicles overlap, one speed per lane for every vehicle not on a change, trucks only in the right lane, the start of a race as spec 005 FR-002 sets it.
- **FR-004** (the rules that follow; issue): The rules' footprint of a changing vehicle MUST follow its place across the road at every tick, so spec 005's contacts and crash apply to it unchanged: a rear-end is a crash as against any vehicle, a vehicle moving into the player's car from the side pushes it aside as a side contact, never into or past the barrier and never overlapping. Overtakes MUST count as today (spec 005 FR-006), from places along the road only, whatever lane a vehicle is in, so a vehicle passed during its visit counts once. A vehicle MUST keep its identity, kind and model through its change.
- **FR-005** (the same for everyone; constitution III, issue): Whether, when and where a vehicle changes lane MUST depend only on the race's seed and the race tick, never on the player's car, input, screen, frame rate, what is drawn or the debug time of day; the same seed MUST give the same changes tick for tick on every page and every replay, and the traffic near any place of the road MUST still be worked out from the seed and the tick alone with bounded work per tick. Day 1 MUST stay bit-identical to `main` (spec 011's day-one fingerprints unchanged). The player's race status and the online messages MUST NOT gain a field: the pages of a room agree because each computes the same traffic.
- **FR-006** (the signals as drawn; issue, spec 008): A signalling vehicle MUST show two amber lamps, at the front and rear corners of its signalling side, placed on its drawn footprint as spec 008 places the tail lights, in an amber of the palette (spec 010) that is told apart from the tail and brake lights' reds. The lamps MUST blink 1.5 times a second, lit for the first half of each cycle (a third of a second, 20 ticks) counted from the tick the signal starts (lit on that tick), from the drawn race tick, never the debug day offset, so every page and replay blinks together. Each lit lamp MUST have a glow larger than a tail light's glow, shown by day as well as at night, so it reads at 390 × 844; at night the lamps show outside the headlight beam too, as tail lights do. The traffic's brake lamps MUST stay off as today, also while a vehicle slows for a change. Fog MUST fade the lamps and the glow as it fades their vehicle, so a signal shows exactly as far as its vehicle does. A changing vehicle MUST be drawn at its place across the road; it MAY turn its nose a few degrees toward its new lane while it moves. Reduce effects MUST keep the signals and their glow. The signals MUST add no light (the scene keeps 3), no shader program and nothing created during a race (lamps created at load and reused), and keep spec 008 FR-008's limits: night draw calls at most 1.25 times those by day, and no more with Reduce effects on than off.
- **FR-007** (debug view; constitution III): With `?debug=1`, the snapshot's race traffic block MUST report for each vehicle its place across the road (metres from the road's centre line), its own lane, its current speed and its change: null, or its from and to lanes, its phase (easing, signal, move, ride, signal back, move back, easing back), its signal side (left, right or none now), whether the signal is lit now and the tick its current signal started. Each drawn vehicle MUST report its signal as drawn: side, lit, the lamps' rectangles on screen and the glow's size in pixels, or null. The build's contract names the fields.
- **FR-008** (the design document; issue, constitution IV): The build's PR MUST update `docs/game-design.md` in the same PR as the feature: User Story 1 scenario 7 ("each always in the same lane") to say that trucks keep the right lane and cars and vans may change to the next lane after signalling; User Story 8 scenario 3 ("no vehicle changes lane") to say that no vehicle changes lane on day 1 and cars and vans do from day 2, more each day up to day 5; FR-024 to "Cars and vans MAY change to the next lane after 1.5 s of turn signal, from day 2 on, more each day up to day 5, and return to their own lane after signalling again; trucks keep their lane."; and in section 9, "Decisions (owner, 2026-12-16)", the race's "no lane changes" to "cars and vans change lanes after a turn signal", saying that the owner changed this decision on 2026-12-21 (issue #110). FR-022 and FR-025 stay as they are.

### Key Entities

- **Lane change**: a vehicle's visit to the next lane, a function of the seed and the race tick: the vehicle, its own lane and the lane it visits, the tick its first signal starts, and its phases (easing, signal, move, ride, signal back, move back, easing back). Plain data; nothing of it is stored in the race state.
- **Turn signal**: the two amber lamps on the signalling side of a vehicle and their glow, lit or not at a tick by the 1.5 Hz blink from the signal's start; presentation only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-005; unit tests): Spec 011's day-one fingerprints (`tests/core/fixtures/day-one-main.json`, ticks 0 to 10 800 inclusive, so no visit leaves its place on day 2's sunrise tick) pass unchanged, and over seeds 1 to 100 no vehicle has a change on day 1. Computing the traffic of one seed twice, in a different order of ticks and places, gives the same changes (vehicle, lanes, signal start tick) tick for tick.
- **SC-002** (FR-001; unit tests): For seeds 1 to 100, counting the changes whose move starts while the vehicle is within 400 m ahead of or behind a point moving at top speed from the start, the average per seed and day is 0 on day 1, between 6 and 12 on day 2, 13 and 22 on day 3, 22 and 35 on day 4 and 33 and 52 on day 5 (the study measured 8.8, 17.2, 28.2 and 41.6 over 200 seeds), grows from each day to the next from day 2 to day 5, and day 6's is within 10% of day 5's.
- **SC-003** (FR-001 to FR-003; unit tests): For seeds 1 to 20 over days 1 to 6, every 6 ticks (0.1 s), for the vehicles within 400 m of the top-speed point: no two vehicles overlap; every vehicle whose footprint comes within 0.3 m of a changing vehicle's footprint across the road is at least 8 m from it along the road; no group of vehicles covers all three lanes; no truck and not the middle lane's start vehicle (FR-001) ever has a change; every move (out and back) is preceded by exactly 90 ticks of signal on the side of the lane it moves to, and a vehicle signals only in those 90 ticks and the move that follows; every move ends at the next lane's centre within 60 ticks; and a vehicle's speed never jumps (at most 0.1 m/s from one tick to the next) and, outside the two pace ramps, stays within 2.5 m/s of the speed of the lane it is in. (The study's sweep of 200 seeds × days 1 to 5, every 0.1 s, found 0 overlaps, 0 groups covering three lanes and a smallest gap of 8.00 m.)
- **SC-004** (FR-004; one unit test per acceptance scenario of User Story 2): a car that runs into the back of a vehicle that has just moved into its lane crashes as spec 005 sets it; a car alongside a vehicle that moves toward it is pushed aside with no overlap and stays inside the barrier; a car that passes a vehicle during its visit loses exactly one overtake left.
- **SC-005** (FR-006, FR-007; Web QA on the production build, once each): at 1280 × 720 with the keyboard and at 390 × 844 with touch, with `?debug=1&seed=<n>&day=5` (for example the study's seed 2 or seed 1, whose changes the build's own choices may move), `pause()` and `step()` until the race traffic block has a vehicle ahead whose change is not null, then step through its signal: by day (default time), at night (`?tod=0.8`) and in fog (reaching the fog stretch with `race.weather.next.ticksUntil`), the screenshots show the amber lamps and glow on the side the snapshot names, the drawn signal's `lit` follows the 1.5 Hz blink from the signal's start tick, the vehicle is drawn at its reported place across the road, and the console has no errors; paused at the same tick with a signal lit, in two page loads at `tod=0.3` and `tod=0.8`, the scene has at most 3 lights and the night draw calls are at most 1.25 times those by day, with Reduce effects on no more than off; with Reduce effects on the signals and glow are still drawn.
- **SC-006** (FR-005; Web QA, two pages of one online room on the PR preview or `pnpm preview:online`, in separate browser contexts, one at 1280 × 720 with the keyboard and one at 390 × 844 with touch, as spec 013 runs them): both pages open with `?debug=1`, the host's also with `&seed=<n>&day=5`, so the room's race starts at day 5's sunrise; during the race, a vehicle that one page reports with a change is reported by the other page with the same identity, lanes and signal start tick, and screenshots of both pages near that tick show its signal.

## Assumptions

- **The vehicle returns to its own lane** (owner's decision of 2026-12-21): every page of an online room computes the traffic itself from the seed and the race time, so a vehicle must always be found from its own place on the road; a visit that ends where it began keeps that true, while a permanent change would need the history of every earlier change. A permanent change is listed under Later.
- The study's proven approach, for the plan to reuse or replace (not a requirement): race time cut into 36 s windows, each with one class of moves (which lane's vehicles move to which lane), so no two lanes move into the same lane at once and no two vehicles swap lanes; a per-vehicle, per-window hash decides whether it tries and when it starts; the safety check of FR-003 is made per vehicle and window against the other vehicles' places at their own speeds and cached, since the traffic is asked for several times per tick. The counts of FR-001 and SC-002 and the QA examples below came from that prototype with its own hash salts; the build's salts move the exact seeds and ticks, not the averages.
- QA examples from the study (prototype hashes, so the build may differ): day 2, seed 3, a vehicle of lane 0 signals at tick 18 240; day 5, seed 2, a vehicle of lane 1 signals at tick 45 840; fog on day 5, seed 3, tick 50 700; night on day 2, seed 3, tick 20 160. With `?day=5` the car starts at the pace and about 8 to 40 changes are under way within 800 m at any time, so the race traffic block shows one within a few hundred ticks.
- Spec 011's density follows the day the pace meets each slot; the change rate follows the clock's race day instead (FR-001), so a player well behind the pace on day 5 still sees day 5's changes. The two may differ for the same stretch of road; that is intended.
- The 8 m gap, the 0.3 m nearness across the road and the 2.5 m/s easing are the study's values (measured safe); the amber is a new palette entry chosen by the plan.
- Risk: high (core determinism, collisions, the overtake count).

## Changes to earlier specs

- Spec 005 FR-001: "Each vehicle MUST keep to the centre of one lane for its whole life, following the road's curves, and never change lane", and "every vehicle in it goes at that speed", hold now for trucks and for cars and vans not on a change; cars and vans change lanes as FR-001 to FR-003 say. Its SC-002 ("at the centre of one lane that never changes") holds on day 1.
- Spec 005 FR-002: the way through is unchanged in meaning; a vehicle in the middle of a move covers both lanes it straddles (FR-003).
- Spec 011 FR-004: "each vehicle stays at the centre of its lane and never changes lane, one steady speed per lane" becomes the rule of FR-003 here; its SC-003's "every vehicle is at the centre of one lane that never changes, at its lane's one speed" holds for vehicles not on a change.

## Notes for the plan

- Two build slices, released together because a change without its signal breaks the issue's fair warning: (1) the core rule, the debug snapshot and the unit tests (SC-001 to SC-004); (2) the drawn place across the road and the signals (SC-005, SC-006) with the design document's update (FR-008). Spec 024's build also changes how the traffic is drawn, so the two builds go one after the other. (The plan builds both in one slice, under the factory's size limit, so the change and its signal ship together.)

## Later

- A sound for the turn signals.
- The player's car signalling.
- Trucks changing lanes.
- Permanent lane changes, and changes across two lanes.
