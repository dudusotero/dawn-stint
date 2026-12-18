# Debug view: the gradual snow and fog

Changes to `__dawn.snapshot()` with `?debug=1` (FR-007), over [spec 009's contract](../../009-snow-fog/contracts/debug-api.md) and [spec 012's](../../012-race-sounds/contracts/debug-api.md). Every other field keeps its name and meaning. No call and no URL flag is added.

| Field | Value |
|---|---|
| `race.weather.cover` | The rules' snow cover at `race.tick`, 0 to 1 |
| `race.weather.now` | As before: the stretch the tick lies in. A name only; nothing follows it |
| `race.weather.handling.steerShare` | 1 − 0.5 × cover |
| `race.weather.handling.release` | `at-once` at cover 0, else `turn` |
| `race.weather.handling.turnDegPerSecond` | 16 ÷ cover, null at cover 0 |
| `snow.coverAtCar` | The cover drawn at the car and behind it |
| `snow.coverAhead` | 12 numbers: the cover drawn at 10, 20 to 120 m ahead |
| `snow.whiteAtCar` | `coverAtCar` is 0.5 or more |
| `snow.flakes` | The flakes drawn, 0 to 400, or 0 to 200 with Reduce effects |
| `snow.flakeOpacity` | 1 while any flake is drawn, else 0 |
| `snow.mountains` | The cover the mountains follow, the car's 3 s later |
| `snow.front` | Gone |
| `fog.amount`, `fog.horizonHidden` | 0 to 1, over 8 s each way |
| `fog.clear`, `fog.hidden` | 15 and 25 whenever the amount is above 0, else null |
| `fog.hiddenAhead` | 12 numbers: the veil at 10, 20 to 120 m ahead |
| `audio.race.tyres.snow` | `{ playing, level }` of the snow sound, after the volume and the mute |
| `audio.race.tyres.dry` | `{ kind, playing, level }` of the sound of a clear road: `asphalt`, `shoulder` or `none`. `kind` is reported also while full snow silences it |
| `audio.race.tyres.kind`, `level`, `playing` | Those of the louder of the two, the snow's when equal; `none` while both are silent |

To reach the first flake of the next snow, `step(race.weather.next.ticksUntil − 480)`: the flakes begin 8 s before the stretch, the cover at the car 5 s before it. The fog gathers from 8 s before its stretch (`ticksUntil − 480` too).
