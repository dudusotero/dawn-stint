# Debug API contract: Invite a friend in one tap, and anyone's rematch

Additions to `window.__dawn.snapshot()` with `?debug=1` (FR-008). Everything else of specs 013 to 050's contracts is unchanged. Rects are CSS px `{ x, y, width, height }`.

## Slice 1

### `online` (present once Play together, a link or an invite opened it)

- `view`: also `'join'` (the one-button join view).
- `join`: `null` unless `view` is `'join'`, else `{ code, nickname, source: 'saved' | 'funny' | 'typed', focused: 'join' | 'draw' | 'field' | 'back' | null, valid, joinRect, drawRect, backRect }`.
- `connection`: as before (`'idle' | 'connecting' | 'open' | 'closed' | 'replaced'`); stays `'open'` during a quiet renewal.
- `room.players[].nickname`: the name as this page shows it (the shown name, or "Driver {n}"); `room.players[].name`: the relay's shown name; `room.players[].typed`: the typed nickname.
- `remade`: `{ code, again }`: `again` is how many times this page made its room again since it entered it (0 when never).
- `line`: the room's line in the lobby or on the standings: `{ kind: 'alone' | 'waitPlayers' | 'waitHost' | 'none', text, rect }` or `null` when neither shows (slice 2 adds `'joined'` and `'count'` with `names` or `n`). `'alone'` is "Nobody else is here yet: keep this page open or share the link".
- `copied`: `{ text, msLeft }` while the lobby's "Link copied" (or "Not shared") line shows, else `null`.
- `check`: the last check after the page was shown again, or `null`: `{ hiddenMs, looked: 'open' | 'closed', renewed, msToRoom }`.
- `invite`: the last invite share, or `null`: `{ from: 'result' | 'daily' | 'standings' | 'lobby', code, text, path: 'pending' | 'sheet' | 'cancelled' | 'copied' | 'failed' | 'refused', copiedMsLeft, highlightShare }`.
- `inviting`: `{ code, made, unreachable }` while an invite from a result is making its room, else `null`.

### `menu.buttons`

- `invite` on the result screens (race alone, race of the day, standings) with its rect, label and font, like every menu button.

## Slice 2

- `online.rematch`: `null`, or `{ by, ready: number[], secondsLeft, msLeft, text, rect, marks: { number, rect }[] }` (`rect` and `text` of the line drawn, null and '' where the page shows another line).
- `online.line.kind` `'joined'` with `names` (one player) or `n`, and `'count'`.
- `achievements.roomRaces`: `{ code, races, lastId, lastSeed }` or `null` (`lastId`: the room's last race counted, so a race counts once; `lastSeed`: that race's seed or null, so a room made again that reuses the race number is told apart).
