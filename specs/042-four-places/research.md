# Research: Four places along the road

No `NEEDS CLARIFICATION` was left in the Technical Context: the spec's clarifications, the owner's decisions on issue #171 and the prototype #170 settle the product questions. The plan's Decisions table holds each decision with its reason; this file records the findings behind them.

## R1. The order with bounded work

- Decision: fix each group's last place first from its own hash, then the group's first place from the places that are neither the group before's last nor its own last, and the middle two from a third hash (plan D2).
- Rationale: the constraint "the first of a group is never the last of the group before" only needs the last place of the group before, so giving every group's last place its own independent hash makes any query cost at most three hashes. Each group is still a permutation (its last is fixed, its first differs from it, the two middle places are the rest) and group 0 starts with `country` (its last is drawn from the other three).
- Alternatives: the prototype's shuffle with a swap that reads the previous group's whole order, recursively back to group 0 (work grows with the distance; the spec forbids it).

## R2. Integer borders and the eased share

- Decision: borders are whole metres (`k × 1800 + hash % 501 − 250`), the share is `u²(3 − 2u)` with `u = (s − border) / 300`.
- Rationale: basic IEEE operations are deterministic on every engine; only engine-dependent functions are banned. Smoothstep's steepest slope is 1.5 / 300 = 0.005 per metre, SC-001's bound (smootherstep's 0.00625 would fail, the review's check). At nitro's 56 m/s (0.933 m a tick) the share moves at most 0.0047 a tick, under acceptance scenario 2's 0.01.
- Built literally over 200 seeds by the spec review: slot 0 lasts 1 556 to 2 049 m from 0 m and every later place 1 306 to 2 293 m; "Grand tour" comes at 5 306 to 5 797 m.

## R3. Re-dressing today's slots

- Decision: place objects are a one-to-one re-dressing of `landscapeBetween`'s items, each family keeping one envelope for all places (plan D6, data-model).
- Rationale: spec 010 already proves the families' bands disjoint, the cap per window (147) and the trap sign's clearance; keeping the slots keeps those proofs, keeps the countryside's objects bit-identical at countryside slots, and makes the exchange "one by one" during a change (each slot by its own hash against the share). The prototype did the same in its render layer; the build moves it into the core, beside `scenery.ts`.
- Alternatives: separate slot families per place (new caps, new overlap proofs, objects of two places in the same spot during a change).

## R4. The ground along the road

- Decision: the ground's fragment shader takes the place share from its distance along the snow axis from the car, the same projection the snow uses (`SNOW_FRAGMENT`).
- Rationale: the clarification asks for "farther ground turns a little ahead of nearer ground with no line across the road, as the snow already does"; a projection along the car's heading is what the snow does and needs only four uniforms; on a curve within the 120 m window the error is a few metres of the 300 m blend, invisible.
- Alternatives: per-vertex road distance on the static ground plane (the ground is a fixed plane around the floating origin, so the attribute would be rewritten every frame); one colour for the whole ground (the prototype; a jump in the far ground's colour as the car passes).

## R5. Night windows without a draw call

- Decision: a per-vertex `glow` attribute (1 on window faces, 0 elsewhere) on every place geometry, multiplied in the landscape material by a uniform written from spec 008's night share, added after the lights and before the fog.
- Rationale: the prototype drew the lit parts as separate geometries (one more draw call per lit model); an attribute in the shared material costs nothing extra, adds no light, and is compiled into the landscape's one program at load. Windows beyond the fog's reach fade with it, since the fog term runs after.
- Alternatives: emissive maps (a texture per model), separate unlit meshes (draw calls).

## R6. Draw order of the outlines

- Decision: each new outline is a mesh in the backdrop with the mountains' transparent material kind and a `renderOrder` after the stars, the moon and the sun.
- Rationale: `backdrop.ts` draws sky, stars, moon, sun, mountains by `renderOrder` with `depthTest: false` on the stars, all transparent so the order holds (its own comment); an outline drawn after the stars covers them, so no star shows in front of a hill, a mesa or a tower (the review's note).

## R7. Draw calls, programs and the unverified prototype numbers

- Decision: measure `main`'s draw calls at SC-006's address before the build (`budget.md`), compile every place program at load by drawing each new mesh parked on the first frame (the vehicles' and the canisters' practice), and pin the prototype's 60 m lead and 0.98 lighthouse threshold as constants with tests.
- Rationale: the spec review could not verify the prototype's +12, the programs or those two numbers. Three skips an instanced mesh with no instance (`drawCount === 0` in `WebGLRenderer`), so only the place models on screen add draw calls; in a single place about 8 to 12 models replace the countryside's 10 to 12, and a change shows both places for 7.5 s.
- Fallback if the budget is exceeded: merge each place's small models into one instanced geometry per family with variants by instance colour.
