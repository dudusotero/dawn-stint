# Debug API: nitro tanks (spec 035)

Additions to `window.__dawn.snapshot()` under `?debug=1`.

| Field | Where | Meaning |
|---|---|---|
| `scoreboard.nitro` | race | the tanks' accessible text as drawn (`aria-label`), '' while no tanks show (was the "Nitro {n}" text) |
| `scoreboard.tanks` | race | null while no tanks show (title drive, watching), else the tanks as drawn: |
| `scoreboard.tanks.count` | | nitros kept, 0 to 2 |
| `scoreboard.tanks.inUse` | | a nitro drains |
| `scoreboard.tanks.share` | | its share left, 0 to 1 |
| `scoreboard.tanks.full` | | 2 kept |
| `scoreboard.tanks.tanks` | | the number of tanks drawn, 2 or 3 |
| `scoreboard.tanks.fills` | | each tank's fill, 0 to 1, in drawn order |
| `scoreboard.tanks.label` | | "FULL" / "CHEIO" as drawn, '' while hidden |
| `scoreboard.tanks.highlight` | | `blinking`, `still` or `none` |
| `scoreboard.tanks.blinkOff` | | the tanks hidden on this tick of a blink |
| `scoreboard.tanks.rect` | | CSS px `{ left, top, right, bottom }` of the row |
| `canisterLooks[].dimmed` | every screen that draws the scene | the canister drawn dimmed (no beam, no turn, darker) |
| `audio.race.events.canisterFull` | race | full passes since the race's first tick |
| `audio.race.played.canisterFull` | race | full cues played |

URL flag: `?nitro=<0-2>` with `?debug=1` sets the start count of every offline race of the page; ignored without `?debug=1`, with any other value and online. `race.nitro.count` reads it.
