# Data model: The living horizon

Plain data and pure functions first, then the adapters that read them. Research sections are in [research.md](./research.md); the snapshot is in [contracts/debug-api.md](./contracts/debug-api.md).

## Core (`src/core/`)

### Day clock (new: `day-clock.ts`, research R1)

```ts
export const DAY_SECONDS = 180;
export const DAY_TICKS = DAY_SECONDS * TICKS_PER_SECOND;          // 10 800
export type DayPhase = 'sunrise' | 'daylight' | 'dusk' | 'night';
/** First tick of each phase within a day, in order. */
export const PHASE_STARTS: readonly { readonly phase: DayPhase; readonly tick: number }[] = [
  { phase: 'sunrise', tick: 0 },        // 10%
  { phase: 'daylight', tick: 1080 },    // 40%
  { phase: 'dusk', tick: 5400 },        // 15%
  { phase: 'night', tick: 7020 },       // 35%
];

export interface TimeOfDay {
  /** 1 for the first day; +1 at every sunrise after it. */
  readonly day: number;
  /** Ticks into the day, an integer in [0, DAY_TICKS). */
  readonly dayTick: number;
  /** dayTick / DAY_TICKS, in [0, 1). */
  readonly share: number;
  /** dayTick / TICKS_PER_SECOND, in [0, 180). */
  readonly seconds: number;
  readonly phase: DayPhase;
}

/** Pure: same inputs, same bits. `offsetTicks` is 0 outside debug mode. */
export function timeOfDay(raceTick: number, offsetTicks?: number): TimeOfDay;
/** The offset in [0, DAY_TICKS) that puts `raceTick` at `round(share × DAY_TICKS)` (mod DAY_TICKS). */
export function offsetForShare(raceTick: number, share: number): number;
```

Validation: `raceTick` and `offsetTicks` are non-negative integers (the loop and the adapter only give such). `day = floor((raceTick + offsetTicks) / DAY_TICKS) + 1`. No `RaceState` field changes; no rule reads the time of day in this slice (FR-001).

## Presentation, pure (`src/render/`, no Three.js import)

### SkyState (new: `day-sky.ts`, research R2 to R9)

```ts
export interface Rgb { readonly r: number; readonly g: number; readonly b: number }   // 0..1

export interface SkyState {
  /** Degrees above the horizon (negative below). */
  readonly sun: { readonly elevationDeg: number; readonly sideDeg: number; readonly up: number };
  readonly moon: { readonly elevationDeg: number; readonly sideDeg: number; readonly up: number };
  /** 0..1. */
  readonly stars: number;
  readonly colors: { readonly top: Rgb; readonly horizon: Rgb; readonly mountains: Rgb };
  readonly light: {
    /** The one directional light: the sun 0–117 s, the moon 117–180 s. */
    readonly key: {
      readonly source: 'sun' | 'moon';
      readonly color: Rgb;
      /** 0..1, a share of KEY_MAX (the sun's highest). */
      readonly strength: number;
      readonly elevationDeg: number;
      readonly sideDeg: number;
    };
    /** The hemisphere light; strength 0..1 is a share of SKY_MAX. */
    readonly sky: { readonly color: Rgb; readonly strength: number };
    /** FR-005's level, 1 at 58.5 s (research R8). */
    readonly level: number;
  };
  readonly shadows: {
    /** 0..1 (research R7). */
    readonly visibility: number;
    /** cot(sun elevation) while visible, else 0: a multiple of an upright object's height. */
    readonly length: number;
  };
}

/** Pure; cyclic: skyAt(s) equals skyAt(s + 180). `seconds` may be fractional (interpolated tick). */
export function skyAt(seconds: number): SkyState;
```

`sideDeg` is the side angle from the camera's heading toward its right (−60 at a rise, +60 at a set; research R3). `up` is the body's progress across its own time above the horizon, `u` in [0, 1] while up (the sun's `t / 117`, the moon's `(t − 117) / 63`) and outside it below; the layout reads it for `x`.

Numbers fixed here (starting values unless the spec fixes them):

