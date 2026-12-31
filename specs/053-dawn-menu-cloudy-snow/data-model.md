# Data model: The menu stays at dawn, and the sky closes before the snow (spec 053)

Nothing here enters `RaceState`, the saved data, the away state or any network message. Everything is presentation, computed per draw from the race's tick (or the title drive's tick) and the seed.

## Menu time (`src/render/menu-sky.ts`)

| Name | Type | Value / rule |
|---|---|---|
| `MENU_HOLD_SECONDS` | constant | 12 |
| `MENU_HOLD_TICKS` | constant | 720 (`MENU_HOLD_SECONDS × TICKS_PER_SECOND`) |
| `skyTick(tick, hold)` | `(number, number \| null) → number` | `hold === null ? tick : min(tick, hold)`; fractional ticks allowed (the drawn pose) |
| stage `skyHold` | `number \| null` | `MENU_HOLD_TICKS` from `openTitle` until a race's weather is set; `null` during a race, a watched race, the pause, the result and the standings |

The sky's seconds = `((skyTick(tick, skyHold) + dayOffset) mod DAY_TICKS) / 60`. Menu time in the snapshot = `skyTick(tick, skyHold) / 60` (0 to 12), offset excluded.

## Closed share (`src/render/closed-sky.ts`)

| Name | Type | Value / rule |
|---|---|---|
| `CLOSE_S` | constant | 12 (the normal close) |
| `OPEN_S` | constant | 12 (the opening) |
| `CLOSE_FLOOR_S` | constant | 8 (no close before) |
| `SkyMoments` | `{ closeStart, closed, openStart, open }` | seconds of the day; `closed = snow.start − SNOW_RAMP_SECONDS/2` (W), `openStart = snow.end + SNOW_RAMP_SECONDS/2` (C), `closeStart = max(8, W − 12)`, `open = C + 12` |
| `skyMoments(stretches)` | `DayStretches → SkyMoments` | from spec 009's `dayStretches(seed, day)` |
| `shareAt(moments, seconds)` | `→ [0, 1]` | 0 before `closeStart`, even rise to 1 at `closed`, 1 to `openStart`, even fall to 0 at `open`, 0 after |
| `FrontPhase` | `'none' \| 'closing' \| 'closed' \| 'opening'` | from the moments: `closing` in (closeStart, closed), `closed` in [closed, openStart], `opening` in (openStart, open), else `none` |
| `closedShare(plan, tick)` | `(WeatherPlan \| null, number) → number` | 0 for a null plan (menu, title drive, car screen); never reads `dayOffset` |
| `closeSeconds(plan, tick)` | `→ number` | seconds since the day's `closeStart` (for the drift), 0 outside the front |

Validation (SC-002): share 1 wherever `snowCover > 0`; share 0 wherever the fog's amount `> 0` and in each day's first 8 s; `closed − closeStart ≥ 5`.

## Closed tones and light (`src/render/closed-sky.ts`)

