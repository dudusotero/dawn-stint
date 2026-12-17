# Data model: Traffic, crashes and the count of overtakes

Plain serializable data (no class instances, no Three.js objects), in metres, metres per second and ticks of 1/60 s. Lanes: 0 left, 1 middle, 2 right (`laneCentre` of `src/core/road.ts`: x = 3.5, 0, −3.5).

## Core (`src/core/`)

### TrafficPlan (`traffic.ts`)

Drawn once from the seed by `trafficPlan(seed)`; held in `RaceState.traffic`.

| Field | Type | Rule |
|---|---|---|
| `seed` | number | the race's seed, for the slot hashes |
| `laneSpeeds` | `[number, number, number]` | `[v2 + 2Δ, v2 + Δ, v2]`, `v2` in [20, 22], `Δ` in [3, 4] (research R2) |
| `lanePhases` | `[number, number, number]` | `[φ, 0, (36 − φ) mod 72]`, `φ` in [0, 72) |

### Vehicle (`traffic.ts`)

Returned by `vehicleAt(plan, lane, slot, tick)` (or `null` for an empty slot) and `trafficBetween(plan, tick, from, to)` (sorted by `place`, then `id`). Never stored in the race.

| Field | Type | Rule |
|---|---|---|
| `id` | number | `slot × 3 + lane`; stable for the race, unique, may be negative (slots behind the start) |
| `kind` | `'car' \| 'van' \| 'truck'` | trucks only in lane 2 (research R3) |
| `lane` | 0 \| 1 \| 2 | never changes |
| `place` | number | centre's road distance: `slot × 72 + lanePhases[lane] + jitter + laneSpeeds[lane] × tick / 60`, jitter in [−1, 1] |
| `speed` | number | `laneSpeeds[lane]` |
| `length`, `width` | number | `VEHICLE_SIZE[kind]` |

Validation (unit tests, SC-002): same-lane gaps ≥ 7.66 m and constant; no overlaps; every group (`groupsOf`: vehicles whose stretches overlap or lie under 3.83 m apart, chained) holds at most two lanes; density 32 to 50 per km over 5 km; tick 0: nothing within 50 m ahead of the car's nose, the middle lane's slot 1 between 50 and 120 m ahead.

### CrashState (`crash.ts`), in `RaceState.crash`

| Field | Type | Rule |
|---|---|---|
| `controlUntil` | number | last tick without control; −1 at the start |
| `protectedUntil` | number | contacts at ticks below it cost nothing; 0 at the start |
| `last` | `CrashRecord \| null` | the last crash |

`CrashRecord`: `{ tick, speedBefore, speedAfter, vehicleId, controlUntil, protectedUntil }`, with `controlUntil = tick + 30` and `protectedUntil = tick + 60`.

