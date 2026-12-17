# Research: The living horizon, with the sun, the sky and the light through the day

Decisions behind [plan.md](./plan.md). Each section gives the decision, why, and what else was weighed. Numbers marked "starting value" are for the owner to tune by eye; the unit tests named in [tasks.md](./tasks.md) hold them inside the spec's bounds, so tuning cannot break a criterion unnoticed.

## R1. The day clock in the core: integer ticks, the offset outside the race state

**Decision**: `src/core/day-clock.ts` holds `DAY_TICKS = 10 800` (180 s × 60 ticks) and the phase starts in ticks (sunrise 0, daylight 1080, dusk 5400, night 7020), and one pure function `timeOfDay(raceTick, offsetTicks = 0)` that reduces `raceTick + offsetTicks` modulo `DAY_TICKS` with integer arithmetic and returns `{ day, dayTick, share, seconds, phase }` (data-model.md). The debug offset is an integer number of ticks in `[0, DAY_TICKS)`, held by the adapter (`src/main.ts`) per drive, never stored in `RaceState`. `offsetForShare(raceTick, share)` gives the offset that puts `raceTick` at `round(share × DAY_TICKS)`.

**Rationale**: integer ticks make every boundary exact (SC-001 checks the phase at ticks 1080, 5400, 7020 and 10 800), and `share = dayTick / DAY_TICKS` is one IEEE division, the same bits on every engine (constitution III). Keeping the offset out of `RaceState` makes SC-001's "a debug offset changes the time of day only, the race's tick, car and road states staying deep-equal" true by construction, and keeps the race status sent online in a later slice unchanged. Pausing stops the day because nothing but the tick moves it.

**Alternatives**: a `dayOffset` field in `RaceState` (breaks the deep-equality of SC-001 and adds a debug value to the online status); a float share accumulated per tick (drifts, and the boundaries become inexact); the day clock in the loop (the loop reads the clock; the rules must not).

**Consumers of the day's constants** (`DAY_TICKS`, the phase starts, and the derived `SUNSET_S = 117`, the end of dusk): `timeOfDay` and `offsetForShare` (core); `skyAt` in `src/render/day-sky.ts` (the sun's and the moon's paths, the light handover windows, the stars' fades, the shadows' ramps, the colour keys, all written in seconds of the day from these constants, never as new literals); the snapshot's `day` block (`src/main.ts`); `?tod=` and `setTimeOfDay` (through `offsetForShare`); the unit tests of day-clock and day-sky; quickstart.md's tick numbers. A later slice that changes the day's length changes these constants and every consumer above follows.

## R2. Everything drawn is one pure function of the seconds into the day

**Decision**: `src/render/day-sky.ts` (no Three.js import, so Vitest can test it) exports `skyAt(seconds)` returning a plain `SkyState` (data-model.md): the sun's and the moon's elevation and side angle, the stars' visibility, the sky's top, horizon and mountain colours, the key light's source, colour and strength, the sky light's colour and strength, the light level, and the shadows' visibility and length. The stage calls it once per draw with the interpolated seconds; `src/render/backdrop-layout.ts` turns the elevations and side angles into on-screen places for the horizon share and aspect in use.

**Rationale**: SC-002, SC-003 and SC-004 are almost entirely about these numbers. With a pure function the unit tests check every second and every tick of two whole days, the day's turn included, so Web QA only confirms that the snapshot reports what was drawn. It also gives the later Reduce effects option and weather one place to change the look.

**Alternatives**: values computed inside the Three.js stage (testable only in a browser); a GLSL sky shader computing the colours (harder to report in the snapshot and to test; the vertex-coloured gradient of spec 001 already looks right).

## R3. The sun's path and its highest elevation (Code Reviewer note on spec line 110)

