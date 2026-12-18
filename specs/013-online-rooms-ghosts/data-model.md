# Data model: Online rooms, nicknames and ghosts (spec 013)

All plain data. Pure modules: `src/net/nickname.ts`, `src/net/room.ts`, `src/net/protocol.ts`, `src/net/ghost.ts`, `src/net/markers.ts`. The core (`src/core/`) is not changed.

## Nickname (`src/net/nickname.ts`)

- `normalizeNickname(raw): string` NFC, trimmed.
- `isValidNickname(name): boolean` 1 to 12 code points, `^[\p{L}\p{N}]+( [\p{L}\p{N}]+)*$` (research R9).
- `isOffensive(name): boolean` the small word list, matched on the folded form (NFD, marks removed, lower case): long words anywhere with spaces left out, words that real names hold only as whole words, also spelled with spaces (research R9).
- `shownNickname(player, viewerNumber, language): string` the player's own nickname for the viewer's own seat or an inoffensive name, else "Driver N" / "Piloto N".
- Saved: `Settings.nickname: string` (default `''`), in `dawn-stint.settings`; an invalid saved value reads as `''`.

## Room (`src/net/room.ts`, held by the relay only)

```ts
interface Seat { number: 1..8; nickname: string; seat: string /* key */; order: number /* join order */;
  connected: boolean; lostAt: number | null /* ms */; away: boolean; racing: boolean; awayState: string | null }
interface Room { code: string /* 4 letters of ABCDEFGHJKLMNPQRSTUVWXYZ */; phase: 'lobby' | 'countdown' | 'race'; host: number | null;
  seats: Seat[]; nextOrder: number; race: { seed: number; target: number | null; day: number | null;
  startTick: number; startAt: number /* ms of tick 0 */ } | null }
```

Rules (each a pure function `(room, …, now) → { room, … }`):

- `join(room, { seat, nickname, create }, now)`: a known key reconnects to its seat (`replaced: true` when it was connected); else the lowest free number from 1 to 8 (`full` past 8; `no-room` when the room has no seat and `create` is false; `taken` when `create` and the room has seats). A new seat is never racing.
- `lose(room, n, now)`: connected false, `lostAt = now`. `leave(room, n)`: the seat is removed. `expire(room, now)`: a lost seat is removed after `RACE_HOLD_MS` 360 000 while racing, `LOBBY_HOLD_MS` 15 000 otherwise.
- Host: the seat with the smallest `order`; recomputed after every removal. A room with no seat has ended.
- `canStart(room, n)`: n is host, phase lobby, at least 2 seats, none racing. `start(room, n, params, now)`: phase countdown, `race.startAt = now + 3000`, every connected seat racing.
- `advance(room, now)`: countdown → race at `startAt`; race → lobby (race null) when no seat is racing.
- `setAway(room, n, state | null)`, `endRace(room, n)`: racing false, away false, `awayState` null.

## Messages (`src/net/protocol.ts`, contracts/relay-protocol.md)

Parsed by `parseClient(text)` and `parseServer(text)`: anything that is not exactly one of the shapes, or longer than its limit, gives `null`.

## Player status

`[tick, distance, offset, speed, heading, left, crash]` (tick integer; distance, offset, speed in m and m/s to 0.01; heading in radians to 0.0001; `left` the day's overtakes left, 0 to 150; `crash` 1 while a crash takes control away).

## Ghost (`src/net/ghost.ts`, per viewer, presentation)

```ts
interface Ghost { number; status: Status | null; arrivedAt: number /* ms */; away: RaceState | null;
  correction: { distance; offset; at /* ms */ } }
```

- `ghostPlace(status, viewerTick)` → `{ distance, offset, heading }` (research R11).
- `blendedPlace(ghost, viewerTick, now)` → place plus the shrinking correction; `stale(ghost, now)` when not away and the status is older than 500 ms.
- `gapOf(place, viewerDistance)`; `inDrawnStretch(gap)` for −26 ≤ gap ≤ 116.

## Marker (`src/net/markers.ts`)

- `markerText(name, gap)` → `"Ana +120 m"`, `"Ana −40 m"` (U+2212, gap rounded to the nearest 10 m).
- `layoutMarkers(items, area)` → rects (180 × 28 px), ahead rows from `horizonY + 8`, behind rows up from the bottom margin, avoiding each other and `area.avoid` rects.

## Online session (`src/net/session.ts`, adapter)

Holds the socket, the seat key (`history.state`), the room as last received, the ghosts, the room clock (`startPerf`), the counters of sent and received messages, and the page's away flag. Reconnects after 1, 2, 4 s (at most 5 s) unless closed with 4001 (`replaced`) or after Leave.
