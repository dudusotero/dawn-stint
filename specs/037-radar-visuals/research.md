# Research: The radar seen (spec 037)

Every unknown of the plan was settled from the code of `main` at 5e803f2, spec 036a and the Code Reviewer's spec review (PR #161, PASS at c39c3eb).

## R1. The state on the line tick

- Decision: from the sign to the place, 036a's rule (`over = spoiled ∨ shown > 120`); on the line tick the pass record (`lastPass.tick === tick`, `over = lastPass.top > 120`, metres 0).
- Rationale: 036a clears `police.stretch` on the line tick and `nextTrap` is then the next road day's, so the stretch cannot be read there (review note).
- Alternatives: end the warning one tick before the line (rejected: the spec shows it to the line tick).

## R2. The metres' rounding

- Decision: up to a multiple of 10, clamped at 0, as 036a's row (`Math.max(0, Math.ceil((place − distance) / 10) * 10)`): 300 m on the first tick after the sign, 100 m on the stretch's first tick.
- Rationale: 036a's plan D7 changed it to up after its self-review; the warning is the same number as the row it replaces. The spec's "rounded down" and CLAUDE.md's line predate that and are corrected in this branch's docs.

## R3. The beam's program

- Decision: the canister beam's material type, flags and fog reach (60/90), so `applyBend`'s cache key and Three's program key are the same and no program is compiled for it; colour and opacity are uniforms.
- Alternatives: a new `ShaderMaterial` (rejected: a new program and its warm-up).

## R4. Copying the photo

- Decision: a `drawImage` from the WebGL canvas into a 2D canvas made at load, inside `stage.draw()` right after `renderer.render`, on the first draw whose pose carries the new fine.
- Rationale: the renderer has no `preserveDrawingBuffer`, so the picture is valid only in the draw's task; `onFrame` runs before the draw, so `main.ts` cannot copy it. `stage.copyTo` already does the same for Play's overlay. A render target was rejected (new programs on first use).

## R5. The road ahead for the photo's place

- Decision: bands of 8 px of screen height with the widest x range of the road from the car's nose to the horizon line over the sweep's headings (±7°) and straights and 200 m curves both ways, barriers projected at 0 and 3.5 m; computed on resize. A rect is clear of the road ahead when no band it crosses overlaps it.
- Rationale: the review measured the free places that way; vehicles ahead stand on that road, so it covers them. The name `view.roadAhead` is taken (metres drawn ahead); the new field is `view.roadAheadBands`.

## R6. The warning and the discs

- Decision: recomputed every frame from the backdrop layout's sun and moon (visible ones): centred unless a disc (radius + 4 px) touches it, then the nearest clear x along the same line, scanning 2 px steps; it follows a disc while pushed and returns to the centre once clear.
- Rationale: the review found a clear place always exists, at most 73 to 78 px off centre; no animation (spec clarification).

## R7. A night address

- Decision: `?tod` shifts the drawn day only, so the night at a trap needs the offset that brings the line's drawn second into the night (132 to 165 s): `?debug=1&day=2&seed=9&tod=0.42` (line 15 130, 72 s into its day, drawn at about 148 s).
- Rationale: 036a's QA found `&tod=0.8` gives the morning at that trap.

## R8. The award notice

- Decision: it waits while the photo shows, as it waits for a tip.
- Rationale: at 390 × 844 with touch both compete for the band under the board (review note).
