# Research: Cars and vans signal and change lanes

All measurements below were taken with the build's own code on 2026-12-21 (Vitest, Node 26), not with the study's prototype.

## R1. Concurrent changes: the two-stage check

**Decision**: FR-003 is checked at every tick of a visit, in two stages, both against the vehicles that may come within 30 m of the visiting vehicle along the road:

1. **First check**: the candidate's visit against every other vehicle at its own place (its lane's centre, its lane's speed). Fails on any vehicle whose footprint comes within 0.3 m of the candidate's footprint across the road and within 8 m along it, bumper to bumper, or on a group (spec 005 FR-002's chaining) whose footprints enter all three lanes.
2. **Second check**: the candidates of the same window that passed the first check are the "moving" ones. The candidate's visit is checked again with each moving neighbour present at both its own place and its visit's place, so the gap holds against its visit, and the group check runs on a set of footprints that contains every footprint the final traffic can have. A candidate that passes both makes its visit.

Every visit lies inside one window, so visits of different windows never meet. A decision needs only first checks of its neighbours, never their second checks, so the work is bounded and no chain of decisions arises.

**Why it is safe**: a vehicle that makes its visit was checked against every other vehicle's final footprint: one that made no visit stands at its own place (first check), one that made its visit had passed the first check (second check). A group in the final traffic containing a visiting vehicle is a subset of the group the second check saw; a group with no visiting vehicle is a subset of a group of the traffic without changes, which never enters three lanes (spec 005).

**Measured** (seeds 1 to 20, days 1 to 6, every 6 ticks, every vehicle within 400 m of the top-speed point): 0 overlaps, 0 vehicles within 0.3 m across and 8 m along of a changing one, 0 groups entering three lanes, the smallest gap 8.02 m. Changes per seed on days 1 to 6: 0, 10.30, 20.35, 28.40, 37.30, 36.65.

**Alternatives**: checking only unchanged places (overlaps, the Code Reviewer's measurement on PR #117); checking against every candidate's visit whether it passed or not (no growth from day 3, fails SC-002); the study's move classes per window (safe, but a second rule to keep in sync with the check, and fewer changes per window).

## R2. The visit's timeline

**Decision** (ticks from the visit's start, 60 a second): easing 0 to 420, signal 420 to 510, move 510 to 570, ride 570 to 780, signal back 780 to 870, move back 870 to 930, easing back 930 to 1 350. The pace goes to the new lane's linearly over 120 ticks from the move's start and back over 120 ticks from the move back's. Over a visit the pace drift is `6 s × Δ` (Δ the lanes' difference, 3 to 4 m/s), so each easing moves the vehicle half of it the other way: an extra speed of `−Δ / 2` (at most 2 m/s) with 1 s ramps over 7 s. The vehicle is never more than `3 × Δ` ≤ 12 m from its own place, and it ends the visit exactly there. The move across is a smooth step (3u² − 2u³). Signal: 1.5 blinks a second, lit the first 20 of every 40 ticks from its first tick, on the side of the lane it moves to, through its move.

**Why**: FR-002's bounds (easing ≤ 2.5 m/s and ≤ 8 s, signal 90 ticks, move 60 ticks, gradual pace, about 5 s from the new centre to the move back); the speed changes at most 0.067 m/s a tick (SC-003's 0.1); the fastest lane is at most 30 m/s, so a vehicle never reaches the player's 40 m/s. The visit's shift and place across are worked out once per whole tick into two tables, so the per-tick checks cost little; fractional ticks (the drawn pose) use the same formula.

**Alternatives**: all the drift corrected after the visit (a 24 m easing, beyond 2.5 m/s in 8 s); no easing and a permanent change (the owner's decision rules it out).

## R3. How often

**Decision**: windows of 1 800 ticks, six to a race day, so a day's first window starts on its sunrise. Each car or van (never a truck, never the middle lane's start vehicle) tries a visit in a window when a hash of seed, family, slot and window is below `0.85 × growth(day)`, where `growth` is spec 011's (0 on day 1, 0.25 on day 2, 0.5, 0.75 and 1 from day 5) and `day` is the window's race day. The visit starts 1 to 449 ticks into the window, so day 2's first starts after its sunrise tick and day 1 stays unchanged at tick 10 800. A middle-lane vehicle visits the left or the right lane by another hash.

**Measured** (SC-002, changes whose move starts within 400 m ahead of or behind the top-speed point, per seed): seeds 1 to 100: 0, 10.27, 21.12, 29.25, 37.26, 36.30 on days 1 to 6 (day 6 is 2.6 % under day 5); seeds 1 to 20: 0, 10.30, 20.35, 28.40, 37.30, 36.65. Shares 0.4 and 0.8 with 36 s windows gave too few changes on day 5 (14.9, 28.4).

## R4. Bounded work and the memo

**Decision**: a decision reads the slots within 400 m of the visit's start in each of the four slot families, keeps those whose own places come within 30 + 24 m of it during the visit, and loops over the visit's 1 350 ticks. Each first check, second check, neighbour list and slot is memoized per plan (keyed by seed, lane speeds and phases) in maps cleared past 40 000 entries; at most 8 plans are kept. The memo holds only pure results, so the traffic is the same whatever was asked before (SC-001's order test). The slot search of `trafficBetween` widens by the largest drift (12 m).

**Measured**: the SC-002 count over 20 seeds and 36 windows takes about 4.8 s, so a window near the car costs a few milliseconds once per 30 s; the race's per-tick queries then read the memo.

## R5. The rules that follow

**Decision**: `Vehicle` gains `offset` (metres across, positive to the left) and `change` (`LaneChange` or null), and `speed` becomes the speed now; `lane` stays its own lane. `vehicleOffset` returns `offset`, so `contact.ts` puts the footprint where the vehicle is; a vehicle moving into the car while alongside is a side contact (the car pushed to its side, never past the barrier), one met from behind a rear-end crash, and `overtakes.ts` reads places along the road only. Nothing else in the core changes.

## R6. The signals as drawn

**Decision**: `lamps.ts` gives the signal's lamp places (the front and rear corners of the side, 0.22 × 0.12 m, at the tail lights' height) and colours: lit, the palette's `amber` (`#ffb067`), unlit a dark amber `#5a3a12` of the lamps' own table. `lamp-meshes.ts` adds them to the instanced mesh, whose capacity becomes `4 + 4 × MAX_DRAWN_VEHICLES` (the car's 4, each vehicle's 2 tail lights and at most 2 signal lamps), and puts each lit lamp's glow in a second `Points` (`signalGlow`, 2.4 m against the tail lights' 1.2 m, the same material setup, fog mode `fade`, so no new program), created at load, drawn from the first frame and never hidden by Reduce effects. The glow is at full brightness by day and night, so it reads in daylight on a phone; the fog fades lamps and glow as it fades their vehicle. The vehicle is drawn at its `offset`; the nose turn FR-006 allows is not drawn (it is a MAY, and the place across already shows the move).

**Alternatives**: the existing glow `Points` with a size attribute (a custom shader, a new program); a `SpotLight` per signal (more lights than the scene's 3).

## R7. Spec wording fixes (Code Reviewer, PR #117)

Applied in `spec.md` in this PR: "within 0.3 m" reads "whose footprint comes within 0.3 m of the changing vehicle's footprint across the road" (FR-003, SC-003); FR-008 names section 9, "Decisions (owner, 2026-12-16)", and says the decision changed on 2026-12-21 by issue #110; SC-004 and the edge case drop the start against the barrier, which cannot happen (a vehicle's side is at most 4.625 m from the centre line, a car at the barrier has its side at 6.05 m), keeping "stays inside the barrier"; SC-001 notes that the fingerprint covers tick 10 800, day 2's sunrise, on which no visit has begun; SC-002 reads "within 400 m ahead of or behind the point".
