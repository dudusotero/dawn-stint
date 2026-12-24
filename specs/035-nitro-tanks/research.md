# Research: Nitro tanks on the scoreboard (spec 035)

## R1. Finding a full pass without touching the core

- **Decision**: compare two consecutive race states on the presentation side: with `after.nitro.count = NITRO_MAX`, a canister of `canistersBetween(seed, low, high)` around the step that is not `after.nitro.lastTaken`, swept over by `touchesCanister(before.car, after.car, c)` and not touched by `touchesCanister(before.car, before.car, c)`.
- **Rationale**: `collectCanisters` skips every canister once 2 are kept and leaves the state unchanged, so the pass is visible only through the car's places. `stepRace` presses (`pressNitro`) before it collects, so a pickup on a press tick ends with the canister as `lastTaken` and is excepted; a pickup that fills the tanks is `lastTaken` too, and the footprint that keeps touching it for about 6 ticks counts nothing. The spec review's probe on seeds 1, 2, 3, 5 and 7 gave exactly one pass per canister met while full, a stopped or crashed car included.
- **Alternatives considered**: a `fullPasses` counter in `RaceState` (exact, but a `src/core/` change and Risk: high for no rule); comparing `count` only (a skip changes nothing, so it cannot be seen).

## R2. The tanks as DOM, not canvas or SVG

- **Decision**: spans with a border (the outline) and an inner fill scaled with `transform: scaleY`, sized in em of the row's value font.
- **Rationale**: the scoreboard is DOM text already measured by `scoreboardLayout`; spans join its measurement for free, the fill changes with a transform (no layout), and the shapes tell the state without colour.
- **Alternatives considered**: an SVG per tank (more nodes to update, same result); a 2D canvas (a second sizing path for the layout and HiDPI).

## R3. The blink and the still highlight

- **Decision**: 54 ticks from the pass tick `p`: on tick `t` with `0 ≤ t − p < 54`, the tanks are hidden when `floor((t − p) / 9)` is even (hidden 9, shown 9, three times); with Reduce effects the row's border turns cyan for the same 54 ticks. Both use `visibility` and a border colour of a border always present, so the board's size never changes.
- **Rationale**: FR-003 and FR-004's numbers; no relayout while blinking.

## R4. Dimming with material values

- **Decision**: the canisters share one body, one glow and one beam material; dimmed, the body material's `color` is set to `DIM_BODY` grey (it multiplies the vertex colours) and its emissive to `DIM_BODY` times its lit value, the glow's opacity to `0.7 × DIM_GLOW`, the beam's opacity to 0 and the angle to 0; lit, the values of spec 034. The beam meshes stay in the scene.
- **Rationale**: a uniform or colour write compiles nothing; spec 034's programs stay the only ones (SC-006). Every canister is dimmed or lit together, as full is one state of the player.

## R5. Whose count dims the canisters

- **Decision**: the loop's pose carries `nitroFull` from the current state; the stage dims only while the own car is shown.
- **Rationale**: while watching, the drawn state is built from the own race's last state (spec review), whose count is the own player's final one; the own car is hidden there (`setCarShown(false)`), which is exactly "lit while watching".

## R6. The quick address

- **Decision**: `?debug=1&seed=20&nitro=2`: with no key the car passes seed 20's first canister (157 m, middle lane) at tick 367, before any crash.
- **Rationale**: a probe of seeds 1 to 60 with 2 kept and no key; seed 20 is the earliest full pass with no crash before it. Without `?nitro=2`, the same address collects that canister (1 kept), which shows the lit look and the collect cue for comparison.

## R7. The full cue

- **Decision**: one sine blip, 0.2 s, 330 Hz gliding to 247 Hz, 5 ms attack and an exponential decay, at 0.2.
- **Rationale**: a short, low, falling sound reads as "nothing to take" beside the collect cue's two bright rising notes; level under 0.45 (FR-003).
