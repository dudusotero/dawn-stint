# Contract: `window.__dawn.snapshot()` for the base scene

Installed only with `?debug=1`; frozen and read-only (constitution III). All shares are fractions of the viewport in CSS pixels: x from 0 (left) to 1 (right), y from 0 (top) to 1 (bottom). Distances in metres, angles in degrees. Values under `view` are recomputed after every resize (FR-008).

```ts
interface DebugSnapshot {
  scene: 'race' | 'no-webgl';          // replaces 'title'
  seed: number;
  language: 'en' | 'pt';
  ready: boolean;                       // car model loaded and drawn; false on 'no-webgl'

  // Present only when scene === 'race'.
  core?: {
    road: { laneCount: number; laneWidth: number; shoulderWidth: number; barrierOffset: number };
    car: { lane: number; x: number; z: number; width: number; length: number };
    sceneryCount: number;
  };
  camera?: {
    tiltDeg: number;          // 58
    rotationDeg: number;      // 12
    distance: number;         // metres, camera to aim point
    fovDeg: number;           // vertical field of view
    bendRadius: number;       // metres
  };
  viewport?: { width: number; height: number; pixelRatio: number; pixelRatioCap: number };
  renderer?: { geometries: number; textures: number };    // renderer.info.memory
  view?: {
    horizonShare: number;             // horizon line, from the top
    horizonDistance: number;          // ground distance ahead of the car to the horizon
    roadAhead: number;                // length of road drawn ahead of the car
    farthestScenery: number;          // z of the farthest scenery object drawn
    roadFarShare: number;             // y share of the farthest visible point of the road
    carBox: { left: number; top: number; right: number; bottom: number };
    carCentre: { x: number; y: number };
    roadAngleDeg: number;             // centre line vs screen vertical, at the car's line
    barrierShares: { left: number; right: number };   // x shares at the car's line
    sunCentre: { x: number; y: number };
  };
}
```

## How each success criterion reads it

- SC-001: `0.15 ≤ view.horizonShare ≤ 0.20`; `carBox` inside [0, 1] and `carBox.top > 0.5` (the whole car in the bottom half, which implies `carCentre.y > 0.5`); both `barrierShares` in [0, 1]; `sunCentre` inside [0, 1] with `sunCentre.y < horizonShare`; `5 ≤ roadAngleDeg ≤ 45`.
- SC-002: `roadAhead > horizonDistance`, `farthestScenery > horizonDistance`, `|roadFarShare − horizonShare| ≤ 0.01`.
- SC-004: `scene === 'no-webgl'` without WebGL.
- SC-005: `viewport.pixelRatio === 2` at a device pixel ratio of 3; `renderer.geometries` and `renderer.textures` unchanged after 10 s and after the resize sequence.
- SC-006: `core` deep-equal at the three sizes and before and after the resize sequence.

## How values are measured

- `carBox`: the 8 corners of the car's bounding box (from `core.car` width and length and the model's height), each bent and projected; min and max of the shares.
- `roadAngleDeg`: project the centre-line points z = −1 and z = +1 (bent); angle of the segment from the screen vertical, in CSS pixels (so the aspect is accounted for), absolute value.
- `barrierShares`: project (±barrierOffset, 0, 0), bent.
- `roadFarShare`: the y share of the road centre line at `min(roadAhead, horizonDistance)`, bent and projected; it equals the horizon share when the road reaches the horizon.
- `sunCentre`: from the backdrop layout (research R3), which places it above the horizon line.
