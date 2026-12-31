# Feature Specification: Drive on the winding road, with the shoulder and the barrier

**Feature Branch**: `dudusotero/spec-2-winding-road`

**Created**: 2026-12-16

**Status**: Draft

**Input**: GitHub issue #2, "Drive on the winding road, with the shoulder and the barrier" (roadmap slice 2 of `docs/game-design.md`, section 12: User Stories 1 and 2 of the design, without traffic). The car accelerates by itself; the keyboard steers and brakes; the road winds in smooth random curves drawn from the seed; the shoulder slows the car and the barrier stops it from leaving the road; the camera follows with its fixed orientation; the road visible ahead is enough to react; `window.__dawn` gains the race state and `pause()`, `resume()` and `step(ticks)`. Out of scope: traffic (slice 4), the day cycle (slice 3), touch controls (slice 6).

## Clarifications

### Session 2026-12-16

Every answer below was chosen by the agent from the issue, `docs/game-design.md`, the constitution, spec 001 and the code on `main`, with no one asked; each is an assumption the Code Reviewer or the owner may overturn.

- Q: How does a race start, given that there is no title screen until slice 5? → A: The page opens straight into the race, as it does today: as soon as the scene is ready (the car model loaded and drawn), the race starts with the car at rest on the centre of the middle lane and accelerating by itself. (auto-answered by agent)
- Q: Section 8 gives the shoulder's number (speed down to 35%) but none for the barrier; how much does scraping the barrier slow the car? → A: While the car touches the barrier its speed falls little by little to 20% of the top speed, lower than the shoulder's 35% as design US2 scenario 5 asks ("loses more speed"); there is no instant without control, as the design's edge cases say for the barrier. The crash row of section 8 (30% and 0.5 s without control) is for traffic (slice 4) and does not apply. (auto-answered by agent)
- Q: Section 8 sets the top speed at "200 km/h on the speedometer", but the horizon is only 48.2 to 52.1 m ahead of the car (spec 001), which a car at a true 200 km/h (55.6 m/s) covers in under 1 s, below design SC-004. Which gives way? → A: The speed, as design FR-053 decides ("the game's speed is tuned to that stretch, and not the other way round"): the car's top speed in metres per second is set so that the road visible ahead lasts at least 1 s at that speed (FR-006); "200 km/h" stays the speedometer's reading at top speed when the speedometer arrives (slice 5). (auto-answered by agent)
- Q: When is the car "on the shoulder" and when is it "touching the barrier"? → A: On the shoulder when the car's centre is beyond the solid edge line of the outer lane (more than 5.25 m from the road's centre line, with today's 3 lanes of 3.5 m); touching the barrier when the car's side reaches the barrier's inner face (8.0 m from the centre line today, so a car 1.95 m wide touches it with its centre 7.025 m from the centre line). The numbers come from the road layout in the core and follow it if the plan changes it. (auto-answered by agent)
- Q: What is "the stretch of road visible ahead", the quantity FR-053 constrains? → A: The length along the road from the car to the farthest point of the road's centre line that is drawn inside the viewport and not hidden behind the horizon; the snapshot reports it in metres and in seconds at top speed (metres divided by the top speed in metres per second). (auto-answered by agent)
- Q: What counts as one curve when the curves met in 30 seconds are counted? → A: One bend to one side: the stretch from where the road starts turning to one side to where it runs straight again or starts turning to the other side; an S-bend counts as two curves, one to each side. The snapshot's curve list uses the same definition. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Drive the car with the keyboard (Priority: P1)

The player opens the game on a computer and the race starts on its own: the car pulls away from rest and reaches its top speed in a few seconds without any key held. Holding the left or right arrow (or A or D) moves the car to that side of the road and of the screen, more the longer the key is held; letting go, the car goes straight on. Holding the down arrow (or S) slows the car for as long as it is held, while the steering keeps working; on release the car accelerates again.

**Why this priority**: it is the game itself (design User Story 1); every later slice is played through these controls.

