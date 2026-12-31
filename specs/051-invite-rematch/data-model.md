# Data Model: Invite a friend in one tap, and anyone's rematch

Everything here is plain data in page or relay memory; nothing is stored. Slice 1 entities first, slice 2's at the end.

## Shown name (relay memory, slice 1)

- `Seat.name: string`: decided by `join` when a new seat is made, from the typed nickname and the shown names of the other present seats (`shownName`, `src/net/names.ts`); never changed while the seat lasts (a returning seat's hello updates `Seat.nickname` only).
- Rule: names compare folded (`foldNickname`). Free → the typed nickname. Taken → `"{cut} {k}"`, k the smallest integer ≥ 2 such that no present seat shows that name (folded), `cut` the typed nickname's first `12 − length(" k")` code points with a trailing space removed, so the whole is at most 12.
- Sent: `RoomPlayer.name` in every room view; `Entry.name` in the race's table (the name at the race's start, kept for the standings).
- Shown by a page: `name`, the player's own included; "Driver {n}" / "Piloto {n}" for the others when the typed `nick` or the shown `name` is offensive.

## Join attempt (page memory, slice 1, `src/net/session.ts` + `src/net/rejoin.ts`)

| Field | Meaning |
|---|---|
| `code` | the room code tried |
| `create` | the hello asks for a new room |
| `remake` | a `no-room` answer makes the room again under `code` (the page held a seat, opened it by link and pressed Join, or reloaded with a seat key) |
| `fresh` | a create under a code the page picked itself (Create room, the invite): `taken` draws a new code |
| `again` | how many times this page made the room again since it entered it |
| `welcomed` | a welcome came on this attempt's code; from then on `remake` is on |

Transitions (`nextTry(attempt, error)`): `no-room` + `!create` + `remake` → `{ create: true, fresh: false }`; `no-room` + `create` → stop; `taken` + `!fresh` → `{ create: false, remake: true }`; `taken` + `fresh` → new code (≤ 5 tries); `full` → stop; `no-room` + `!remake` → stop. A socket closed before any welcome retries the same hello.

## Renewal check (page memory, slice 1)

`{ hiddenMs, looked: 'open' | 'closed', renewed: boolean, msToRoom: number | null }`: recorded when the page is shown after ≥ 5 000 ms hidden with no own race running; `msToRoom` is set at the renewed connection's welcome.

## Invite share (page memory, slice 1, `src/ui/invite.ts`)

| Field | Meaning |
|---|---|
| `from` | `result`, `daily`, `standings` or `lobby` |
| `code` | the room code in the message |
| `text` | the message as sent |
| `path` | `pending`, `sheet`, `cancelled`, `copied`, `failed` or `refused` |
| `at` | `performance.now()` of the outcome; "Copied", "Not shared" and "Link copied" last 2 000 ms from it, or from the lobby's arrival for an invite from a result |
| `highlightShare` | the lobby opens (or stands) with "Share the link" highlighted: `failed`, `refused`, or the room's code changed after the press |

## Join view (presentation, slice 1)

`{ code, nickname, source: 'saved' | 'funny' | 'typed', openedAt }`; the field's text is the nickname; Join is disabled while it is invalid.

## Invite room (page memory, slice 1)

`{ code, nickname, fromDaily, made: boolean }`: the room an invite from a result is making; while `made` is false the result stays, its button reading "Connecting…", and "Cannot reach the room, trying again…" shows when the socket fails; Race again, Share or Menu ends it (`session.leave()`).

## Slice 2 (for its build)

- **Rematch request** (relay memory): `{ startedAt, ready: number[], params: RaceParams }` on the room; dropped when no ready seat is left, fewer than 2 are connected, or the race starts. Sent in the room view as `rematch: { left: number, ready: number[] } | null`.
- **Room race count** (page memory): `{ code, races }` for "Best of three".