**Decision**: above the horizon (0 to 117 s, `u = t / 117`) the sun's elevation is `E_SUN × sin²(π u)` with **`E_SUN = 40°`**, highest at 58.5 s. Its side angle from the camera's heading is `φ = 60° × −cos(π u)`: −60° (left) at sunrise, 0° (straight ahead, behind the horizon) at its highest, +60° (right) at sunset. During the night it is below the horizon at `−20° × sin²(π (t − 117) / 63)`.

**Rationale**:

- SC-004 asks for shadows at most 1.5 heights long at the sun's highest: `cot(E) ≤ 1.5` needs `E ≥ atan(1 / 1.5) = 33.7°` (the reviewer's floor). 40° gives `cot 40° = 1.19`, a margin over the floor, while the sun still reads as a low, travelling sun and not a midday one overhead.
- `sin²` instead of `sin` makes the sun slow near the horizon: it takes 13.5 s to climb from 0° to 5° and 24.5 s to reach 15°. That is what lets the shadows fade in over 0° to 5° within FR-006's 0.1 per second (R7); with `sin` the sun would cross 0° to 5° in 4.7 s and the fade would change by 0.21 per second. Its fastest climb is `40° × π / 117 = 1.07°` per second, under the 3° bound.
- Shadow lengths that follow: 11.4 heights at 5° and 3.7 at 15° (SC-004 asks at least 3 at or under 15°).

