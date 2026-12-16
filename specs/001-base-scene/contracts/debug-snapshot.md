# Contract: `window.__dawn.snapshot()` for the base scene

Installed only with `?debug=1`; frozen and read-only (constitution III). All shares are fractions of the viewport in CSS pixels: x from 0 (left) to 1 (right), y from 0 (top) to 1 (bottom). Distances in metres, angles in degrees. Values under `view` are recomputed after every resize (FR-008).

The car stands at the origin and the road runs along +Z. Two kinds of distance ahead of the car appear below, and each field says which it is: a **z coordinate** is measured along the road, and a **distance along the camera's heading** is measured along the ground direction the camera faces, 12° off the road, which is the direction the ground bends along (research R2). A point on the road's centre line at z lies z × cos 12° ≈ 0.978 z along the heading.

```ts
interface DebugSnapshot {
  scene: 'race' | 'no-webgl';          // replaces 'title'
  seed: number;
  language: 'en' | 'pt';
  ready: boolean;                       // car model loaded and drawn; false on 'no-webgl'

  // Present only when scene === 'race'.
  core?: {
    road: { laneCount: number; laneWidth: number; shoulderWidth: number; barrierOffset: number };
    car: { lane: number; x: number; z: number; width: number; length: number };   // x across, z along the road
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
    horizonDistance: number;          // distance along the camera's heading from the car to the horizon (48.2 to 52.1 m)
    roadAhead: number;                // z coordinate of the road's far end (length of road drawn ahead of the car)
    farthestScenery: number;          // z coordinate of the farthest scenery object drawn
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
- SC-002: `roadAhead > horizonDistance`, `farthestScenery > horizonDistance`, `|roadFarShare − horizonShare| ≤ 0.01`. The first two compare a z coordinate with a distance along the heading; the road (about 120 m) and the farthest scenery (about 90 m) end far enough beyond the horizon (at most 52.1 m) that the 12° between the two directions and the scenery's offset across the road never change the result.
- SC-004: `scene === 'no-webgl'` without WebGL.
- SC-005: `viewport.pixelRatio === 2` at a device pixel ratio of 3; `renderer.geometries` and `renderer.textures` unchanged after 10 s and after the resize sequence.
- SC-006: `core` deep-equal at the three sizes and before and after the resize sequence.

## How values are measured

- `carBox`: the 8 corners of the car's bounding box (from `core.car` width and length and the model's height), each bent and projected; min and max of the shares.
- `roadAngleDeg`: project the centre-line points z = −1 and z = +1 (bent); angle of the segment from the screen vertical, in CSS pixels (so the aspect is accounted for), absolute value.
- `barrierShares`: project (±barrierOffset, 0, 0), bent.
- `roadFarShare`: the y share of the road centre line at z = `min(roadAhead, horizonDistance / cos 12°)` (the point of the centre line whose distance along the heading is the horizon distance, or the road's end if nearer), bent and projected; it equals the horizon share when the road reaches the horizon.
- `sunCentre`: from the backdrop layout (research R3), which places it above the horizon line.
