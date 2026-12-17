# Research: Harder days and the trophy

## R1. The day of a place and of a vehicle

- **Decision**: the pace is a point that starts at road distance 0 at tick 0 and moves at the car's top speed (40 m/s): 7 200 m a day. A road segment takes the day of its start place, `floor(start / 7200) + 1`. A vehicle slot takes the day of the instant the pace point reaches its nominal place: `t = nominal / (40 − laneSpeed)` seconds, day `floor(t / 180) + 1`, day 1 for `t < 0` (a slot behind the start, never met). Days above 5 use day 5's values.
- **Rationale**: both are functions of the seed and fixed arithmetic only (constitution III); a segment or slot never changes day once drawn, so the road ahead never changes and no vehicle appears. Taking the start place (and the nominal, jitter-free place) keeps every segment that starts before 7 200 m and every slot met before 180 s on day 1's exact arithmetic, so day 1 is bit-identical to `main` (SC-001). The lane speeds are under 30 m/s, so `40 − laneSpeed` is never 0.
- **Alternatives**: the day of the segment's end or middle (breaks bit-identity for the straddling segment); switching at each player's sunrise (rejected by the spec, FR-002).

## R2. How the traffic gets denser

- **Decision**: a fourth slot family in the middle lane, 36 m (half a slot) after the middle lane's slots, with its own hashes (family index 3) and the middle lane's kinds and speed. Each family fills a slot when its fill hash is under a threshold that depends on the slot's day: the three original families `0.92 + (0.966 − 0.92) × k`, the extra family `0.966 × k`, with `k = (density − 1) / 0.4` (0 on day 1, 1 from day 5). The total is `2.76 × density` vehicles per 72 m. The middle lane's always-filled slot 1 and the clear start stay as in spec 005 (day 1). Extra vehicles' ids are `2²⁴ + slot × 3 + 1`.
- **Rationale**: the same hash with a higher threshold only adds vehicles, so day 1 is unchanged; the lane speeds step evenly (r0 + r2 = 2 r1), so the vehicles passed by the pace point grow in the same ratio as the count (the review's note on PR #58). The extra family is the layout the spec's Assumptions name and the review verified.
- **Alternatives**: shorter slot spacing per day (shifts every slot, breaks day 1 and the way-through proof); adding vehicles to the outer lanes (they move relative to the middle and can close the way through).

## R3. The way through at the cap

- **Decision**: no new rule; the unit test checks spec 005's way through on days 1 to 6 for seeds 1 to 10 every 10 ticks, around the pace point.
- **Rationale**: in the middle lane's frame the outer lanes move at ±Δ with phases adding up to half a slot, so the left and right vehicles are side by side only at 18 m or 54 m from a middle vehicle; the nearest middle vehicles are then 18 m away, over 10 m of gap after lengths and jitter, more than a car length. Removing vehicles only splits groups, so the full layout is the worst case.

## R4. The trophy mark and layout

- **Decision**: an inline SVG (a cup with two handles, a stem and a base) with `fill="currentColor"`, coloured by CSS with the palette's swatches, built once by `src/ui/trophy.ts`; one line in the result panel under the new-best mark (the mark 1.4 em high, the text beside it) and the mark after the title's best line's text. `PANEL_LINES` becomes 8 lines.
- **Rationale**: no texture, no asset, no new colour; the DOM lays it out again on every resize as the rest of the menu.
- **Alternatives**: the design's 3D trophy model (spec's Later list); an emoji (font-dependent and not the game's own art).

## R5. The debug start on a later day

- **Decision**: `createRace(seed, { startDay: n })` with n ≥ 2 returns the state of tick `(n − 1) × 10 800`: the car at `(n − 1) × 7 200` m, offset 0, speed 40, heading the road's at that place (needs the race's path, so the option is given with the path: `createRace(seed, { startDay: n, path })`), the overtakes' sides from the vehicles near it, day n with its target, `firstTarget` chosen so day n's target is `?target`'s when given (`firstTarget = target − 15 (n − 1)`, which `dayTarget` turns back into `min(150, target + 15 (k − n))` for day k). `?day=1` is the normal start.
- **Rationale**: the race module is still the only place a race state is made; the result's days stay `day.number − 1`. The car's heading along the road avoids leaving the lane on the first tick in a curve (review note 2).

## R6. Measurements asked by the Coordinator

The final report measures, with a script over the core (not part of the test suite): the distance between forced switches of the free lane on day 5's road at the cap, and the vehicles a car at top speed passes on day 5 against its target of 120.
