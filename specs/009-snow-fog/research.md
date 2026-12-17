# Research: Snow and fog

## R1. Drawing the stretches from the seed and the day

- **Decision**: `dayStretches(seed, day)` creates a mulberry32 RNG (`src/core/rng.ts`) from an integer hash of the seed, the day's number and a weather salt (the same `Math.imul` mix `traffic.ts` uses for its slots), then draws in this order: the snow's length `15 + nextInt(11)`, its start `18 + nextInt(90 − 18 − length + 1)`, the fog's length `15 + nextInt(11)`, its start `117 + nextInt(180 − 117 − length + 1)`. All values are whole seconds; a tick `t` is in a stretch when `start × 60 ≤ dayTick < end × 60` with `dayTick = t mod 10 800` and the day `⌊t / 10 800⌋ + 1`.
- **Rationale**: a closed form per day, like the traffic's slots: no state grows with the race, any day is read on its own, and the road and the traffic RNGs are untouched (FR-001: "drawing them MUST NOT change the road or the traffic"). Integer bounds keep every stretch inside its phase on every engine.
- **Alternatives considered**: drawing from the road's or the traffic's RNG stream (would shift every later draw of those streams and change existing seeds); one draw for the whole race (a per-day closed form is simpler and unbounded).

## R2. Snow handling in `stepCar`

