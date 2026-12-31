# Data model: spec 055

Presentation only; nothing enters `RaceState`, the save data or the protocol.

## Bands (per surface, `src/render/speed-bands.ts`)

| Field | Ground | Shoulders | Rails | Meaning |
|---|---|---|---|---|
| `period` | 16 m | 6 m | 8 m | one light and one dark band |
| `amount` | 0.12 | 0.12 | 0.22 | light × (1 + amount), dark × (1 − amount) |
| `inSnow` | 0.25 | 0.25 | 1 | share of `amount` kept at snow cover 1 |

Shared: `BAND_WRAP` 48 m (a whole number of every period), `FADE_FROM` 0.12 and `FADE_TO` 0.35 (share of a period one pixel covers: full below, plain above), `EDGE` 0.7 px.

## Per draw (shared uniforms, `bend.ts`)

- `uBandShift` = `bandShift(pose.distance)` = distance mod 48, in [0, 48).
- `uBandShare` = 0 with Reduce effects, else 1.
- Per material: `uBand` = (period, amount, inSnow).

Validation: the shade's mean over a period is 1; `bandFactor` at shift s and s + 48 is equal; strength × (1 − 0.75 × cover) on the ground and the shoulders.
