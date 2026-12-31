# Feature Specification: Arrest scene with no vehicle drawn through the player's car or the police car

**Feature Branch**: `054-arrest-no-overlap`

**Created**: 2026-12-31

**Status**: Draft

**Input**: GitHub issue #240, "Arrest scene: no vehicle is drawn through the player's car or the police car" (approved by the owner on 2026-12-31). Its "What the owner approved", "Details to keep" and "Acceptance" sections are the owner's decisions and are carried here as written, not reopened: no vehicle is drawn over the player's car or over the police car in the arrest scene; (1) a vehicle hit from behind is pushed on: it takes the speed of the player's car while the two touch, and goes on at its own speed once the player's car falls back; (2) the player's car waits for its way to be free: with a vehicle beside it, or one about to pass, it stays in its lane until that vehicle has gone by and only then moves to the shoulder, and when the other shoulder is free sooner it takes that one; (3) a vehicle that hits from behind brakes and goes round on the side away from the shoulder.

**Context** (read on `main` at `a5d5f25`, measured with throwaway scripts that are not part of the repository): the arrest scene (specs 028 and 030) is drawn by the page beside a race that ended on its busting tick; the race state never changes after that tick and the traffic is drawn at the busting tick plus the scene tick, on the rules' own paths. The scene's car rolls on from its speed before the crash (spec 028), so after a crash into a slower vehicle ahead it runs into that vehicle, which keeps its rule path and may then run through the police car; a vehicle that hits the player from behind has, on the busting tick, often just driven through the police car chasing 7 to 9 m behind in the same lane (spec 028 FR-003 lets the chase be drawn over traffic). Spec 030's plan, chosen once at the bust, searches only the car's own shoulder (the side of its centre at the bust) and a stop between scene tick 120 and 240; it knows nothing of the traffic. Measured over 252 arrests (seeds 1 to 160, day 1, the scripts `none`, `brake45`, `brake90` and `brakeRight` of `tests/render/arrest-helpers.ts`), a vehicle is drawn over one of the two cars by more than 0.25 m in 221 (88 %) and by more than 1 m in 158 (63 %): after a crash into a vehicle ahead in 89 of 92, after a side crash in 20 of 48, after a hit from behind in 112 of 112 (106 of them on more than 15 scene ticks, 30 on more than 36 in total, 13 of those in one run); the issue measured 84 % and 64 % on the same 252 with another split of the kinds. Officer busts (day 2, seeds 1 to 80, the same four scripts, 47 arrests): 19 over 0.25 m, 11 over 1 m, nearly all the trap's police car pulling out of the shoulder in front of a truck. On frame 0 the player's car never overlaps a vehicle by more than 0.25 m, but in 42 of the 112 hits from behind the police car already does.

## Clarifications

### Session 2026-12-31

