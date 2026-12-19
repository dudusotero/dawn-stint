# Debug view: the player's car

Additions to `__dawn.snapshot()` with `?debug=1` (FR-008). Every other field keeps its meaning. A car is `earlyRiser`, `heavyweight` or `violetHour`; an engine is `engine.four`, `engine.eight` or `engine.six`.

| Field | Value |
|---|---|
| `scene` | New value `car`, the car screen. `titleDrive` is present there, as on the title screen |
| `car.chosen` | The car this page plays with: the saved one, or in a room the one the room's list gives it |
| `car.drawn` | The car on the road as drawn last, or null before the first model has arrived: `id`, `model` (the file's name), `box` (`left`, `right`, `front`, `rear`: how far each side lies from the car's centre with the car straight, in metres, from the drawn model) and `height`. It differs from `chosen` while the chosen model has not arrived |
| `car.engine` | The engine's key that a race plays, or the preview |
| `car.loaded` | The cars whose models have arrived |
| `car.screen` | On `car`, else null: `name`, `rect` and `fontPx` of the name as drawn. Its buttons `previousCar`, `nextCar` and `back` are in `menu.buttons`, like the title's new `car` |
| `settings.car` | The saved choice |
| `audio.preview` | The engine heard on the car screen, or null: `engine`, `seconds` since its loops started (0, with a `level` of 0, for the 0.05 s they are scheduled ahead), `revs`, `gear`, and `playing` and `level` as for the race's voices, after the volume and the mute |
| `audio.musicLevel` | The music's share of its own level as last set: 1, or 0.25 during a preview |
| `online.room.players[].car` | Each player's car as the room's list gives it |
| `online.ghosts[].car` | The player's car, and `drawnCar` the one their ghost is drawn with now (null when it is not drawn) |

With `?race=1` the `car` block is there too and `audio.preview` is null. Nothing here changes the car: use the screen, or the `car` of `dawn-stint.settings`.

An engine's preview starts when its loops are ready, within 0.5 s of the press, and runs on the audio clock, also while the debug `pause()` is on. A pointer press within 400 ms of the opening of any screen reached from the title screen, or of the title screen after it, does nothing, so scripts wait for the buttons to settle.
