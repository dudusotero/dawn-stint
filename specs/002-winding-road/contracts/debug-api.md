# Contract: `window.__dawn` for the winding road

Installed only with `?debug=1`; the API object and every snapshot are frozen and read-only (constitution III). This contract extends [spec 001's snapshot contract](../../001-base-scene/contracts/debug-snapshot.md): every field there stays, with the meanings updated below for a moving car. Shares are fractions of the viewport in CSS pixels (x from 0, left, to 1, right; y from 0, top, to 1, bottom), distances in metres, speeds in metres per second, angles in degrees.

## Controls

```ts
interface DebugApi {
  snapshot(): DebugSnapshot;
  /** Stops ticking; the picture holds the last tick. Does nothing when already paused. */
  pause(): void;
  /** Continues from the same state; the paused time is not caught up. Does nothing when running. */
  resume(): void;
  /**
   * While paused: advances exactly `ticks` ticks (a whole number ≥ 0), each with the input command
   * the keyboard gives at that moment, then draws once. While running: does nothing.
   */
  step(ticks: number): void;
}
```

The race starts ticking when `ready` turns true. Calling `pause()` before that keeps it at tick 0, and `step` then advances from the start.

## Snapshot

```ts
interface DebugSnapshot {
  scene: 'race' | 'no-webgl';
  seed: number;
  language: 'en' | 'pt';
  ready: boolean;

  // Present only when scene === 'race'.
  core?: {
    road: { laneCount: number; laneWidth: number; shoulderWidth: number; barrierOffset: number };
    // Now the moving car: x is the lateral offset (= race.car.offset), z the distance travelled
    // (= race.car.distance), lane the lane its centre is in (0 left, 1 middle, 2 right; the nearest
    // lane when on the shoulder).
    car: { lane: number; x: number; z: number; width: number; length: number };
    sceneryCount: number;               // trees and rocks drawn now (34 to 38)
  };
  race?: {
    tick: number;
    ticksPerSecond: number;             // 60
    paused: boolean;
    car: {
      speed: number;                    // m/s
      topSpeed: number;                 // m/s (40)
      distance: number;                 // metres along the road from the start
      offset: number;                   // metres from the centre line, positive to the left
      surface: 'road' | 'shoulder' | 'barrier';
      angleToRoadDeg: number;           // car heading minus road heading at the car, positive to the left
      roadEdge: number;                 // 5.25: |offset| beyond it is the shoulder
      barrierContact: number;           // 7.025: |offset| at the barrier (barrierOffset − width / 2)
    };
    input: { steer: number; steerMax: number; brake: boolean };   // last command; steer > 0 is right
    road: {
      at: 'straight' | 'left' | 'right';                           // the road at the car
      headingDeg: number;                                          // road heading at the car, positive left
      maxHeadingDeg: number;                                       // 7
      curves: { side: 'left' | 'right'; start: number; length: number }[];   // curves starting in the first 2000 m
    };
  };
  camera?: { tiltDeg: number; rotationDeg: number; distance: number; fovDeg: number; bendRadius: number };
  viewport?: { width: number; height: number; pixelRatio: number; pixelRatioCap: number };
  renderer?: { geometries: number; textures: number };
  view?: {
    horizonShare: number;
    horizonDistance: number;            // along the camera's heading, from the anchor (the centre line at the car)
    roadAhead: number;                  // road distance drawn ahead of the car (118 to 120 on the 2 m grid)
    farthestScenery: number;            // road distance ahead of the car of the farthest scenery item drawn
    roadFarShare: number;
    carBox: { left: number; top: number; right: number; bottom: number };
    carCentre: { x: number; y: number };
    roadAngleDeg: number;               // centre line vs screen vertical at the car's line (absolute)
    barrierShares: { left: number; right: number };   // x shares of the barriers at the car's line
    sunCentre: { x: number; y: number };
    visibleAhead: { metres: number; seconds: number }; // FR-006; seconds = metres / topSpeed
  };
}
```

All `view` values describe the picture last drawn; while paused (and after `step`) that is exactly the current tick. The `race` and `core` blocks never depend on the viewport.

## How each success criterion reads it

- **SC-001**: `race.car.speed` against `race.car.topSpeed` per tick; `race.car.offset` falls while right is held and rises while left is held; `view.carCentre.x` rises with right; `race.input.steer` reaches `±steerMax` within 30 ticks; after release `offset` changes by < 0.05 over 60 ticks on a straight (`race.road.at === 'straight'`); brake with left: `speed` lower every tick and `offset` higher; after a `blur` event the next tick's `race.input` is `{ steer: 0, brake: false }`.
- **SC-002**: `race.road.curves` filtered by `start < race.car.distance` after 30 s: at least 3, both sides; `curves` deep-equal across two loads of seed 1 and different for seed 2.
- **SC-003**: `race.car.surface`, `offset` (never beyond `barrierContact`), `speed / topSpeed` settling at 0.35 ± 0.01 on the shoulder and 0.20 ± 0.01 at the barrier; the per-tick drop ≤ 0.02 × `topSpeed`.
- **SC-004**: per sampled tick `0.15 ≤ view.horizonShare ≤ 0.20`, `carBox` inside [0, 1] with `carBox.top > 0.5`, both `barrierShares` in [0, 1]; on straights `5 ≤ view.roadAngleDeg ≤ 45`; `race` and `core` deep-equal before and after the resize sequence; `renderer` counts after 60 s ≤ the highest of the first 10 s.
- **SC-005**: `view.visibleAhead.seconds ≥ 1.0` at every sampled tick from 3 s before a curve to its end.
- **SC-006**: `race` deep-equal between two loads stepped alike (excluding `paused` if one is read while running); `race.tick` over 5 s of real time ≈ 5 × `ticksPerSecond` (±10%).

## How values are measured

- The world is drawn around the anchor, the road's centre line at the car's distance (research R6, R7). `carBox`, `carCentre`, `barrierShares` and `roadAngleDeg` project points placed with the core's centre-line samples: the car's box turned by its heading at its offset, the barriers at ±`barrierOffset` along the road's normal at the car's distance, and the centre line 1 m before and after the car.
- `visibleAhead.metres`: `visibleAhead()` of `src/render/visible-ahead.ts` over centre-line samples every 1 m ahead of the car.
- `farthestScenery`: the largest `s − race.car.distance` among the items drawn.
