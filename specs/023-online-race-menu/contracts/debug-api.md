# Debug view: the menu during an online race

Additions to `__dawn.snapshot()` with `?debug=1` (FR-008). Every other field keeps its meaning; `scene` stays `race` while the menu is open.

| Field | Value |
|---|---|
| `raceMenu` | Null when the menu is closed or no online race is on top. Else `{ view, rect, heading, line, buttons, volume, muted, language }` as drawn |
| `raceMenu.view` | `menu` or `question` |
| `raceMenu.rect` | The panel's rectangle in CSS px |
| `raceMenu.heading`, `raceMenu.line` | `{ text, rect }`: "Menu" or "Leave the race?", and "The race goes on" |
| `raceMenu.buttons` | `[{ id, text, rect, highlighted }]` in Tab order. Menu: `continue`, `volumeDown`, `volumeUp`, `mute`, `language`, `leave`. Question: `back`, `confirm` |
| `raceMenu.volume` | `{ value, text, rect }`: the volume shown between − and + |
| `raceMenu.muted`, `raceMenu.language` | The mute and the language the panel shows |
| `touch.menu` | The Menu button as drawn, `{ rect, label }`, or null when it is not shown (no touch, a single-player race, watching, any other screen). `touch.pause` is null during an online race |

`pause()` and `step()` still do nothing during an online race. A key or a tap acts at once; there is no press animation or guard to wait for.
