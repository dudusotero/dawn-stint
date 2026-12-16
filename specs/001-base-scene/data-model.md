# Data model: The base scene

All core values are plain serializable data in metres (one scene unit is one metre). The road runs along +Z; x is across the road, 0 on the centre line, positive to the car's left as it faces +Z (Three.js convention). Presentation values are in `src/render/` and never feed back into the core.

## Core (`src/core/`, unit-tested, deterministic)

### RoadLayout (`src/core/road.ts`)

| Field | Type | Value | Rule |
|---|---|---|---|
| `laneCount` | number | 3 | design section 8 |
| `laneWidth` | number | 3.5 | |
| `shoulderWidth` | number | 2.5 | |
| `barrierOffset` | number | 8.0 | distance from the centre line to each barrier's inner face: `laneCount × laneWidth / 2 + shoulderWidth + 0.25` |

`ROAD_LAYOUT` is a frozen constant; `laneCentre(layout, lane)` returns a lane's centre x (lane 0 is the leftmost as the car faces +Z; lane 1 is the middle, x = 0).

### CarPlace (`src/core/road.ts`)

| Field | Type | Value | Rule |
|---|---|---|---|
| `lane` | number | 1 | the middle lane |
| `x` | number | 0 | `laneCentre(layout, lane)` |
| `z` | number | 0 | position along the road |
| `width` | number | 1.95 | the car's width in the core; must be smaller than `laneWidth` with room on both sides (FR-005) |
| `length` | number | 3.83 | |

`startCarPlace(layout)` builds it. The render scales the car model to these dimensions, which makes it 1.65 m tall (the manifest's `scale` is checked against them in a unit test of the manifest values: 1.3 × 1.5 = 1.95).

### SceneryItem (`src/core/scenery.ts`)

| Field | Type | Rule |
|---|---|---|
| `kind` | `'tree' \| 'rock'` | from the RNG |
| `x` | number | `|x| ≥ barrierOffset + 2` and `≤ barrierOffset + 14`, so every item is beyond a barrier |
| `z` | number | from −10 to 90 (beyond the horizon distance of every supported aspect, research R1) |
| `scale` | number | 0.8 to 1.3 |
| `quarterTurns` | number | integer 0 to 3 (the render turns it into a rotation; no trigonometry in the core) |

`placeScenery(seed, layout)` returns `SceneryItem[]` of `SCENERY_COUNT = 32` items, half on each side, sorted by `z`. Same seed, same array (deep-equal); it uses `createRng` / `nextFloat` / `nextInt` of `src/core/rng.ts` only.

## Presentation (`src/render/`)

### Framing (`src/render/framing.ts`, pure math, no Three.js import, unit-tested)

| Field | Unit | Value |
|---|---|---|
| `tiltDeg` | degrees from horizontal | 58 (constant) |
| `rotationDeg` | degrees about the vertical axis, camera heading vs road; the heading turns from +Z toward −X, so the road leans toward the top left | 12 (constant) |
| `bendRadius` | metres | 50 (constant) |
| `aimAhead` | metres ahead of the car on the centre line | 6 (constant) |
| `distance` | metres, camera to aim point | `52 × max(1, 1/aspect)^0.4` |
| `fovDeg` | vertical field of view, degrees | solved so the horizon share is `HORIZON_SHARE = 0.175` |
| `horizonDistance` | metres along the heading from the car to the horizon tangent point | `−b + √(b² + 2Rh)` |

`frameFor(aspect)` returns `{ tiltDeg, rotationDeg, distance, fovDeg, bendRadius, aimAhead, position, target, horizonDistance, horizonShare }`. `bendDrop(f, R) = f² / (2R)`. `projectShare(point, frame, aspect)` projects a world point (after the bend) to viewport shares, used by the framing unit test and mirrored by Three's `Vector3.project` at run time.

### Road surface (`src/render/road-mesh.ts`)

| Part | Extent | Rule |
|---|---|---|
| ground | x from −100 to 100, z from −60 to 120 | wider and longer behind than the road, so its edges never show at the sides or the bottom of the screen; a vertex row every 2 m along z, a column every 4 m across; it has a hole under the road (x within ±7.75 m from z −20 on), so the ground never shows through the road |
| asphalt | x within ±`laneCount × laneWidth / 2` (±5.25), z from −20 to 120 | a vertex row every 2 m, so the bend is smooth, and a column every metre across (as the shoulders) |
| shoulders | from ±5.25 to ±7.75 | |
| edge lines | 0.15 m wide, centred on ±5.25, solid | |
| lane lines | 0.15 m wide, centred on the lane boundaries (±1.75), 3 m dash, 6 m gap | |

### Props (`src/render/props.ts`, sizes at scale 1)

| Prop | Size | Rule |
|---|---|---|
| barrier | rail 0.3 m thick from 0.45 to 0.75 m high, on 0.15 m posts every 4 m, z from −20 to 120 | inner face at `barrierOffset` (8.0), outer face at 8.3; one merged geometry per side |
| tree | trunk radius 0.2, height 1.2; cone canopy radius 1.2, height 3.2 | at scale 1.3 the canopy radius is 1.56 m; the nearest item stands 10 m from the centre line, so the canopy's inner edge is at 8.44 m, beyond the barrier's outer face (8.3) |
| rock | icosahedron radius 0.9, flattened to 0.6 of its height, partly sunk | 1.17 m at scale 1.3, inner edge at 8.83 m |

Nothing overhangs a barrier toward the road. Tops of trees, rocks and barriers near the horizon distance may show above the horizon line, as in the concept images (owner decision); only the road and the ground go down behind it.

### Asset manifest (`src/assets/manifest.ts`)

| Key | Source |
|---|---|
| `car.player` | `{ kind: 'gltf', url: 'models/kenney-car-kit/sedan-sports.glb', scale: 1.5 }` |
| `scenery.tree` | `{ kind: 'code', builder: 'tree' }` |
| `scenery.rock` | `{ kind: 'code', builder: 'rock' }` |
| `road.barrier` | `{ kind: 'code', builder: 'barrier' }` |

`VisualKey` is the union of the keys; `ASSETS: Readonly<Record<VisualKey, AssetSource>>`. The GLTF URL is relative and resolved against `import.meta.env.BASE_URL` by the loader adapter.

### Scene status (in `src/render/scene.ts`)

`'loading'` (scene drawn without the car) → `'ready'` (car model loaded, added and drawn once). A load failure leaves `'loading'` (spec "Later"). Independently, `main.ts` chooses `race` or `no-webgl` for the snapshot's `scene`.
