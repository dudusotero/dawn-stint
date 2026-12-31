# Feature Specification: Light and dark bands on the ground, the shoulders and the barrier, so the speed shows

**Feature Branch**: `dudusotero/055-speed-bands`

**Created**: 2026-12-31

**Status**: Draft

**Input**: GitHub issue #242, "Light and dark bands on the ground, the shoulders and the barrier, so the speed shows" (author: the owner). A friend who tested the game said 200 km/h does not feel fast: the ground, the shoulders and the barrier are one flat colour each, so beside the road nothing changes from one frame to the next until a tree comes by (the issue measured a median change of 0.00 brightness levels at the two edges of the screen on 24 frames of the desert at 1280 × 720). Its "What the owner approved (2026-12-31)", "Details to keep", "Acceptance" and "Release" sections are the owner's decisions and are carried here as written, not reopened: soft light and dark bands across the ground (16 m, 12 %), both shoulders (6 m, 12 %) and the barrier's rails (8 m, 22 %), which come toward the car exactly as fast as it drives.

**Context** (read in the code of `main` at `604f9b4`): the lanes are 3 × 3.5 m, the shoulder 2.5 m wide beyond the outer edge line (5.25 to 7.75 m from the centre line) and the barrier's inner face 8.0 m from the centre line (`src/core/road.ts:13-23`); the barrier's posts stand every 4 m of road distance (`POST_STEP`, `src/render/props.ts:36`); the top speed is 40 m/s (200 km/h shown) and the nitro's 56 m/s (280 km/h shown, `NITRO_SPEED`, `src/core/car.ts:50`); the camera never turns (spec 001, tilt 58°, rotation 12°) and the road turns at most 7° from the world's z through the drawn window (the issue); the officer of a speed trap stands on the right shoulder, 7.0 m right of the centre line (spec 031). The ground's colour per place is spec 042's (`place-look.ts`), the barrier's snow two-tone spec 018's (`BARRIER_SNOW`), Reduce effects spec 008's option, and the debug snapshot already reports `renderer.drawCalls` and `renderer.programs`.

## Clarifications

### Session 2026-12-31

