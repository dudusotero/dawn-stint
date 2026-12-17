# Contract: `window.__dawn` for snow and fog

Installed only with `?debug=1`; frozen and read-only (constitution III). This contract extends [spec 008's contract](../../008-night-lights/contracts/debug-api.md) and, through it, specs 001 to 007's: every field there keeps its meaning. No call and no URL flag is added: a stretch is reached with `pause()` and `step(n)`, `n` read from `race.weather.next`.

## Snapshot additions

```ts
interface RaceSnapshot {
  // every field of spec 007: as before
  /** The weather as the rules hold it at `tick` (never moved by the debug day offset). */
  readonly weather: {
    readonly now: 'none' | 'snow' | 'fog';
    /** The current day's stretches, in seconds of the day and in race ticks (end exclusive). */
    readonly snow: StretchSnapshot;
    readonly fog: StretchSnapshot;
    /** The next stretch to start after `tick` (this day's, else the next day's snow). */
    readonly next: {
      readonly kind: 'snow' | 'fog';
      readonly startTick: number;
      readonly ticksUntil: number;
      readonly secondsUntil: number;
    };
    readonly handling: {
      /** 1 on a dry tick, 0.5 in the snow. */
      readonly steerShare: number;
      /** 'at-once' on a dry tick, 'turn' in the snow. */
      readonly release: 'at-once' | 'turn';
      /** 16: the release turn's rate in degrees per second. */
      readonly turnDegPerSecond: number;
      /** A release turn is under way (also after the stretch's end). */
      readonly sliding: boolean;
    };
  } | null; // null for a race with no weather
}

interface StretchSnapshot {
  readonly startSecond: number;
  readonly endSecond: number;
  readonly startTick: number;
  readonly endTick: number;
}

interface DebugSnapshot {
  // every field of spec 008: as before
  /** On every screen that draws the scene, from the last frame drawn. On the first, title and options screens they report none: `front` null, `whiteAtCar` false, `flakes` 0, fog `amount` 0 with `clear` and `hidden` null. */
  readonly snow?: {
    /** The white or clear front's distance ahead of the car's centre in metres; null when none is ahead. */
    readonly front: null | { readonly kind: 'white' | 'clear'; readonly ahead: number };
    /** The picture at the car is white. */
    readonly whiteAtCar: boolean;
    /** Flakes drawn: 0 with none falling, else 400, or 200 with Reduce effects. */
    readonly flakes: number;
    /** The flakes' opacity 0..1. */
    readonly flakeOpacity: number;
    /** The mountains' whitening 0..1. */
    readonly mountains: number;
  };
  readonly fog?: {
    /** 0..1. */
    readonly amount: number;
    /** Metres from the car's centre: clear within, 15 at amount 1; null with no fog. */
    readonly clear: number | null;
    /** Metres from the car's centre: fully hidden beyond, 25 at amount 1; null with no fog. */
    readonly hidden: number | null;
    /** The share of the horizon (sky, sun, moon, stars, mountains) hidden: = amount. */
    readonly horizonHidden: number;
  };
  /** Each drawn vehicle gains the fog's share over it at its footprint's nearest point to the car's centre (0..1). */
  readonly drawnVehicles?: readonly (DrawnVehicleSnapshot & { readonly fogHidden: number })[];
  /** Spec 008's effects plus the flakes drawn (= `snow.flakes`). */
  readonly effects?: EffectsSnapshot & { readonly flakes: number };
  /** Spec 008's renderer counts plus the shader programs. */
  readonly renderer?: RendererSnapshot & { readonly programs: number };
}
```

The core's `RaceState.car.slideTo` is not reported beyond `handling.sliding`; `race.car.angleToRoadDeg` (spec 002) shows the slide.
