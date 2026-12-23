# Research: Arrest scene, the police car always stops behind

## R1. When the plan is made

- **Decision**: once, at scene tick 0, from the car at the bust (`bustCar`) and the pursuer as last stepped.
- **Rationale**: the spec's assumption; the fades, the end and the online clamp need `stop` and `length` from the first tick.
- **Alternatives considered**: deciding the stop as the cars move (the fades could not be placed ahead of time; rejected by Clarification 4).

## R2. Recognising a scene spec 028 already ends well

- **Decision**: run spec 028's scene on copies of the pursuer (identity narrow-screen easing) and check FR-001 at its last tick, after checking the pursuer is wholly behind.
- **Rationale**: FR-003 asks for spec 028's scene tick for tick exactly where that scene ends well; running it is exact, a geometric guess is not. A run is 180 steps of a few numbers.
- **Alternatives considered**: a closed-form test on the pursuer's braking distance (misses cases where the controller ends slightly off).

## R3. The rolling car's speed

- **Decision**: `v₀(1 − k/stop) + rise · min(k, stop − k)`; `rise` makes the car stop 7 m ahead of the pursuer's hardest stop; the earliest `stop` from 120 to 240 whose run on copies ends as FR-001 sets, trying `rise` ≤ 0.1 m/s per tick first, then up to the car's own acceleration.
- **Rationale**: a closed form, so the remaining roll the pursuer brakes for is known; the triangle covers the most distance for the acceleration allowed.
- **Alternatives considered**: a parabolic or sine bump (less distance per acceleration, longer scenes); simulating the car with a controller (no closed-form roll for the pursuer's braking).

## R4. Measured on this build (2026-12-23)

The Context's sweep (seeds 1 to 150 from day 1 and 1 to 60 from day 2, nine scripts applied from the tick after each hit, the pursuer stepped as the loop steps it with the road's curvature): 919 busts (the count differs slightly from the spec's 934 by how the scripts count from the latest hit), 376 roll on, 543 keep spec 028's scene; every one ends 6.04 to 7.24 m behind at the car's offset, both stopped, no per-tick limit broken, no overlap; the longest scene 248 ticks (stop 188). The table's rows: seed 121 busted at 1360 stop 140 (200 ticks), seed 101 at 3205 stop 120, day-2 seed 60 at 13 866 stop 120, seed 112 at 4533 stop 188 (248 ticks), seed 5 at 1302 stop 120, all 7.00 m; seed 121 with no key at 1438 keeps spec 028's scene (6.95 m). The whole sweep takes about 80 s, so the suite runs the brake-to-bust script only (about 8 s).