**Independent test**: open the production build with `?debug=1&seed=1` at 1280 × 720, pause, and step the race with keys held, reading the snapshot's speed, lateral offset, input command and the car's on-screen position.

**Acceptance scenarios**:

1. **Given** the page just loaded and the scene ready, **When** no key is pressed, **Then** the car accelerates from rest to its top speed in 3 to 6 seconds and keeps it. *Replaced by spec 049 FR-001: the car starts rolling at 150 km/h, held there for the race's own 3 s count, then accelerates at the same rate.*
2. **Given** the car at top speed on a straight stretch, **When** the player holds right (right arrow or D), and then left (left arrow or A), **Then** the car moves toward that side of the road and of the screen, with a strength that builds up while the key is held; **When** the key is released, **Then** the car keeps the road's direction at that point: it is not pulled back to the centre and does not follow the road by itself.
3. **Given** the car at top speed, **When** the player holds the brake (down arrow or S) together with a steering key, **Then** the car slows down for as long as the brake is held, still moves to the side of the steering key, and accelerates again when the brake is released.

---

### User Story 2 - The winding road, the shoulder and the barrier (Priority: P1)

The road bends one way and the other in smooth curves of random length and sharpness, different for every seed and the same for one seed. The player sees each curve coming with time to react. A player who does not follow a curve goes onto the shoulder and loses speed, then reaches the low barrier, which the car never goes through and which slows it further while it scrapes along it.

**Why this priority**: it is what sets the game apart and changes the way it is played (design User Story 2).

**Independent test**: drive for 30 seconds with `?debug=1&seed=1` without traffic and read the curves met; let go of the keys in a curve and follow the snapshot as the car goes onto the shoulder, slows, and stops moving sideways at the barrier; compare the roads of two seeds and of one seed loaded twice.

**Acceptance scenarios**:

1. **Given** a race in progress, **When** 30 seconds have passed, **Then** the car has met at least three curves, at least one to each side.
2. **Given** the car at top speed with a curve ahead, **When** the curve comes onto the screen, **Then** the road visible ahead of the car lasts at least 1 second at top speed (design SC-004, daylight).
3. **Given** the car in a curve, **When** the player does not steer, **Then** the car leaves the road onto the shoulder on the outside of the curve.
4. **Given** the car on the shoulder, **When** it stays there without braking, **Then** its speed drops little by little to 35% of the top speed and no lower; **When** it returns to the road, **Then** its speed rises again to the top speed.
5. **Given** the car on the shoulder, **When** it reaches the barrier, **Then** it does not go through it: it scrapes along it, its speed drops little by little to 20% of the top speed, and the steering keeps working (no instant without control).
6. **Given** two races with different seeds, **When** their roads are compared, **Then** the sequence of curves is different; with the same seed, it is identical.

---

### User Story 3 - The camera follows the car (Priority: P1)

While the car drives, the camera goes with it, keeping its fixed, tilted and rotated orientation: the horizon stays in its band at the top, the car stays in the bottom half, and the road keeps crossing the screen on its diagonal, turning on screen only as the road itself curves. Steering to one side moves the car to that same side of the screen, despite the diagonal. Turning the phone or resizing the window during the drive keeps the picture of spec 001 and does not change the race.

**Why this priority**: the camera and the horizon are the heart of the game (constitution VIII, design FR-050 to FR-053); a moving car must not lose them.

**Independent test**: during a drive at 1280 × 720, read the car's on-screen position while steering; resize through 390 × 844 and 844 × 390 and back while paused and while running, and check the spec 001 values and the race state.

**Acceptance scenarios**:

1. **Given** the car driving through curves to both sides, **When** the player looks at the screen, **Then** the horizon stays in its band at the top, the car stays wholly in the bottom half, and the road's full width at the car stays on screen; **When** the player steers left or right, **Then** the car moves toward the left or the right of the screen.
2. **Given** a race in progress, **When** the viewport changes through 1280 × 720 → 390 × 844 → 844 × 390 → 1280 × 720, **Then** spec 001's picture holds again within 1 second of each change, the page does not reload, and the race state is the same as it would be without the resizes.

