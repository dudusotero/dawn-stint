# Debug view: the engine

Changes to `__dawn.snapshot()` with `?debug=1` (FR-008), over [spec 012's contract](../../012-race-sounds/contracts/debug-api.md). Every other field keeps its name and meaning. No call and no URL flag is added.

| Field of `audio.race.engine` | Value |
|---|---|
| `playing` | As before |
| `level` | After the volume and the mute, as before. At volume 100%: 0.5 at a steady top speed, elsewhere as much more or less as the engine is louder or softer, never below 0.16 while it plays |
| `revs` | Revs per minute at `audio.race.tick`, never below the idle's 850 |
| `gear` | 1 to 4 |
| `load` | 0 to 1 |
| `pitch` | Gone |

`revs`, `gear` and `load` follow the car with the mute on too, and carry no meaning while watching or after the race's end. `sources['sound.engine']` stays one entry.
