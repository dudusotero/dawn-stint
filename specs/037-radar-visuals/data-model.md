# Data model: The radar seen (spec 037)

Nothing enters `RaceState`, the save data or a message. All of it is presentation, rebuilt from the race's state each frame.

## RadarLook (`src/render/radar-look.ts`, written in place into the pose)

| Field | Type | Meaning |
|---|---|---|
| `shown` | boolean | From the sign's place to the line tick, own race only |
| `roadDay` | number | The trap's road day (0 when not shown) |
| `state` | `'over' \| 'within' \| null` | 036a's state; on the line tick from `lastPass.top` |
| `mark` | `'warning' \| 'check' \| null` | "!" or "✓" |
| `metres` | number \| null | Up to a multiple of 10, 0 on the line tick |

## BeamLook

`radarBeamLook(tick, reduced)` → `{ strength, steady }`: `RADAR_BEAM_STRENGTH` (0.75) dipping to 80 % once a second, steady at full strength with Reduce effects.

## PhotoLook

`photoLook(fine, tick, reduced)` → `{ shown, ticksLeft, reveal (0 to 1), moving }`: shown for `PHOTO_TICKS` (120) race ticks from the fine's tick; `reveal` rises over `PHOTO_IN_TICKS` (15) and falls over the last `PHOTO_OUT_TICKS` (12); always 1 and `moving` false with Reduce effects.

## Layouts (pure, `src/ui/`)

- `radarSignLayout(input)` → `{ form: 'full' | 'compact', rect, discPx, numberPx, textPx }`.
- `photoLayout(input)` → `{ rect, picture, captionPx } | null` (null only on a screen smaller than any phone; then the smallest size above the board, clamped).
