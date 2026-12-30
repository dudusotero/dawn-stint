# Debug API additions (spec 041)

All read-only, with `?debug=1`, added to `window.__dawn.snapshot()`.

| Path | Type | Meaning |
|---|---|---|
| `race.day.surplus` | number | The day's overtakes beyond its target (0 until met) |
| `race.day.carried` | number | The surplus carried into this day at its sunrise (0 on day 1 and with `?day`) |
| `scoreboard.label` | string | "Target met" / "Meta cumprida" on a met day of the own race (was '') |
| `scoreboard.text` | string | "+{n}" on a met day of the own race; the number shown during the count-down |
| `scoreboard.beside` | `[string, string] \| null` | The two lines beside the number ("for", "tomorrow") as drawn, else null |
| `scoreboard.discount` | string | "− {n}" while the count-down's discount is shown, else '': the part not yet run down, so `text` less it is `race.day.left` (with Reduce effects the whole discount for the 60 ticks) |
| `scoreboard.countdown` | `null \| { shown: true, ticksLeft, from, to }` | The sunrise count-down: race ticks left of its 60, the new target and the overtakes left at the sunrise |
| `achievements.progress.roll` | number | Sunrises in a row that carried 1 or more (`onARoll`) |
| `achievements.notice.where` | `'under' \| 'sky' \| 'landscape' \| null` | Where the race's notice is placed (spec 041 FR-005) |

While watching another player `beside`, `discount` and `countdown` are null / '' / null and the met view is `main`'s ("Target met" in `text`, '' in `label`).
