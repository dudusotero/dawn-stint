# Research: A highlighted menu button never touches the row above it

## D1. A share of the same movement, per button

Decision: keep `HIGHLIGHT_LIFT_PX` 6 and `HIGHLIGHT_TILT_DEG` −3 and multiply both by one share per button, `highlightShare(width, room)`, decided from the button's own width and the room above it.

Rationale: the spec (FR-002) asks for the same movement on every button with room and a smaller share only where needed. One share for both keeps the button's look (a lifted, tilted card) and makes the rise a monotonic function of the share, so the largest safe share is a closed form.

Alternatives considered: a smaller tilt for every button (changes the narrow buttons, against FR-002); tilting about the right end (the box would still rise on the left and move sideways); spreading the rows (against FR-004).

## D2. The tilt's arc instead of its sine

Decision: `share = min(1, (room − 2) ÷ (6 + width ÷ 2 × 3° in radians))`.

Rationale: the rise at a share s is `6 s + width ÷ 2 × sin(3° × s)`, which is at most `s × (6 + width ÷ 2 × 3° in radians)` because sin x ≤ x. Dividing by the arc gives a share whose rise never passes `room − 2` without solving for an inverse sine, and costs at most about 0.01 of share against the exact solution (3° is 0.052 rad, where the sine and the arc differ by 0.05 %).

Alternatives considered: solving the exact equation numerically (more code for no visible difference); rounding the rise up or adding a margin (would shrink the pause's buttons, which keep only 2.15 px at full movement, and break SC-002).

## D3. What counts as above

Decision: `roomAbove(layout, id)` takes every laid-out rectangle of the screen (the logo, the best line, the panel, the volume and the other buttons) whose bottom is at or above the button's resting top and which overlaps its width, and returns the smallest gap; Infinity when nothing is there. The achievements list becomes the achievements layout's `panel`, so its frame counts above Back.

Rationale: the layout rectangles are the largest each element can be drawn (at 800 × 280 the result's drawn box is smaller than its laid-out panel), so the room is never overestimated; the car screen's arrows and the options' + are buttons; the result's line at the bottom of the panel is the panel's edge.

## D4. When the share is applied

Decision: `menu-dom.ts` stores each button's share when it lays a screen out and passes it to `buttonPose` on every frame. Its `write` sets a transform whenever the computed string changes, settled or not, and `main.ts` calls `menuDom.update` on every frame (and at once on the first screen after a resize), so a settled highlighted button takes the share of its new width on the frame after a resize or a turn, with no animation from the old one (FR-003).

Rationale: the share depends only on the layout, so computing it once per layout keeps the per-frame cost at one multiplication.

## D5. Proving nothing moved at rest

Decision: an FNV-1a digest of the 13 resting layouts and the achievements list per window size, with the values computed on `main` (02b8919, whose `src/` is v0.32.2's), the achievements panel set back to null before hashing.

Rationale: one stable string per size catches any change of a rectangle, font size or field, and is small enough to keep in the test.