- Q: The issue says "four of the scripts" of `tests/render/arrest-helpers.ts` without naming them. Which four? → A: `none`, `brake45`, `brake90` and `brakeRight`, the set that gives exactly the issue's 252 arrests on seeds 1 to 160 of day 1 (`none`, `brake15` and `brake30` give identical busts, since the 30 ticks without control swallow the brake). The sweep adds the officer busts of day 2, seeds 1 to 80, with the same four scripts (47 arrests) (SC-001). (auto-answered by agent)
- Q: How is the kind of crash told? → A: From the busting crash and its vehicle on the tick before the bust: **side** when the two cars' stretches along the road overlapped then; else **ahead** (the player ran into a vehicle ahead) or **behind** (a vehicle ran into the player from behind) by where that vehicle was; **officer** when the officer was hit with no crash on the busting tick. On the sweep: ahead 92, side 48, behind 112 (the issue's 101, 40 and 111 came from another side threshold; the totals agree) (SC-001, SC-005). (auto-answered by agent)
- Q: How is "overlaps by more than 0.25 m" measured? → A: As the depth of overlap of the two footprints in the road's frame, the smaller of how far they reach into each other along and across the road (0 when apart): the player's car 1.95 × 3.83 m, the police car 2.1 × 4.2 m, each vehicle its footprint in the rules (car 2.1 × 4.2, van 2.25 × 4.6, truck 2.4 × 6.0 m) at its drawn place and offset; an arrest's value is the largest over every scene tick (frame 0 included), every drawn vehicle and both cars (SC-001). (auto-answered by agent)
- Q: "Shows more than 0.25 m for longer than 15 ticks": in a row or in total? → A: In total: the number of scene ticks on which any vehicle overlaps either car by more than 0.25 m, the stricter reading (today 30 of the 112 hits from behind are over 0.25 m on more than 36 ticks in total, 13 of them in one run) (SC-001). (auto-answered by agent)
- Q: The issue says "as `planArrest` does", but `planArrest` today searches only the own shoulder and a stop of 120 to 240 ticks. What search is meant? → A: The same kind of search, made once at the bust and checked by running the scene ahead: extended to both shoulders and to a wait of 0 to 120 ticks of the player's car in its lane, combined with spec 030's search of the stop, as one plan (FR-005). (auto-answered by agent)
- Q: Rule 3 says the vehicle that hits from behind "brakes"; on frame 0 it may already be inside the player's car or the police car. How does it come out? → A: As the issue says: it brakes from its own speed at a vehicle's rate (at most 0.5 m/s less a tick, FR-006) and starts going round at once, from frame 0, on the side away from the player's car's shoulder; it never takes the police car's or the player's car's speed (in 31 of the 42 frame-0 overlaps the police car is at rest, and taking its speed would stop a vehicle at about 24 m/s dead in one tick). SC-001's allowance of 15 and 36 ticks is the budget for that first-frame overlap; the issue's simulation met it by braking (FR-004). (auto-answered by agent; corrected in review round 1)
- Q: Rule 2 names the player's car. Does the police car also wait for its way? → A: Yes. Spec 030's roll past (the police car beside or ahead at the bust) and the officer's bust (the trap's police car pulling out of the shoulder) move the police car across lanes; it waits for its way the same way, and rules 1 and 3 apply to vehicles meeting the police car as to vehicles meeting the player's car. It is the smallest way to meet "no vehicle drawn over the police car" there (FR-002 to FR-005). (auto-answered by agent)
- Q: Are traffic vehicles kept apart from each other too? → A: Only as far as the scene moves them: the two cars are solid to the drawn traffic; vehicles the scene does not move keep their rule paths, which the rules already keep clear of each other, and a vehicle behind one the scene slows in its lane slows too (FR-004). (auto-answered by agent)
- Q: Which plan wins when none is wholly clean? → A: The one that still ends as spec 030 FR-001 sets with the fewest ticks over 0.25 m, then the shortest wait, then the own shoulder, so a scene always plays and always ends with the police car behind (FR-005). (auto-answered by agent)
- Q: Does a braking vehicle show it? → A: Yes, its brake lights show while it brakes, as the player's car's do; that is part of "its lights follow it" (FR-006). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A crash into a vehicle ahead or beside stays clean (Priority: P1)

During a pursuit the player runs into the back of a truck and is busted. The scene starts on the race's last picture: the truck, pushed by the rolling car, picks up the car's speed while the two touch, then pulls away at its own speed as the car slows; the car waits in its lane for a van passing on its right, then crosses to the shoulder; the police car pulls in 7 m behind it. At no moment is the car inside the truck, or the truck inside the police car. After a side crash the same: the car waits for the vehicle beside it to go by, or takes the other shoulder when that one is free sooner.

