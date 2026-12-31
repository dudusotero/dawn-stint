# Debug API changes: spec 055

`snapshot()` gains a `bands` block on every screen that draws the scene (absent where `drawnVehicles` is absent).

```ts
bands: {
  on: boolean;            // false with Reduce effects (plain colours)
  wrap: number;           // 48: metres after which the pattern repeats
  shift: number;          // metres drawn now, 0 ≤ shift < 48: the car drawn's distance mod 48
  snowShare: number;      // the ground's and the shoulders' strength share at the car: 1 − 0.75 × the snow cover at the car (1 to 0.25)
  fade: {
    from: number;         // 0.12: share of a period one pixel covers where the fade starts
    to: number;           // 0.35: share where the bands are gone
    fromPx: number;       // 8.33: pixels per period above which the bands are whole
    toPx: number;         // 2.86: pixels per period below which they are plain
  };
  ground: { period: number; amount: number; inSnow: number };     // 16, 0.12, 0.25
  shoulders: { period: number; amount: number; inSnow: number };  // 6, 0.12, 0.25
  rails: { period: number; amount: number; inSnow: number };      // 8, 0.22, 1
}
```

Web QA reads `shift` to see the bands move with the car (it grows by the distance driven, wrapping at 48, and stands still while paused), `on` to confirm Reduce effects, and `snowShare` through seed 7's snow. `renderer.programs`, `renderer.drawCalls`, `renderer.textures` and `renderer.geometries` (already present) give SC-003.
