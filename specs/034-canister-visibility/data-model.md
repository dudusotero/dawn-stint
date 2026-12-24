# Data model: canister look (presentation only)

No rule state changes; `RaceState`, the input command, the save data and the online messages are untouched.

## CanisterLook (pure, `src/render/canister-look.ts`)

| Field | Type | Rule |
|---|---|---|
| `angle` | radians, 0 ≤ a < 2π | `2π × frac(tick / (SPIN_SECONDS × 60))`; 0 with Reduce effects |
| `beamStrength` | 0..0.5 | `BEAM_STRENGTH × pulse(tick)`, the pulse between `PULSE_LOW` and 1 once per `PULSE_SECONDS`; `BEAM_STRENGTH × REDUCED_BEAM_SHARE` with Reduce effects |

`tick` is the pose's drawn tick (fractional while interpolating), never the clock.

## Beam veil

`beamVeil(distance, fogAmount) = fogAmount × clamp((distance − BEAM_FOG_CLEAR) / (BEAM_FOG_HIDDEN − BEAM_FOG_CLEAR), 0, 1)`, `distance` the flat distance from the car's centre; the shader computes the same per fragment.

## Per drawn canister (snapshot only)

`id`, `scale` (`CANISTER_SCALE`), `float` (`FLOAT_HEIGHT`), `angle`, `beamStrength`, `beamVeil` at its centre, `bodyRect` and `beamRect` on screen.
