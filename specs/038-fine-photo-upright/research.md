# Research: The photo of the fine on upright phones (spec 038)

Every unknown was settled from the code of `main` at a7640b7 and the two spec reviews of PR #169 (Code Reviewer and Spec Analyst, both PASS at f7eccf9).

## R1. Vertical place in the band

- Decision: the top of the band, 6 px under the safe area's top.
- Rationale: centred, the print's bottom is at y 86 at 320 × 568 (horizon 99.4) and y 84 at 375 × 553 (horizon 96.8), and trucks far ahead rise to y ≈ 83 to 85 there (`roadAheadBands` clamps at the horizon and cannot see them). At the top it ends at y 78 on both. The other upright sizes have room either way.
- Alternatives: centred as the warning (rejected: about 1 px over far trucks on the two smallest skies); reading SC-001's vehicle clause for the place below only (rejected: the top meets both at no cost).

## R2. The discs over the 2 s, and the fog

- Decision: a closed form per race tick of the window (`skyAt` + `backdropLayout` at the drawn horizon share and aspect, the debug day offset included as drawn; fog from `weatherLookAt`), a disc counting if it counts at any tick.
- Rationale: the fog ramps (8 s) can cross the half-hidden threshold inside the window at night; the drawn discs follow the drawn tick only, so the pause stops both together.
- Alternatives: following the discs frame by frame (rejected by the spec: the print never moves).

## R3. A resize into the notice

- Decision: the notice's own 180 ticks from the fine's tick.
- Rationale: `fineTicksLeft` already counts it; v0.26.0's time; cannot happen at the measured sizes.
- Alternatives: the photo's remaining 120 (rejected: a second clock for the notice).

## R4. The strips on upright phones

- Decision: the photo's and the notice's rects join `markerAvoid()` everywhere.
- Rationale: on phones the sky print cannot meet a strip (strips start 8 px under the horizon line), so the rule matters for the place below and the notice; one rule for every screen.
