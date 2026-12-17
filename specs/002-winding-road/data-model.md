# Data model: Drive on the winding road, with the shoulder and the barrier

All core values are plain serializable data in metres, seconds and radians (degrees only where a field name says so), advanced in fixed ticks of 1/60 s. The road's length coordinate `s` is the distance along the centre line from the road's start; the lateral offset `d` is measured from the centre line, positive to the car's left. A heading is the angle from straight ahead (+Z, toward the horizon), positive toward the car's left (+X). Presentation values live in `src/render/` and never feed back into the core. Reasons and numbers are in [research.md](./research.md).

## Core (`src/core/`, unit-tested, deterministic, lint-restricted)

### Trigonometry (`src/core/trig.ts`, new)

`sin(x)` and `cos(x)` built from `+ − × /` and `Math.round` only (research R4); within 1e-9 of `Math.sin`/`Math.cos` and bit-identical on every engine. Every angle the core turns into a sine or cosine goes through them.

### RoadLayout and CarPlace (`src/core/road.ts`, unchanged)

As in spec 001: 3 lanes of 3.5 m, shoulders of 2.5 m, barriers' inner faces at 8.0 m; the car 1.95 m wide and 3.83 m long, starting at the centre of the middle lane (`startCarPlace`). Derived edges used below: **road edge** `laneCount × laneWidth / 2` = 5.25 m; **barrier contact** `barrierOffset − width / 2` = 7.025 m.

### RoadPath (`src/core/road-path.ts`, new)

The endless road's shape, a function of the seed only.

| Field | Type | Rule |
|---|---|---|
| `seed` | number | the race's seed |
| `rng` | `Rng` | generator state, advanced only when segments are added |
| `segments` | `RoadSegment[]` | generated in order; extended lazily up to the distance asked for |
| `recentSides` | `(1 \| -1)[]` | the last two curves' sides (for the "never three in a row" rule) |

`RoadSegment`:

