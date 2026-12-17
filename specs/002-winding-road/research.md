# Research: Drive on the winding road, with the shoulder and the barrier

Every decision below was taken by the plan worker from the spec, `docs/game-design.md`, the constitution, the plan of `specs/001-base-scene`, the Code Reviewer's notes on the spec PR (#21) and three quick calculations made before any number was fixed: the camera of `src/render/framing.ts` on `main` (ported as is) projecting a winding centre line, the car box and the barriers at the three supported sizes; a prototype of the road generator and the car's motion below, run over 20 seeds and 20 km per seed; and the frame time of the base scene in headless Chromium on the production build. No new dependency is needed.

## R1. The road's shape: bounded heading, clothoid curves

- **Decision**: the road is a sequence of segments along its length `s` (metres from the start): straights and curves. The road's **heading** θ(s) (the angle of its direction from straight ahead, +Z, positive toward the car's left, +X) is continuous and stays within **±7°** at every point. A curve changes the heading from its start value to an end value drawn from the seed; its curvature (rate of heading change per metre) rises linearly from zero over the first quarter of the curve, holds over the middle half and falls linearly back to zero over the last quarter (a trapezoid of curvature, the arcade form of a clothoid), so the direction has no corner and the sharpness builds up and eases off gradually (FR-003). The heading has a closed form inside each segment (quadratic in the ramps, linear in the hold), so `headingAt(path, s)` needs no integration.
- **Numbers** (all in `src/core/road-path.ts`):

| Item | Value | Why |
|---|---|---|
| Maximum heading | 7° | spec review note: above about 8°, 390 × 844 shows under 48 m ahead and a straight turned to the right drops below the 5° screen angle (R2) |
| First segment | straight, 80 m | the start looks like spec 001's straight road |
| Straight length | 40 to 120 m | |
| Curve length | 80 to 200 m (ramps a quarter each), stretched if needed so the curvature stays under the maximum | |
| Heading change per curve | at least 4°, the end heading drawn uniformly over what the ±7° bound leaves for the curve's side | curves of random size and sharpness; both sides keep coming because the heading is bounded |
| Maximum curvature | 1/250 per metre (radius 250 m) | a car at top speed (40 m/s) follows it with a yaw rate of 9.2°/s, under a third of the steering's 30°/s (R3) |
| Sides | random; never three curves in a row to the same side; the side is forced when the ±7° bound leaves room for a 4° turn on one side only | any 3 consecutive curves have both sides |

- **Curves met in 30 s**: one straight plus one curve is at most 320 m, so any 1200 m (30 s at top speed) holds at least 3 curve starts, and the first 30 s from rest (1110 m: 4.5 s of acceleration then top speed) hold at least 3 after the 80 m start straight. The prototype over seeds 1 to 20 and 20 km each found at least 4 curve starts in every 1200 m window, always with both sides. A curve is one segment of kind `curve`, and a straight always follows it, so each curve segment is exactly one bend to one side as the spec defines it (two curves with a straight between them count as two). The generator makes no direct S-bend; the spec's S-bend wording still holds if tuning ever shortens the straights to nothing.
- **Generation**: sequential from the seeded RNG (`src/core/rng.ts`), extended lazily as far as asked; a segment is found by binary search. A race of 15 minutes covers about 36 km, about 250 segments of plain data: negligible, and the work per frame does not grow with it in any way that matters (FR-007 is about geometries, textures and per-frame work in the renderer, which stay constant: R6).
- **Alternatives considered**: a heading built from sines of the distance (needs no generation state, but a sum of sines never gives distinct curves with straights between them, and the curve list of the snapshot would have no clear start and end); curves as circular arcs (corners in the curvature, which FR-003 forbids); the road's lateral offset as a function of z instead of a heading (cannot keep the lane width constant in curves).

## R2. The top speed and the road visible ahead (FR-006)

