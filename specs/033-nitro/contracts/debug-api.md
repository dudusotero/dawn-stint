# Debug API contract: Nitro (spec 033)

Additions to `__dawn.snapshot()` (`?debug=1`). Everything else is unchanged.

| Field | Slice | Content |
|---|---|---|
| `race.nitro` | 1 | `count` (0 to 2), `active` (a nitro under way at the race's tick), `ticksLeft` (of its 3 s, 0 when none), `start`, `end`, `lastTaken`; null on the title drive |
| `race.canisters` | 1 | the canisters from 20 m behind the car to 300 m ahead: `id`, `place`, `lane`, `offset`, `gap` (place − car's distance), `taken` (its id is `lastTaken`) |
| `race.input.nitro` | 1 | the last command's press, `false` when absent |
| `drawnCanisters` | 1 | the ids of the canisters drawn now (at most 2) |
| `touch.nitro` | 1 | the nitro button's rect as drawn, null while touch is off |
| `touch.pause` | 1 | unchanged field, at its new place |
| `scoreboard.nitro` | 1 | the nitro's line as drawn (`Nitro 1`, `Nitro 1 · 2.4 s`), empty when none |
| `achievements.progress` | 1 | gains `burst` (`{ start, passes }` or null), `pureOpen`, `turbo` |
| `audio.race.events.canister`, `audio.race.played.canister` | 1 | the collect cue's counts |
| `nitro` | 2 | as drawn: `flames` (0 to 1), `speedLines` (count drawn), `fovDeg`, `widen` (1 to 1.10) |
| `online.ghosts[].flames` | 2 | 0 to 1 from the ghost's status speed |
| `audio.race.nitro` | 2 | the nitro sound's `playing` and `level` |

No call places a canister or gives a nitro: read `race.canisters`, steer into the lane, and press Space (or the button).
