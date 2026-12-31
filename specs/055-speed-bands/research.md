# Research: spec 055 (light and dark speed bands)

## R1. Starting point

Decision: build on the owner's assistant's commit (pure `speed-bands.ts`, the `bands` option of `applyBend`, two shared uniforms written by the stage), made on v0.39.0; it cherry-picks onto `main` at `a281600` with no conflict.

Rationale: the owner approved the bands from prototype videos of this code; its numbers are kept as named constants and changed only by the owner on the preview.

Alternatives considered: a texture or a mesh per surface (banned by the owner: no texture, mesh or draw call); per-vertex colours on the road's rows (the rows are 2 m or more apart, too coarse for 3 m slabs with soft edges, and they would move with the rows, not the ground).

## R2. How exactly the bands stay on the ground

Decision: the shift is the driven distance mod 48; `u` uses the flat world's z of the fragment (origin: the centre line at the car's distance).

Rationale: a point of road distance S sits at z ≈ ∫cos θ from d to S, so as d grows by Δ its `u` changes by Δ(1 − cos θ_car): exact at heading 0°, at most 0.54 m over 72 m of view at 7° (the road's `MAX_HEADING_DEG`), under FR-002's 0.9 m and well under a third of the smallest half period (3 m).

Alternatives considered: anchoring on the centre line's absolute z (exact at every heading); the core keeps no absolute position (`sampleCentreLine` integrates from the anchor, and the title drive drops the road behind it), so the stage would integrate and keep one, new state for a bound already met.

## R3. Programs and the posts

Decision: shoulders and rails share one new program (`|bands`); the ground's `|place` program becomes `|place|bands`; the posts take a material of their own without bands, which compiles to the asphalt's existing program.

Rationale: three.js keys programs by the material's cache key and parameters; the `uBand` vector is a per-material uniform, so the shoulders (6 m, 12 %, 0.25) and the rails (8 m, 22 %, 1) need no define of their own. On `main` the posts share `darkenedMaterial` with the rails' sides (spec review), so without their own material they would be banded too.

Alternatives considered: gating the bands per vertex with an attribute on the posts (more code, same result).

## R4. Fade thresholds

Decision: keep 0.12 and 0.35 of a period per pixel (`fwidth(u)`), that is 8.33 and 2.86 pixels per period.

Rationale: the issue's tested values; SC-001(e)'s "3" and "8" are their rounded pixel values (spec review note 4).

## R5. Brightest hour and mid-ramp snow

Decision: the flash test samples the light at tod 0.25 and 0.30 to 0.35, and the snow at covers 0, 0.36 and 1.

Rationale: the spec review measured the brightest ground at tod 0.30 to 0.35, about 6 % brighter than 0.25, and the largest step in snow mid-ramp (desert ground 0.077 at cover about 0.36, full snow 0.044); every step stays below 0.1.

## R6. Addresses and frame time

Decision: the officer's address is `?debug=1&day=2&seed=162` ticks 16 400 to 16 520 with no key held; the frame-time pass mark stays the median, with the mean and the 90th percentile reported as information.

Rationale: spec review: at tick 15 895 the officer is 294 m ahead, beyond the horizon; three runs on `main` gave a median of 16.7 ms (vsync) every time.
