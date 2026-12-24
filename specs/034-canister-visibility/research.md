# Research: Nitro canister larger, floating, with a beam of light

## R1. A turn that shows

- Decision: the spec 033 parts with 6 radial segments (a hexagonal can) through the existing flat-shaded Lambert material, and the cap's valve set off the axis.
- Rationale: flat shading gives each of the six faces its own brightness under the key light, so the faces visibly sweep past as it turns; the off-axis valve marks the turn at night, when the faces' shading is low.
- Alternatives: a 16-segment cylinder (looks still while turning, FR-001 forbids it); a textured label (needs a texture, more cost, no gain).

## R2. The beam's shape

- Decision: one quad per pool slot, 1.0 m × 6 m, facing the camera's fixed heading (`uBendHeading`, set by the stage for every frame), 5 × 4 vertices.
- Rationale: the camera has a fixed orientation (constitution VIII), so a quad turned to its heading has the same width on screen on every road heading; the vertex columns give a horizontal profile (dark core, bright edges, soft outer border); 16 triangles, one draw call per slot.
- Alternatives: an open cylinder (the same width, but no core profile: its centre and its silhouette blend alike); two crossed planes (a varying width as the road turns, double overdraw where they cross); a light cone with a spotlight (a fourth light, constitution's 3-lights rule from spec 008, and it lights the road, which FR-002 forbids).

## R3. Fade and blending that read at 60 m and over white

- Decision: normal blending, unlit, opacity the beam's strength (0.45 × pulse, 0.27 with Reduce effects); vertex alpha 0.7 at the road, 1 from 0.5 to 4 m, 0 at 6 m; across, 0 at the outer edges, 0.75 at the inner edges, 1 at the centre; colour the cyan at the edges and 0.55 × the cyan at the centre.
- Rationale: the spec review measured that at 60 m the lowest 0.4 to 1.4 m (1280 × 720) is behind the curved ground, so the band above it must be at full strength; a fade from the foot would leave the visible part faint. Additive light adds little over white snow and a light fog colour (it can only brighten), so the review asked for non-additive blending or a darker core: normal blending with a darker core darkens a white background by about a quarter even at 0.27, while the bright cyan edges stand out from the dark road and at night (unlit, so the night does not darken it).
- Alternatives: additive (vanishes over white); a fully dark beam (reads poorly as light on the night road); a stronger opacity (FR-002 caps it at 0.5).

## R4. The beam's own fog distances

- Decision: `WeatherOptions.fogReach` in `applyBend`, written into `FOG_SHARE`'s GLSL and the cache key (`fog-fade-60-90`); the default (15, 25) leaves today's key (`fog-<mode>`) and program untouched.
- Rationale: the fog's distances are GLSL constants of the shared chunk (spec 009); a variant keyed by its reach compiles once, at the first frame that draws the parked beams (the title drive), so the race compiles nothing (SC-005).
- Alternatives: distance uniforms for every bent material (changes every program, a larger diff with no gain); fog mode `none` with a CPU-computed opacity (one opacity for the whole beam, wrong when the beam stands at the fog's edge and inconsistent with the shader's per-fragment veil).
