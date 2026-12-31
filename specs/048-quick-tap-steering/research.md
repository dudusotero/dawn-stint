# Research: Quick-tap steering and a softer shoulder

## R1. The turn rate and the low-speed floor

- **Decision**: rate (rad/s) = `YAW_RATE_MAX` (45°/s) × steer/`STEER_MAX` × `steerShare(cover)` × `speedSteerShare(speed)`, where `speedSteerShare(speed)` is 0 at rest, else max(`LOW_SPEED_STEER` 0.6, speed/`TOP_SPEED`). `turnRate(speed)` = `YAW_RATE_MAX` × `speedSteerShare(speed)` is exported for every driver that inverts the rule. The 8° limit (`STEER_ANGLE_MAX`) is kept.
- **Rationale**: the floor belongs to the speed's share (FR-002: "60% of the rate at that steering and top speed"); the snow's share multiplies it, so the order is irrelevant (both are factors). Above 40 m/s the share keeps growing (63°/s at 56 m/s).
- **Alternatives**: a floor on the whole rate after the snow share (would let snow at low speed turn as fast as dry at low speed, against spec 018's halving); rejected.

## R2. Measuring the rows

- **Decision**: every row test runs on a straight road built in the test (one 1 000 km straight segment, as `tests/core/car.test.ts`), at constant cover. A tap's "sideways move" is the change of offset from the press until the heading equals the road's again. The keyboard rows feed `nextSteer`; the joystick rows feed a constant full steering (spec 006's `steerFor` at the ring) with no ramp.
- **Measured on this build**: a 6-tick tap 0.208 m (main 0.02 m), a 12-tick tap 1.010 m (main 0.14 m), the lane change 44 ticks (0.733 s; main about 52), the 6-tick joystick flick 0.314 m (main 0.122 m, ratio 2.6), in full snow 0.189 m.
- **Alternatives**: curved roads (the "move" is not defined against a curve; the Analyst's note (a)).

## R3. The shoulder and the barrier tests' start

- **Decision**: shoulder: car at 40 m/s, centre 1 cm beyond `ROAD_EDGE`, `surface` `road` (the tick it crosses), no key; the speed is capped by the previous tick's surface, so the slowing starts on the second tick; speedometer (`speedShown`) at ticks 60, 120, 180, 240: 167, 134, 101, 100 (spec: 167, 133, 100 ± 1, and stays at 100). Barrier: car at the barrier's floor (8 m/s, 40 km/h shown), offset `BARRIER_CONTACT`, heading parallel, `surface` `barrier`, the key toward the road held from tick 0 through the reading at 200 km/h: back on the road (|offset| ≤ `ROAD_EDGE`) at tick 67 (1.12 s), 200 km/h shown at tick 217 (3.62 s); the car is then at −4.86 m, still on the road.
- **Rationale**: these are the readings a player meets (a car drifts over the edge line from the road; a car scraping the barrier steers back and keeps the key down until it is back at speed). On `main` the same barrier drive gives about 1.5 s and 4.4 s.

## R4. One off-road rate for the shoulder and the barrier

- **Decision**: keep one rate, `OFFROAD_DECELERATION` = (1 − `SHOULDER_SPEED_SHARE`) × `TOP_SPEED` ÷ `OFFROAD_SECONDS` = 6.67 m/s² (was 8.67). The barrier keeps its floor (20%), its hard limit and its parallel turn; reaching its floor from top speed now takes 32 m/s ÷ 6.67 = 4.8 s instead of 3.7 s. This is a visible change for players and goes in the release notes.
- **A nitro's end stays as it was**: on `main` the same constant also eased the car on the road from 56 m/s back to 40 m/s after a nitro; at 6.67 m/s² that takes 143 ticks, past spec 033 SC-002's 115. Spec 048 changes only the shoulder, so the road's ease keeps 8.67 m/s² as its own named constant, `NITRO_EASE_DECELERATION` (26/3, back at 200 within 111 ticks as before); above the cap on the shoulder or the barrier the off-road rate applies.
- **Alternatives**: a barrier rate of its own kept at 8.67 m/s² (one more constant, and the spec's clarification and the prototype's barrier row use the shared rate); rejected.

## R5. Tests of older specs that the build replaces

- **Decision**: rewrite, not loosen: `tests/core/car.test.ts` (spec 002: offset kept "under 0.05 m after release" → after the release turn ends, the offset stays; the turn itself moves the car by at most the bounded amount; the shoulder at 50%), `tests/core/snow-handling.test.ts` (dry release at once → 45°/s; the cover's rates capped at 45°/s; the snow's share of a 45°/s rate), `tests/core/road-days.test.ts` (the snow's turn rate at 22.5°/s versus the sharpest curve), the keyboard tests (`nextSteer` 6, 9, 12, 15), and the snapshot's `handling` tests.
- **Rationale**: the spec replaces those behaviours (Analyst note (b)).

## R6. Seeded addresses and fixtures

- **Decision**: every test that pins a tick of a seeded race is re-run and re-pinned to this build's tick (SC-005), the trap seeds searched again with `tests/core/trap-seeds.ts` where the old seed no longer shows the case, and `tests/core/fixtures/places-race-main.json` re-recorded from this build. `tests/core/fixtures/day-one-main.json` (traffic and road fingerprints) does not depend on the car and stays. The agent guide's addresses follow.

## R7. The debug snapshot

- **Decision**: `race.weather.handling.release` is always `turn`; `turnDegPerSecond` is `releaseRate(cover)` in degrees (45 dry; 45, 32, 16 at covers 0.25, 0.5, 1); `sliding` is `slideTo !== null`, now also after a dry release. Types in `src/debug/api.ts` narrowed accordingly.

## R8. Presentation, ghosts and saved tracks

- **Decision**: no render change. The release turn is smoother than the old one-tick snap, so the interpolated pose, the lean (`lively.ts`), the camera and the ghosts only see smaller per-tick changes. The race of the day's track (`save/ghost-track.ts`) keeps its format; a smooth turn may keep a few more points than a snap, well within its size (QA reads `daily.saved.chars`). The online status and away state are unchanged; the relay is untouched.
