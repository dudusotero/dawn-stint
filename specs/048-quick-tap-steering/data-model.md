# Data model: Quick-tap steering and a softer shoulder

No new state. `CarState`, `InputCommand`, `RaceState`, the online status and the away state keep their fields.

## Constants (FR-005)

| Constant | Where | Value | Was |
|---|---|---|---|
| `STEER_FIRST` | `src/input/keyboard.ts` | 6 | 1 |
| `STEER_STEP` | `src/input/keyboard.ts` | 3 | 1 |
| `STEER_MAX` | `src/core/car.ts` | 15 | 15 |
| `YAW_RATE_MAX` | `src/core/car.ts` | 45°/s | 30°/s |
| `LOW_SPEED_STEER` | `src/core/car.ts` | 0.6 | (none) |
| `RELEASE_RATE` | `src/core/car.ts` | 45°/s | (at once) |
| `STEER_ANGLE_MAX` | `src/core/car.ts` | 8° | 8° |
| `SNOW_STEER_SHARE` | `src/core/car.ts` | 0.5 | 0.5 |
| `SLIDE_RATE` | `src/core/car.ts` | 16°/s | 16°/s |
| `SHOULDER_SPEED_SHARE` | `src/core/car.ts` | 0.5 | 0.35 |
| `BARRIER_SPEED_SHARE` | `src/core/car.ts` | 0.2 | 0.2 |
| `OFFROAD_SECONDS` | `src/core/car.ts` | 3 | (literal 3) |
| `OFFROAD_DECELERATION` | derived | 6.67 m/s² | 8.67 m/s² |
| `NITRO_EASE_DECELERATION` | `src/core/car.ts` | 8.67 m/s² (26/3): above the cap on the road, a nitro's end | `OFFROAD_DECELERATION` (8.67 m/s²) |

## Derived functions (`src/core/car.ts`)

- `speedSteerShare(speed)`: 0 at rest, else max(`LOW_SPEED_STEER`, speed/`TOP_SPEED`).
- `turnRate(speed)`: `YAW_RATE_MAX` × `speedSteerShare(speed)`; used by `stepCar`, the autopilot and the test drivers.
- `releaseRate(cover)`: `RELEASE_RATE` at cover 0, else min(`RELEASE_RATE`, `SLIDE_RATE` ÷ cover).

## The release turn (`CarState.slideTo`)

- Set to the road's heading at the car on the first tick with steering 0 after a tick with steering (as before, now on a dry road too).
- Each tick with steering 0 the heading turns toward it by `releaseRate(cover)` × 1/60, reaching it exactly; then `slideTo` is null and the heading stays.
- Cleared by steering again (which starts from the heading of that tick), by the barrier turning the car parallel, and by a crash or a side contact (unchanged code in `contact.ts`/`crash.ts`).
