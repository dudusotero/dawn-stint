# Data Model: Harder days and the trophy

## DayDifficulty (core, plain data, a function of the day number only)

| Field | Type | Notes |
|---|---|---|
| day | number | the day asked for (1 for the first) |
| density | number | 1.0, 1.1, 1.2, 1.3, 1.4, then 1.4 |
| straight | `[number, number]` | metres: `[40, 120] × scale` |
| curve | `[number, number]` | metres: `[80, 200] × scale` |
| sharpestRadius | number | metres: `250 − 12.5 × (d − 1)` |

`scale = 1 − 0.1 × (d − 1)`, `d = min(day, 5)`. The target is spec 007's `dayTarget(day, firstTarget)`, unchanged and not part of this record.

## Pace (core constants)

`PACE_SPEED = 40` (the car's `TOP_SPEED`), `DAY_DISTANCE = 7200` (`PACE_SPEED × DAY_SECONDS`), `CAP_DAY = 5`; `roadDayAt(s)` and `meetingDay(nominal, laneSpeed)` as in research R1.

## Vehicle (spec 005, extended)

Unchanged fields. A vehicle of the extra middle family has `lane: 1` and `id = 2²⁴ + slot × 3 + 1`.

## RaceOptions (extended)

`startDay?: number` (debug only, 1 to 20) with `path?: RoadPath` for the road's heading at the start place. `RaceState` gains no field.

## Trophy (presentation)

Shown when `result.days ≥ 5` (result screen) or `best.days ≥ 5` (title screen's best line). `TROPHY_DAYS = 5`. Not saved.
