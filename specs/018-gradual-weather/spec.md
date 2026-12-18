# Feature Specification: Snow and fog come and go gradually

**Feature Branch**: `dudusotero/spec-82-gradual-weather`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #82, "Snow and fog come and go gradually". The owner played v0.13.0 and finds the weather's arrival too sudden: "it has to be a smoother transition". Snow builds up and melts over about 10 s (a few flakes first, then the road, the ground, the scenery and the mountains whiten little by little, farther places a little ahead of nearer ones, with no hard line), fog thickens and lifts over about 8 s, the car's handling changes together with the snow that is seen and never in one step, and the tyres' snow sound fades with it. One snow and one fog stretch a day from the seed, the same weather for every player of a room, the full-fog viewing distances, the readable markings, edges and barriers, the traffic, target and crash rules and the frame budget stay as they are.

**Context** (read in the code of 2026-12-18, for the plan): the rules know only whether a tick is in a snow stretch, so the steering halves and the release starts to slide in one tick; the white comes as a front with an edge 2 m wide in the 3 s before the stretch; the fog rises and falls within the first and the last 3 s of its stretch, its distances sweeping in from 60 m; exactly one tyre sound plays at a time. The barriers keep their grey and the ground goes from dark grass to white, so halfway through the ramp, a moment nobody could see until now, is where the barriers' readability needs care.

## Clarifications

### Session 2026-12-18

Decided by the Spec Analyst with the task, checked against the design, the merged specs and the code:

- Q: What ties the handling, the picture and the sound together? → A: One number in the rules, the snow's cover at the car (0 to 1), a pure function of the seed and the race tick (FR-001).
- Q: Do the stretches of a seed move? → A: No, their starts and lengths stay exactly those of spec 009; the ramps are placed around them (FR-001, FR-004).
- Q: Where do the snow's 10 s lie? → A: Centred on the stretch's start and on its end, so the cover is at least half for exactly the stretch, 15 to 25 s in full daylight as the design says, and full for its length minus 10 s: at least 5 s, at most 15 s (FR-001).
- Q: How does the release change evenly from "at once" to 16° per second? → A: The turn rate is 16° per second divided by the cover, so the time a release takes grows evenly with the cover from nothing to today's (FR-002).
- Q: What does Reduce effects change? → A: Only the number of flakes, as today (FR-006).

Answered while clarifying the spec:

- Q: Where do the fog's 8 s lie? → A: It thickens over the 8 s that end at the stretch's start and lifts over the stretch's last 8 s, so the fog is full from the stretch's first tick, lasts full for the length minus 8 s (7 to 17 s), always at night, and is gone at the stretch's end, which can be the sunrise that ends the race. It may begin to gather in the last 8 s of dusk. Thickening inside the stretch would leave no full fog in a 15 s stretch (FR-004). (auto-answered by agent)
- Q: Is the ramp even or eased? → A: Even. It has the smallest largest change per second, the first moments of an eased curve would hide the snow coming, and an even cover makes the steering and the release time change evenly too (FR-001). (auto-answered by agent)
- Q: How far ahead of the near places are the far ones? → A: A place shows the cover the car would have on reaching it at top speed: 1.5 s ahead at 60 m, 3 s at 120 m. With a longer lead, a place seen whitening would lose white again as the car drives up to it at top speed (FR-003). (auto-answered by agent)
- Q: How does the fog close in without a wall sweeping up the road? → A: The clear and the hidden distances stay 15 and 25 m all the time, and everything beyond the clear distance is veiled in proportion to the amount. Distances that sweep in, as today, would hide a place 30 m ahead within the last 2 s of the 8, which is not an even progression (FR-004). (auto-answered by agent)
- Q: When do the snow tracks replace the dust? → A: The tracks darken with the cover at their place, from nothing; new dust stops rising at cover 0.5, where the ground is half white (FR-003). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The snow builds up and melts away (Priority: P1)

By day the player sees a few flakes, then more. The mountains and the road ahead start to pale, then the road under the car, until everything is white. Later the flakes thin out and the white melts away just as slowly. Nothing sweeps over the road.

