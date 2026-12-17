# Contract: `window.__dawn` for the varied scenery and finished models

Installed only with `?debug=1`; frozen and read-only. Extends [spec 009's contract](../../009-snow-fog/contracts/debug-api.md); every field there keeps its meaning. No call and no URL flag is added. The blocks below are present on every screen that draws the scene and are rewritten with every draw.

```ts
interface Snapshot {
  readonly palette: { readonly id: string; readonly count: number; readonly colors: Record<string, string> /* '#rrggbb' */ };
  readonly landscape: {
    /** From 30 m behind to 90 m ahead (120 m for buildings), by `ahead`. */
    readonly objects: readonly {
      readonly kind: 'tree' | 'rock' | 'sign' | 'pole' | 'fence' | 'building';
      readonly side: 'left' | 'right';
      readonly model: string;          // file name, e.g. 'tree_oak.glb'
      readonly ahead: number;          // road distance of its centre ahead of the car, m
      readonly beyond: number;         // nearest part beyond the barrier's outer face, m
      readonly height: number;         // m
    }[];
    readonly counts: Record<'tree' | 'rock' | 'sign' | 'pole' | 'fence' | 'building', number>;
    readonly drawn: number;
    readonly capacity: number;         // fixed; ≤ 160
    readonly overlaps: number;         // outlines over the road ahead (car line to 40 m) or over a vehicle from in front of it
    // each object also has `covers: 'road' | 'vehicle' | null`
    readonly maxRise: number;          // highest top above the horizon line, share of the viewport height (negative: none rises)
    readonly horizonShare: number;
    readonly shadows: { readonly on: boolean; readonly visibility: number; readonly opacity: number };
  };
  readonly lively: {
    readonly car: {
      readonly wheels: { readonly revPerSecond: number; readonly radius: number };
      readonly lean: number;           // degrees, positive toward the car's left
      readonly lateralAccel: number;   // m/s², positive toward the left
      readonly speed: number;
    };
  };
  /** Each drawn vehicle gains `wheels`, `lean`, `lateralAccel` and `speed` with the same meaning. */
  readonly dust: { readonly active: boolean; readonly puffs: number };
  readonly trail: { readonly active: boolean; readonly car: boolean; readonly vehicles: number; readonly longest: number };
  readonly effects: { /* spec 008/009 fields */ readonly dust: boolean; readonly trails: boolean; readonly landscapeShadows: boolean };
}
```

`trail.car` is the player's own tracks; SC-003's "none before the white front reaches the car" reads `trail.car`. Vehicles ahead may already have tracks on the white beyond the front.