- **Decision**: **top speed 40 m/s** in the core (the speedometer will read 200 km/h at it, slice 5, as the spec says).
- **Calculation** (camera of `main`, anchored on the road's centre line at the car, R7; the road visible ahead is walked along the centre line in 0.5 m steps until a point leaves the viewport or passes the horizon tangent distance):

| Viewport | Straight at −7° (right) | Straight at 0° | Straight at +7° (left) | Worst over curves between −7° and +7° starting 80 m behind to 60 m ahead of the car | Screen angle of a straight at −7° / 0° / +7° |
|---|---|---|---|---|---|
| 1280 × 720 | 48.0 m | 49.0 m | 50.5 m | 48.0 m | 6.4° / 14.1° / 21.6° |
| 390 × 844 | 52.0 m | 53.0 m | 55.0 m | 52.0 m | 6.3° / 14.1° / 21.8° |
| 844 × 390 | 48.0 m | 49.0 m | 50.5 m | 48.0 m | 6.4° / 14.1° / 21.6° |

  The horizon is the limit everywhere within ±7°. At 9° to the left, 390 × 844 already drops to 49 m (the road leaves the screen's side), and at −8.2° the straight's screen angle passes under 5°, so 7° leaves a margin on both. 48 m at 40 m/s is **1.2 s**, above the 1 s of FR-006 with room for the 0.5 to 2 m the measurement steps lose.
- **Alternatives considered**: 45 m/s (the reviewer's figure, 1.07 s: too close to the bound once the measurement steps are counted); a lower speed (the race would feel slow on a road whose visible stretch already supports 40).

## R3. The car's motion

- **Decision**: the car is described in the road's frame: distance along the road `s`, lateral offset `d` from the centre line (positive to the left), speed `v` and a world heading ψ. Each tick, with θ = `headingAt(s)` and the angle to the road φ = ψ − θ:
  1. **Steering** (command steering `k`, an integer from −15 to 15, positive to the right): while `k ≠ 0`, ψ turns at `−(k / 15) × 30°/s × (v / top speed)`; steering alone cannot push |φ| beyond 8° (if the road has already made |φ| larger, steering does not snap it back). When `k` becomes 0 after a non-zero tick, ψ is set to θ: the car keeps **the road's direction at the point of release** and from then on holds that world heading, so on a straight it goes on parallel to the road and in a curve the road turns away from it (FR-002). Turning scales with speed, so a stopped car does not turn or slide.
  2. **Speed**: the surface of the previous tick sets a cap: the top speed on the road, 35% of it on the shoulder, 20% at the barrier. Braking: −16 m/s² down to 0 (top speed to standstill in 2.5 s). Otherwise above the cap: −8.67 m/s² down to the cap (top speed to 35% in 3 s, 0.36% of the top speed per tick); at or under it: +8.89 m/s² up to the cap (rest to top speed in 4.5 s).
  3. **Move**: `d += v·dt·sin φ`, `s += v·dt·cos φ`, with `dt = 1/60 s` and the deterministic sine and cosine of R4.
  4. **Barrier**: |d| never exceeds `barrierOffset − width / 2` (8.0 − 0.975 = 7.025 m); when it would, d stops there and, if φ points into the barrier, ψ is set to θ, so the car scrapes along it parallel to the road and steering away moves it off on the next tick (no instant without control).
  5. **Surface**: `barrier` when |d| = 7.025 m, `shoulder` when |d| > 5.25 m (the centre beyond the outer lane's edge line), otherwise `road`.
- **Prototype results** (seeds 1 to 20): rest to 99% of top speed in 4.47 s; holding right for 1 s on a straight moves the car 4.3 m right and after release the offset changes by 0.0000 m over the next second; a driver that only steers keeps |d| under 0.36 m over 20 km per seed; with no key from the start of the first curve, the car reaches the outer shoulder after 3.4 to 3.8 s and the barrier about 0.55 s later; on the shoulder the speed reaches 35% in 3.0 s, dropping 0.36% of the top speed per tick at most.
- **Why a yaw rate and not a fixed steering angle**: with ψ = θ + angle while a key is held, any key held (even toward the outside) would make the car follow the curve; with a yaw rate, the player has to steer into the curve to follow it, and the release rule still gives the spec's "keeps the road's direction".
- **Alternatives considered**: free yaw with no reset on release (the car would keep drifting after a lane change on a straight, failing SC-001's 0.05 m); lateral speed proportional to the steering with an outward push in curves (a second model of the same thing, less faithful to "the car goes straight while the road turns").

## R4. A deterministic sine in the core

- **Decision**: `src/core/trig.ts` with `sin(x)` and `cos(x)`: reduce x to [−π, π] by subtracting a whole number of turns (`Math.round`, a division and a multiplication, all exactly specified by IEEE 754), fold it into [−π/2, π/2] with sin(π − x) = sin x, then a Taylor polynomial up to x¹³ in Horner form (error under 1e-9 on that range). `cos(x) = sin(x + π/2)`. Only `+ − × /` and `Math.round`, all bit-identical on every engine, so the lint rule of `src/core` holds and the road's heading, the drift and the road's centre-line positions give the same bits everywhere (spec review note; constitution III). Angles in this feature stay under about 22°, but the helper is general so later slices can reuse it.
- **Alternatives considered**: a lookup table (needs its own interpolation and is no simpler); small-angle approximations inline (would differ between the generator and the drift if written twice).

## R5. Fixed ticks and the catch-up cap

- **Decision**: **60 ticks per second**. A pure accumulator `advanceClock(clock, elapsedMs)` in `src/core/ticks.ts` (it is given the elapsed time; it never reads a clock) adds the frame's elapsed time, **capped at 750 ms**, to a carry and returns the whole ticks due and the remainder. The loop adapter reads `performance.now()` in `requestAnimationFrame`.
- **Measured** (production build of `main`, headless Chromium with its software WebGL, `pnpm preview`): one full draw of the base scene takes 15 to 18 ms at 1280 × 720 and 8 to 19 ms at the phone sizes; with nothing else running, `requestAnimationFrame` fires every 16.7 ms, and the slowest gap seen was 450 ms, in the first frames after load while shaders compile. The cap of 750 ms is above that worst gap with a margin, so a correct build never loses real time in SC-006's 5-second check (spec review note), and it is still "a fraction of a second" for FR-001: after the page was hidden the race resumes with at most 45 ticks (30 m at top speed) of catch-up. The implementer re-measures the gaps on the moving scene (tasks) and raises the cap, up to 900 ms, only if a gap above 600 ms shows.
- **Drawing between ticks**: the render draws the car's pose interpolated between the last two ticks by the carry's share of a tick, so motion stays smooth when frames and ticks do not line up; paused or after `step`, it draws the exact tick (the snapshot's values are the tick's). Interpolation is presentation only.
- **Alternatives considered**: a variable time step (breaks determinism, constitution III); no cap (a hidden tab would replay minutes of race at once); no interpolation (a visible stutter at top speed when 0 or 2 ticks fall in one frame, 0.67 m per tick).

## R6. Drawing an endless, moving road

- **Decision**: a **floating origin**: every frame, the world is drawn relative to the road's centre line at the car's distance (the anchor), which stays at the scene's origin. The camera of `frameFor`, the bend's origin (`uBendOrigin`, stays 0, 0) and the ground plane never move; the road and everything along it are rewritten around the origin each frame. Coordinates stay small at any distance, so float32 precision never shakes the picture.
  - The core gives the centre line: `sampleCentreLine(path, anchor, from, step, count)` integrates the deterministic sine and cosine of the heading (midpoint rule, 2 m steps on a grid fixed to the road, so a vertex row stays at the same road distance from frame to frame and the picture does not shimmer) and returns positions relative to the anchor plus the heading's sine and cosine at each sample.
  - `road-mesh.ts` keeps the strips of spec 001 (asphalt, shoulders, edge lines) with the same vertex counts, from 30 m behind to 120 m ahead of the anchor (76 rows; the barrier posts and the scenery are placed on the same samples, so the window starts as far behind as the scenery window, and the posts pool holds 38 per side), and rewrites their x and z each frame (normals stay up). The ground plane is static, without the hole under the road; the road's layers keep their small lift and use `polygonOffset`. Lane dashes are a fixed pool of quads placed at road distances that are multiples of 9 m (3 m dash, 6 m gap), so they scroll with the road; unused quads collapse to zero area.
  - `props.ts`: the barrier rails become ribbons rewritten per frame on the same rows; the posts (every 4 m of road distance) and the trees and rocks are `InstancedMesh` pools of fixed size whose matrices are rewritten per frame.
  - Work per frame is a few thousand vertices and under a hundred instance matrices, constant with distance; geometries, materials and textures are created once, so `renderer.info.memory` stays flat (FR-007, SC-004).
- **Alternatives considered**: chunks of road built as the car advances and recycled (more code, and the chunks' joints need care in curves); world coordinates with a moving camera (float32 precision degrades over a 36 km race, and the bend origin would move too).

## R7. How the camera follows

- **Decision**: the camera is anchored on the **road's centre line at the car's distance**: `frameFor(aspect)` is unchanged and the floating origin (R6) puts the anchor at its origin. It keeps tilt 58° and rotation 12° and does not follow the car across the road; the car moves across the screen as it steers, and the road turns on screen only as the road itself curves (FR-005).
- **Calculation** (car box 1.95 × 3.83 × 1.65 m turned with the road, at the barrier on each side, road heading −7°, 0° and +7°):

| Viewport | Car box top share (min) | Car box x range (min to max) | Barrier shares at the car's line |
|---|---|---|---|
| 1280 × 720 | 0.512 | 0.392 to 0.646 | 0.399 to 0.637 |
| 390 × 844 | 0.510 | 0.147 to 0.980 | 0.165 to 0.954 |
| 844 × 390 | 0.512 | 0.412 to 0.620 | 0.417 to 0.612 |

  The whole car stays in the bottom half and inside the viewport, and both barriers stay on screen, at every size and both barriers, so FR-005 and spec 001's checks hold with the camera on the road's centre. Steering right moves the car right on screen at every size (the camera has no roll and turns only 12°).
- **Alternatives considered**: following the car's lateral offset (keeps the car centred but moves the road on screen with every input, which hides the steering; portrait would lose a barrier); a share of the offset (a later tuning option within FR-005's bounds if play asks for it).

## R8. Scenery along the whole road

- **Decision**: `src/core/scenery.ts` changes from 32 fixed items to a function of the seed and a window of road distance: each side of the road is split into slots of 6.25 m (the density of spec 001: 16 items per side over 100 m), and slot `n` on a side takes its item from an RNG seeded with a hash of (seed, n, side) (integer mixing with `Math.imul`, deterministic). An item has a kind, a road distance inside its slot, a lateral offset of 2 to 14 m beyond the barrier's inner face, a scale and quarter turns, as in spec 001. Random access by slot means the scenery depends on the seed and the slot only, never on what was drawn before. The render asks for the window from 30 m behind to 90 m ahead of the car (19 or 20 items per side, so trees and rocks beside the camera do not vanish on screen; the drawn road window starts as far behind, since an item is placed on its centre-line samples) and places them with the centre line's heading.
- **Alternatives considered**: sequential generation (needs a cursor and history to stay deterministic).

## R9. The keyboard adapter

- **Decision**: `src/input/keyboard.ts` listens to `keydown`/`keyup` by `event.code` (`ArrowLeft`/`KeyA`, `ArrowRight`/`KeyD`, `ArrowDown`/`KeyS`), prevents the arrows' page scroll, and clears every key on `blur` and when the page becomes hidden (`visibilitychange`). `command()` is called **once per tick** and returns the input command: steering grows by 1 per tick toward ±15 while a key is held (full in 15 ticks, 0.25 s, under the spec's 0.5 s), goes back to 0 at once on release, restarts from ±1 when the side changes, and is 0 when both sides are held (the spec's "Later" rule); brake is on while a brake key is down. The ramp is a pure function (`nextSteer`), unit-tested without the DOM.
- **Alternatives considered**: `event.key` (depends on the layout and on Shift; the spec puts non-QWERTY layouts under Later); ramping in the core (the spec puts the ramp in the adapter and the core takes the integer as it is, which also suits a joystick in slice 6).

## R10. The debug API: pause, resume, step

- **Decision**: `installDebugApi` takes the snapshot reader and the loop's controls; `window.__dawn` becomes `{ snapshot, pause, resume, step }`, frozen. `pause()` stops ticking (the loop keeps drawing the same tick, so the picture holds); `resume()` restarts the clock from now, with no catch-up for the paused time; `step(ticks)` works only while paused: it runs that many ticks, each with `keyboard.command()` at that moment, then draws once. The race starts ticking only once the scene is ready (the car drawn), and `pause()` before that holds the race at tick 0. The snapshot gains a `race` block (contract) and the `view` block gains the road visible ahead.

## R11. Spec review notes carried into this plan

| Note (PR #21) | Where it is handled |
|---|---|
| Keep the road's maximum angle under about 8° | R1 (7°), checked in R2 and R7 at the three sizes; guarded by unit tests of the framing math |
| The catch-up cap must exceed the slowest headless frame | R5 (measured 450 ms worst gap, cap 750 ms; re-measured on the moving scene) |
| A deterministic sine in `src/core` for the drift and the road's position | R4, used by `headingAt`'s callers in the car's motion and by `sampleCentreLine` |
| SC-003's sequence (keep the car on the shoulder by steering to read the floor) | R3: the release rule makes the car run parallel after a tap on a straight; quickstart scenario 4 follows the fixed wording |
