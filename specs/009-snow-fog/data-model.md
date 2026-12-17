# Data model: Snow and fog

## Rules (`src/core/`, plain serializable data)

### WeatherPlan (`weather.ts`)

| Field | Type | Notes |
|---|---|---|
| `seed` | number | The race's seed, unsigned 32-bit. The stretches of every day follow from it and the day's number. |

`RaceState.weather: WeatherPlan | null`: null for the title drive (`createRace(seed, { weather: false })`).

### Stretch (`weather.ts`)

| Field | Type | Notes |
|---|---|---|
| `kind` | `'snow' \| 'fog'` | |
| `start` | number | Whole seconds of the day. Snow: 18 ≤ start, end ≤ 90. Fog: 117 ≤ start, end ≤ 180. |
| `end` | number | `start + length`, length 15 to 25 whole seconds. |

`dayStretches(seed, day) → { snow: Stretch, fog: Stretch }`: one of each per day, never overlapping (their windows do not).

### Weather in force

`weatherAt(plan, tick) → 'none' | 'snow' | 'fog'`: from `tick mod 10 800` and `⌊tick / 10 800⌋ + 1`; `'none'` for a null plan. Never reads the debug day offset.

### CarState (`car.ts`), one field added

| Field | Type | Notes |
|---|---|---|
| `slideTo` | number \| null | The world heading a snow release turns to at 16°/s; null when no turn is under way. Set on a release tick in the snow; cleared on arrival, by steering, by a crash, a side contact or the barrier. |

Handling in the snow: yaw × `SNOW_STEER_SHARE` (0.5); release turn `SLIDE_RATE` (16°/s). Nothing else of the car changes.

## Presentation (`src/render/`, never read by a rule)

### SnowLook (`weather-look.ts`, from the stretches and the drawn seconds)

| Field | Type | Notes |
|---|---|---|
| `front` | null \| `{ kind: 'white' \| 'clear', ahead: number }` | Metres ahead of the car's centre along the road's heading; may be negative for 1 s after it passes the car (the shader's front), reported only while ahead. |
| `base`, `sign` | number | The shader's cover: `base + sign × smoothstep(F − 1, F + 1, along)`. |
| `whiteAtCar` | boolean | The cover at the car is 1. |
| `mountains` | number | 0..1, the mountains' whitening. |
| `flakes` | number | 0..1, the flakes' opacity. |

### FogLook (`weather-look.ts`)

| Field | Type | Notes |
|---|---|---|
| `amount` | number | 0..1: rises over the stretch's first 3 s, 1, falls over its last 3 s. |
| `clear` | number | `60 − 45 × amount`: 15 at amount 1. |
| `hidden` | number | `60 − 35 × amount`: 25 at amount 1. |

`fogFactor(d, look) = amount × clamp((d − clear) / (hidden − clear), 0, 1)`; the horizon hidden share is `amount`.
