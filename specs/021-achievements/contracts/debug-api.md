# Debug view: achievements

Additions to `__dawn.snapshot()` with `?debug=1` (FR-008), on every screen but `no-webgl`. Every other field keeps its meaning.

| Field | Value |
|---|---|
| `scene` | New value `achievements`, the list. `titleDrive` is present there, as on the title screen |
| `achievements.earned` | The identifiers earned, in FR-001's order |
| `achievements.notice` | The notice as drawn, `{ id, text, place, msLeft, fontPx, rect }`, or null. `place` is `race`, `watch`, `result` or `standings`; `rect` is `{ x, y, width, height }` in CSS px |
| `achievements.waiting` | How many wait behind it, or behind whatever keeps it from showing |
| `achievements.list` | On `achievements`, else null: `heading`, `count` ("2 of 11"), `earned` (the number), `namePx`, `conditionPx`, `rect` (the part that scrolls), `scrollTop`, `scrollMax` (0 when all the rows show) and `rows`: `{ id, earned, name, condition, rect }` in FR-001's order, with the rectangles as scrolled now |
| `menu.buttons` | New id `achievements` on the title screen; the list has `back` |

Removed, with the trophy line they reported (FR-006): `result.trophy` (spec 011) and `online.standings.trophy` (spec 014). `titleBest.trophy` stays.

Nothing here gives or takes an achievement. A notice starts on the frame after the tick that earned it and lasts 4 s of real time, also while the debug `pause()` is on. A pointer press within 400 ms of the opening of the list, or of the title screen that follows it, does nothing, so scripts wait for the buttons to settle, as a player does.
