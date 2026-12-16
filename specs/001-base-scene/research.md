# Research: The base scene

Every decision below was taken by the plan worker from the spec, `docs/game-design.md`, the constitution, the spec review notes of PR #17 and a numeric model of the camera (a small script that projects the bent ground, the car box, the barriers and the horizon tangent point with the same formulas the build will use). No new dependency is needed.

## R1. Units of the camera values

- **Decision**: one scene unit is one metre (as the core). Tilt 58° and rotation 12° are kept exactly, at every viewport size (spec review note 3; design FR-051). The sketch's "distance 52" becomes the straight-line distance in metres from the camera to its aim point; the sketch's "curvature 11" has no direct unit, so the build states the bend as a radius: **R = 50 m**. The camera aims at a point on the road centre line **6 m ahead of the car**, which puts the car below the middle of the screen without changing the orientation.
- **Per-aspect framing** (only distance and vertical field of view adapt, as FR-002 allows): distance `D = 52 m × max(1, 1/aspect)^0.4` (52 m from square to wide landscape, about 71 m in 390 × 844 portrait so that the road's full width fits), and the vertical field of view is solved in closed form so the horizon line sits at a share of **0.175** from the top (middle of the 0.15 to 0.20 band).
- **Model results** (R = 50 m, aim 6 m ahead):

| Viewport | D (m) | V (°) | Horizon share | Horizon distance ahead (m) | Car box (x0, y0, x1, y1) | Barrier shares | Road angle |
|---|---|---|---|---|---|---|---|
| 1280 × 720 | 52 | 42.2 | 0.175 | 48.2 | 0.50, 0.56, 0.54, 0.68 | 0.40 / 0.63 | 14.1° |
| 390 × 844 | 70.8 | 35.8 | 0.175 | 52.1 | 0.49, 0.55, 0.63, 0.66 | 0.17 / 0.94 | 14.1° |
| 844 × 390 | 52 | 42.2 | 0.175 | 48.2 | 0.50, 0.56, 0.53, 0.68 | 0.42 / 0.61 | 14.1° |

  A sweep of aspects between the two phone extremes (0.46, 0.55, 0.70, 0.85, 1.0, 1.3, 1.6, 1.78, 2.0, 2.16) gives the same horizon share, a horizon distance of 48.2 to 52.1 m along the heading, the car box top at 0.55 to 0.56, both barriers inside (0.17 to 0.94) and the road at 14.1°, leaning toward the top left; from aspect 1 upward the frame is identical (D 52 m, V 42.2°). The car box uses the model's height at scale 1.5, 1.65 m. The camera's heading turns from +Z toward −X (heading x = −sin 12°), so the road leans toward the top left as in the concept images. Portrait is the tightest case: the right barrier sits at 0.94 of the width.

  Every SC-001 and SC-002 check is met with tilt and rotation unchanged, so no owner decision is needed. The implementer may tune D, R and the aim offset by eye inside these checks (the framing unit test guards them) and writes the final values into section 8 of `docs/game-design.md` (FR-002).
- **Alternatives considered**: changing tilt or rotation per aspect (rejected: orientation is fixed by design FR-051 and would be an owner decision); `setViewOffset` to push the car down (works, but an aim point is easier to reason about and to report); a fixed field of view with a per-aspect bend radius (rejected: the bend is the world's shape and should not change with the screen).

## R2. How the ground bends

- **Decision**: a vertex-shader bend applied to every material of the 3D scene through one shared `onBeforeCompile` patch (`src/render/bend.ts`). After the model matrix, each vertex drops by `f² / (2R)`, where `f` is the vertex's horizontal distance from the car **measured along the camera's heading** (not radially). Points at the same `f` project to the same screen row because the camera has no roll, so the horizon is a straight, level line across the whole width (spec Assumptions), and road and scenery beyond the tangent point are hidden behind the ground's own curve.
- The same formula lives in TypeScript (`bendDrop(f, R)` in `src/render/framing.ts`), used by the debug snapshot and the framing math, so the reported numbers match the picture.
- The horizon's tangent point has a closed form: with the camera `h` metres above the car's ground and `b` metres behind it along the heading, `f* = −b + √(b² + 2Rh)`; the horizon share is the projection of the ground at `f*`.
- **Consequences**: bent meshes set `frustumCulled = false` (their unbent bounds lie above the screen and would be culled); the scene has a few dozen meshes, so this costs nothing noticeable. Shadows: only the car casts, onto the road near it, where the bend drops the ground by up to 0.4 m, so the shadow map is rendered unbent and the small offset this gives the shadow is accepted.
- **Alternatives considered**: a true sphere (rejected: the horizon becomes an arc that leaves the band in landscape, spec Assumptions); baking the bend into the geometry on the CPU (works for a still scene but must be redone in slice 2 when things move, and doubles geometry memory); a fog wall (does not curve anything and constitution VIII reserves hiding the horizon for weather fog).

## R3. Sky, sun and mountains

- **Decision**: a screen-space backdrop rendered first with its own orthographic camera: a vertical gradient quad in sunrise colours, a sun disc and a mountain silhouette strip whose base sits on the horizon line. Its layout is a pure function of the horizon share, so the sun is always above the horizon and the mountains always meet it, at every aspect. The 3D scene is then rendered over it without clearing colour; the ground covers everything below the horizon line.
- The light that matters for shading is a separate `DirectionalLight` from a low sunrise direction (about 20° above the ground, in front of the camera and to one side) plus a `HemisphereLight` with sky and ground tints. The sun disc's screen position and the light's direction are fixed in this slice.
- **Alternatives considered**: placing a sun and mountains as world objects far away (the real sky direction of a low sun projects far above the top of the screen at a 58° tilt, model showed sun y share ≈ −2; making it fit needs per-aspect placement anyway); a skybox texture (an asset, and the same problem).

## R4. Shadows on a phone

- **Decision**: `renderer.shadowMap` on with `PCFShadowMap`, the directional light is the only caster light, map size 1024, its orthographic shadow camera covers about 16 m × 16 m around the car. Only the car casts (`castShadow`), the road and shoulders receive. Pixel ratio `min(devicePixelRatio, 2)` as today.
- **Draw on demand**: the scene is still, so it is rendered once when the car is ready and once after each resize, not every frame. This makes SC-005's "no growth" trivially true and costs nothing on a phone. Slice 2 introduces the loop.

## R5. No WebGL without a console error

- **Decision**: before creating the renderer, `hasWebGL2()` in `src/render/probe.ts` creates a detached probe canvas and calls `getContext('webgl2')`; if it returns null (or throws), `main.ts` shows the no-WebGL message and never constructs `WebGLRenderer` (Three.js 0.187 logs `console.error` when it fails to get a context; spec review note 4). Three.js 0.187 requires WebGL2, so the probe checks exactly what the renderer needs. The probe context is released with `WEBGL_lose_context` when available.
- If the renderer still throws after a positive probe, `main.ts` falls back to the same message (no uncaught error).
- **Alternatives considered**: `try { new WebGLRenderer() } catch` only (as today: leaves a console error, fails SC-004).

## R6. Loading the car

- **Decision**: `GLTFLoader` from `three/addons/loaders/GLTFLoader.js` (part of `three`, no new dependency) loads the manifest's URL for `car.player`. The URL is built from `import.meta.env.BASE_URL` (Vite `base: './'`), so it works at a root and a sub-path. The model is scaled ×1.5 (1.95 m wide, 3.83 m long, 1.65 m tall), stands on y = 0 and faces +Z, which is the road's direction. Wheels are not touched in this slice; when later slices turn them they pick nodes by full name (`wheel-front-left`, …), because `suv` has an extra `wheel-back` and `sedan-sports` a `spoiler` (spec review note 5). Note for later features: `delivery` and `delivery-flat` fit the truck role better than `truck` (a pickup).
- Every material of the loaded model gets the bend patch and `castShadow`. The scene is drawn before the car arrives and `ready` turns true after the first render with the car.

## R7. Scenery from the seed

- **Decision**: `placeScenery(seed, layout)` in `src/core/scenery.ts` uses the existing mulberry32 RNG to place 32 items (trees and rocks) on both sides, from 10 m behind the car to 90 m ahead (beyond the horizon, about 46 to 52 m), at 2 to 14 m beyond each barrier, with a kind, a scale between 0.8 and 1.3 and a heading in quarter turns (integers, so no trigonometry in the core). The core owns placement because the design's FR-072 asks scenery to follow the seed and later slices compare it; the render reads it. Only integers and basic arithmetic, so the lint rules hold.

## R8. Asset manifest

- **Decision**: `src/assets/manifest.ts` maps visual keys to sources: `car.player` → `{ kind: 'gltf', url: 'models/kenney-car-kit/sedan-sports.glb', scale: 1.5 }`; `scenery.tree`, `scenery.rock`, `road.barrier` → `{ kind: 'code', builder: 'tree' | 'rock' | 'barrier' }` (spec review note 2: the code-built tree, rock and barrier get their own keys so a finished model can replace each later). Road surface, markings, sky, sun and mountains are drawn by the scene builders directly; they are not models.

## R9. Debug snapshot

- **Decision**: the snapshot keeps `scene`, `seed`, `language` and adds `ready`, `core`, `camera`, `viewport`, `renderer` and `view` (field names in [contracts/debug-snapshot.md](./contracts/debug-snapshot.md)). The car's on-screen box comes from projecting the 8 corners of the car's (bent) bounding box, so SC-001 can check its **top edge** (`view.carBox.top > 0.5`) and not only its centre (spec review note 1). The road angle is measured at the car's line, from the projection of two centre-line points 1 m before and after the car.
- The `view` values are recomputed in the resize handler, after the camera update, so they are current after every resize (FR-008).