- **Decision**: `stepCar(car, command, previousSteer, path, snow = false)`. With steering held, the yaw is spec 002's times `SNOW_STEER_SHARE` (0.5) in the snow, and `slideTo` becomes null. On the release tick (`steer = 0`, `previousSteer ≠ 0`): on a dry tick the heading snaps to the road's as before; in the snow `slideTo` takes the road's heading at the car and the tick already turns one step of `SLIDE_RATE / 60` (16°/s) toward it. On any other tick with no steering and `slideTo` set, the heading turns one step toward it, whatever the weather, and `slideTo` clears when it is reached. The speed, the move, the surface and the barrier are computed after the heading as before; the barrier, pointing into it, sets the heading to the road's and clears `slideTo`. `applyCrash` and the side contact in `contact.ts` clear it with their heading.
- **Numbers**: at 40 m/s on a straight a release at 8° reaches 0 in 30 ticks and moves the car 1.35 to 1.44 m further sideways; the dry release moves it 0 m (the snap comes before the move). At full steering in the snow the heading turns 15°/s, above the 9.17°/s the 250 m curve needs at 40 m/s.
- **Rationale**: one plain field keeps the state serializable and lets a turn begun in the snow end after it (the review's fix of FR-002); every dry tick with `slideTo` null is bit-identical to spec 002's.
- **Alternatives considered**: a target angle to the road instead of a world heading (the spec's "road's direction at the point of release" is a world heading, and a dry release keeps a world heading too); lowering the steering input instead of the yaw (would change the command, which must stay the same for keys and touch).

## R3. The snow's fronts

- **Decision**: a front is a signed distance `F` ahead of the car's centre along the road's heading at the car. Approach: `F = 60 × (start − s) / 3` for the 3 s before the start (`s` the drawn seconds of the day); after the start `F` keeps going behind the car at 60 m/s for 1 s, then the whole picture is white. Exit: the clear front the same in the stretch's last 3 s and the 1 s after it. A fragment's cover is `base + sign × smoothstep(F − 1, F + 1, along)` where `along` is its flat-world position along that heading: approach `base 0, sign 1` (white beyond the front), in the stretch `base 1, sign 0`, exit `base 1, sign −1` (clear beyond the clear front), else 0.
- **Rationale**: the front reaches the car exactly at the start (FR-003), lies within 40 m for the last 2 s (40 m at 2 s), and everything visible behind the car (the drawn ground starts 60 m behind) turns within 1 s. Measured along the heading at the car, the front is a straight line across the road; on the 250 m curves the difference from the distance along the road is under 1% at 60 m.
- **Alternatives considered**: a front along the road's own distance per vertex (needs a road-distance attribute on every mesh, including the trees, for a difference no player sees).

## R4. What the snow whitens

- **Decision**: the diffuse colour (after the map and the vertex colours, before the lights) is mixed toward a per-material snow tint by `cover × mix`: ground `0xf2f5fa` × 0.9, shoulders `0xe8edf2` × 0.85, asphalt `0xaeb5bd` × 0.5, trees `0xf2f5fa` × 0.55, rocks `0xf2f5fa` × 0.6. The lane lines, the edge lines, the barrier, the vehicles, the lamps and the player's car get no snow term.
- **Rationale**: FR-003 needs the lane markings, the road's edges and the barriers readable on the white (design FR-013): the asphalt becomes a mid grey under its brighter lines, the shoulders turn whiter than the asphalt so the road's edge reads, and the barrier keeps its grey against the white ground. The lights still shade everything, so the day's light keeps falling on the snow.
- **Alternatives considered**: whitening the lines too (they would vanish); darkening the lines (changes their look on every surface).

## R5. The fog in the scene

- **Decision**: in the same shader patch as the bend, after the lights and the output colour conversion (the place of Three's `fog_fragment`), `gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColour, f)` with `f = amount × clamp((d − near) / (far − near), 0, 1)`, `d` the ground distance from the car's centre in the flat world, `near = 60 − 45 × amount`, `far = 60 − 35 × amount`; transparent overlays (the vehicles' soft shadows, the lamp glow, the flakes) multiply their alpha by `1 − f` instead. The amount is `(s − start) / 3` over the first 3 s, 1, then `(end − s) / 3` over the last 3 s. The fog's colour is fixed (sRGB 0.23, 0.25, 0.29) and given to the shader in output (sRGB) space, since it is mixed after the conversion; the backdrop sets the same sRGB colour.
- **Rationale**: the distance from the car (not the camera) keeps the car clear (FR-004); applied after the lights it hides whatever the beam lit beyond 25 m, so the fog wins over the beam; uniforms at 0 make it free outside a stretch, and it is compiled into every program from the first frame.
- **Alternatives considered**: Three's `scene.fog` (depth from the camera, not from the car, and adding it later recompiles every program); a fog colour following the sky (the night sky is near black, so the fog would not read as haze).

## R6. The horizon in the fog

- **Decision**: `backdrop.update` takes the fog's amount and colour: every sky row, the sun's and the moon's colours and the mountains' colour are mixed toward the fog's colour by the amount, and the stars' opacity is multiplied by `1 − amount`. The snow's mountains: their colour mixed toward a pale snow grey by the approach's share (the same 3 s as the front) times 0.7, back over the exit. The day's own values under them keep following the day clock.
- **Rationale**: constitution VIII lets only fog hide the horizon; the camera and the horizon line stay where they are, and the sky returns as it would have been.

## R7. The clear distance

- **Decision**: 15 m kept, as the spec says. Checked on the full-fog screenshots at 1280 × 720, 390 × 844 and 844 × 390 (seed 7, the night's fog at 153 s): in the beam the lane lines and the road's edges read clearly to the vehicle about 15 to 20 m ahead and fade into the fog by about 25 m, so the road's direction half a second ahead (20 m) is still readable; the car stays clear and the horizon is fully hidden.
- **Rationale**: design SC-004 asks for half a second of road at night and in fog (20 m at 40 m/s). With 15 m clear and 25 m hidden the road at 20 m is half fog over the beam, which the screenshots showed to be enough to read the lines' direction. The owner may tune it by playing.
- **Alternatives considered**: 18 m (road at 20 m 30% hidden) if the curve did not read.

## R8. The snowflakes

- **Decision**: `snowfall.ts`: one `BufferGeometry` of 400 points with a dynamic position attribute, one `PointsMaterial` (white, a soft round `DataTexture` of 32 × 32, size attenuation, 0.14 m, transparent, no depth write), bent and with the fog's alpha fade, in the scene from the first frame. Each flake has fixed seeded shares (a fixed seed, as the stars have) for its place along (10 m behind to 40 m ahead of the car, wrapping with the car's distance), across (±12 m) and its height (0 to 10 m, falling 1.6 m/s with the drawn tick and wrapping), rewritten each draw around the floating origin along the road's heading at the car. The material's opacity is `flakeOpacity(s)`: rising evenly over the 3 s approach, 1 in the stretch, falling over its last 1 s; outside, 0. Reduce effects sets the geometry's draw range to 200 (the first half of a seeded spread, as the stars).
- **Rationale**: one object of at most 400 points (FR-008), created and drawn at load (opacity 0 draws nothing visible but keeps its program and buffers uploaded), so nothing is created or compiled when the snow comes.
- **Alternatives considered**: a `visible` toggle (would upload and compile at the first snow, failing FR-008); an `InstancedMesh` of quads (more vertices for the same look).

## R9. The debug snapshot

- **Decision**: `race.weather` from the rules (in force, the day's stretches, the next stretch, the handling and whether a slide is under way); `snow` and `fog` from the last draw on every screen that draws the scene (none on the title and the first screen, since the stage has no weather plan there); each drawn vehicle's `fogHidden` (the fog factor at the nearest point of its drawn footprint to the car's centre); `effects.flakes`; `renderer.programs` (`renderer.info.programs.length`). Names in [contracts/debug-api.md](./contracts/debug-api.md).