| Constant | Value | Consumers |
|---|---|---|
| `E_SUN` | 40° (floor 33.7° from SC-004) | sun path, `y` mapping, light level normalization, SC-004 test |
| `E_MOON` | 35° | moon path, `y` mapping |
| `SIDE_MAX` | 60° | `sideDeg` of both bodies, light direction, SC-004 side test |
| `SUNSET_S` | 117 (= night's start tick / 60) | sun and moon paths, key handover, shadow and star ramps |
| `SHADOW_FULL_S` | 13 (the sun reaches 5° at 13.5 s) | shadow ramp in (0–13 s) and, mirrored, out (104–117 s) |
| `KEY_BLEND` | 112–122 s and 175–185 s | key light colour, linear |
| sun strength | `smoothstep(0, 24.5, t) × smoothstep(117, 92.5, t)` | key light, light level |
| moon strength | `0.3 × smoothstep(117, 132, t) × smoothstep(180, 165, t)` | key light, light level |
| stars | 0→1 over 117–132 s, 1→0 over 165–178 s | star opacity |
| `KEY_MAX`, `SKY_MAX` | 2.6, 1.6 (today's) | stage intensities, light level |

### Colour keys (`day-sky.ts`, research R5)

One cyclic table, keyed by seconds of the day, eased with smoothstep between neighbours; each key holds `top`, `horizon`, `mountains`, `skyLight` (colour) and `skyStrength`. Rule checked by a unit test: for every channel and every pair of neighbours, `gap ≥ 15 × |Δ|` seconds. Starting keys (hex; tuned by eye inside the tests):

| s | top | horizon | mountains | sky light | sky strength |
|---|---|---|---|---|---|
| 0 | `#2a3474` | `#ffb067` | `#5a3f6e` | `#b9c2f0` | 0.9 |
| 22 | `#4a78c4` | `#f2c8a0` | `#5e5878` | `#c4d4f4` | 1.0 |
| 45 | `#3f80d8` | `#a8d0f0` | `#5a6c88` | `#cfe0ff` | 1.0 |
| 90 | `#3b76cc` | `#b4cce6` | `#5a6a86` | `#c8d8f6` | 1.0 |
| 106 | `#5560a8` | `#ff9a58` | `#5a4470` | `#e0b8b0` | 0.95 |
| 117 | `#2e2a66` | `#a8507a` | `#3a2a50` | `#9a88c0` | 0.88 |
| 135 | `#0e1638` | `#1e2a5c` | `#121a34` | `#8494cc` | 0.85 |
| 160 | `#0e1638` | `#1e2a5c` | `#121a34` | `#8494cc` | 0.85 |
| 180 | = 0 s | | | | |

Key light colours (blended linearly in the `KEY_BLEND` windows, otherwise from these): the sun `#ff9c55` at elevation 0, `#ffd8a8` at 15°, `#fff4ea` at 40° (by elevation, smoothstep); the moon `#8ea6ff`.

### Backdrop layout (changed: `backdrop-layout.ts`, research R4)

```ts
export interface DiscPlace {
  readonly x: number; readonly y: number;          // viewport shares, y from the top
  readonly radius: number;                          // share of the height
  readonly radiusX: number;                         // the same radius as a share of the width
  readonly visible: boolean;                        // false once the disc is wholly below the horizon line
}
export interface BackdropLayout {
  readonly sun: DiscPlace;
  readonly moon: DiscPlace;
  /** The star band: from the top of the screen down to `bottom`, just above the mountains' peak. */
  readonly stars: { readonly bottom: number };
  readonly mountains: { readonly base: number; readonly peak: number };
}
export function backdropLayout(horizonShare: number, aspect: number, sky: SkyState): BackdropLayout;
```

Constants: `SKY_X_RISE = 0.2`, `SKY_X_SET = 0.8`, `PEAK_Y = 0.05`, `SUN_RADIUS = 0.035`, `MOON_RADIUS = 0.028`, `MOUNTAIN_HEIGHT = 0.05` (unchanged). `SUN_X` and `SUN_RISE` are removed; their consumers (`backdrop.ts`, `stage.ts`'s `view.sunCentre`, `tests/render/backdrop-layout.test.ts`) move to the moving sun.

### Light geometry (new: `light-geometry.ts`, research R6, R7)

```ts
/** Unit vector from the ground toward the light, for the camera's ground heading (x, z). */
export function lightDirection(heading: { x: number; z: number }, elevationDeg: number, sideDeg: number): Vec3;
/** The light's place and its shadow box: `LIGHT_DISTANCE = 60`, half size 8, near 1, far 120. */
export const SHADOW_BOX: { readonly halfSize: 8; readonly near: 1; readonly far: 120; readonly lightDistance: 60 };
/** True when `point` lies inside the shadow camera's box for a light in `direction` aimed at `target`. */
export function inShadowBox(point: Vec3, target: Vec3, direction: Vec3): boolean;
/** Where the shadow of the point `top` falls on the ground (y = 0) under a light in `direction`. */
export function shadowTip(top: Vec3, direction: Vec3): Vec3;
```

## Adapters

### Loop (changed: `src/loop.ts`, research R11)

`CarPose` gains `tick: number`, interpolated between the previous and current state's ticks like `distance`. Nothing else changes; pause, hold and step are untouched.

### Stage (changed: `src/render/stage.ts`)

- `setDayOffset(ticks: number)`: the offset added to `pose.tick` from the next draw on.
- `draw(pose)`: `seconds = ((pose.tick + offset) mod DAY_TICKS) / 60`; `sky = skyAt(seconds)`; `backdrop.update(horizonShare, aspect, sky)`; the key light's direction (`lightDirection` with the frame's heading), colour, intensity `strength × KEY_MAX` and `shadow.intensity = visibility`; the hemisphere's sky colour and intensity `strength × SKY_MAX`; then render. No object, geometry, material or texture is created per draw.
- `sky()`: the snapshot's `sky` block for the last draw (fresh objects); the shadows' on-screen direction and the bodies' places measured with the stage's projection (contract).
- Shadow camera: `SHADOW_BOX` values; `shadow.normalBias = 0.02`.

### Backdrop (changed: `src/render/backdrop.ts`)

Adds the moon disc (sharing the sun's `CircleGeometry`) and the star `Points` (160 points from `createRng(STAR_SEED)`, `(x, v)` per star); `update(horizonShare, aspect, sky)` writes the gradient's colour attribute, the mountains' colour, the sun and moon places, scales and visibility, the star positions' `y = v × bottom` (only when the horizon share or aspect changed) and the star opacity. `dispose()` frees the new geometry and materials too.

### URL flags (changed: `src/debug/flags.ts`, research R10)

`UrlFlags.tod: number | undefined`: with `?debug=1` and a string matching `/^(0(\.\d+)?|\.\d+)$/`, its number; otherwise undefined.

### Debug API (changed: `src/debug/api.ts`)

`isDayShare(value: unknown): value is number` (finite number, `0 ≤ value < 1`); `DebugApi.setTimeOfDay(share)`; `DebugControls.setTimeOfDay(share)` called only with a valid share; the `day` and `sky` snapshot blocks (contract). `src/main.ts` holds `dayStartOffset` and `dayOffset` (research R10).

### Text and assets

No player-facing string and no asset is added; `src/ui/text.ts`, the asset manifest and `CREDITS.md` do not change.