**Alternatives**: 34° (meets the floor with no margin; a tuned colour key could not lower it); 60° (the shadows almost vanish at noon and the sun's climb is 1.6° per second, fine, but the low warm hours get shorter); a linear path (a kink at the highest point and a fast horizon crossing).

## R4. Where the sun and the moon are drawn on screen

**Decision**: the backdrop stays the screen-space layer of spec 001 (research R3 there). A body's centre is at `x = 0.5 − 0.3 × cos(π u)` (0.2 at its rise, 0.8 at its set, increasing the whole time it is up) and at `y = horizonShare − (horizonShare − PEAK_Y) × elevation / highest` with `PEAK_Y = 0.05` of the viewport height, so a body is on the horizon line at elevation 0 and at `PEAK_Y` at its highest. Below the horizon its disc is hidden (its place is free, FR-006). The sun's radius stays `0.035` of the height; the moon's is `0.028`. The moon's elevation is `E_MOON × sin²(π (t − 117) / 63)` with `E_MOON = 35°` during the night and `−20° × sin²(π t / 117)` during the day.

**Rationale**: the camera looks 58° down, so a true projection would put a 40° sun far above the screen; constitution VIII wants the day on the horizon band, so the place on screen is a presentation mapping from elevation and side angle, and the light's direction in the 3D scene uses the same `u` (R6), so they agree. With `PEAK_Y = 0.05` and radius 0.035, the disc's top stays 0.015 under the screen's top at every size, also on the title camera (horizon 0.32); at the narrowest aspect of spec 001's range (390 × 844, aspect 0.46) the horizontal radius is 0.076 and the disc at `x = 0.2` stays inside the left edge. FR-006's on-screen bound (0.02 of the screen per second): the sun moves at most `0.3 × π / 117 = 0.008` across and `0.27 × π / 117 = 0.007` up (title horizon); the moon, whose night is 63 s, at most `0.3 × π / 63 = 0.015` across and `0.27 × π / 63 = 0.013` up. Nothing depends on the road's curves: the backdrop and the light follow the camera, whose orientation never turns.

**Consumers of these constants** (`SKY_X_RISE = 0.2`, `SKY_X_SET = 0.8`, `PEAK_Y`, the two radii, `E_SUN`, `E_MOON`): `backdropLayout` (places and radii), `skyAt` (elevations and `φ`, whose sign must agree with `x − 0.5` for SC-004's shadow side), `backdrop.ts` (disc scale), the stage's `view.sunCentre` and `sky` snapshot, the light-geometry test (shadow side), the backdrop-layout test (discs inside the viewport at 1280 × 720, 390 × 844, 844 × 390 and 320 × 568, on the race's and the title's horizon shares and at every share of Play's camera move).

**Owner look note (not a gate)**: on `main` (v0.1.0) the sunrise sun stands right of the middle (`SUN_X = 0.62` in `src/render/backdrop-layout.ts`) and the light comes from the camera's right (`stage.ts`). This feature moves the sunrise sun to the left (x = 0.2) and the light with it, following the left-to-right crossing chosen in the spec's Clarifications; the shadows at the start of a race now fall to the right. It is a decided change, not a regression. SC-005's screenshots that show it: `tod=0.03` (sunrise) at 1280 × 720 and 390 × 844, and the screenshot of the same URL without `debug=1` (the race at its sunrise); the title screen at `tod=0.6` shows the sun low on the right, close to the old look, for comparison.

## R5. The sky's colours: a cyclic key table eased between keys

**Decision**: `skyAt` reads the sky's top colour, horizon colour, the mountains' colour, the sky light's colour and strength and the key light's colour from one table of keys in seconds of the day (data-model.md "Colour keys"), cyclic at 180 s, eased with smoothstep between neighbours. The backdrop's gradient keeps its four rows (top, middle, horizon, below); the middle row is the mix of the top and the horizon, written into the existing colour attribute on each draw. The mountains' material colour is set on each draw. Starting keys: sunrise warm at the horizon under a deep blue top (today's colours at 0 s), blue through full daylight, orange at 104 s, purple at the sunset (117 s), dark blue through the night, warming near the horizon from 165 s, back to the 0 s key at 180 s.

**Rationale**: a key table is what an owner can tune by eye, and with smoothstep the steepest change between two keys is `1.5 × Δ / gap` per second, so the table itself can be checked against FR-006: every channel's change between neighbours must satisfy `gap ≥ 15 × |Δ|` seconds (0.1 per second). A unit test checks that rule and, separately, samples every tick of two days. The mountains' colour is a darkened mix of the horizon colour, and a unit test checks SC-002's "darker than the sky's horizon colour" at every second.

**Alternatives**: a physical sky model (Rayleigh scattering: costly, hard to steer toward the game's own palette, and its colours are not the design's choice); colours computed from the sun's elevation alone (dawn and dusk would be the same colour, and the pre-dawn brightening of FR-004 has no sun to follow).

## R6. One key light for the sun and the moon (Code Reviewer note on spec line 95)

**Decision**: the stage keeps one `DirectionalLight`, the only shadow caster, which is the sun from 0 to 117 s and the moon from 117 to 180 s. Its strength (a share of the sun's highest, 2.6 in Three.js units, today's value) is the sun's `smoothstep(0, 24.5, t) × smoothstep(117, 92.5, t)` by day and the moon's `0.3 × smoothstep(117, 132, t) × smoothstep(180, 165, t)` by night, so it is 0 at both changes of owner. Its **colour is blended warm to cool over 112 to 122 s and cool to warm over 175 to 185 s (175 to 180 and 0 to 5 s of the next day)**, both windows centred on a change of owner where the strength is at most about 0.11 (sun at 112 s and 5 s) and 0.08 (moon at 122 s and 175 s); the colour is never swapped. Its direction is the sun's by day and the moon's by night and jumps at 117 s and 180 s, when its strength is 0 and the shadows are off (allowed by the reviewer and FR-006, which bounds directions only while the shadows' visibility is at least 0.2). The sky light (a `HemisphereLight`) takes the sky's colour and its strength from the key table.

**Rationale**: SC-003 bounds the snapshot's key colour per second; swapping from warm to cool at 117 s would move each channel by up to 0.6 at once. The warm and cool colours differ by up to 0.65 in a channel; eased with smoothstep over 10 s that would peak at `1.5 × 0.65 / 10 ≈ 0.1` per second, on the bound, so the blend is linear: at most `0.65 / 10 = 0.065` per second. One light keeps one shadow map and one shader variant all day: toggling `castShadow` or adding a second light would recompile every material at sunset (a visible hitch) and double the shadow pass.

**Alternatives**: two directional lights cross-fading (two shadow maps or a recompile when one stops casting); swapping the colour at zero strength (breaks SC-003 as reported, even if invisible).

## R7. Shadows: visibility, length, and the shadow camera (Code Reviewer note on spec line 92)

**Decision**: the shadows' visibility rises linearly in time from 0 at the sun's rise to 1 at 13 s, just before the sun reaches 5° (13.5 s), so a sample at exactly 5° never falls on the ramp; it stays 1 and falls linearly from 1 at 104 s to 0 at 117 s; it is 0 through the night. It drives `light.shadow.intensity` (Three.js 0.187), so `castShadow` stays on all day (R6). Their length is reported as `cot(elevation)` heights while visible. The shadow camera keeps its 16 m square (`SHADOW_HALF_SIZE = 8`) and 1024² map; the light stands **60 m** from the car (was 40 m) with the shadow camera's far plane at **120 m** (was 80 m), and `shadow.normalBias = 0.02` (starting value) for the grazing light near the horizon.

**Rationale**: the visibility ramp changes by `1 / 13 = 0.077` per second, under FR-006's 0.1, and it is 1 whenever the sun is at 5° or more (SC-004). On the shadow area, checked against `stage.ts` rather than assumed: a directional light's shadow camera is an orthographic box perpendicular to the light, so its 16 m square covers 16 m of ground across the shadows but `16 / sin(e)` metres along them, centred on the car: 184 m at 5°, 62 m at 15°, 25 m at 40°. The car's shadow at 5° is `1.65 × cot 5° = 18.9 m` long (the reviewer's 16 m was for a 1.4 m car), well inside that footprint, so the square is not what would cut it. What would is the depth range: with the light 40 m away and the far plane at 80 m, ground beyond 40 m from the car along the light is dropped, close enough to the shadow of a tree 6 m tall at 5° (`5.4 × cot 5° ≈ 62 m` for the canopy's top) to clip it. 60 m and 120 m keep every receiver within 60 m of the car in range. A unit test of the pure `lightGeometry` (data-model.md) checks that the ends of the car's shadow and of a 6 m tree's shadow beside the road lie inside the box and the depth range at 5°, 15° and 40° and at side angles −60°, 0° and +60°; the frame cost does not change (one shadow pass, same map size). Texel size along the shadow at 5° is `16 / 1024 / sin 5° ≈ 0.18 m`, soft but readable under PCF.

**Coverage across the light (slice 1 correction)**: the 16 m square also bounds the shadows across the light: scenery more than 8 m from the light's axis around the car casts no shadow, as on `main` (a tree 10 m to the side at a light straight ahead is outside it), so the unit test checks the car and a tree whose shadow crosses the road near the car; wider coverage is a later look question for the owner.

**Alternatives**: a 2048² map or a larger square (more GPU time on a mid-range phone for no visible gain); following the shadow's direction with an offset target (unneeded, the footprint is already elongated along it); cascaded shadow maps (far beyond the spec's needs).

## R8. Light level and the night floor

**Decision**: `skyAt` computes the light level as `(key strength × KEY_MAX × max(0, sin(key elevation)) × luminance(key colour) + sky strength × SKY_MAX × luminance(sky light colour)) / the same at 58.5 s`, the light on a level white surface facing up (Three.js: a directional light gives `colour × intensity × cos(incidence)`, a hemisphere light gives its sky colour × intensity on an upward normal). Starting values: `KEY_MAX = 2.6`, `SKY_MAX = 1.6` (today's), the night sky light at strength 0.85 with colour `#8494cc`, which gives a night level near 0.3 before the moon is up. A unit test checks over every second of a day: level 1 at 58.5 s, never below 0.25, and every night value below every full-daylight value (SC-004).

**Rationale**: the spec defines the level from the game's own light values, not pixels; this is that definition written down. The floor holds with the key light at 0 (at 117 s and 180 s), so the sky light alone carries it.

## R9. The night sky: stars and the moon, made once

**Decision**: 160 stars as one `Points` geometry in the backdrop, their places drawn once at load from `createRng` with a fixed constant seed (not the race's, so every race has the same sky) as `(x, v)` with `v` a share of the sky band above the horizon, so they follow the horizon share; a `PointsMaterial` with `sizeAttenuation: false`, `transparent`, its opacity the stars' visibility and the object hidden while it is 0. The stars' visibility rises linearly from 117 to 132 s, is 1 until 165 s and falls linearly to 0 at 178 s (at most `1 / 13 = 0.077` per second; 1 at 148.5 s, 0.08 at 177 s and 0 at 179 s, so lower than at 148.5 s as SC-002 asks, and 0 from 0 to 90 s). The moon is a second disc sharing the sun's `CircleGeometry`, pale (`#e8ecff`). Both are drawn before the mountains, so bodies rise and set behind them.

**Rationale**: FR-003 and FR-007: original shapes by code, created once, nothing growing with time. The fixed seed keeps presentation deterministic without tying it to the race.

## R10. The debug jump: `?tod=` and `__dawn.setTimeOfDay(share)`

**Decision**: `readUrlFlags` gains `tod: number | undefined`, set only with `?debug=1` and a decimal string that parses to `0 ≤ f < 1` (`/^(0(\.\d+)?|\.\d+)$/`); anything else is undefined, as `?seed=` is. `src/main.ts` holds `dayStartOffset = flags.tod === undefined ? 0 : offsetForShare(0, flags.tod)` and `dayOffset`, reset to `dayStartOffset` by every new drive (the first screen's picture at load, the title drive at `openTitle`, the race at Play or at load with `?race=1`), and passes it to `stage.setDayOffset`. `__dawn.setTimeOfDay(share)` accepts only a finite number with `0 ≤ share < 1` (`isDayShare`); it sets `dayOffset = offsetForShare(currentTick, share)` for the drive on screen (tick 0 on the first screen) and calls `stage.redraw()` at once, so the picture shows it within one frame, also paused. On `no-webgl` it does nothing. The race's tick, car and road are untouched.

**Rationale**: the spec's FR-008 and the names it leaves to the plan. Integer offsets keep the jump exact and deterministic. The title drive and Play's race each start their day at `?tod`'s share, as the spec's Clarifications ask ("every drive").

**Alternatives**: a jump by phase name (spec Later); stepping the race to the time (moves the car and the road, which the spec forbids).

## R11. The loop draws the day between two ticks

**Decision**: `CarPose` gains `tick`, interpolated by the loop between the previous and current ticks like the distance; the stage computes the seconds into the day from `pose.tick + dayOffset`. The first screen draws `tick: 0`.

**Rationale**: the day moves once per tick (1/60 s) and the sky would step visibly only at very slow rates, but interpolating costs nothing and keeps the sky in step with the car's pose. The snapshot's `day` block reports the state's integer tick (what the rules see); `sky` reports what was last drawn; both agree while paused, which is when Web QA reads them.

## R12. Memory and frame cost

**Decision**: every geometry, material and texture of this feature (the star points, the moon disc on the sun's geometry, the colour attribute already present) is created once with the backdrop; each draw writes uniforms, colours, positions and scales only. No `castShadow` toggling, no material recompiles. The SC-006 check stays `renderer.info.memory` over a 3-minute race. Per draw the stage adds two `Points`/disc draw calls and one `skyAt` call.

## R13. What a player sees per slice, and the title screen

**Decision**: the title screen needs no code of its own: its drive has ticks like the race, so the stage draws its day from its tick, starting at sunrise at `openTitle` (spec 003's drive starts at tick 0). The first screen draws tick 0. Play creates a race at tick 0, so its day starts at sunrise and spec 003's cross-fade carries the picture over. Slice 2 (see tasks.md) moves the sky and the bodies while the scene's light stays spec 001's fixed sunrise light until slice 3: for one slice on `main` the road keeps its sunrise lighting under a moving sky; this is noted on the slice's PR for the owner.