**Why this priority**: the crash into a vehicle ahead is the usual one (87 % of simulated drivers' crashes) and 89 of 92 such arrests are drawn through a car today, in the one scene every busted player watches.

**Independent Test**: the unit sweep's ahead and side arrests (SC-001), and in real time seeds 143 and 142 (SC-006).

**Acceptance Scenarios**:

1. **Given** `?debug=1&seed=143`, Play and no key, **When** the car runs into the back of a truck and is busted at tick 3820 (by day), **Then** through the whole scene no vehicle is drawn over the player's car or the police car by more than 0.25 m, and the scene ends with the police car stopped 6 to 8 m behind the car on a shoulder.
2. **Given** `?debug=1&seed=142`, Play and no key, **When** the car is busted after a crash from the side at tick 2520 (by day), **Then** the police car is never drawn into a truck, and the car moves to a shoulder only while no vehicle is beside it on its way.
3. **Given** `?debug=1&seed=102` (busted at 9211, at night) or `?debug=1&seed=55` (busted at 999, near the sunrise), Play and no key, **When** the scene plays, **Then** the van or the car the player hit is never drawn over the player's car, its lamps and shadow moving with it.
4. **Given** any of these scenes, **When** the player presses a fresh key or taps, **Then** the result fades in at once as today, every vehicle the scene moved staying where it was until the result covers it.

---

### User Story 2 - A vehicle that hits from behind brakes and goes round (Priority: P1)

The player brakes hard in a pursuit and a car hits them from behind; the race ends. In the scene the car that hit brakes from its own speed with its brake lights on and at once goes round on the side away from the shoulder the player's car heads for (waiting behind, still braking, while a vehicle passes on that side), then eases back into its lane ahead. A vehicle following it in the same lane slows behind it. The police car, which that car may have just driven through, is clear of it within a quarter of a second in nearly every scene.

**Why this priority**: every one of the 112 hits from behind is drawn through a car today, most for more than 15 ticks.

**Independent Test**: the unit sweep's hits from behind (SC-001), and in real time a car hitting from behind (SC-006).

**Acceptance Scenarios**:

1. **Given** a bust where a vehicle hit the player's car from behind, **When** the scene plays, **Then** the two may overlap on frame 0, and any overlap over 0.25 m with either car is gone within 15 ticks in at least 19 arrests of 20 and within 36 ticks in every one.
2. **Given** the vehicle going round, **When** it passes, **Then** it passes on the side away from the player's car's shoulder, never reverses, never slows by more than 0.5 m/s or steps sideways by more than 0.2 m in a tick, and keeps its brake lights on only while braking.

---

### User Story 3 - The officer's bust, the transitions and the online watch (Priority: P2)

The player hits the officer at a speed trap. The trap's police car waits on the shoulder until the trucks in the right lane have gone by, then pulls out behind the player's car and stops 6 to 8 m behind it. Online, the busted player's scene plays the same way on their own page only, and then they watch the race with the real traffic around the followed player.

**Why this priority**: officer busts are rarer (traps start on road day 2), and the online watch only needs the scene to end as today.

**Independent Test**: the sweep's officer busts (SC-001), `?debug=1&day=2&seed=5` in real time and one online race (SC-006).

**Acceptance Scenarios**:

1. **Given** `?debug=1&day=2&seed=5`, Play and no key, **When** the officer is hit at tick 12 999, **Then** the trap's police car is never drawn into a truck, and it stops 6 to 8 m behind the player's car on a shoulder.
2. **Given** an online race, **When** a player is busted, **Then** the other players' pages draw nothing different, and after the scene the busted player watches the followed player's race with its real traffic on its own stretch of road, no moved vehicle carried over.
3. **Given** Reduce effects on, **When** a scene plays, **Then** it is exactly the scene with Reduce effects off.

### Edge Cases

- The car rolls on at the nitro's speed (up to 56 m/s) into a slow truck: the push follows the same rule, the truck taking the car's speed while they touch.
- The police car is ahead of the car at the bust (spec 030's roll past): the car rolls past it, and vehicles met on the way are pushed, waited for or go round as in the three rules.
- The scene is skipped on its first ticks: the vehicles moved so far stay where they are, nothing jumps back to its rule place before the result covers the scene.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (no vehicle through either car; issue): In every arrest scene the player's car and the police car (also the trap's police car after an officer's bust) MUST be kept apart from every drawn vehicle (the traffic and a parked trap car): no vehicle is drawn overlapping either car by more than 0.25 m, as measured in the Clarifications, except on and right after frame 0 of a bust where a vehicle hit the player from behind, within SC-001's limits. Vehicles the scene does not move keep their rule paths.
- **FR-002** (pushed on; owner's rule 1): A vehicle ahead of either car in its path that the car would run into MUST be carried on just ahead of it, touching: it takes that car's speed while the two touch and goes on at its own speed once the car falls back below it. From then on it is drawn ahead of its rule place by the distance it was pushed, at its rule offset, to the scene's end; a vehicle it would reach in turn is pushed on the same way. A parked trap car on a shoulder is pushed on the same way: it takes the car's speed while they touch, then slows by no more than 0.5 m/s a tick to a stop and stays where it stopped, to the scene's end. The player's car is pushed too when a vehicle hit it from behind on the busting tick: the scene starts at the higher of its speeds before and after that crash (`max(speedBefore, speedAfter)`), so it rolls away from the vehicle that hit it at the speed the crash gave it, as in every crash of the race.
- **FR-003** (the player's car waits for its way; owner's rule 2): With a vehicle beside it on its way to the shoulder, or one about to pass there, the player's car MUST stay in its lane, still rolling and slowing, until that vehicle has gone by, and only then move to the shoulder (centre 6.5 m from the centre line); when the other shoulder is free sooner, it MUST take that one. It moves across only while it rolls, so a wait delays its stop, never beyond scene tick 240. The police car waits for its way the same way whenever it moves across lanes (spec 030's roll past and the officer's bust).
- **FR-004** (a vehicle that hits from behind brakes and goes round; owner's rule 3): A vehicle that would run into either car from behind MUST brake from its own speed (FR-006's 0.5 m/s a tick at most) and at once go round on the side away from the player's car's shoulder, pass, and ease back to its rule offset once wholly ahead of both cars, keeping to the scene's end the distance it lost; it never takes either car's speed. One that already touches a car on frame 0 does the same from frame 0, within SC-001's limits. When the way round is taken (a vehicle beside it or about to pass on that side, or a parked trap car there), it MUST keep braking behind and go round once that side is free, as the player's car waits for its way (FR-003), never drawn over either car beyond SC-001's limits meanwhile. A vehicle behind it in the same lane MUST slow behind it the same way.
- **FR-005** (one plan, chosen at the bust; issue, spec 030): The scene MUST follow one plan chosen on the busting tick from the race state then and the traffic of the next 300 ticks (known in advance, a function of the seed and the tick): the shoulder (own or other) and the wait (0 to 120 ticks) of the player's car, combined with spec 030's plan (spec 028's scene when the police car is wholly behind, else the roll past with the earliest stop), each candidate run ahead with the reactions of FR-002 to FR-004. Candidates go by wait, then shoulder (own first); the first with no overlap over 0.25 m after frame 0 that ends as spec 030 FR-001 sets wins, else the one that ends so with the fewest ticks over 0.25 m. Every scene MUST end with both cars stopped, the police car 6 to 8 m behind the player's car on the chosen shoulder, its offset within 0.3 m of the car's, the player's car stopped by scene tick 240 and the scene at most 300 ticks long, the marks (caption, siren, drive sounds, result) following the stop as spec 030 FR-004 sets.
- **FR-006** (everything moves as a vehicle does; issue): Every vehicle the scene moves MUST move continuously: no jump, no reverse, at most 1.0 m along and 0.2 m across the road per tick, its speed changing by at most 0.5 m/s per tick except at FR-002's push (a vehicle braking under FR-004 has no exemption), and it MUST NOT be drawn into another vehicle by more than 0.25 m; its wheels roll and its lean, lamps (brake lights on while it brakes) and soft shadow follow its drawn place. Both cars keep spec 030 FR-002's per-tick limits.
- **FR-007** (drawing only, transitions; issue, constitution III): Only the drawing changes: the camera follows the drawn car as spec 028 FR-005 sets, the horizon on screen; no rule of the game changes and the race state stays the busting tick's, the rules' traffic is not touched, nothing of the scene is sent, and the other players of a room see nothing different; the result, the best result and the achievements stay those of the busting tick. The scene's first frame MUST be the race's last frame, every vehicle at its rule place. A moved vehicle MUST stay where the scene put it until the result covers the scene, also when the scene is skipped (a fresh key or a tap, unchanged). Online, after the scene the busted player starts watching with the followed player's real traffic on that player's stretch of road. "Busted!" / "Preso!", its place and the texts of #211 stay unchanged; no new string, no new achievement; with Reduce effects the scene is the same.
- **FR-008** (debug view and documents; constitution III and IV): With `?debug=1` the snapshot's `police.scene` MUST also report the plan (the wait and the shoulder chosen) and the vehicles the scene moved (each id with its distance ahead of or behind its rule place, its offset from its rule offset, and whether it was pushed or goes round), and each drawn vehicle its drawn place, offset and brake lamps, so Web QA can read every overlap; the build's contract names the fields. The build's PR MUST update `docs/game-design.md` section 8's "Police pursuit" row (line 381) to say that no vehicle is drawn through either car in the arrest scene, update the agent guide (`CLAUDE.md`'s arrest scene passage and the pursuit polish addresses), and give quick addresses for each case (ahead, side, hit from behind, officer's bust).

### Key Entities

- **Arrest plan**: chosen once at the bust; the player's car's shoulder (own or other) and wait (0 to 120 ticks), spec 030's stop (120 to 240) and speed bump, the scene's length (stop + 60, at most 300 ticks).
- **Moved vehicle**: a drawn traffic vehicle or trap car the scene pushed on or made brake and go round; its distance from its rule place along the road, its offset from its rule offset, its drawn speed and whether it brakes; it lives in the scene's state on the busted player's page only and is dropped with the scene.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001 to FR-005; unit tests over at least 200 arrests): on the 252 arrests of seeds 1 to 160, day 1, with the scripts `none`, `brake45`, `brake90` and `brakeRight` of `tests/render/arrest-helpers.ts`, plus the officer busts of day 2, seeds 1 to 80, with the same scripts (47 on `a5d5f25`), the pursuer stepped as the page steps it: after a crash into a vehicle ahead or beside, no vehicle overlaps either car by more than 0.25 m at any scene tick; after a hit from behind, at most 1 arrest in 20 (5 of the sweep's 112) shows more than 0.25 m on more than 15 scene ticks and none on more than 36; after an officer's bust, none over 0.25 m after frame 0. Ticks are counted in total, as the Clarifications define it. Today: 89 of 92, 20 of 48, 112 of 112 (106 on more than 15 ticks, 30 on more than 36; the longest run is over 36 in 13) and 19 of 47.
- **SC-002** (FR-005, FR-006; the same sweep and spec 030's own sweep of 934 busts): spec 030's checks pass on every scene: both cars stopped at the end, the police car 6 to 8 m behind on the chosen shoulder with its offset within 0.3 m of the car's, the car's |offset| 6.5 m there, stop ≤ 240 and length ≤ 300, both cars within spec 030 FR-002's per-tick limits and never overlapping each other; every moved vehicle within FR-006's limits; a scene whose plan keeps the own shoulder with no wait and whose police car is wholly behind at the bust, with spec 028's scene ending as spec 030 FR-001 sets, is spec 028's tick for tick (from FR-002's start speed when a vehicle hit the player's car from behind on the busting tick), with the stop and length specs 030 and 033 set for its bust speed (stop 120 and length 180 up to 40 m/s; above it, on the nitro, the stop at which the car's speed falls by at most 1/3 m/s a tick, rounded up, and the length that stop + 60).
- **SC-003** (FR-007; unit tests): the race state at every scene tick equals the busting tick's and the rules' traffic between any two places is unchanged; on frame 0 every vehicle is at its rule place; after a skip at scene tick 30 and at the stop, every moved vehicle keeps its place on every later frame, and the result and best equal those of a scene played to its end.
- **SC-004** (FR-005; measured by the build on the factory machine): the plan is chosen on the busting tick in at most 16 ms (one frame at 60 frames a second) for every arrest of the sweep, the day-1 busts and the day-2 officer busts, each timed warmed as the best of 7 runs, and the build's PR reports the largest time of each group; today's plan takes at most 0.43 ms on the day-1 busts and 4.25 ms on the officer busts (seeds 75 and 47), measured the same way. Nothing kept by the scene grows after its last tick.
- **SC-005** (issue; the build's PR): the PR reports the measure of SC-001 before and after by kind of crash (ahead, side, hit from behind, officer's bust): arrests, the share over 0.25 m and over 1 m, the ticks over 0.25 m (longest), the median wait, the share on the other shoulder and the longest scene; the before may be the Context's numbers measured on `a5d5f25`.
- **SC-006** (issue; Web QA on the production build, in real time and not only with `step()`): a truck hit from behind (`?debug=1&seed=143`, bust 3820), a crash from the side (`?debug=1&seed=142`, bust 2520), a car that hits the player from behind (an address from the sweep, given by the build's PR) and an officer's bust (`?debug=1&day=2&seed=5`, bust 12 999), each at 1280 × 720 with the keyboard and at 390 × 664 and 360 × 640 by touch, by day and at night (seed 102, bust 9211, is at night): no vehicle seen through either car, every moved vehicle moving as a vehicle, the scene ending with the police car behind, the skip working, no console error; and one online race (`pnpm preview:online`, port 8788) where the busted player goes on to watch with the real traffic.

## Assumptions

- The four scripts are `none`, `brake45`, `brake90` and `brakeRight` (252 arrests on seeds 1 to 160, day 1); the officer busts come from day 2, seeds 1 to 80, with the same four (47 arrests).
- The kind of crash and the depth of overlap are measured as the Clarifications say; "longer than 15 ticks" counts every scene tick over 0.25 m, not only the longest run.
- The issue's "as `planArrest` does" means the same kind of search made once at the bust, extended to both shoulders and a wait of 0 to 120 ticks of the player's car, and combined with spec 030's roll past as one plan; today `planArrest` searches only the own shoulder and a stop of 120 to 240 ticks.
- The vehicle that hits from behind brakes from its own speed at a vehicle's rate and goes round at once, also when it is inside a car on frame 0, as the issue's rule 3 says; it never takes either car's speed, and SC-001's 15 and 36 ticks are the budget for that first-frame overlap. With its way round taken it keeps braking behind until that side is free.
- The police car also waits for its way in spec 030's roll past and in the officer's bust, and rules 1 and 3 apply to vehicles meeting it.
- The two cars are solid to the drawn traffic; vehicles the scene does not move keep their rule paths; a vehicle behind one the scene slows in its lane slows too.
- When no plan is wholly clean, the one that still ends behind with the fewest ticks over 0.25 m wins (then the shortest wait, then the own shoulder).
- A braking vehicle shows its brake lights (part of "its lights follow it").
- The player's car crosses only while it rolls, so a wait delays its stop; the stop stays at most scene tick 240 and the scene at most 300 ticks.
- The unit sweep measures the scene without the narrow screen's easing of the police car toward the centre (spec 026 FR-003), as spec 030's sweep does; on the narrow screens Web QA checks the scene as drawn.

### Replaces or amends

This spec replaces or amends these lines of merged specs; those files are not edited.

- Spec 028 Notes (`specs/028-police-pursuit-polish/spec.md:127`), "During the start and the scene the drawn pursuer and the car crossing to the shoulder MAY be drawn over a traffic vehicle": taken back for the scene (FR-001); the start keeps it, and FR-003's chase over traffic is unchanged.
- Spec 028 FR-005 (line 85), "while moving to the nearest shoulder (centre 6.5 m from the centre line on the side of its centre at the bust)": amended, the car may wait in its lane and may take the other shoulder (FR-003, FR-005). "The traffic, the sky and the weather are drawn at the busting tick plus the scene tick": amended, except the vehicles the scene moves, which keep their moved places to the scene's end (FR-002, FR-004, FR-007).
- Spec 030 Clarification (`specs/030-arrest-stops-behind/spec.md:19`), "does the car go to the other shoulder? → A: No": replaced, the car takes the other shoulder when it is free sooner (FR-003).
- Spec 030 FR-001 (line 50), "the car on its shoulder as spec 028 FR-005 sets (… on the side of its centre at the bust)": amended to the shoulder the plan picks, either side; 6 to 8 m, the 0.3 m offset and the 6.5 m centre unchanged.
- Spec 030 FR-002 (line 51), "toward its shoulder (the one spec 028 picks, never the other) only where its footprint stays out of the police car's": amended to the shoulder the plan picks, and only where it also stays out of the drawn traffic (and the police car waits for its way, FR-003); the stop by 240 stays.
- Spec 030 FR-003 (line 52) and SC-002 (line 76), "the scene MUST be today's tick for tick": amended to hold only when the plan keeps the own shoulder with no wait (a pushed or braking vehicle does not change either car's path).
- Spec 030 Later (line 106), "The traffic giving way to the car rolling on and to the shoulder": built here.

## Later

- Turn signals on a vehicle going round the cars.
- A scene that pulls the police car ahead to block the car instead of behind it (spec 030's Later, unchanged).
