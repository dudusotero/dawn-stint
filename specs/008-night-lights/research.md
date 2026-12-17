# Research: The night, with headlights, tail lights and brake lights

No `NEEDS CLARIFICATION` remained in the Technical Context; each item below records a design choice and the alternatives set aside. Light levels are spec 004's unit: the light on a level, upward-facing white surface as a share of its value with the sun at its highest, computed as intensity × the luminance of the light's sRGB colour × the cosine of incidence (`day-sky.ts`, research R8 of spec 004).

## R1. The night share

**Decision**: `nightShare(seconds)` in `src/render/night.ts`: 0 for 0 ≤ t ≤ 103.5, `(t − 103.5) / 28.5` up to 132, 1 up to 165, `(180 − t) / 15` up to 180; cyclic like `skyAt`. The stage feeds it the same seconds it feeds `skyAt` (the pose's interpolated tick plus the debug offset).

**Rationale**: the spec's numbers; the steepest slope is 1/15 per second, under spec 004's 0.1 per second.

**Alternatives**: deriving it from the sun's elevation (ties the lamps to a curve the owner may retune for the sky).

## R2. One spot light for the beam, and its numbers

**Decision**: a `SpotLight` with `decay = 0`, `angle = 30°`, `penumbra = 0.3`, `distance = 32` (Three's smooth window), standing 4 m above the middle of the car's nose and aimed at the road 20 m ahead along the car's heading; `castShadow = false`. Its intensity is `share × 1.95` light-level units (converted to Three's intensity by the level's unit over its colour's luminance). Its colour is warm white `#fff1d8`.

The reviewer's concern, measured with Three's formulas (`beamLevelAt`, the same as `getDistanceAttenuation` × `getSpotAttenuation` × the cosine on the road), sizing every option to give 0.4 at 10 m and 0.25 at 20 m with the beam alone:

| Source height | Peak | 10 m | 20 m | Road just ahead (peak, where) | Facing surface (max) |
|---|---|---|---|---|---|
| 1 m | 7.1 | 0.70 | 0.26 | 2.7 at 2.5 m | 7.1 |
| 2 m | 3.6 | 0.69 | 0.26 | 1.6 at 4 m | 3.5 |
| 4 m (chosen) | 1.95 | 0.70 | 0.27 | 1.0 at 6 m | 1.95 |
| 6 m | 1.3 | 0.66 | 0.26 | 0.8 at 7.5 m | 1.2 |

On a level road the light from a source at height h falls with h / d (decay 0), so a low source must be much stronger to reach 0.25 at 20 m, which makes the road under the nose and every surface facing the beam (the backs of the vehicles) many times brighter than noon. A 4 m source keeps the road from about 3 m to 20 m between 0.27 and 1.0, the cone's lower edge (30° below an axis aimed 11° down) cuts the road under the nose, and a vehicle's back in the beam reaches at most about 2, a lit body rather than a white one. Decay 0 rather than 1 or 2: with the 20 m level fixed, a faster decay raises the near road (decay 1 with a 4 m source: about 2.6 at 5 m). The 32 m window leaves under 0.02 on the road at 30 m, so the light ends at the beam's reach. The source's height is not visible (no shadow, no lens drawn there); the lamps are drawn at the car's front corners.

**Alternatives**: a light cookie (`SpotLight.map`) shaping the beam into an exact sector with a capped near patch (one more texture and a projected lookup in every lit shader, for a shape the round cone already approaches); a custom attenuation patched into Three's light chunks (touches every lit material's shader); a source at lamp height (above).

## R3. Lighting the flat world under the bent ground

**Decision**: `bend.ts`'s vertex patch keeps `mvPosition = viewMatrix × world` (flat) and bends only `gl_Position`. Three.js lights a fragment at `−vViewPosition`, taken from `mvPosition`, so the beam now lights the road where the rules have it.

**Rationale**: with the bend radius of 50 m the drawn road is 1 m lower at 10 m ahead and 4 m lower at 20 m; lit at its bent place, the beam's light on the road would differ from `beamLevelAt` by up to 60% and would not follow the car's heading on the flat road. The key and sky lights are directional, so the day looks exactly as before; nothing else in the shaders reads `mvPosition` (no fog, no clipping planes, no logarithmic depth), and a point's size attenuation moves by under 2% at 30 m.

**Alternatives**: measuring the beam on the bent surface (the snapshot would depend on the camera, and the light would slide with it).

## R4. The darkness outside the beam

**Decision**: `darkened(level0, share) = level0 + share × (min(level0, 0.08) − level0)`; the stage multiplies the key and the sky light's intensities by `darkened / level0`. With share 1 the scene's level is at most 0.08; with share 0 it is spec 004's (at least 0.25).

**Rationale**: both lights scale together, so the colour of the night (the moon's blue, the sky's tint) is kept, only darker; the backdrop is a separate unlit scene, so the horizon is untouched. The change per second is at most the slope of the share times spec 004's night level (under 0.03 per second).

