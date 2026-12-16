# Feature Specification: The base scene (camera, curved ground, horizon and a car on the road)

**Feature Branch**: `001-base-scene`

**Created**: 2026-12-16

**Status**: Draft

**Input**: GitHub issue #1, "The base scene: the camera, the curved ground, the horizon and a car on the road" (roadmap slice 1 of `docs/game-design.md`, section 12). The page replaces its placeholder with the game's 3D scene, standing still, so the owner can judge the camera and the horizon on a computer and on a phone before anything moves.

## Clarifications

### Session 2026-12-16

Every answer below was chosen by the agent from the issue, `docs/game-design.md`, the constitution and the code, with no one asked; each is an assumption the Code Reviewer or the owner may overturn.

- Q: Does "a horizon band of 15% to 20% of the screen height" mean the horizon line's distance from the top of the viewport? → A: Yes: the horizon line sits at 15% to 20% of the viewport height from the top, and the sky, the sun and the mountains fill the band above it. (auto-answered by agent)
- Q: Is the sketch's "rotation 12°" a turn about the vertical axis (the camera's heading differs from the road's) or a roll of the picture? → A: A turn about the vertical axis, so the horizon stays level and the road crosses the screen on a diagonal, as in the concept images. (auto-answered by agent)
- Q: In which language does the no-WebGL message show, given that there is no language selector yet? → A: In the language the code already picks (`pickLanguage`: Portuguese when the browser's first language is Portuguese, English otherwise, design FR-061), with both texts in `src/ui/text.ts`. (auto-answered by agent)
- Q: Are the trees and rocks placed from the seed or in one fixed layout? → A: From the seed only (the same seed gives the same scenery), always beyond the barriers, as design FR-015 and FR-072 ask; the road itself is straight and does not depend on the seed in this slice. (auto-answered by agent)
- Q: What does the snapshot's `scene` report now that the placeholder title is gone? → A: `race` for the still race scene and `no-webgl` when the message shows; readiness of the car model is a separate value. (auto-answered by agent)
- 2026-12-16, owner decision (taken by default, noted on issue #1): the road and the ground go down behind the horizon line, while the tops of trees, rocks and barriers near the horizon distance may show above it, as in the concept images. US1 acceptance scenario 2 and SC-002 are checked on the road and the ground only.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the race scene standing still (Priority: P1)

The owner opens the game's page on a computer or a phone and, instead of the placeholder title, sees the scene the race will happen in: a straight three-lane road crossing the screen on a gentle diagonal toward the horizon, the player's car standing on the middle lane in the bottom half, a few trees and rocks beside the road, and at the top a band of sky with a low sun and distant mountains in sunrise light. The ground curves away, so the road and the landscape go down behind the horizon instead of running to the top edge of the screen. Nothing moves yet.

**Why this priority**: the camera and the horizon are the heart of the game (constitution VIII) and every later slice is drawn through them; the owner wants to judge them before anything else is built.

**Independent test**: open the production build with `?debug=1&seed=1` at 1280 × 720, 390 × 844 and 844 × 390; compare the snapshot's numbers with the acceptance values below and look at a screenshot of each size.

**Acceptance scenarios**:

1. **Given** the page at 1280 × 720, 390 × 844 or 844 × 390, **When** the scene is ready, **Then** the horizon line is at 15% to 20% of the viewport height from the top, the car is wholly on screen in the bottom half, and the road's centre line runs on a diagonal toward the horizon.
2. **Given** the scene at any of those sizes, **When** the owner follows the road and the landscape toward the top of the screen, **Then** the road and the ground go down behind the horizon line and never reach the top edge of the screen; above the horizon line there are the sky, the sun and the mountains, and only the tops of trees, rocks and barriers near the horizon distance may show above it, as in the concept images.
3. **Given** the scene at any of those sizes, **When** the owner looks at the top band, **Then** they see the sky in sunrise colours, a low sun above the horizon and a line of distant mountains, and the horizon line is level across the whole width.

---

### User Story 2 - Turn the phone or resize the window (Priority: P1)

The owner turns the phone from portrait to landscape, or resizes the browser window, and the scene rearranges itself at once, without reloading, keeping the same picture: the horizon in its band, the car in the bottom half, the road on its diagonal.

**Why this priority**: the game is played in portrait and in landscape (constitution VII, FR-056); a scene that holds only at its first size is not done.

**Independent test**: in one page, change the viewport through 1280 × 720 → 390 × 844 → 844 × 390 → 1280 × 720 and read the snapshot after each change.

**Acceptance scenarios**:

1. **Given** the scene at one size, **When** the viewport changes to another of the three sizes, **Then** within 1 second scenarios 1 and 2 of User Story 1 hold again, and the page has not reloaded.

---

### User Story 3 - A browser without 3D (Priority: P2)

Someone opens the game in a browser where 3D graphics (WebGL) are not available. Instead of a blank page they see a short message, in their browser's language, saying that the game needs 3D graphics.

**Why this priority**: it happens on real devices (3D turned off, blocked drivers, some locked-down browsers) and a blank page looks like a broken game.

**Independent test**: open the production build with `?debug=1` in Chromium launched with its 3D APIs disabled, once with the browser language set to English and once to Portuguese.

**Acceptance scenarios**:

1. **Given** a browser without WebGL in English, **When** the page loads, **Then** the English message shows on the sky-coloured page, there is no blank page and no uncaught error.
2. **Given** a browser without WebGL in Portuguese, **When** the page loads, **Then** the Portuguese message shows.

---

### Edge Cases

- A phone's browser bar shows or hides and changes the visible height: it is a resize like any other and the scene follows it (User Story 2).
- A phone with a device pixel ratio of 3: the drawing resolution stays at the cap (FR-007), so the picture is the same and the phone does not draw three times as many pixels per side.
- On a slow mobile connection the car model arrives after the rest of the scene: the scene is drawn without the car until the model arrives, then the car appears in its place; the snapshot reports the scene as not ready until then, and no error is raised.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (scene content; design FR-013, FR-015, FR-040, FR-070): The page MUST show, in place of today's placeholder title and with no text over the scene, a still 3D scene with: a straight road of 3 lanes, with dashed lines between the lanes and a solid line at each edge, a shoulder on each side and a low barrier beyond each shoulder; the player's car standing on the centre of the middle lane, facing along the road toward the horizon; a few simple trees and rocks on both sides of the road, all beyond the barriers, from beside the car to beyond the horizon; and a top band with the sky, a low sun just above the horizon and a line of distant mountains, in one fixed sunrise light in which the sun lights the scene and the car casts a shadow on the road. The sun's direction and the sky colours do not change in this slice (the day cycle is slice 3).
- **FR-002** (camera; design FR-050, FR-051, section 8): The camera MUST be high, tilted down and rotated about the vertical axis relative to the road, with a fixed orientation, so that the road crosses the screen on a gentle diagonal and the car is in the bottom half. Its tilt (58° from horizontal, 90° being straight down) and rotation (12°) start from the owner-approved sketch values of section 8 and are the same at every viewport size; the sketch's distance (52) and curvature (11) have no units, and the build turns them into metres; the distance to the car and the field of view MAY adapt to the viewport's aspect ratio to keep the composition of FR-003. The build's PR MUST write the final camera values in real units (tilt and rotation in degrees, distance in metres, vertical field of view in degrees, the ground's bend as a radius in metres) into the Camera row of section 8 of `docs/game-design.md`, and MUST record there any value that had to change from the sketch to meet the horizon band, with the reason.
- **FR-003** (curved ground and horizon; design FR-040, FR-052, FR-056, constitution VIII): The ground MUST bend away from the camera so that the horizon is a straight, level line across the whole width of the screen at 15% to 20% of the viewport height from the top, and the road and the scenery are drawn beyond the horizon distance, so that the horizon hides them rather than their own end or the top edge of the screen. This MUST hold at 1280 × 720, 390 × 844 and 844 × 390 and at every viewport whose aspect ratio lies between those of 390 × 844 and 844 × 390, together with: the car wholly on screen in the bottom half, the road's full width at the car (barrier to barrier) on screen, the sun on screen above the horizon line, and the road's centre line between 5° and 45° from the screen's vertical.
- **FR-004** (resize and rotation; design FR-056): When the viewport changes size or orientation, the scene MUST rearrange itself without reloading the page and meet FR-003 again within 1 second of the change.
- **FR-005** (rules and picture apart; constitution III and VIII, design FR-047, FR-052): The road's layout (number of lanes, lane width, shoulder width and the barriers' distance from the centre line, in metres) and the car's place (its lane, its position along and across the road in metres) MUST be plain serializable data in the core, covered by unit tests, with the car narrower than its lane with room on both sides. The scenery's placement MUST depend only on the seed (the same seed gives the same trees and rocks in the same places) and keep every object beyond the barriers. The ground's bend, the sky, the sun and the light are presentation only: they change no core value, and the core values are the same at every viewport size.
- **FR-006** (assets; constitution II): Every model in the scene MUST be reached through a visual key in the asset manifest (`src/assets/manifest.ts`, new in this slice), so a model can be swapped without changing the scene. The player's car key MUST point to the Kenney Car Kit model `sedan-sports` already in `public/models/kenney-car-kit/` and credited in `CREDITS.md`; the road, its markings, the barriers, the trees, the rocks, the mountains, the sky and the sun MUST be simple shapes and colours built by code. No asset is downloaded or added, so `CREDITS.md` does not change.
- **FR-007** (smooth on a phone; constitution VII): The drawing resolution MUST use the device pixel ratio capped at 2 (today's cap in the stage); the sun MUST be the only light that casts shadows, and shadows are drawn only in the area around the car; geometries, materials and textures MUST be created once and reused, so the work and the memory per frame do not grow while the scene stands still or as it is resized. Whether the still scene is redrawn every frame or only when it changes is the plan's choice.
- **FR-008** (no WebGL and the debug view; design FR-060, FR-061, constitution III): When WebGL is not available, the page MUST show, instead of a blank page, a short message in the language chosen as today (Portuguese when the browser's first language is Portuguese, English otherwise), with both texts in `src/ui/text.ts`. With `?debug=1`, the read-only snapshot of `window.__dawn` MUST keep `scene`, `seed` and `language` and also report, updated after every resize: the screen on top in `scene` (`race` for the still race scene, `no-webgl` for the message, replacing today's `title`); whether the scene is ready (the car model loaded and drawn); the core's road layout and car place (FR-005); the camera's tilt, rotation, distance, vertical field of view and ground bend radius in the units of FR-002; the viewport size, the pixel ratio in use and its cap; the number of geometries and textures held by the renderer; the horizon line's height from the top as a share of the viewport height; the ground distance ahead of the car to the horizon and the length of road and the distance of the farthest scenery object drawn ahead of the car; the screen height share of the farthest visible point of the road; the car's on-screen box and centre as shares of the viewport (0 at the left and top, 1 at the right and bottom); the road centre line's angle from the screen's vertical and the on-screen horizontal shares of both barriers at the car's line; and the sun's on-screen centre as shares. The plan fixes the field names.

### Key Entities

- **Road layout** (core): the straight road of this slice: 3 lanes, lane width, shoulder width and the barriers' distance from the centre line, in metres.
- **Car place** (core): the player's car's lane (the middle one) and its position along and across the road, in metres.
- **Scenery item**: a tree or a rock with its place beside the road (along and across, in metres, beyond the barriers), placed from the seed; presentation only, never part of a rule.
- **View**: the camera's values, the ground bend and the sunrise light; presentation only, reported by the debug snapshot.
- **Asset manifest entry**: a visual key (for example the player's car) and the model it points to.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (Done when 1): At 1280 × 720, 390 × 844 and 844 × 390, once the snapshot reports the scene ready: the horizon line's share is between 0.15 and 0.20; the car's on-screen box lies wholly inside the viewport with its centre's vertical share greater than 0.5 (bottom half); both barriers' horizontal shares at the car's line are between 0 and 1; the sun's centre is inside the viewport with a vertical share smaller than the horizon share (above the horizon line); the road centre line's angle from the vertical is between 5° and 45°. A screenshot at each size shows the same picture: road on a diagonal, car on the middle lane, a level horizon with sky, sun and mountains above it.
- **SC-002** (Done when 2): At the same three sizes, the road drawn ahead of the car and the farthest scenery object are both farther than the horizon distance, and the farthest visible point of the road is within 0.01 of the horizon share; in the screenshots the road and the ground go down behind the horizon line and nothing of them reaches the top edge of the screen (the tops of trees, rocks and barriers near the horizon distance may show above the line, as in the concept images).
- **SC-003** (Done when 3): In one page, changing the viewport through 1280 × 720 → 390 × 844 → 844 × 390 → 1280 × 720 meets SC-001 and SC-002 within 1 second after each change, with no reload (one page load from start to end).
- **SC-004** (Done when 4): The page loads at each of the three sizes with no console errors and no uncaught exceptions; in Chromium with its 3D APIs disabled, the message shows in English for an English browser and in Portuguese for a Portuguese one, the snapshot reports `scene` as `no-webgl`, and no blank page is seen.
- **SC-005** (smooth on a phone): At 390 × 844 with a device pixel ratio of 3, the snapshot reports a pixel ratio in use of 2; the numbers of geometries and textures held by the renderer are the same 10 seconds after the scene is ready and after the resize sequence of SC-003 as right after it was ready. Frame rates measured in headless Chromium are information only; smoothness on a real mid-range phone is the owner's check and not a factory gate.
- **SC-006** (rules and picture apart): Unit tests cover the road layout and the car's place (3 lanes, the car on the centre of the middle lane and narrower than it, every scenery object beyond the barriers, the same seed giving the same scenery); and the core values in the snapshot are identical at the three sizes and before and after the resize sequence.

## Assumptions

- The "horizon band of 15% to 20% of the screen height" is read as the horizon line's distance from the top of the viewport; the sky, the sun and the mountains fill the band above it.
- The sketch's "rotation 12°" is a rotation about the vertical axis (the camera's heading differs from the road's direction by 12°), not a roll, so the horizon stays level; the road leans toward the top left as it goes away, as in the concept images in `docs/images/`. Which side the road leans to is a look choice the plan may flip if the picture reads better, as long as the angle stays in FR-003's range.
- The horizon is level across the whole width, as in the concept images; a bend that would make it a visible arc dropping at the sides would push it out of the band in landscape, so the ground bends away from the camera's view direction rather than as a true sphere. This is a statement of the picture, not of the method.
- The road's angle range of 5° to 45° from the vertical turns "a gentle diagonal" into a number; the sketch values (tilt 58°, rotation 12°) give roughly 15° near the car.
- One metre is one unit of the scene and of the core; the plan sets the lane, shoulder and barrier widths and the car model's scale, and they are reported by the snapshot.
- The supported range of shapes is every aspect ratio between 390 × 844 (portrait phone) and 844 × 390 (landscape phone), which includes 1280 × 720; Web QA checks the three named sizes only.
- The camera's tilt and rotation never change with the viewport; only its distance and field of view may adapt to the aspect ratio. This keeps the orientation fixed (design FR-051) while portrait and landscape show the same composition.
- The no-WebGL message's language follows the rule the code already applies (`pickLanguage`: Portuguese when the browser's first language is Portuguese, English otherwise, design FR-061); there is no language selector yet (slice 5). Suggested texts: "Dawn Stint needs 3D graphics (WebGL), and this browser does not offer them. Try another browser or turn on hardware acceleration." and "Dawn Stint precisa de gráficos 3D (WebGL), e este navegador não os oferece. Tente outro navegador ou ative a aceleração de hardware."
- The placeholder's title and note are removed from the screen; the game's name stays in the page title. The title screen is slice 5. The note's strings in `src/ui/text.ts` are removed if nothing else uses them.
- The scenery is a few dozen simple objects at most, enough to read the bend and the scale; varied scenery is slice 9 (design FR-072).
- The road in this slice does not depend on the seed (it is straight); the seed still decides the scenery and is reported as today.
- The pixel-ratio cap of 2 is the one the stage already applies; the plan may lower it if a phone needs it, and the snapshot reports it.
- Out of scope, as the issue lists it: driving and the curves of the road (slice 2), the day cycle (slice 3), traffic (slice 4), the scoreboard, the title screen and the language selector (slice 5), touch controls (slice 6), night and weather (slices 7 and 8), sound (slice 11). The camera following the car (design FR-051) starts when the car moves, in slice 2.

## Later

Not in normal use on a real device in this slice, so neither built nor tested here:

- Aspect ratios outside the range between 390 × 844 and 844 × 390 (ultrawide monitors, very tall or very narrow split-screen windows, foldables half open).
- Losing the WebGL context in the middle of a session (driver reset, many tabs) and recovering from it.
- The car model failing to load at all (the connection drops after the page has loaded); the scene simply stays without the car.
- High-contrast and forced-colour modes, and a reduced-motion preference (nothing moves yet).
- The Reduce effects option (design FR-057).
- A Web QA run in WebKit; in this slice the owner's own phone check covers Safari.
- A frame-rate gate on a real phone or in a browser with GPU flags.
