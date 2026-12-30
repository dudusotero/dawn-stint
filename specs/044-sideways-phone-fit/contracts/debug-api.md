# Debug API: Every screen fits a phone held sideways

No field is added to `window.__dawn.snapshot()`. One existing field changes meaning slightly: `menu.logo` is `null` whenever the logo element is not drawn (also on the options of a very low window), where before it was `null` only on the screens that never show it.

What each scenario reads (all rects in CSS px, from the existing contracts of specs 003, 005, 006, 007, 017, 021, 026, 031, 033, 037, 038 and 043):

| Scenario | Fields |
|---|---|
| US1 AS1, AS2 | `scoreboard.rect`, `view.carSweep`, `touch.brake`, `touch.pause`, `touch.nitro`, `touch.safeArea`, `viewport` |
| US1 AS3 | `tip` (rect and text), `touch.pause`, `touch.nitro`, `scoreboard.rect`, `touch.horizonY` |
| US1 AS4 | `radarSign.rect`, `photo.rect`, `fineNotice` (rect, `kind`), `achievements.notice` (rect, `where`), `scoreboard.rect` |
| US2 AS1–AS3 | `scene` (`pause`, `giveUp`), `menu.buttons` (ids, rects, `highlighted`), `pauseText`, `touch.horizonY` |
| US2 AS4 | `scene` (`options`), `menu.buttons` (rects as drawn, so a highlighted button's rect includes its lift), `menu.logo` |
| US3 AS1, AS2 | `scene` (`result`), `result` (rows), `result.daily`, `menu.buttons`, `menu.plate` / panel rect |
| US3 AS3 | `achievements.list` (`rows`, `scrollTop`, `scrollMax`) |
| US4 | `race.tick`, `race.status`, `race.playerPaused`, `scene`, `menu.buttons[].highlighted`, `scoreboard.rect` |

Web QA also reads each button's `scrollWidth ≤ clientWidth` on the page for "label whole", since the pure tests estimate label widths.
