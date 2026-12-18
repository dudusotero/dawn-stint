# Debug view: the player's pause

Additions to `__dawn.snapshot()` with `?debug=1` (FR-008). Every other field keeps its meaning.

| Field | Value |
|---|---|
| `scene` | New values `pause` (the pause screen) and `giveUp` (the question). Options over a paused race is `options` |
| `core`, `race` | Also present on `pause`, `giveUp` and Options over a paused race; `titleDrive` is absent there |
| `race.playerPaused` | True on those three screens, false while the race or its result is on top. `race.paused` is still the debug `pause()` |
| `touch.pause` | The pause button as drawn, `{ rect, label }`, or null when it is not shown (no touch, an online race, `?race=1`, any other screen) |
| `pauseText` | On `pause` and `giveUp` the heading or the question as drawn, `{ text, rect, fontPx }`; null on every other screen |
| `menu.buttons` | New ids `resume` and `giveUp`. `pause` has `resume`, `options`, `giveUp`; `giveUp` has `back`, `giveUp` |

`step(ticks)` does nothing while the player's pause is on. `pause()` and `resume()` change only `race.paused`, and the player's pause and Resume change only `race.playerPaused`. A pointer press within 400 ms of the opening of a pause screen, or of the screen that follows one, does nothing, so scripts wait for the buttons to settle, as a player does.