- Q: "Fixed to the ground, it never slides": how exact must that be? → A: A point of the ground keeps its place in the pattern within 0.9 m from the horizon until it is behind the car, at every road heading up to 7° (the issue's figure for taking the driven distance for the car's z at the road's widest heading), and exactly where the road runs along the world's z (heading 0°). 0.9 m is less than a third of the smallest half period (3 m), so no band is seen to slide (FR-002, SC-001). (auto-answered by agent)
- Q: "At every hour" for the flash limit: which hours are measured? → A: Midday, the brightest ground of the day (the issue's own address `tod=0.25`), in the four places, and full snow; the bands scale the surface's colour before the light, so a darker hour or the headlights (at most about 1.04 of the light near the car, spec 008) cannot give a larger step than midday. Night is looked at, not measured (FR-004, SC-002). (auto-answered by agent)
- Q: How is "no difference beyond the noise" in frame time decided? → A: The median frame time over the same 20 s run differs from `main`'s by no more than 5 % or 0.5 ms, whichever is larger, at 390 × 664 with the processor slowed 6 times, in GPU-drawn Chromium (`--use-angle=d3d11`, CPU throttling rate 6). The repository has no earlier frame-time rule (spec 053 used a 10 % frame-rate check), so this one is set here (SC-003). (auto-answered by agent)
- Q: Must each rail segment have its post exactly in its middle? → A: No. "Segments of 4 m, one post in the middle of each" says what the rails look like: the bands run across the world's z while the posts stand at road distances, so in a curve they part slightly; nothing aligns them (FR-001, Assumptions). (auto-answered by agent)
- Q: How does the snow's quarter strength follow the snow's ramp? → A: At each point the ground's and the shoulders' amount is today's amount × (1 − 0.75 × the snow's cover drawn at that point, spec 018's cover from 0 to 1 with its look-ahead, not the material's whiteness, which stops at 0.9 on the ground and 0.85 on the shoulders), so it falls with spec 018's own ramp and look-ahead, farther ground first, and is a quarter (3 %) on full snow (cover 1). The rails keep their 22 % on every part, the snow-tinted ones included (FR-005). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The speed shows beside the road (Priority: P1)

The player drives at 200 km/h and sees the ground, the shoulders and the barrier's rails move: soft light and dark bands come toward the car exactly as fast as it drives, like a mown field, sand ripples or paving, slabs of 3 m on the shoulders and segments of 4 m on the rails. On the nitro they rush in faster, and when the car slows after a crash or on the shoulder they slow with it.

**Why this priority**: it is the whole feature: today most of the picture shows no movement, so the speed does not feel fast.

**Independent Test**: play a race from the title screen in the four places (`?debug=1&seed=104&place=desert&tod=0.25`, then `place=country`, `coast` and `city`), watch in real time on a straight and in a curve, at top speed and on the nitro, and see the bands stay put on the ground while the car drives over them.

**Acceptance Scenarios**:

1. **Given** a race at top speed in any of the four places, **When** the player watches the ground beside the road, **Then** light and dark bands 16 m long (8 m each) come toward the car at its speed, the shoulders show 3 m slabs and the rails 4 m segments.
2. **Given** a curve, **When** the car drives through it, **Then** the bands stay where they are on the ground: they do not slide, jump or turn with the car.
3. **Given** a change of place, **When** the car crosses it, **Then** the ground's colour blends as today and the bands keep their place across it.
4. **Given** the nitro (280 km/h shown), **When** the frame rate is 20 frames a second or more, **Then** every band moves less than half its period per frame, so none seems to run backwards.
5. **Given** the far ground near the horizon, **When** the car drives, **Then** nothing shimmers: the bands fade to the plain colour where they would be too thin to draw cleanly.
6. **Given** the player's pause or a car standing still, **When** the picture is drawn, **Then** the bands stand still.

---

### User Story 2 - Comfortable at every hour, in every weather (Priority: P1)

The bands never flash, never hide the road and act like the surface they are drawn on: the light of the hour, the headlights, the shadows and the fog act on them as on everything else; on snow they stay on the white ground at a quarter of their strength, like snow swept by the wind. The road, the beach, the sea, the pavements and the squares look as today, and the officer, the police car and the radar's beam stand out from the shoulder as today.

**Why this priority**: bands that flashed or blurred the road would make the game worse to play; the owner made these limits part of the approval.

**Independent Test**: at midday in the desert (the brightest ground), at night (`?debug=1&seed=104&tod=0.72`), through seed 7's snow (20 s to 43 s, `?debug=1&seed=7`) and at the officer of `?debug=1&day=2&seed=162` around tick 15 895, compare light and dark bands and the road with `main`.

**Acceptance Scenarios**:

1. **Given** midday in any place, **When** a light band and the next dark band of the ground or a shoulder are measured, **Then** their relative luminance differs by less than 0.1.
2. **Given** the snow coming and going, **When** the ground whitens, **Then** the ground's and the shoulders' bands fade with it to a quarter of their strength on full snow and come back as it melts; the rails keep theirs.
3. **Given** night, **When** the headlights light the shoulder and the rail, **Then** the bands show inside the beam as part of the surface and are dark outside it like the rest; in fog they fade with the rest.
4. **Given** a speed trap, **When** the officer stands on the shoulder and the beam crosses the road, **Then** the officer, the trap car and the beam stand out on a light band and on a dark band as they do today on the plain shoulder.
5. **Given** any place, **When** the bands are on, **Then** the asphalt, the lane dashes, the edge lines, the beach, the sea, the pavement and the squares are unchanged.

---

### User Story 3 - Everywhere the road is drawn, and plain with Reduce effects (Priority: P2)

The bands are on the race, on the menu's drive behind the title screens, while watching another player and in the arrest scene; the still first screen shows them standing still. Reduce effects keeps today's plain colours.

**Why this priority**: the road should look the same wherever it is drawn; Reduce effects already promises a simpler picture.

**Independent Test**: open the game, look at the first screen and the menu, play, give up from the pause, watch an online race, get busted (`?debug=1&seed=55`, busted at tick 999); then turn Reduce effects on in Options and see plain colours at once.

**Acceptance Scenarios**:

1. **Given** the menu's drive, a watched race or the arrest scene, **When** the road is drawn, **Then** the bands are drawn as in a race and move with the car drawn (the title drive's, the followed player's, the arrested car's).
2. **Given** the first screen, **When** it shows, **Then** the bands are drawn standing still.
3. **Given** Reduce effects on, **When** any of these is drawn, **Then** the ground, the shoulders and the rails have today's plain colours; switching the option changes the picture on the next frame.
4. **Given** Play, a return to the menu or a change of the watched player, **When** the picture changes, **Then** nothing of the bands' own is needed: they may start at another place.

