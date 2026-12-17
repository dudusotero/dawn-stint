# Research: Varied scenery and finished models

## R1. Packs and models

- Decision: Kenney Nature Kit 2.1, City Kit Roads 2.2 and City Kit Suburban 2.0, downloaded from their kenney.nl pages on 2026-12-17, each page giving CC0 and each `License.txt` saying "Creative Commons Zero, CC0". Thirteen models: trees `tree_default`, `tree_oak`, `tree_cone`; rocks `rock_largeB`, `rock_tallA`; fence `fence_simple`; signs `sign` (wooden) and `road-sign-empty` (blank metal); pole `electricity-pole-single`; buildings `building-type-a`, `-h`, `-i` (the lowest houses, about 0.75 to 0.83 of their width tall).
- Rationale: the owner named the packs; the picks are low and simple, carry no text and fit the bands. Blank signs meet "no text, no real-world sign".
- Alternatives: `road-sign-warning`/`-stop` (real-world signs, rejected); `light-square` (its arm would reach toward the road); taller suburban houses (over 6 m at a readable width).

## R2. Bands, sizes and the horizon

- Decision: trees (radius 1.2 × s, height 5 × s, s 0.8 to 1.15) and rocks (radius 0.9 × s, height 1.2 × s, s 0.7 to 1.25) have centres 5 to 14 m beyond the inner face, jittered in the middle half of their 6.25 m slot, so same-side neighbours are ≥ 3.125 m apart against ≤ 2.76 m of two canopies. Furniture's nearest part 1.5 to 2.0 m beyond the outer face: a sign 1.8 to 2.4 m wide, 0.45 deep, 2.2 to 3 m tall; a pole 0.5 across, 1.6 along, 5 to 6 m tall; a fence panel 4 m along, 0.15 deep, 1.0 to 1.2 m tall, one or two panels end to end per slot. The furniture's far edge (≤ 10.75 m from the centre line) stays inside the nearest tree or rock edge (≥ 11.6 m). Buildings 4.5 to 6 m tall, 1.5 × height along and 1.2 × height across, one in each 40 m slot per side with probability 1/2.
- Rationale: the review measured zero overlap from 3.2 m (trees) and 1.5 m (furniture) on; the gap between bands keeps footprints apart without cross-checks; a 6 m cap keeps the horizon bound on both cameras.
- Alternatives: 7 m buildings (title camera 0.17 > 0.16); rejecting overlapping items after placement (window agreement gets harder).

## R3. Outline overlap

- Decision: convex hull of the 8 projected box corners, with hidden corners clipped up to the horizon line, tested by separating axes against each convex 2 m road strip quad and each vehicle hull. Pure module `landscape-view.ts`.
- Alternatives: the screen rectangle of the corners (covers road on every diagonal box, false positives).

## R4. Lean

- Decision: target = clamp(−0.4 × a, ±3°) with a = speed × heading turn rate (player, per tick) or speed² × curvature (traffic); drawn lean moves toward target by ≤ 0.2° per tick. Positive is toward the car's left. Body and spoiler roll; wheels do not.
- At top speed full steer reaches 3° at tick 15, the heading stops at 8° off the road at tick 16, and the lean returns at 0.2° per tick: 2.0° at tick 10, 0.2° at tick 30, 0 from 31. Kept as the owner's look.

## R5. Wheels, dust and trail

- Wheels: angle = rolled distance / radius; rolled is the per-tick sum of speed × 1/60 (player) or the vehicle's place (traffic). Radius from the wheel node's box. Wheel geometries are re-centred on their box once at load so they spin about their axle.
- Dust: a puff every 2nd tick while the surface is shoulder or barrier, speed ≥ 5 m/s and no white at the car; each lives 60 ticks, rising 1.2 m and fading; at most 30 alive (pool 48). Puffs sit behind the car's rear at a hashed sideways jitter.
- Trail: the player's path is a ring of 22 points pushed every 1 m travelled; the traffic's tracks run 20 m straight back along their lane. Each track's alpha falls linearly to 0 at 20 m and is multiplied by the snow cover at its point (`snowCover`), so tracks exist only on the white.

## R6. Palette

- Decision: `src/assets/palette.ts`, id `dawn-1`, 25 named swatches (interface 9, road and barrier 4, snow 3, mountains 7, dust 1, tracks 1). `style.css` colours (alpha aside) and the scene's code colour constants come from it; tested by parsing the stylesheet and reading the exported constants. The Kenney models keep their own colours.