---

### Edge Cases

- The player lets go of every key in a curve: the car goes straight in the road's direction at the point of release, onto the shoulder and up to the barrier, where it stays scraping until the player steers back (design edge case; User Story 2).
- The player brakes to a standstill: the car stops, does not slide sideways while stopped, and pulls away again on release.
- The player brakes on the shoulder: the brake can take the speed below the shoulder's 35%; the 35% is the lowest the shoulder alone takes it to.
- The window loses focus while a key is held (switching window or tab): every key counts as released, so the car does not keep steering or braking on its own.
- The car model arrives late on a slow connection: the race starts only when the scene is ready (spec 001 edge case), so the car never drives unseen.
- The window is resized or the phone rotated during the drive: the race goes on unchanged (User Story 3).
- Frames come slowly or unevenly (a busy computer, headless software drawing): the race still advances with real time, in whole ticks, and the car's motion is the same as at a smooth frame rate.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (start and acceleration; design FR-001, US1 scenario 1): As soon as the scene is ready after the page loads, the race MUST start with the car at rest on the centre of the middle lane, and the car MUST accelerate by itself, with no key held, from rest to its top speed in 3 to 6 seconds, and then keep it. The race advances in fixed ticks that follow real time, whatever the frame rate; after a long gap between frames (the page hidden, the computer busy) it continues from where it was, catching up at most a fraction of a second (the plan sets the cap) instead of the whole gap. *Replaced by spec 049 FR-001: the car starts rolling at 150 km/h, held there for the race's own 3 s count, then accelerates at the same rate.*
- **FR-002** (keyboard; design FR-002, FR-003, FR-054, constitution VII): Holding the left arrow or A MUST move the car toward the left of the road, and the right arrow or D toward the right, with a strength that grows from none to full within 0.5 seconds of holding (counted in ticks, not frames) and drops to none on release. Holding the down arrow or S MUST slow the car for as long as it is held, down to a standstill, while the steering keeps working; on release the car accelerates again as in FR-001. With no steering held, the car MUST keep the road's direction at the point where the steering was released: it is not pulled back to the centre and does not follow a curve by itself. The car's sideways movement grows with its speed, so a car at a standstill does not move sideways. When the page loses focus, every key counts as released.
- **FR-003** (the winding road; design FR-010, FR-011, FR-012, FR-014, US2 scenarios 1 and 6): The road MUST be generated from the seed without end, as straight stretches and curves to both sides whose length and sharpness are drawn at random within limits and differ from curve to curve. The road's direction MUST change without corners, each curve's sharpness building up and easing off gradually, and MUST stay within a bounded angle of the straight-ahead direction (the horizon), so the road never turns back or crosses itself. In any 30 seconds driven at top speed, and in the first 30 seconds of a race, the car MUST meet at least three curves (a curve being one bend to one side; an S-bend counts as two), at least one to each side. The sharpest curve MUST be one a car at top speed can follow without braking, steering only. The three lanes, their markings, the shoulders and the barriers follow the road through every curve. The same seed MUST give exactly the same road; different seeds give different sequences of curves.
- **FR-004** (shoulder and barrier; design FR-005, FR-006, FR-015, section 8, US2 scenarios 3 to 5): While the car is on the shoulder (its centre beyond the outer lane's edge line), its speed MUST drop little by little, never by more than 2% of the top speed from one tick to the next, from the top speed down to 35% of it within 2 to 4 seconds, and no lower unless the player brakes; back on the road it MUST accelerate again as in FR-001. The car MUST NEVER pass the barrier: its side stops at the barrier's inner face on both sides of the road. While it touches the barrier its speed MUST drop little by little (with the same per-tick limit) to 20% of the top speed, with no instant without control, and it rises again once the car leaves the barrier. No tree or rock causes a crash or slows the car; they all stand beyond the barriers.
- **FR-005** (the camera follows; design FR-050, FR-051, constitution VIII): The camera MUST move with the car along the road and through the road's curves, keeping the fixed orientation of spec 001 (tilt 58° and rotation 12°, the same at every viewport size; it does not turn with the curves). It MUST keep the car wholly in the bottom half of the screen and the road's full width at the car (barrier to barrier) on screen, and moving the steering to one side MUST move the car's on-screen position to that same side (left key: toward the left of the screen; right key: toward the right), despite the diagonal. How much the camera follows the car across the road is the plan's choice within these bounds.
- **FR-006** (road visible ahead; design FR-053, SC-004): At top speed in this slice's fixed daylight, the stretch of road visible ahead of the car (the length along the road from the car to the farthest point of the road's centre line drawn inside the viewport and not hidden behind the horizon) MUST last at least 1 second, on straights and in curves to both sides, at 1280 × 720, 390 × 844 and 844 × 390. The car's top speed in metres per second MUST be chosen to meet this, not the other way round; the speedometer's "200 km/h" of section 8 is the reading it will show at that top speed (slice 5).
- **FR-007** (spec 001 keeps holding while driving): FR-003, FR-004 and FR-007 of `specs/001-base-scene` (the horizon band at 15% to 20% from the top, the car and the road's full width at the car on screen, the sun above the horizon, road and scenery drawn beyond the horizon, the supported range of aspect ratios, the picture restored within 1 second of a resize without reloading, the pixel-ratio cap, the shadows near the car and the reuse of geometries, materials and textures) MUST keep holding at every moment of a drive, with two changes: the road centre line's angle range of 5° to 45° from the screen's vertical applies on straight stretches only, since a curve turns the road on screen; and the trees and rocks stand along the whole road as it goes on, beyond the barriers and placed from the seed. The work per frame and the geometries and textures held MUST NOT grow with the distance driven, and no viewport size, resize or frame rate MAY change the race state.
- **FR-008** (rules in the core and the debug view; constitution III, design FR-012, FR-080, FR-081): The road, the car's motion and speed, and the shoulder and the barrier MUST be game rules in the core: plain serializable data advanced in fixed ticks, each tick consuming one input command (steering as an integer, brake on or off), so the same seed and the same sequence of input commands give the same race state, tick for tick, on every browser; the road depends on the seed only, never on the car. With `?debug=1`, the read-only snapshot MUST keep every field of spec 001 and also report: the tick count, the ticks per second and whether the race is paused; the car's speed and the top speed (metres per second); the distance travelled along the road (metres); the car's lateral offset from the road's centre line (metres, positive to the left) and whether it is on the road, on the shoulder or touching the barrier; the last input command; the road at the car (straight, or curving left or right) and the road's curves over its first 2 km (side, start and length in metres); and, in the view, the stretch of road visible ahead in metres and in seconds at top speed (FR-006). `window.__dawn` MUST also offer `pause()` (the race stops advancing and the picture holds), `resume()` (it continues from the same state) and `step(ticks)` (while paused, advances exactly that many ticks, each with the input command the keyboard gives at that moment, and redraws; while running it does nothing). The plan fixes the field names in the snapshot contract.

### Key Entities

- **Race state** (core): the seed, the tick count and the car; plain data, the same at every viewport size. Whether the race is paused belongs to the loop that drives the ticks and is reported by the snapshot.
- **Car state** (core): distance travelled along the road, lateral offset from the centre line, speed, and whether it is on the road, on the shoulder or touching the barrier.
- **Input command**: one per tick: steering as a small integer (negative to one side, positive to the other, zero for none) and brake on or off; produced by the keyboard adapter (which builds the steering up while a key is held), consumed by the core.
- **Road** (core): the endless sequence of stretches (straight or curve, side, length, sharpness) drawn from the seed, with the cross-section of spec 001 (3 lanes, shoulders, barriers) along it.
- **Scenery item**: as in spec 001, now placed from the seed along the whole road; presentation only.
- **View**: the camera following the car and the measured screen values of spec 001, plus the road visible ahead; presentation only, reported by the debug snapshot.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (US1, FR-001, FR-002): With `?debug=1&seed=1` at 1280 × 720, reading the snapshot while stepping: the speed goes from 0 to at least 99% of the top speed in 3 to 6 seconds of ticks with no key held; on a straight stretch at top speed, holding right for 1 second makes the lateral offset decrease and the car's on-screen centre x share increase, holding left does the opposite, and the steering in the input command reaches its full value within 0.5 seconds of ticks; after release the lateral offset changes by less than 0.05 m over the next second; holding the brake with left for 1 second lowers the speed on every tick while the lateral offset still increases, and after release the speed rises again on every tick until the top speed; with a steering key held, a window blur makes the next input command have no steering and no brake. A unit test covers the same numbers in the core.
- **SC-002** (US2 scenarios 1 and 6, FR-003): Unit tests over at least 20 seeds and the first 20 km of each road show: every 30 seconds at top speed (and the first 30 seconds from rest) contain at least three curves with both sides present; the direction changes without corners and the sharpness changes gradually, within the plan's bounds; the direction never leaves its bounded angle; the curve lengths and sharpness are not all equal; a driver that only steers (never brakes) keeps the car on the road at top speed the whole way; the same seed gives a deep-equal road and two different seeds give different curve sequences. In Web QA, after 30 seconds of a race the snapshot's curves before the distance travelled include at least three, with both sides; two page loads with seed 1 report identical curve lists, and seed 2 reports a different one.
- **SC-003** (US2 scenarios 3 to 5, FR-004): With seed 1, the car at top speed in the middle lane and no key held from the start of a curve taken from the snapshot's curve list (one to each side; when the road turns back before the car leaves it, as an S-bend can, the next curve to that side is used), the snapshot reports the car on the shoulder on the curve's outer side. With no key held the car usually crosses the shoulder to the barrier in less time than the floor takes, so to read the shoulder's floor the car is kept on the shoulder by steering (a short tap toward the road, released on a straight stretch, leaves it running parallel to the road, FR-002): while on the shoulder without braking the speed never falls more than 2% of the top speed in one tick and settles at 35% (±1%) of the top speed within 2 to 4 seconds of going onto it; steering back onto the road makes the speed rise again. Letting go again in a curve takes the car to the barrier: the snapshot reports it touching, the lateral offset never exceeds the barrier offset minus half the car's width, the speed settles at 20% (±1%) of the top speed, and steering away from the barrier moves the car off it within 1 second. Unit tests cover the same rules in the core, on both sides of the road.
- **SC-004** (US3, FR-005, FR-007): During a drive through curves to both sides at 1280 × 720, at every sampled tick the horizon share stays between 0.15 and 0.20, the car's on-screen box lies wholly inside the viewport with its top share greater than 0.5 (the whole car in the bottom half), and both barriers' shares at the car's line are between 0 and 1; on straight stretches the road's angle stays between 5° and 45°. Paused on a straight stretch mid-drive, the resize sequence 1280 × 720 → 390 × 844 → 844 × 390 → 1280 × 720 meets spec 001's SC-001 and SC-002 checks within 1 second of each change with no reload, and the race state is deep-equal before and after it. The renderer's geometry and texture counts after 60 seconds of driving are no higher than the highest count seen in the first 10 seconds.
- **SC-005** (US2 scenario 2, FR-006): Stepping at top speed from 3 seconds before a curve to its end, for one curve to each side, the snapshot's road visible ahead is at least 1.0 second at top speed at every sampled tick, at 1280 × 720, 390 × 844 and 844 × 390.
- **SC-006** (determinism and frame-rate independence, FR-008): A unit test runs the core twice from the same seed with the same sequence of input commands for 10 000 ticks and gets deep-equal race states at every tick, and gets the same state whether the ticks are advanced one at a time or in groups. In Web QA, two page loads with `?debug=1&seed=7`, each paused and then stepped to the same tick with the same keys held over the same tick ranges (none, then right, then brake with left, then none), report deep-equal race states. Running for 5 seconds of real time advances the tick count by 5 × the ticks per second within 10%, whatever frame rate headless Chromium reaches; frame rates measured there are information only. A unit test of the tick timing shows that a gap of 5 seconds between two frames advances no more than the plan's catch-up cap.

## Assumptions

- The race starts as soon as the scene is ready after load, with no title screen (slice 5 brings it) and no key to press; the car starts at rest at the start place spec 001 uses (centre of the middle lane, at the road's start).
- The barrier slows the car to 20% of the top speed, a number chosen here because section 8 has none for the barrier; it is a starting value to tune by playing, like those of section 8. The crash row of section 8 is for traffic and does not apply to the barrier (design edge case: scraping the barrier takes speed away little by little, without the instant without control).
- The top speed in metres per second is the plan's number, set to meet FR-006 (with the horizon 48.2 to 52.1 m ahead, it is under about 48 m/s); "200 km/h" in section 8 is the speedometer's reading at top speed, not the car's speed in metres per second. This follows design FR-053 and is reported to the owner in the PR rather than changing section 8.
- "A few seconds" to top speed (design US1 scenario 1) is read as 3 to 6 seconds; the shoulder's "little by little" as reaching its floor in 2 to 4 seconds; the keyboard's growing strength (design FR-002) as reaching full within 0.5 seconds; braking takes the car from top speed to a standstill in the plan's time, which Web QA reads but does not gate. These are starting values to tune by playing.
- "On the shoulder" and "touching the barrier" are read from the road layout of the core (lanes 3.5 m wide, shoulders 2.5 m, barriers' inner faces 8.0 m from the centre line, the car 1.95 m wide); the plan may change those widths, and the criteria follow the values the snapshot reports.
- The car's sideways movement grows with its speed (so a stopped car does not slide sideways) and the car's heading follows its sideways movement; how the model leans or turns on screen is presentation for the plan.
- How far the camera follows the car across the road is the plan's choice within FR-005's bounds; following the road's centre near the car is enough to meet them.
- The road's maximum angle from straight ahead and the limits of curve length and sharpness are the plan's numbers, bounded by FR-003 (curves met every 30 s, followable at top speed without braking) and FR-006 (road visible ahead).
- The trees and rocks of spec 001 keep the same kind, look and density, now placed along the whole road from the seed; varied scenery is slice 9.
- The sun, the sky and the light stay in the fixed sunrise of spec 001; the day cycle is slice 3. The road visible ahead is measured in that daylight; night and fog (half a second, design SC-004) come with slices 7 and 8.
- No player-facing text is added in this slice (no scoreboard until slice 5), so `src/ui/text.ts` does not change.
- Verification: unit tests for the road generator, the car's speed, steering and braking, the shoulder and the barrier, and determinism; Web QA plays each acceptance scenario once with the keyboard at 1280 × 720 (label `ui`), using `pause()`, `step()` and the snapshot, and resizes within the same page for the size checks of SC-004 and SC-005.
- Out of scope, as the issue lists it: traffic, crashes and overtakes (slice 4), the day cycle (slice 3), touch controls (slice 6); also the scoreboard and speedometer, the pause screen and the title screen (slice 5).

## Later

Not in normal use on a real device in this slice, so neither built nor tested here:

- Holding left and right together for a long time (the plan picks a simple rule, such as cancelling out, without tests).
- Extreme seeds (0, 4294967295) and very long drives (hours, hundreds of kilometres) beyond the distances the unit tests cover.
- The tab hidden for a long time, and the design's rule that a single-player race pauses when hidden and comes back paused, which arrives with the pause screen (slice 5).
- Keyboard layouts other than QWERTY, key auto-repeat quirks and gamepads.
- Touch steering and the brake button (slice 6), and a run at the phone sizes with touch.
- Sounds for the shoulder and the barrier (slice 11), dust on the shoulder, spinning wheels, the car's lean and brake lights (slice 9).
- Curves getting tighter each day (slice 10) and snow making the car slide (slice 8).
- A frame-rate gate on a real phone or in a browser with GPU flags, and a Web QA run in WebKit.
