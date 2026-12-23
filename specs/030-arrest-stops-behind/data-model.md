# Data model: Arrest scene, the police car always stops behind

All presentation state, never in `RaceState`, never sent or saved.

## ArrestPlan (new, `src/render/arrest.ts`)

| Field | Type | Rule |
|---|---|---|
| `today` | boolean | true: spec 028's scene tick for tick (FR-003) |
| `stop` | integer 120 to 240 | the scene tick the car stops; 120 when `today` |
| `length` | integer 180 to 300 | `stop + 60`, the scene's last tick |
| `rise` | m/s per tick, 0 to 0.148 | the rolling car's bump; 0 when `today` |

## ArrestState (spec 028, extended)

Now extends `ArrestPlan`. `k` runs 0 to `length`; `over` turns true at `length` or at a skip. Other fields unchanged.

## SceneTick (new, `src/audio/race-mix.ts`)

`{ k, stop }`: what the race's sounds read of a running scene (replaces the bare `k`).
