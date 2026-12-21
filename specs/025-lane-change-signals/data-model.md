# Data model: Cars and vans signal and change lanes

Nothing is added to `RaceState`, the online status or any message. Everything below is computed from the traffic plan (seed, lane speeds, lane phases) and the race tick.

## Vehicle (`src/core/traffic.ts`, changed)

| Field | Type | Meaning |
|---|---|---|
| `id`, `kind`, `length`, `width` | as before | Unchanged through a change |
| `lane` | 0, 1 or 2 | Its own lane, also during a visit |
| `place` | number | Road distance of its centre: its own place, plus the visit's shift (±12 m at most) |
| `offset` | number | Metres from the centre line to its centre, positive to the left: its lane's centre, or between it and the visited lane's |
| `speed` | number | Its speed now: its lane's, or with the visit's pace ramps and easing |
| `change` | `LaneChange` or null | Its visit at this tick |

## LaneChange (`src/core/lane-change.ts`, new)

| Field | Type | Meaning |
|---|---|---|
| `from` | 0, 1 or 2 | Its own lane |
| `to` | 0, 1 or 2 | The visited lane, next to `from` |
| `start` | tick | The visit's first tick (the easing's) |
| `phase` | `easing`, `signal`, `move`, `ride`, `signalBack`, `moveBack`, `easingBack` | Ticks since `start`: 0, 420, 510, 570, 780, 870, 930; the visit ends at 1 350 |
| `signal` | `left`, `right` or null | The side signalled now: toward `to` in `signal` and `move`, toward `from` in `signalBack` and `moveBack` |
| `lit` | boolean | `(tick − signalStart) mod 40 < 20` |
| `signalStart` | tick or null | `start + 420` or `start + 780` while signalling |

Validation: a truck and the middle lane's start vehicle (slot 1) never have a change; no change has `start` before day 2's sunrise plus one tick; `to` differs from `from` by one.

## Window and candidate (internal to `traffic.ts`)

A window is `floor(tick / 1800)`; its race day `floor(window / 6) + 1`. A candidate is a slot's vehicle, the window, the visited lane and the start tick; a visit is a candidate that passed both checks (research R1). `PlannedChange` (`id`, `family`, `slot`, `from`, `to`, `start`), from `changesInWindow(plan, window, from, to)`, lists the visits made in a window for tests and the debug view.

## Drawn signal (`src/render`, presentation only)

Each drawn vehicle carries its `offset` and `signal`: null, or the side and whether it is lit. The lamps are two instances of the lamps' mesh at the front and rear corners of that side; each lit lamp has one point in the signal glow.