### Edge Cases

- A crash, the shoulder's or the barrier's slowing, the arrest scene's stop: the bands slow and stop with the car drawn, because they follow its distance.
- A change of place under the snow or at night: the colour, the snow and the light blend as today; the bands' place does not change.
- Reduce effects switched from Options during a paused race: the race comes back with plain colours, and no shader program is compiled for it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the bands; owner's table)**: The ground (in every place, including across a change of place), both shoulders and the barrier's rails MUST each show alternate light and dark bands across the road, the light band the surface's own colour × (1 + amount) and the dark band × (1 − amount), the two halves of a period equal, so the mean over a period is today's plain colour. The periods and amounts are named constants, tuned after playing: ground 16 m and 12 %, shoulders 6 m and 12 % (slabs of 3 m), rails 8 m and 22 % (segments of 4 m). The pattern of all three MUST repeat every 48 m (a whole number of each period) with no jump. The posts, the road and everything else keep their colours (FR-006).
- **FR-002 (fixed to the ground; owner's "Fixed to the ground")**: The bands MUST lie across the world's z (the camera never turns and the road turns at most 7° through them, so they need no curvature) and come toward the car exactly as fast as the car drawn drives. A point of the ground keeps its place in the pattern within 0.9 m from the horizon until it is behind the car at any road heading up to 7°, exactly where the road runs along the world's z (heading 0°), and across a change of place; nothing in the pattern slides, jumps or turns with the car. They stand still whenever the car drawn stands still (the first screen, the pause, the end of the arrest scene). At the nitro's 56 m/s and 20 frames a second a band moves 2.8 m per frame, less than half the smallest period (3 m), so it never seems to run backwards.
- **FR-003 (soft, and quiet far away; owner's "Soft, and quiet far away")**: A band's edges MUST be smooth at every distance (about 0.7 pixel to each side of the edge), and the bands MUST fade to the plain colour where a period becomes too thin on screen to draw cleanly: starting where a period covers about 8 pixels and plain at about 3 pixels (named thresholds; the issue's tested values), so nothing shimmers near the horizon.
- **FR-004 (never a flash; owner's "Never a flash", WCAG 2.3.1)**: On the ground and the shoulders the relative luminance of the picture MUST differ by less than 0.1 between a light band and the next dark band, in every place and at every hour. The rails may differ by more (0.19 at midday) because they are thin lines: they MUST cover less than 25 % of any block of 341 × 256 pixels (the issue measured at most 2.2 % at 1280 × 720, about 1 % of the picture).
- **FR-005 (snow, night, fog and light; owner's "Snow" and "Night, fog and light")**: The bands MUST be part of the surface's colour, applied after the snow's whitening and before the light, so the light of the hour, the headlights, the shadows (the sun's and the vehicles' soft ones) and the fog act on them as on the rest of the surface. On the ground and the shoulders the amount MUST be × (1 − 0.75 × the snow's cover drawn at each point), a quarter (3 %) at full cover, following spec 018's own ramp and look-ahead as the snow comes and goes; the rails keep their full amount, on their snow-tinted parts too.
- **FR-006 (the road stays readable; owner's "The road stays readable")**: The asphalt, the lane dashes, the edge lines, the radar stretch's band, the beach, the sea, the pavement with its kerb and the city's squares MUST be drawn exactly as today, and so MUST every vehicle, ghost, canister, the officer, the trap sign and the radar's beam; the officer, the trap car and the beam MUST stand out on a light and on a dark shoulder band as they do on today's plain shoulder.
- **FR-007 (everywhere the road is drawn, and Reduce effects; owner's "Everywhere", "Reduce effects", "Transitions")**: The bands MUST be drawn wherever the road is drawn: the race, the menu's drive (behind the title screen and every screen over it), the watched race (following the followed player) and the arrest scene; the still first screen draws them standing still. Play, a return to the menu and a change of the watched player need nothing of the bands' own (they may start at another place). With Reduce effects on, the ground, the shoulders and the rails MUST have today's plain colours, and switching the option MUST take effect on the next frame without compiling a program.
- **FR-008 (presentation only, cost, debug view and docs; constitution III, VII; owner's "No texture…", "Nothing in the rules…", "No new achievement")**: The bands are presentation only: nothing in the rules, `src/core/` or `RaceState` changes, the same seed and commands give the same race, the online protocol and the relay are unchanged, no saved data is added or changed, no achievement and no player-facing string is added. They MUST add no texture, no mesh and no draw call, at most one shader program, compiled at load and never during play, and no per-frame allocation (one shared value written per frame). With `?debug=1` the snapshot MUST report a `bands` block on every screen that draws the scene: whether they are on (off with Reduce effects), each surface's period and amount, the shift drawn (metres, 0 to 48) and the snow's strength share at the car (1 − 0.75 × the cover at the car, 1 to 0.25). The build PR MUST also update `docs/game-design.md` (Reduce effects, User Story 3 scenario 8 and FR-057; the look of the ground, the shoulders and the barrier), the agent guide (`CLAUDE.md`) and its quick addresses for each case of SC-004.

### Key Entities

- **Band set** (presentation only, never in the race state): for each of the three surfaces a period (m) and an amount (share), the common 48 m repeat, the fade thresholds in pixels per period, and the snow's quarter strength; read with the car drawn's distance to give the shift drawn.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002, FR-003; unit tests on the pure part, no Three.js): (a) a ground point seen from the horizon (52 m ahead) until 20 m behind the car, with the car driving at 0 to 56 m/s and the road at headings 0° to 7°, keeps its place in each surface's pattern within 0.9 m, and exactly at 0°; (b) the mean of each surface's shade over one period equals the plain colour within 0.1 %; (c) the shade at shift s and s + 48 m is the same, continuously across the wrap, for every surface; (d) at 56 m/s and 20 frames a second the movement per frame (2.8 m) is less than half of each period (3 m, 4 m and 8 m); (e) the fade is 0 below 3 pixels per period, full above 8, and the snow's share is 1 at cover 0 and 0.25 at cover 1.
- **SC-002** (FR-004, FR-005; the build PR reports the numbers): relative luminance (WCAG, from the sRGB pixels of a paused screenshot, a patch of at least 6 × 6 CSS pixels wholly inside each band, a light and the next dark band side by side near the car) of the ground and of the shoulders at midday (`tod=0.25`) in the four places, and on full snow: every step is below 0.1 (expected from the issue: desert 0.07 (0.24 against 0.31), city 0.06, coast 0.05, country 0.03, shoulders 0.04, full snow 0.03). The rails' largest share of any 341 × 256 pixel block is below 25 % at 1280 × 720 and at 390 × 664 (the issue measured at most 2.2 % at 1280 × 720; the build PR reports the number).
- **SC-003** (FR-007, FR-008; Web QA once, counts from the snapshot): at the same address and paused tick as `main` (seed 104 in the four places at midday, at night and on seed 7's full snow), the draw calls, textures and geometries equal `main`'s and the programs are at most `main`'s + 1; switching Reduce effects compiles no program. Frame time at 390 × 664 with the processor slowed 6 times (GPU-drawn Chromium, `--use-angle=d3d11`, CPU throttling rate 6, the same 20 s seeded run from Play on both builds): the median differs from `main`'s by no more than 5 % or 0.5 ms, whichever is larger.
- **SC-004** (FR-001 to FR-007; Web QA in real time, not only with `step()`, each scenario once, screenshots and console attached): at 1280 × 720 by keyboard and by touch at 390 × 664, 360 × 640 and 844 × 390, the bands are seen in the four places at midday, at night, as seed 7's snow comes and goes (20 s to 43 s), in a curve, on the nitro, with the officer on the shoulder and the beam (`?debug=1&day=2&seed=162` around tick 15 895), on the menu, on the first screen (still) and with Reduce effects (plain); one look in WebKit. Addresses from the title screen with Play: `?debug=1&seed=104&place=desert&tod=0.25` (also `place=country`, `coast` and `city`), `?debug=1&seed=104&tod=0.72`, `?debug=1&seed=7`, `?debug=1&day=2&seed=162`.
- **SC-005** (FR-006; Web QA once): at the same paused tick and address as `main`, the pixels of the asphalt, the dashes, the edge lines, the beach, the sea and the pavement away from the bands' surfaces differ by at most 1 level per channel from `main`'s, and the officer, the trap car and the beam are each seen whole and distinct on a light and on a dark shoulder band (screenshots at 1280 × 720 and 390 × 664).
- **SC-006** (FR-008; CI): the core's tests and fixtures pass unchanged (`tests/core/fixtures/day-one-main.json`, `places-race-main.json`), and the PR's diff touches nothing under `src/core/`, `src/net/protocol.ts`, `src/save/` or `worker/`.

## Assumptions

- The issue's numbers are carried as written; they were measured on a tested version on the code of v0.39.0 (`main` at `604f9b4` is v0.39.0 plus a spec) and are expectations, not requirements, where SC-002 says "expected".
- "Looks like a mown field, sand ripples, paving", "slabs of 3 m" and "segments of 4 m, one post in the middle of each" describe the look; no alignment of the bands with the posts or with any object is required (Clarifications).
- The 0.9 m bound on a point's place in the pattern is the issue's own error for taking the driven distance for the car's z; the plan may do better (Clarifications).
- Midday is the hour with the largest steps, so the flash limit is measured there and on full snow; the headlights cannot exceed it (Clarifications).
- The 341 × 256 block is WCAG 2.3.1's area for a 1024 × 768 screen, applied to the screenshot's CSS pixels at each size measured.
- Frame time: no earlier frame-time rule exists in the specs, so "no difference beyond the noise" is the median over the same 20 s seeded run within 5 % or 0.5 ms, whichever is larger (Clarifications). The issue's GPU-limited measure (5.3 ms with and without the bands on a 5120 × 2880 canvas) is information.
- At most one more shader program is the issue's measured cost ("one shader program and one shared uniform"); the owner's ban names textures, meshes and draw calls.
- The `bands` block of the snapshot is the debug view constitution III asks of every feature; it is not a player-facing change.
- Notes for the plan (the issue's "Work already done", a hint, not a requirement): colour × (1 + amount × (light ? 1 : −1)) after the snow's mix and before the lights, with `u = (z ahead of the car + distance driven mod 48) / period`, light where `abs(fract(u) − 0.5) > 0.25`, the edge 0.7 pixel to each side by `fwidth(u)`, and a fade from `fwidth(u)` 0.12 to 0.35.
- Release: a version of its own; nothing waits for it to be published (issue's "Release").

### Out of scope

- Tried by the owner and left out: posts along the road (hardly seen), wind lines at normal speed (they look like rain, and belong to the nitro) and a closer camera (it shows less of the road ahead).
- Bands on the asphalt, the beach, the sea, the pavement or the squares; any change to the camera, the speeds or the rules.

### Builds on / extends (amends no merged spec)

No line of a merged spec becomes false; these are extended:

- Spec 002 FR-004 and spec 010 FR-001 (the shoulder, the barrier and the palette): every surface keeps its palette swatch as its base colour; the bands scale it, as the light already does (FR-001, FR-005).
- Spec 042 FR-002 (the ground's colour per place, blended along a change): unchanged; the bands lie over it and keep their place across a change (FR-002).
- Specs 009 and 018 (the snow's whitening, its ramp and look-ahead, the barrier's two tones) and spec 053 (the closed sky): unchanged; the ground's and the shoulders' bands follow spec 018's snow cover (FR-005).
- Spec 008 FR-007 (Reduce effects) and FR-006: extended by one more reduction, the plain ground, shoulders and rails (FR-007); the night share, the beam and the lamps unchanged.
- Specs 026, 031, 036 and 037 (the trap car, the officer, the radar's beam), specs 028, 030 and 054 (the arrest scene), specs 013 and 047 (watching) and specs 003 and 053 (the menu's drive, the first screen): unchanged; the bands are drawn under them (FR-006, FR-007).

## Later

- Frame rates under about 19 frames a second on the nitro, where the shoulders' 6 m bands could seem to run backwards.
- Bands or a similar cue on the pavement, the beach or the asphalt.
