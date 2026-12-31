# Data Model: Arrest scene with no vehicle drawn through either car

All of it is presentation state on the busted player's page, beside the ended race. None of it enters `RaceState`, is saved or is sent. Everything is sized at the bust and dropped with the scene.

## ArrestPlan (`src/render/arrest.ts`, extended)

| Field | Type | Rule |
|---|---|---|
| `today` | boolean | True only for spec 028's scene: own shoulder, `wait` 0, police car wholly behind, and that scene ends as spec 030 FR-001 sets |
| `linear` | boolean | Spec 028's pursuer logic: the car's speed falls evenly to `stop` with the police car behind (also with the other shoulder or a wait) |
| `stop` | integer 120 to 240 | The scene tick the car stops; at least `wait + ⌈1.5·Δ/0.2⌉` (Δ = metres from the car's offset at the bust to the chosen shoulder's 6.5 m) |
| `length` | integer | `stop + 60`, at most 300 |
| `rise` | number | Spec 030's bump for a roll past, 0 otherwise |
| `side` | `1 \| -1` | The chosen shoulder: 1 left, −1 right; the own shoulder is the side of the car's centre at the bust (right at exactly 0) |
| `wait` | 0, 12 … 120 | Scene ticks the car holds its offset before crossing |

Chosen once on scene tick 0 by `planArrest(car, pursuer, traffic)`. The order is by `wait`, the own shoulder first. The first clean candidate wins, else the fewest ticks over 0.25 m (plan D6).

## SceneTraffic (`src/render/arrest-traffic.ts`, new)

The drawn traffic of the scene's ticks 0 to 300, read once from the core at the bust.

| Field | Type | Rule |
|---|---|---|
| `count` | integer | Vehicles seen within the car's place −160 to +360 m at any scene tick, without `outOfRace` and the pursuer |
| `ids`, `kinds`, `lengths`, `widths` | per vehicle | From `Vehicle`; the parked trap cars are added with kind `trap` |
| `place`, `offset`, `speed` | `Float64Array(count × 301)` | The rules' place, `vehicleOffset` and speed at bust tick + k; NaN place when absent |
| `parked` | per vehicle boolean | True for a trap car (rule speed 0) |

## MovedVehicle (`movedVehicles(ArrestState.traffic)`)

As built, the moved state lives in `TrafficState` (`src/render/arrest-traffic.ts`) as typed arrays indexed like `SceneTraffic` (`kind`, `round`, `pushed`, `braking`, `d`, `a`, `previousD`, `previousA`, `v`) with the moved indices in `order`, so a tick allocates nothing; `movedVehicles` gives the records below for the snapshot.

| Field | Type | Rule |
|---|---|---|
| `index` | integer | Into `SceneTraffic` |
| `d`, `a` | metres | Its drawn place and offset minus the rules' at the scene tick; 0 on frame 0 |
| `previousD`, `previousA` | metres | The same one tick earlier, for drawing between ticks |
| `speed` | m/s | Its drawn speed; changes by at most 0.5 m/s a tick, except on a push (FR-002, FR-006) |
| `acrossSpeed` | m per tick | At most 0.2 |
| `kind` | `pushed \| round \| follow` | What the scene made it do first; a trap car is `pushed` |
| `braking` | boolean | Its drawn speed fell this tick; its tail lamps show braking |

Transitions: a vehicle becomes moved the first tick a rule of plan D4 applies to it and stays moved to the scene's end. A pushed traffic vehicle goes back to its own speed and keeps `d`. A pushed trap car slows to 0 and keeps `d`. A vehicle going round eases `a` back to 0 once 2 m wholly ahead of both cars and keeps the `d` it lost. Once the scene is `over` (its end or a skip) nothing changes.

## ArrestState (extended)

Adds `traffic: TrafficState | null` (the `SceneTraffic` read at the bust and what the scene did to it, sized at the bust). `side` now comes from the plan. Everything else is as in spec 030.