State transitions: no contact → nothing; contact at tick `t ≥ protectedUntil` → crash (speed `min(speed, 12)`, heading to the road's, new record); contact under protection → place resolved only. Control is off for ticks `t + 1 … t + 30`.

### Contact (`contact.ts`)

`resolveContact(previousCar, car, vehiclesBefore, vehiclesNow)` → `{ car, touched: Vehicle | null }`: the rules of research R6 (side push with `SIDE_BUMP = 0.3`, kept behind, carried ahead with `speed = max(speed, vehicle.speed)`, the squeezed case: the nearest free candidate behind, ahead or to either side of each vehicle in the way, never past a vehicle the car was ahead of or behind), the barrier clamp at `BARRIER_CONTACT` and the surface recomputed after a push. `touched` is the first vehicle resolved (nearest first, then lowest id).

### OvertakeState (`overtakes.ts`), in `RaceState.overtakes`

| Field | Type | Rule |
|---|---|---|
| `count` | number | starts at 0, never below 0 |
| `passes` | number | total ahead → behind changes |
| `passedBy` | number | total behind → ahead changes |
| `sides` | `readonly (readonly [number, 'ahead' \| 'behind'])[]` | per vehicle within `COUNT_WINDOW` (200 m) of the car, sorted by id; the last side it was wholly on |

Relation of a vehicle to the car: `ahead` when its rear (`place − length / 2`) ≥ the car's nose (`distance + 1.915`), `behind` when its nose ≤ the car's rear, `alongside` otherwise.

### RaceState (`race.ts`, changed)

`{ seed, tick, car, lastCommand, traffic: TrafficPlan | null, crash: CrashState, overtakes: OvertakeState }`. `createRace(seed)` draws the plan; `createRace(seed, { traffic: false })` (the title drive) gives `traffic: null`, and then `stepRace` skips steps (3) to (5). `stepRace(state, command, path)` order: (1) effective command (neutral while `tick + 1 ≤ crash.controlUntil`); (2) `stepCar`; (3) contact against `trafficBetween(traffic, tick + 1, d − 12, d + 12)` with the previous tick's vehicles for the classification; (4) crash rule; (5) the count against `trafficBetween(traffic, tick + 1, d − 200, d + 200)`. `lastCommand` is the command as given.

## Presentation

- `CarPose` (`src/render/stage.ts`) gains `shake: number`: ticks since the crash while control is off, else −1 (research R10).
- `Stage` gains `setTraffic(plan: TrafficPlan | null)`, `drawnVehicles()` (the vehicles of the last draw: id, kind, model, drawn length and width) `view().carSweep` (a rectangle in CSS px) and `view().trafficNearY` (screen-y share of the draw window's near end, research R9).
- `ScoreboardLayout` (`src/ui/scoreboard-layout.ts`): `{ left, top, width, height, numberPx, labelPx, place: 'under' | 'left' | 'right' }` in CSS px.
- Asset manifest: `VisualKey` gains `vehicle.car`, `vehicle.van`, `vehicle.truck`, each `{ kind: 'gltf-set', urls: readonly string[] }` (research R9).
- `text.ts`: key `overtakes`: en "Overtakes", pt "Ultrapassagens".

## Numbers fixed here, and their consumers

| Constant | Value | Module | Consumers |
|---|---|---|---|
| `SLOT_SPACING` | 72 | `core/traffic.ts` | lane phases, the way-through proof (R2), density |
| `OCCUPANCY` | 0.92 | `core/traffic.ts` | density (SC-002) |
| `SLOT_JITTER` | 1 | `core/traffic.ts` | way-through margin (R2) |
| `START_CLEAR` | behind 60, ahead 56 (nominal slot places) | `core/traffic.ts` | FR-002's start |
| `VEHICLE_SIZE` | car 2.1 × 4.2, van 2.25 × 4.6, truck 2.4 × 6.0 | `core/traffic.ts` | contact, count, render fit, side push vs barrier |
| `CRASH_SPEED_SHARE` | 0.3 | `core/crash.ts` | crash |
| `CONTROL_LOSS_TICKS`, `PROTECTION_TICKS` | 30, 60 | `core/crash.ts` | crash, shake, snapshot |
| `SIDE_BUMP` | 0.3 | `core/contact.ts` | side push |
| `CONTACT_WINDOW` | ±12 | `core/race.ts` | contact (longest half-lengths 3.0 + 1.915 plus a tick's travel, well inside) |
| `COUNT_WINDOW` | ±200 | `core/overtakes.ts` | count |
| `SNAPSHOT_WINDOW` | 40 behind, 120 ahead | `main.ts` | debug snapshot (FR-008) |
| `TRAFFIC_DRAW_WINDOW` | 26 behind, 116 ahead (centres) | `render/vehicles.ts` | must keep centre ± 3.0 m inside `ROAD_START_Z`…`ROAD_END_Z` (−30…120); tested |
| `VEHICLE_POOL_PER_MODEL` | 9 | `render/vehicles.ts` | at most 3 vehicles per lane in the draw window (142 / 64 + 1) |
