# Data model: The list of open rooms and quick messages (spec 015)

All plain data, nothing saved on the device or in storage. `src/core/` is not changed. The reasons are in [research.md](./research.md) (R1 to R12). Constants are exported from the module named.

## Open rooms (`src/net/open-rooms.ts`, new, pure; used by the relay and the pages)

```ts
interface OpenRoom { readonly code: string; readonly players: number }
interface ListEntry extends OpenRoom { readonly seenAt: number }   // the list object's own
type ListEntries = readonly ListEntry[];                            // the latest to come onto the list first
```

| Field | Constraint |
|---|---|
| `OpenRoom.code` | a room code (`isRoomCode`), unique in the list |
| `OpenRoom.players` | integer from 1 to 8: the places taken, held seats included |
| `ListEntry.seenAt` | ms of the room's last report; never sent to a page |

Constants: `BEAT_MS` 15 000, `SILENT_MS` 40 000, `ENTRY_MS` 40 000, `SWEEP_MS` 5 000, `MAX_LISTED` 20.

- `isListed(room, heardAt, now)`: `room.open`, phase `lobby`, at least one seat, nobody racing, `now − heardAt < SILENT_MS`.
- `report(entries, code, players, now)`: `players` 0 removes the room; a known room keeps its place and gets the new count and time; a new one goes first.
- `sweep(entries, now)`: without the entries whose `seenAt` is `ENTRY_MS` old or more. `report` and `sweep` return the same array when nothing changes.
- `listed(entries): OpenRoom[]`: the first `MAX_LISTED`, code and players only. `isFull(room)`: 8 players.
- `encodeList`, `parseList`: contracts/relay-protocol.md. A malformed list is dropped whole.
- `listView(state, rooms): 'connecting' | 'failed' | 'empty' | 'rooms'`: what the screen says; `empty` only with an answer in hand.

## Room (`src/net/room.ts`, held by the relay only)

| Field | Constraint |
|---|---|
| `Room.open` | boolean; false in a new room; changed only by its host |

- `setOpen(room, from, open)`: the same room when `from` is not the host or nothing changes.
- `RoomView.open` (`src/net/protocol.ts`): the same value as sent to the pages.

The Durable Object `Room` also keeps, outside `RoomState`: `heardAt` (ms of the last message of any seated page), `told` (the number of players last told to the list, 0 for "not on it", null for "unknown, tell it again"), the list's stub and the beat's timer.

## The relay's counts (`src/net/protocol.ts`)

| Field | Constraint |
|---|---|
| `Rate.statuses` | times of the last second, at most 30 |
| `Rate.others` | times of the last second, at most 30 |
| `Rate.switches` | times of the last second, at most 5 |
| `Rate.signs` | times of the last second, at most 5 |
| `Rate.quick` | times of the last second, at most 5 |

## Quick messages (`src/net/quick.ts`, new, pure)

```ts
type QuickId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
interface Said { readonly id: QuickId; readonly at: number }        // at: performance.now() of its arrival
interface Awake { readonly lastFrame: number; readonly since: number } // Date.now()
```

| Field | Constraint |
|---|---|
| `Said.id` | integer from 1 to 8 |
| `Said.at` | the page's own clock at arrival; shown while `now − at < SHOW_MS` |
| `Awake.lastFrame` | the time of the last animation frame |
| `Awake.since` | the time of the first frame after the last gap of more than `WAKE_MS` |

Constants: `QUICK_COUNT` 8, `QUICK_GAP_MS` 1 000, `SHOW_MS` 4 000, `WAKE_MS` 1 000.

- `quickKey({ code, repeat, ctrlKey, altKey, metaKey, typing }): QuickId | null`.
- `mayPass(last: number | null, now)`: at least `QUICK_GAP_MS` since the last one. The relay uses it per player number (the object `Room` keeps the last time of each in memory), the page for its own.
- `noteFrame(awake, now)`, `isAwake(awake, now)`: research R9. `isAwake` is true when `now − lastFrame ≤ WAKE_MS` and `now − since ≥ WAKE_MS`.
- `said`: one `Said` per player number. `hear(said, n, id, now)` replaces; `saidNow(said, n, now)` gives the one still shown or null; `keepPresent(said, numbers)` drops the players gone.

## Session (`src/net/session.ts`)

Gains `setOpen(open)`, `say(id, now): boolean` (false when not connected or within the second; the second counts only messages really sent), `quick(n, now): Said | null`, and `noteAwake(now)` called on every frame. `m` from the relay goes through `isAwake` and `hear`; `p` is answered at once; `setRoom` calls `keepPresent`. `connect` and `leave` clear `said`; a new race does not.

## List session (`src/net/list-session.ts`, new, adapter)

```ts
interface ListSession {
  open(): void; close(): void;                       // on screen, or not
  setHidden(hidden: boolean): void;                  // no connection while the page is hidden
  state(): 'closed' | 'connecting' | 'open' | 'failed';
  rooms(): readonly OpenRoom[];                      // as last received on this connection, else []
}
```

## Texts (`src/ui/text.ts`)

- `QUICK_TEXT: Record<Language, readonly [string × 8]>`, the only place of the eight messages: changing one is a change of one line. It is apart from `TEXT` because every value of `TEXT` is a single string.
- New strings in `TEXT`:

| Key | English | Portuguese |
|---|---|---|
| `openRooms` | Open rooms | Salas abertas |
| `openSwitch` | Open to everyone | Aberta a todos |
| `roomOpen` | Open room | Sala aberta |
| `roomPrivate` | Private room | Sala privada |
| `noOpenRooms` | No open rooms right now | Nenhuma sala aberta agora |
| `listFailed` | Cannot load the list, trying again… | Não foi possível carregar a lista, tentando de novo… |
| `roomEntry` | {code} · {n}/8 | {code} · {n}/8 |
| `roomEntryFull` | {code} · Full | {code} · Cheia |
| `messages` | Messages | Mensagens |

`messages` is the lobby button's label and the race button's name for a screen reader; over the race the button shows a speech bubble drawn in code (inline SVG, as `trophy.ts`).

## Layouts (`src/ui/online-layout.ts`, `src/net/markers.ts`; pure, research R10)

- `MAX_ROWS_PX` 302. `noticeLayout(viewport, horizonY, rows)`: in landscape `x` is at least `EDGE + MAX_ROWS_PX + SWEEP_MARGIN`, and the width ends 12 px from the right edge.
- `quickButtonLayout(area: TouchArea, avoid: readonly Rect[]): Rect`, 48 × 48, inside `area.safe`. Callers pass the sweep, the scoreboard, the widest rows box of 8 rows, and the brake or the watching label and buttons. With no clear place it returns the first choice.
- `quickChoiceLayout(area: TouchArea, sweep): { panel: Rect; columns: 2 | 3; items: readonly Rect[] }`, 8 items at least 48 px high.
- `standingsLayout(width, height, withSwitch)`: with it, `buttons.open` (research R6).
- `layoutMarkers(items: readonly { side; tall: boolean }[], area)`: `MARKER_HEIGHT` 28, `MARKER_TALL` 46; returns each box, or null; a tall one without room is tried at 28.
- `clampLabel(x, y, width, height, viewport, horizonY)`.
