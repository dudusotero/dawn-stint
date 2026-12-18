# Contract: `window.__dawn` for the harder days and the trophy

Installed only with `?debug=1`; frozen and read-only. Extends [spec 010's contract](../../010-scenery-finish/contracts/debug-api.md); every field there keeps its meaning (`race.road.curves` still lists the curves of the first 2000 m of the road).

## URL flag

`?day=<n>` (only with `?debug=1`; a whole number from 1 to 20, any other value ignored): every race of the page starts at the sunrise of day n: tick `(n − 1) × 10800`, the car in the middle lane (offset 0) at top speed at `(n − 1) × 7200` m with the road's heading there, day n's target, n − 1 days counted as completed in the result. With `?target=<m>`, day n's target is m and the days after it add 15 up to 150. `?day=1` is the normal start. The title drive is not affected.

## Snapshot

```ts
interface Snapshot {
  readonly race?: {
    // … spec 010's fields …
    /** The race day's row of FR-001 (the day of `race.day.number`). */
    readonly difficulty: {
      readonly day: number;
      readonly target: number;            // race.day.target
      readonly density: number;           // 1, 1.1, 1.2, 1.3, 1.4
      readonly straight: readonly [number, number]; // metres
      readonly curve: readonly [number, number];    // metres
      readonly sharpestRadius: number;    // metres
    } | null;                             // null with no target (never in a race)
    /** The day whose road the car is on: floor(distance / 7200) + 1. */
    readonly roadDay: number;
    /** Curves that start within 2000 m ahead of the car. */
    readonly curvesAhead: readonly {
      readonly side: 'left' | 'right';
      readonly start: number;             // road distance, m
      readonly length: number;            // m
      readonly sharpestRadius: number;    // 1 / peak curvature, m
    }[];
  };
  readonly result?: {
    // … spec 007's fields …
    /** Removed by spec 021 (achievements). The trophy line as drawn, or null when the race completed fewer than 5 days. */
    readonly trophy: { readonly text: string; readonly rect: Rect } | null;
  } | null;
  readonly titleBest: {
    // … spec 007's text and rect …
    /** The mark beside the best line, or null when the best has fewer than 5 days. */
    readonly trophy: { readonly rect: Rect } | null;
  } | null;
}
```

`Rect` is `{ left, top, right, bottom }` in the result block (as spec 007's result rect) and `{ x, y, width, height }` in `titleBest` (as its rect).