| Field | Type | Rule |
|---|---|---|
| `kind` | `'straight' \| 'curve'` | the first segment is a straight of 80 m; then a straight (40 to 120 m) and a curve alternate |
| `start` | number | road distance where it begins (the previous segment's end) |
| `length` | number | straight: 40 to 120 m; curve: 80 to 200 m, stretched so `|peakCurvature| ≤ 1/250` |
| `headingStart`, `headingEnd` | number (rad) | equal on a straight; on a curve the end heading is drawn in what ±7° leaves for the side, with `|headingEnd − headingStart| ≥ 4°` |
| `side` | `1 \| -1 \| 0` | +1 curving left, −1 right, 0 straight; random, never three curves in a row to the same side, forced when the bound leaves no room on the other side |
| `peakCurvature` | number (1/m) | `4 × (headingEnd − headingStart) / (3 × length)`; 0 on a straight |

Constants: `MAX_HEADING_DEG = 7`, `MIN_TURN_DEG = 4`, `MAX_CURVATURE = 1/250`, `START_STRAIGHT = 80`, `STRAIGHT_LENGTH = [40, 120]`, `CURVE_LENGTH = [80, 200]`, ramps a quarter of the curve each.

Functions:

- `createRoadPath(seed)` → `RoadPath` (the first straight only; further segments on demand).
- `ensureRoad(path, s)`: adds segments until the road reaches `s`.
- `segmentAt(path, s)`, `headingAt(path, s)` (closed form: quadratic in the ramps, linear in the hold), `curvatureAt(path, s)`.
- `curvesUntil(path, s)` → `{ side: 'left' | 'right'; start: number; length: number }[]`: the curve segments that start before `s` (the snapshot's list over the first 2 km; one entry per curve segment, which is one bend to one side because a straight follows every curve).
- `roadAt(path, s)` → `'straight' | 'left' | 'right'`.
- `sampleCentreLine(path, anchor, from, step, count)` → `{ s: number[]; x: number[]; z: number[]; sin: number[]; cos: number[] }`: centre-line points at `s = from + i × step`, positions relative to the centre line at `anchor` (midpoint integration of the deterministic sine and cosine of the heading on a grid fixed to the road), with the heading's sine and cosine at each point. `z` grows strictly with `s` (the road never turns back).

Validation (unit tests, SC-002): deep-equal for one seed, different curve lists for two seeds; |heading| ≤ 7° everywhere; heading continuous (change over 0.5 m ≤ `MAX_CURVATURE × 0.5`) and curvature continuous (change over 0.5 m ≤ `MAX_CURVATURE / 20 × 0.5`); at least three curve starts with both sides in any `TOP_SPEED × 30 s` (1200 m) of road, and a straight after every curve (the first 30 s from rest are checked by driving, in the car test); lengths and sharpness not all equal.

### InputCommand (`src/core/race.ts`, new)

| Field | Type | Rule |
|---|---|---|
| `steer` | integer | −15 to 15; positive steers right, negative left, 0 none (`STEER_MAX = 15`) |
| `brake` | boolean | |

### CarState (`src/core/car.ts`, new)

| Field | Type | Rule |
|---|---|---|
| `distance` | number (m) | road distance `s` of the car's centre; starts at 0 |
| `offset` | number (m) | lateral offset `d`, positive left; starts at 0 (centre of the middle lane); |`offset`| ≤ 7.025 always |
| `speed` | number (m/s) | 0 to `TOP_SPEED`; starts at 0 |
| `heading` | number (rad) | world heading ψ; starts at 0 (the road's heading at its start) |
| `surface` | `'road' \| 'shoulder' \| 'barrier'` | `barrier` when |offset| = 7.025, `shoulder` when |offset| > 5.25, else `road` |

Constants (research R3): `TICKS_PER_SECOND = 60`; `TOP_SPEED = 40`; `ACCELERATION = TOP_SPEED / 4.5`; `BRAKE_DECELERATION = TOP_SPEED / 2.5`; `SHOULDER_SPEED_SHARE = 0.35`; `BARRIER_SPEED_SHARE = 0.2`; `OFFROAD_DECELERATION = (1 − 0.35) × TOP_SPEED / 3`; `YAW_RATE_MAX` = 30°/s at top speed; `STEER_ANGLE_MAX` = 8°.

`stepCar(car, command, previousSteer, path)` → `CarState`, one tick, in this order: steering (yaw while `steer ≠ 0`, scaled by speed, steering cannot push the angle to the road beyond 8°; heading set to the road's heading on the tick the steering returns to 0); speed (cap by the previous surface: top, 35% or 20%; brake −16 m/s² to 0; above the cap −8.67 m/s² down to it; else +8.89 m/s² up to it); move (`offset += v·dt·sin φ`, `distance += v·dt·cos φ`, φ = heading − road heading); barrier (offset clamped to ±7.025, heading set to the road's when the angle points into the barrier); surface.

Validation (unit tests, SC-001, SC-003): rest to ≥ 99% of top speed in 3 to 6 s and kept; steering right lowers the offset and left raises it, more with time held; after release on a straight the offset changes by < 0.05 m in 1 s; with a stopped car the offset does not change; brake with left lowers speed every tick while the offset rises, and speed rises every tick after release; on the shoulder the drop per tick ≤ 2% of top speed and the speed settles at 35% within 2 to 4 s, with braking able to go lower; at the barrier the offset never passes 7.025 and the speed settles at 20%, and steering away leaves the barrier within 1 s; all on both sides.

### RaceState (`src/core/race.ts`, new)

| Field | Type | Rule |
|---|---|---|
| `seed` | number | |
| `tick` | number | ticks advanced since the start; 0 at the start |
| `car` | `CarState` | |
| `lastCommand` | `InputCommand` | the command of the last tick (`{ steer: 0, brake: false }` at the start) |

`lastCommand` goes beyond the spec's "seed, tick count and car" because the release rule needs the previous tick's steering. `createRace(seed)` → `RaceState`; `stepRace(state, command, path)` → new `RaceState` (pure as a function of the seed: `path` must come from `createRoadPath(state.seed)`, and the only thing a step may change in it is the lazy extension of its segments, which depends on the seed alone); `advanceRace(state, commands, path)` → the state after each command in turn. The paused flag is the loop's, not the core's.

Validation (SC-006): 10 000 ticks twice from one seed and one command sequence give deep-equal states at every tick; one tick at a time or in groups gives the same state; the state is JSON round-trippable.

### TickClock (`src/core/ticks.ts`, new)

| Field | Type | Rule |
|---|---|---|
| `carryMs` | number | real time owed to the race, under one tick |

`TICK_MS = 1000 / 60`; `MAX_CATCH_UP_MS = 750`. `advanceClock(clock, elapsedMs)` → `{ ticks, clock }`: adds `min(elapsedMs, MAX_CATCH_UP_MS)` to the carry, returns the whole ticks in it and keeps the rest. A unit test shows a 5000 ms gap gives at most 45 ticks and a steady 16.7 ms or 33.3 ms frame gives 1 or 2 ticks with no drift over 5 s (SC-006).

### Scenery (`src/core/scenery.ts`, changed)

`SceneryItem`: `kind` (`'tree' | 'rock'`), `s` (road distance), `offset` (signed lateral offset, |offset| from `barrierOffset + 2` to `barrierOffset + 14`), `scale` (0.8 to 1.3), `quarterTurns` (0 to 3). `sceneryBetween(seed, layout, from, to)` → the items whose slots (6.25 m per side) fall in `[from, to)`, each from an RNG seeded by a hash of (seed, slot, side), sorted by `s`. `SCENERY_WINDOW = { behind: 30, ahead: 90 }` (19 or 20 items per side). Validation: same seed and window give deep-equal items; overlapping windows agree on shared slots; every item beyond a barrier; 16 per side in 100 m.

## Adapters

### Keyboard (`src/input/keyboard.ts`, new)

`nextSteer(previous, left, right)` (pure): both or neither held → 0; one side → ±1 if `previous` was 0 or on the other side, else one step further toward ±15. `createKeyboard(target)` → `{ command(): InputCommand; dispose(): void }`, `command()` called once per tick; keys by `event.code`; every key released on `blur` and on `visibilitychange` to hidden.

### Loop (`src/loop.ts`, new)

Holds the current and the previous `RaceState`, the `TickClock`, `paused` and `ready`. On each animation frame: if ready and not paused, run the ticks `advanceClock` gives, each with `keyboard.command()`; then draw the car's pose interpolated by `carryMs / TICK_MS` (exact tick when paused). `pause()`, `resume()` (clock restarts from now), `step(ticks)` (only while paused: runs the ticks, draws once), `state()` for the snapshot.

## Presentation (`src/render/`)

### CarPose (passed to the stage each frame)

`{ distance, offset, heading }`, interpolated between two ticks; the stage draws the world around the anchor (the centre line at `distance`) and the car at `offset` across the road, turned by `heading`.

### Framing (`src/render/framing.ts`, unchanged constants)

Tilt 58°, rotation 12°, bend radius 50 m, aim 6 m ahead, distance `52 × max(1, 1/aspect)^0.4`, horizon share 0.175; `frameFor` is anchored on the road's centre line at the car (research R7).

### Visible road ahead (`src/render/visible-ahead.ts`, new, pure, no Three.js import)

`visibleAhead(samples, frame, aspect)` → metres: walks the centre-line samples ahead of the anchor and returns the road distance of the last one inside the viewport and not beyond the horizon tangent distance along the camera's heading. Unit-tested with `projectShare` for straights at −7°, 0° and +7° and for curves at 1280 × 720, 390 × 844 and 844 × 390 (≥ 40 m, 1 s at top speed; FR-006).

### Drawn window (`src/render/road-mesh.ts`, `src/render/props.ts`, changed)

| Part | Window | Rule |
|---|---|---|
| road strips, barrier rails | road distance from 30 m behind to 120 m ahead of the car (`road-window.ts`, as far behind as the scenery window, whose items sit on these samples), rows every 2 m on a grid fixed to the road | vertex x and z rewritten per frame; counts fixed |
| lane dashes | same window | fixed pool; dash starts at multiples of 9 m of road distance |
| barrier posts | same window, every 4 m of road distance | `InstancedMesh`, fixed pool |
| trees and rocks | 30 m behind to 90 m ahead | `InstancedMesh` per kind, pool of 40, `count` set per frame |
| ground | static plane around the origin | no hole under the road; road layers lifted and with `polygonOffset` |