**Alternatives**: a black fog (would hide the horizon, against constitution VIII); dimming only the hemisphere light (the moon's directional light alone keeps the scene near 0.1).

## R5. The player's car stays visible

**Decision**: at load every material of the player's car gets `emissiveMap = map` (its own colour texture) and an emissive colour of `carGlow(level) × LEVEL_UNIT / π` in grey, with `carGlow(level) = max(0, 0.25 − level)`; the car's reported level is `level + carGlow(level)`. The beam's cone starts ahead of the nose and does not reach the car's roof.

**Rationale**: a diffuse surface under light E returns albedo × E / π in Three's lighting; an emissive term of the same albedo (the map) times g returns albedo × g, so g = E / π is the same look as that much more light, counted in the same unit. Set before the car's first draw, no shader is compiled later.

**Alternatives**: a fourth light on the car (fails FR-008's 3 lights); an unlit car (loses its shape by day).

## R6. Lamps and glow in two draw calls

**Decision**: one `InstancedMesh` of a unit box (`MeshBasicMaterial`, bent, per-instance colour) with up to 4 + 2 × 81 instances: the player's 2 headlights (0.32 × 0.12 × 0.06 m) and 2 tail lights (0.3 × 0.12 × 0.06 m), and each drawn vehicle's 2 tail lights, placed at the corners of the drawn footprint (0.22 m in from the side, just outside the front or rear face, at 0.38 of the model's height between 0.5 and 1.0 m). One `Points` object (additive, a radial 32 × 32 texture, size 1.2 m, bent) with one point per lamp. Both exist from the first frame with at least the player's 4 lamps; per draw only matrices, colours, positions and the counts change. The colours: tail light off `#4a0d0b`, on `#e0140c`, brake `#ff4a3a`; headlight off `#8c8a80`, on `#fff4dc`; the glow of a lamp is its on colour × its brightness (the brake's at 1 by day too).

**Rationale**: 2 draw calls whatever the traffic; a vehicle's lamps cannot be hidden by the darkness because they are unlit; per-instance colour gives each vehicle its own brake state for a later rule.

**Alternatives**: lamp meshes inside each clone (2 to 4 more draw calls per vehicle); sprites (their shader has no `project_vertex`, so they cannot be bent).

## R7. Brake lights

**Decision**: `brakeLightsOn(brake, control) = brake && control`, from the current tick's `lastCommand.brake` and `hasControl(crash, tick)`, carried on the loop's pose (`CarPose.brakeLights`); the stage colours the player's tail lights with it. Traffic lamps get `false`.

**Rationale**: FR-005's rule; during a crash `stepRace` drives the car with the neutral command while `lastCommand` keeps the brake, so the control check is what keeps the lights off.

## R8. Reduce effects without recompiling

**Decision**: `stage.setReduced(on)`. The renderer's `shadowMap.autoUpdate` is false and `needsUpdate` is set per frame only while the shadows' visibility is above 0 and the option is off (the shadow pass is skipped at night as well), with `shadow.intensity` 0 whenever it is skipped; the vehicles' soft shadows and the glow `Points` are hidden with `visible` (they were drawn in the first frames, so no upload follows); the stars' geometry `drawRange` is 80 or 160 (the stars' places come from a seeded random draw, so the first 80 are spread over the sky). The snapshot's `effects.castShadows` is the option's side of it (false only with Reduce effects); `effects.shadowPass` says whether the pass ran.

**Rationale**: `castShadow` or `shadowMap.enabled` would change shader defines and recompile every program when the option changes; none of the above does.

## R9. The saved setting

**Decision**: `Settings.reduceEffects: boolean`, saved in the same JSON under `dawn-stint.settings`; `parseSettings` reads `true` only for the boolean `true`.

## R10. The options screen

**Decision**: the buttons are language, volume (− value +), mute, effects, sides (touch on), back. In landscape, when one column of all rows leaves less than `MIN_BUTTON_PX` for the logo, the rows are split in two columns of equal width: the first holds language, volume and mute, the second effects, sides and back. With 844 × 390 and touch, both columns are 322 px wide and 3 rows high.

**Rationale**: six 48 px rows need 348 of the 359 px between the margins at 844 × 390; two columns keep the logo and every button at its usual size. Labels fit: "Efeitos: reduzidos" needs about 265 px at 20 px.

**Alternatives**: two buttons per row (each 155 px at 844 × 390, too narrow for "Efeitos: reduzidos").

## R11. The frame budget in the snapshot

**Decision**: `renderer.info.autoReset = false` and `renderer.info.reset()` at the start of the stage's `render()`, so `info.render.calls` after a frame counts the shadow pass, the backdrop and the scene; reported as `renderer.drawCalls`. `renderer.lights` counts the scene's objects with `isLight`.