**Why this priority**: it is the owner's complaint, and snow is the weather every race meets first.

**Independent test**: step a seeded race once per second through the snow's arrival and departure and compare the pictures and the reported cover.

**Acceptance Scenarios**:

1. **Given** clear weather before a snow stretch, **When** the snow comes, **Then** flakes fall first, the mountains and the far road pale next, and the road at the car whitens evenly over 10 s.
2. **Given** any moment of the arrival or the departure, **When** the player looks along the road, **Then** the white changes smoothly with the distance, with no line across the road.
3. **Given** full snow, **When** the stretch comes to its end, **Then** the flakes thin out and the white melts over 10 s, the far places a little before the near ones.
4. **Given** any amount of snow, **When** the player looks at the road, **Then** the lane markings, the road's edges and the barriers are readable.

---

### User Story 2 - The car answers the snow that is seen (Priority: P1)

As the road whitens the steering gets slower and the car slides a little more after each release; as it clears, the grip comes back. The player never feels a switch. The tyres' snow sound rises and falls with it.

**Why this priority**: a jump in the handling in the middle of a curve is the part of the sudden change that costs the player a crash.

**Independent test**: with the same seed, steer and release at several moments of the arrival and compare the turn and the slide with the reported cover.

**Acceptance Scenarios**:

1. **Given** the road is half white, **When** the player steers, **Then** the car turns at three quarters of the dry rate, between the dry road's and the full snow's.
2. **Given** a steering key held through the whole arrival, **When** the cover grows, **Then** the steering changes a little on every tick and never in one step.
3. **Given** the player releases the steering, **When** the road is less white, **Then** the slide is shorter, and on a clear road there is none.
4. **Given** the sharpest curve at top speed, **When** it is met at any amount of snow, **Then** steering alone follows it.

---

### User Story 3 - The fog closes in and lifts (Priority: P1)

Around nightfall or at night a haze gathers. The horizon, the stars and the far road fade a little more each second until only the road just ahead is left. Later it all comes back the same way.

**Why this priority**: the issue asks the same of the fog as of the snow.

**Independent test**: step a seeded race once per second through the fog's arrival and departure and compare the reported amount and the pictures.

**Acceptance Scenarios**:

1. **Given** a fog stretch is near, **When** the fog comes, **Then** the horizon and everything far from the car fade evenly over 8 s into full fog.
2. **Given** full fog, **When** the player looks ahead, **Then** the view is as short as it was before this change.
3. **Given** the fog's stretch ends at the sunrise, **When** the day turns, **Then** the fog is gone and the sunrise is clear.

---

### User Story 4 - The same weather for everyone (Priority: P2)

Two players of a room, on a desktop and on a phone, with Reduce effects on or off, meet the same snow and the same fog at the same moments, with the same grip.

**Why this priority**: the cover is now a rule, so it must be as fair and as repeatable as the rest of the race.

**Independent test**: run two races with the same seed and commands, one with Reduce effects, and compare their states.

**Acceptance Scenarios**:

1. **Given** the same seed and the same commands, **When** two races are run, **Then** they are the same race tick for tick, through the snow and the fog.
2. **Given** Reduce effects is on, **When** the snow comes, **Then** only the number of flakes is smaller.

### Edge Cases

