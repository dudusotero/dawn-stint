# Data Model: Varied scenery and finished models

## LandscapeItem (core, plain data, read by no rule)

| Field | Type | Notes |
|---|---|---|
| kind | `'tree' \| 'rock' \| 'sign' \| 'pole' \| 'fence' \| 'building'` | |
| s | number | road distance of the footprint's centre |
| offset | number | signed centre offset, positive left |
| along, across | number | footprint in metres along and across the road |
| height | number | metres, ≤ 6 |
| quarterTurns | 0..3 | trees and rocks only; furniture and buildings face the road |
| variant | integer | which model of the kind's set (hash) |

`landscapeBetween(seed, layout, from, to)` returns items whose slot starts in `[from, to)`, sorted by `s`; `landscapeWindow(seed, anchor)` gives 30 m behind to 90 m ahead plus buildings to 120 m. `beyond(item)` = |offset| − across/2 − 8.3.

## LivelyState (render, per tick, never in `RaceState`)

| Field | Notes |
|---|---|
| tick | the race tick it belongs to |
| rolled | metres rolled by the player's wheels |
| lean | degrees, positive toward the left |
| lateralAccel | m/s², positive toward the left |
| puffs | ring of 48 `{ tick, s, offset }` (tick −1 = empty) |
| path | ring of 22 `{ s, offset }` points 1 m apart |

## Palette

`{ id: 'dawn-1', swatches: Record<name, 0xRRGGBB> }`, at most 32.