| Name | Value |
|---|---|
| `CLOSED_TONES` | rows at 15, 38, 74, 86, 107 s: `top` `#968c88`, `#b6bcc4`, `#b6bcc4`, `#86809a`, `#6c6484`; `horizon` `#d2bfae`, `#dce0e4`, `#dce0e4`, `#c4b2c2`, `#b39aac`; `light` `#e6dcd6`, `#e4e8ee`, `#e4e8ee`, `#d8d0e0`, `#c8b8cc`; constant outside 15 to 107 s, smoothstep between rows |
| `LIGHT_DIM` | 0.25 (key and sky strengths and the level × `1 − 0.25 × share`) |
| `KEY_TINT` | 0.5 (the key's colour toward the closed `light` by `0.5 × share`) |
| `SHADOW_DIM` | 0.7 (visibility × `1 − 0.7 × (1 − (1 − share)^1.5)`) |
| `RIDGE_LAYER_TONE` | 0.38 (the near layer's tone, kept equal to it by a test) |
| `CLOSED_RIDGE_SHARE` | 0.92 (the ridge's snow target under the closed sky: `mix(SNOW_RIDGE, 0.92 × mix(closedTop, closedHorizon, RIDGE_LAYER_TONE), share)`, 0.92 × the near layer's colour of the hour) |
| `closeSky(sky, seconds, share)` | `SkyState → SkyState`; `share = 0` returns the same object |

## Cloud front (`src/render/cloud-front.ts`)

| Field of `FRONT_LAYERS[i]` | Far | Middle | Near |
|---|---|---|---|
| `rest` (top at rest, band units) | 1.35 | 0.72 | 0.40 |
| `radius` (round tops) | 0.30 | 0.24 | 0.18 |
| `tone` (closed top 0 → horizon 1) | 0.92 | 0.62 | 0.38 |
| `opacity` | 1 | 0.62 | 0.50 |
| `drift` (band heights per second, to the left) | 0.010 | 0.018 | 0.028 |
| `done` (share at which it has arrived or gone) | 1 | 0.95 | 0.90 |
| `seed` (circle draw) | fixed per layer | | |

| Name | Rule |
|---|---|
| `LOW` | −0.05 (where each layer's highest top starts, under the horizon line) |
| `startTop(layer)` | `LOW − outlineOf(layer).peak`: the outline's mean where it starts, so no top shows above the horizon on the first frame of a close |
| `TALL` | 1.9 (outline mean to underside) |
| `GONE` | `1 + TALL + 0.2` |
| `RISE_POWER` | 1.6 |
| `rise(u)` / `leave(u)` | `1 − (1 − u)^RISE_POWER` / `u²` (with a power of 2 the far layer moved 0.011 band per 1/60 s on a 5 s close, over FR-005's 0.01; 1.6 gives 0.0088, and at a quarter of the close the far layer's highest top is at 0.56 band) |
| `layerTop(layer, phase, share)` | closing `startTop + (rest − startTop) × rise(min(1, share/done))`; closed `rest`; opening `rest + (GONE − rest) × leave(min(1, (1 − share)/done))`; none: hidden |
| `layerOffset(layer, closeSeconds, reduced)` | `reduced ? 0 : −drift × closeSeconds` (never positive) |
| `outlineOf(layer)` | built once: max of a row of circles, sampled every `radius/4`; `STRIP_LENGTH` (30 band heights, so a window up to 4.8 times as wide as high never sees the right end at the end of the longest front; 24 covered 3.8) long from `START_LEFT` (−0.5) |
| `coverAt(layer, x, height, phase, share, offset)` | whether the layer's body covers a point (band units) |
| `sunCover(disc, phase, share, offset)` | 0 to 1, the share of the disc under the far layer (its top outline across the disc while closing or closed, its underside while opening) |
| `SUN_COVERED` | 0.4 (disc strength at full cover) |
| `frontMeshesShown(phase)` | 3 unless `none` |

Screen mapping (backdrop): band height `h = horizonShare` of the viewport; a point (x, y) in band units is at screen x = `x × h / aspect`, y share from the top = `horizonShare − y × h`.

## Car screen line (`src/ui/menu-layout.ts`, `src/ui/text.ts`)

| Name | Rule |
|---|---|
| `text.carNote` | "Only the look and the engine sound change" / "Muda só o visual e o som do motor" |
| `MenuLayout.note` | rect under the name row, the column's width, `ceil(notePx × LINE_SHARE)` high; only on `car` |
| `MenuLayout.notePx` | `clamp(floor(columnWidth / (NOTE_CHARS × TEXT_EM)), MIN_LINE_PX, textPx)`, `NOTE_CHARS` 41 |

## Flakes (`src/render/weather-look.ts`, drawn by `src/render/snowfall.ts`)

| Name | Rule |
|---|---|
| `FLAKE_COUNT` | 400 (moved from `snowfall.ts`) |
| `REDUCED_FLAKE_SHARE` | 0 (Reduce effects draws none; was half). The one constant to change if the owner chooses otherwise |
| `flakesDrawn(share, reduced)` | `round(FLAKE_COUNT × (reduced ? REDUCED_FLAKE_SHARE : 1) × share)` |