- Snow drawn at the very start or end of full daylight (18 s or 90 s): the cover begins to grow in the last 5 s of the sunrise (from 13 s, the first flakes from 10 s) or melts in the first 5 s of the dusk (until 95 s). Full snow always lies within full daylight.
- Fog drawn at the very start of the night (117 s): it gathers from 109 s, at the end of the dusk, and is full from 117 s.
- The shortest stretch, 15 s: 5 s of full snow, 7 s of full fog.
- A release still turning the car when the snow melts: the turn gets quicker as the cover falls and is done before the road is clear; no slide is left over on a dry road.
- Snow and fog on the same day: at least 14 s lie between the last snow (95 s at the latest) and the first fog (109 s at the earliest), so they never overlap, and no ramp crosses a change of day.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the snow's cover; design FR-044, FR-045, constitution III): The rules MUST hold one number, the snow's cover at the car, from 0 (clear) to 1 (full snow), a pure function of the seed and the race tick, never of the player's input, the screen or the debug day offset. Around each day's snow stretch of spec 009, whose start and length stay exactly as they are for every seed, the cover MUST rise evenly from 0, 5 s before the stretch's start, through 0.5 at its start, to 1, 5 s after its start, stay 1, and fall evenly from 1, 5 s before its end, through 0.5 at its end, to 0, 5 s after its end. It therefore changes by 0.1 per second and by at most 1/600 (0.0017) per tick, and is full for the stretch's length minus 10 s: 5 s at the shortest, 15 s at the longest. "The weather in force" keeps its meaning, the stretch the race tick lies in (so snow is in force exactly while the cover is 0.5 or more, give or take one tick), and is now only a name for the debug view: the handling, the picture and the sound MUST follow the cover and the fog's amount instead.
- **FR-002** (the handling follows the cover; design FR-045, specs 002 and 009): On every tick the steering MUST turn the car at (1 − 0.5 × cover) times spec 002's rate: 1 on a clear road, 0.75 at cover 0.5, 0.5 in full snow. When the steering is released the car MUST turn to the road's direction at the point of release at 16° per second divided by the cover of each tick, and at once at cover 0. A release from the 8° steering limit thus takes 0.5 s × the cover (30 ticks in full snow, 15 at cover 0.5, the tick of the release at cover 1/30 or less), so there is no step where the snow begins, where it is full or where it ends: from one tick to the next the steering share changes by at most 0.00084 and the length of such a release by at most one tick. In full snow both are exactly spec 009's. Full steering at top speed turns at 15° per second or more at every cover, above the 11.5° per second of the sharpest curve (radius 200 m, spec 011). Nothing else of the car changes with the snow, and the keyboard and the joystick meet the same handling.
- **FR-003** (the snow as seen; design FR-045, FR-013, User Story 6 scenario 4): The road, its shoulders, the ground and the scenery MUST whiten in proportion to a cover: at the car and behind it, the cover of FR-001 at the moment drawn; ahead of the car, the cover the car will have after driving there at top speed, that is d ÷ 40 seconds later for a place d metres ahead, up to 120 m and 3 s (beyond 120 m as at 120 m). So the far places whiten and clear a little before the near ones, two places 10 m apart never differ by more than 0.025, the car and a place 60 m ahead by 0.15 and one 120 m ahead by 0.3, and no front or line exists. The distant mountains and the snowflakes MUST follow the cover the car will have 3 s later, as at 120 m: the flakes begin 3 s before the cover at the car leaves 0, their number grows evenly to all of them, and they thin out evenly and stop 3 s before the road at the car is clear. At every cover, also halfway, the lane markings, the road's edges and the barriers MUST stay readable. The tyre tracks of spec 010 MUST be as dark as today's times the cover at their place, and new dust rises behind the car, where spec 010 has it, only while the cover at the car is below 0.5.
- **FR-004** (the fog as seen; design FR-046, User Story 6 scenario 6, SC-004): The fog's amount MUST rise evenly from 0 to 1 over the 8 s that end at the start of the day's fog stretch, stay 1 until 8 s before the stretch's end, and fall evenly to 0 at its end: 0.125 per second and at most 1/480 (0.0021) per tick, full for the stretch's length minus 8 s, 7 s at the shortest and 17 s at the longest, always at night, and gone by the sunrise. What is within 15 m of the car MUST stay clear, what is 25 m or more away MUST be veiled in the fog's colour by exactly the amount, and in between the veil grows evenly with the distance, so the veil at a given distance changes by at most 0.125 in a second and two places 1 m apart never differ by more than 0.1, which is full fog's own value. The sky, the sun or the moon, the stars and the mountains fade by the amount. Full fog is exactly spec 009's, and the fog still wins over the headlight beam.
- **FR-005** (the tyres' sound follows the cover; spec 012): While the car moves, the snow sound MUST play at its full-snow level for that speed times the cover, and the sound the tyres would make on a clear road, chosen as in spec 012 (the shoulder, else the asphalt under a hard brake, else none), at its own level times (1 − the cover). So up to two tyre sounds play at once while the cover is between 0 and 1, the snow's and one other, and at cover 0 and 1 exactly what spec 012 plays. No level may jump because the snow begins or ends.
- **FR-006** (what stays; design FR-012, FR-047, FR-057, FR-081, constitution III and VII): The road, the traffic, the stretches of every seed, the target, the overtake count, the crash, the shoulder, the barrier and the day clock MUST NOT change, and the weather MUST be the same for every player of a room at the same race tick. With Reduce effects on, at most 200 flakes are drawn instead of at most 400 and everything else of the snow and the fog, the cover and the handling included, MUST be the same. The title screen has no weather. No option and no text is added.
- **FR-007** (the debug view; constitution III): With `?debug=1` the snapshot MUST also report, from the rules at the race's tick, `race.weather.cover`, with `race.weather.handling.steerShare` now 1 − 0.5 × cover, `release` `at-once` at cover 0 and `turn` above it, and `turnDegPerSecond` 16 ÷ cover (null at cover 0). From the last frame drawn it MUST report `snow.coverAtCar` and `snow.coverAhead` (the cover drawn at 10, 20 and so on to 120 m ahead), with `snow.whiteAtCar` true from cover 0.5, `snow.flakes` the number drawn, `snow.mountains` the cover they follow, and `snow.front` gone; and `fog.hiddenAhead` (the veil at the same twelve distances) beside the fog's `amount`, `clear` and `hidden` (15 and 25 whenever the amount is above 0) and `horizonHidden`. The tyres' block of `audio.race` MUST report the level of each of the two sounds of FR-005, `tyres.snow.level` and `tyres.dry` (`kind`, asphalt, shoulder or none, and `level`), its own `kind` and `level` being those of the louder one, the snow's when equal. Every other field keeps its name and meaning. No URL flag is added.
- **FR-008** (frame budget; constitution VII, spec 009 FR-008): Nothing MUST be created or compiled when the weather comes: from 1 s before the day's first flake to 1 s after the fog is gone, the renderer's geometry, texture and shader program counts never rise above those at the start, the scene holds at most 3 lights, and the flakes are one object of at most 400.

### Key Entities

- **Snow cover** (rules): a number from 0 to 1 at a race tick, derived from the seed, the day and the tick; nothing about it is stored in the race's state.
- **Fog amount** (picture only): a number from 0 to 1 at a drawn moment, derived the same way; no rule reads it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002, FR-004, FR-006; unit tests of the rules and the ramps): Over 1000 seeds and the first 20 days of each, the stretches are those of spec 009 unchanged; on every day the cover is 0, 0.5 and 1 at 5 s before, at and 5 s after the snow's start, and 1, 0.5 and 0 around its end, the cover changes by at most 1/600 and the fog's amount by at most 1/480 from any tick to the next (± 0.000001), full snow lasts at least 300 ticks and lies within 18 s to 90 s, full fog lasts at least 420 ticks and lies within 117 s to 180 s, the amount is 0 at the sunrise, and the cover and the amount are never both above 0.
- **SC-002** (FR-002, FR-006; unit tests of the car): At top speed on a straight from an angle of 0, the steering share at cover 0, 0.25, 0.5 and 1 is 1, 0.875, 0.75 and 0.5; released at 8°, the car points along the road after 1, 8, 15 and 30 ticks (± 1) at those covers held fixed; released at 8° 10 ticks before the stretch's end it does so within 17 ticks; at cover 0 and 1 every tick gives the same car as before this feature on a dry road and in the snow; full steering at top speed turns at 15° per second or more at every cover. The same seed and commands give the same race state at every tick of a whole day in two runs, and seed 3 with no key held still has its first crash at tick 921.
- **SC-003** (FR-002, FR-003, FR-007; Web QA at 1280 × 720 with the keyboard): With `?race=1&debug=1&seed=<n>`, paused and stepped 60 ticks at a time while steering to stay on the road, from 9 s before the snow's start to 6 s after it and from 9 s before its end to 6 s after it: `race.weather.cover` and `snow.coverAtCar` are equal (± 0.002) in every sample; each changes by 0.1 ± 0.002 per sample inside the ramps and by 0 outside them; no value of `snow.coverAhead` falls during the arrival or rises during the departure; it never differs by more than 0.026 between neighbouring distances or between the car and 10 m, and no value changes by more than 0.102 between samples; flakes are drawn while `coverAtCar` is still 0 at the arrival and their number never falls until full; `steerShare` is 1 − 0.5 × cover (± 0.001) in every sample. On straights at top speed from an angle of 0, the same 10 ticks of a steering key give, starting at a cover from 0.45 to 0.55, 0.70 to 0.80 times the angle they give on the clear road, and in full snow 0.48 to 0.52 times.
- **SC-004** (FR-004, FR-006, FR-007; Web QA at 1280 × 720): In the same way from 9 s before the fog's start to 1 s after it and from 9 s before its end to its end: the amount and `horizonHidden` change by 0.125 ± 0.003 per sample inside the ramps; no value of `fog.hiddenAhead` ever changes by more than 0.128 between samples; at amount 1 the clear and the hidden distances are 15 and 25 m and everything from 30 m on is hidden at 1. With Reduce effects on and off, at the same ticks halfway through the snow's arrival and the fog's, stepped with the same keys, the race state, the cover, the amount and the values ahead are the same, and the flakes are at most half as many with it on.
- **SC-005** (FR-003, FR-004, the owner's look): Screenshots every second through the same four passages at 1280 × 720, 390 × 844 and 844 × 390 (by touch at the two phone sizes) are attached, one sheet per passage and size. In each passage the pictures progress evenly with no line across the road and none that jumps from the one before, and in every one of the snow's the lane markings, the road's edges and the barriers can be read.
- **SC-006** (FR-003, FR-005, FR-008; Web QA with sound, through Start and Play): With the car on the road and no brake at a steady top speed, `tyres.snow.level` at cover 0.2, 0.5 and 0.8 is that share (± 0.01) of its value in full snow, and 0 before and after the snow. On the shoulder at cover 0.5, the snow's and the shoulder's levels are both above 0, each half (± 0.02) of the level it has alone at that speed; dust is drawn there at cover 0.3 and none at cover 0.7. From 1 s before the first flake to 1 s after the fog, the counts of FR-008 hold and the console shows no errors.

## Assumptions

- The design keeps its decisions: the stretch is still 15 to 25 s long, the snow's in full daylight and the fog's at night, at random moments. What is new is that the snow's first and last seconds (cover below 0.5) may lie up to 5 s outside full daylight, and the fog may gather in the last 8 s of the dusk. Moving the stretches inward instead would change the weather of every seed.
- This spec replaces, in the merged specs: spec 009's handling on every tick of a stretch and the turn that outlives it (FR-002), the fronts and the 3 s arrival and departure of the snow (FR-003), the timing of the fog and its moving distances (FR-004), the mention of the fronts in FR-006, the handling and the front as reported in FR-007, the moment FR-008 counts from, and the parts of its success criteria that check those; spec 010's FR-003 where it says "where the snow's white is drawn" (tracks by cover, dust below 0.5) with SC-003's matching line; spec 012's FR-003 where exactly one tyre sound plays, and FR-008 and SC-001 for the tyres' kind and level. Everything else in them stands.
- The build's pull request updates `docs/game-design.md` where it describes the arrival of the weather: User Story 6 scenarios 4 to 6, FR-045, FR-046 and the snow and fog rows of section 8.
- The 10 s, 8 s and 3 s are starting numbers; the owner tunes them by playing.
- Between amounts 0 and 1 the fog is a thickening haze of fixed shape around the car; full fog, the part the design fixes, is unchanged.

## Later

- Snow or fog of different strengths, or more than one stretch a day.
- Wind sound or a cue that announces the weather.
- Snow that stays longer on the ground beside the road than on the asphalt.
