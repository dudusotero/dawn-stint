# Contract: `window.__dawn` for traffic, crashes and the count

Installed only with `?debug=1`; the API object and every snapshot are frozen and read-only (constitution III). This contract extends [spec 004's contract](../../004-living-horizon/contracts/debug-api.md) and, through it, specs 001 to 003's: every field there keeps its meaning. No call is added: Web QA reaches a pass, a crash and being passed by choosing the seed and stepping with `pause()` and `step(ticks)` while holding keys (FR-008). Metres, metres per second, ticks of 1/60 s; places are road distances along the centre line from the start.

## Snapshot additions

Present when `scene` is `race` (absent on other screens, like `race`).

```ts
interface RaceSnapshot {
  // tick, ticksPerSecond, paused, car, input, road: as before
  car: {
    // speed, topSpeed, distance, offset, surface, angleToRoadDeg, roadEdge, barrierContact: as before
    /** False while the crash's 0.5 s without control runs. */
    readonly control: boolean;
    /** True while a contact would cost nothing (1 s from a crash). */
    readonly protected: boolean;
  };
  readonly traffic: {
    /** Lane speeds of this race, [left, middle, right]. */
    readonly laneSpeeds: readonly [number, number, number];
    /** Vehicles whose centres lie from 40 m behind to 120 m ahead of the car's centre, by place. */
    readonly vehicles: readonly VehicleSnapshot[];
  };
  readonly overtakes: {
    /** The scoreboard's count: never below 0. */
    readonly count: number;
    /** Vehicles passed (ahead → behind), in total. */
    readonly passes: number;
    /** Times passed (behind → ahead), in total, also those that left the count at 0. */
    readonly passedBy: number;
  };
  /** The last crash of the race, or null. */
  readonly crash: null | {
    readonly tick: number;
    readonly speedBefore: number;
    /** The car's speed at the end of the crash tick. */
    readonly speedAfter: number;
    readonly vehicleId: number;
    /** Last tick without control (tick + 30). */
    readonly controlUntil: number;
    /** First tick a contact costs again (tick + 60). */
    readonly protectedUntil: number;
  };
}

interface VehicleSnapshot {
  /** Stable for the race. */
  readonly id: number;
  readonly kind: 'car' | 'van' | 'truck';
  /** 0 left, 1 middle, 2 right, as `core.car.lane`. */
  readonly lane: 0 | 1 | 2;
  /** Centre's road distance. */
  readonly place: number;
  /**
   * Metres between the footprints along the road: the vehicle's rear minus the car's nose when
   * ahead, the car's rear minus the vehicle's nose when behind (both ≥ 0), 0 when alongside.
   */
  readonly gap: number;
  readonly speed: number;
  readonly length: number;
  readonly width: number;
  readonly relation: 'ahead' | 'alongside' | 'behind';
}
```

`core` (spec 001) keeps its meaning; `core.car` is unchanged.

The scoreboard, present when `scene` is `race`:

```ts
interface DebugSnapshot {
  // as before
  readonly scoreboard?: {
    /** The element's box in CSS px, as last laid out. */
    readonly rect: { left: number; top: number; right: number; bottom: number };
    /** The label and the number as shown. */
    readonly label: string;
    readonly text: string;
    /** The number's and the label's font sizes, CSS px (the digits and capitals draw shorter). */
    readonly numberPx: number;
    readonly labelPx: number;
    /** Where the layout put it: `left` or `right` (a bottom corner, tried first on a landscape viewport), or `under` the car's sweep (tried first on a portrait one); null before the first layout. */
    readonly place: 'under' | 'left' | 'right' | null;
  };
}
```

`view` (spec 001) gains `carSweep: { left, top, right, bottom }`, CSS px: the union of the car's on-screen boxes with the car anywhere from the left to the right barrier contact, at every road heading (±7°, `MAX_HEADING_DEG`) and every angle steering builds against it (±8°), so the scoreboard laid out once below it stays clear of the car on every curve (the camera never turns, so it depends on the viewport only); and `trafficNearY`: the screen-y share (0 top, 1 bottom) of the road's centre line 23 m behind the car, the nose of a vehicle at the draw window's near end, which must be above 1 so vehicles leave by the bottom of the screen. A new top-level `drawnVehicles?: { id, kind, model, length, width }[]` (present on every screen that draws the scene, `[]` on the title drive's empty road) lists the vehicles of the last frame with their model's file name and their drawn footprint in metres (from the scaled model's box), so Web QA can compare them with `race.traffic.vehicles`.

## Invariants Web QA and the unit tests rely on

- For the same seed and tick, `race.traffic` is identical whatever was pressed before (SC-001, US3 scenario 2).
- `gap` of every vehicle in `race.traffic.vehicles` is never negative while the car's footprint overlaps it across the road (FR-005).
- `overtakes.count` equals `scoreboard.text` in the frame after it changes.
- After a crash at tick `t`, `car.control` is false for ticks `t + 1` to `t + 30` and `car.protected` is true until tick `t + 59`.
