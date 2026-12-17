# Contract: `window.__dawn` for the living horizon

Installed only with `?debug=1`; the API object and every snapshot are frozen and read-only (constitution III). This contract extends [spec 003's contract](../../003-start-screen/contracts/debug-api.md): every field there keeps its meaning. Shares are fractions of the viewport in CSS pixels, x from 0 (left) to 1 (right), y from 0 (top) to 1 (bottom); colours are `{ r, g, b }` from 0 to 1; angles in degrees.

## URL flag

`?tod=<f>`, read only with `?debug=1`: a decimal `0 ≤ f < 1` (`0`, `0.6`, `.97`; regular expression `^(0(\.\d+)?|\.\d+)$`). Every drive (the first screen's picture, the title drive at its opening, the race at Play or at load with `?race=1`) starts its day at share `f`, rounded to a whole tick (`round(f × 10 800)`). Without `?debug=1`, or with any other value, it is ignored and every drive starts at sunrise.

## Controls

```ts
interface DebugApi {
  // snapshot, pause, resume, step: as in spec 003
  /**
   * Sets the day of the drive on screen to `share` (0 ≤ share < 1) at once: its debug offset
   * becomes the one that puts its current tick at round(share × 10 800), and the picture is
   * redrawn before the call returns, also while paused. The day keeps passing from there with
   * the drive. The race's tick, car and road do not change. Any other value (not a finite
   * number, negative, 1 or more), and any call on the `no-webgl` screen, does nothing.
   * A new drive (the title drive at its opening, the race at Play) starts again at `?tod`'s
   * share, or at sunrise without it.
   */
  setTimeOfDay(share: number): void;
}
```

## Snapshot additions

Present on every screen that draws the scene (`first`, `title`, `options`, `race`), absent on `no-webgl`.

```ts
interface DebugSnapshot {
  // ...spec 003's fields
  /** The rules' time of day for the drive on screen, at its current (integer) tick. */
  day?: {
    /** 0 ≤ share < 1: 0 is the start of the sunrise, 0.5 the end of full daylight. */
    share: number;
    /** 0 ≤ seconds < 180. */
    seconds: number;
    phase: 'sunrise' | 'daylight' | 'dusk' | 'night';
    /** 1 for the first day (debug offset included). */
    day: number;
    /** The debug offset in use, as a share of a day (0 without a jump or `?tod`). */
    offsetShare: number;
  };
  /** The sky and the light as last drawn (the interpolated tick; equal to `day` while paused). */
  sky?: {
    sun: Body;
    moon: Body;
    /** 0..1. */
    stars: number;
    /** At the screen's horizontal middle: the top edge, and just above the horizon line. */
    colors: { top: Rgb; horizon: Rgb; mountains: Rgb };
    light: {
      /** The one directional light: the sun's from 0 to 117 s, the moon's from 117 to 180 s. */
      key: { source: 'sun' | 'moon'; color: Rgb; /** 0..1 of the sun's highest */ strength: number };
      /** The sky's (hemisphere) light. */
      sky: { color: Rgb; /** 0..1 of its daylight value */ strength: number };
      /** FR-005's light level: about 1 with the sun at its highest (within 0.001). */
      level: number;
    };
    shadows: {
      /** 0..1; 0 at night. */
      visibility: number;
      /**
       * On-screen direction of the car's shadow, from its foot to the point 1 m along the shadow
       * on the ground: degrees from straight down, positive toward the right (0 = down, 90 = right,
       * −90 = left). 0 when not visible. (Not to the far tip: with the sun a sliver the tip lies
       * kilometres away behind the camera and its projection flips.)
       */
      directionDeg: number;
      /** Length as a multiple of an upright object's height (cot of the sun's elevation); 0 when not visible. */
      length: number;
    };
  };
}

interface Body {
  /** Degrees above the horizon; negative below it. */
  elevationDeg: number;
  /** Centre, as viewport shares (free while below the horizon). */
  centre: { x: number; y: number };
  /** Radius as a share of the viewport height, and the same radius as a share of its width. */
  radius: number;
  radiusX: number;
}

interface Rgb { r: number; g: number; b: number }
```

`view.sunCentre` (spec 001) stays and equals `sky.sun.centre`.

`sky` (and `view.sunCentre`) is what the last frame drew, while `camera` and `day` are read when the snapshot is taken: for one animation frame after a camera change or Play's new race they disagree. A reader that acts right after a press or a `setFrame`-driven move waits one animation frame (or reads while paused, after `setTimeOfDay` or `step`, which redraw at once).

## Field to criterion map

| Criterion | Fields |
|---|---|
| SC-002 | `day.phase`, `day.share`, `sky.sun.elevationDeg`, `sky.sun.centre.x`, `sky.moon.*`, `sky.stars`, `sky.colors.*` |
| SC-003 | every number of `sky` between consecutive samples 60 ticks apart |
| SC-004 | `sky.shadows.*`, `sky.sun.*`, `sky.light.key.color`, `sky.light.level` |
| SC-005 | `day.share` at tick 0 with `?tod`, `view.horizonShare`, `sky.sun` or `sky.moon` disc inside the viewport (`centre ± radius`, `centre.x ± radiusX`), `setTimeOfDay(0.8)` → `day.phase`, `sky.moon.elevationDeg`, unchanged `race.tick`, `race.car.distance`, `race.car.offset` |
| SC-006 | `day.share` on `first`, `title` and `race`, `camera.horizonShare`, `sky.sun`, `renderer.geometries`, `renderer.textures` |
