# Data model: Overtakes beyond the day's target carry over

## DayState (`src/core/days.ts`, inside `RaceState.day`)

| Field | Type | Rule |
|---|---|---|
| `number` | integer ≥ 1 | unchanged |
| `target` | integer | `dayTarget(number, firstTarget)`, unchanged |
| `left` | integer, 0 ≤ left ≤ target | before the target is met: −1 per pass, +1 per vehicle overtaking the player, never above `target`; 0 once met; at a sunrise after a met day `max(1, target − carried)` |
| `met` | boolean | `left` reached 0 this day |
| `firstTarget` | integer | unchanged |
| `surplus` | integer ≥ 0 | **new**. 0 while not met; on the tick the target is met, the passes beyond those needed minus that tick's vehicles overtaking the player (never below 0); then +1 per pass and −1 per vehicle overtaking the player, never below 0 |
| `carried` | integer ≥ 0 | **new**. The whole `surplus` of the day before, fixed at this day's sunrise; 0 on day 1 and on a day started by `?day` |

Transitions: `startDay` (both 0) → `countDay` per tick → at sunrise either `nextDay` (met) or the race ends with `resultNow` (unchanged; the surplus is not in the result).

## Tracking (`src/core/achievements.ts`, beside the race)

- `roll`: **new**, integer ≥ 0, the sunrises in a row the tracking saw that carried 1 or more; a sunrise carrying 0 sets it to 0. Kept across the sunrise's reset of the day's fields.

## Away state (`src/net/protocol.ts`)

- `day` is checked with exact keys `number`, `target`, `left`, `met`, `firstTarget`, `surplus`, `carried`; `surplus` and `carried` integers 0 to 10 000, `surplus` 0 unless `met`. `awayRace` keeps both.

## ScoreboardTexts (`src/ui/format.ts`, presentation)

- `beside`: the two 14 px lines or null; `discount`: '' or "− {n}", the number shown less what is left; `countdown`: null or `{ ticksLeft, from, to }`; `label`, `text`, `met` as before with the met view of the driver's own race ("Target met" over "+{n}").
