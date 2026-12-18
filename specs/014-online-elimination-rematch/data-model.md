# Data model: Online elimination, watching, standings and rematch (spec 014)

All plain data. `src/core/` is not changed. The reasons are in [research.md](./research.md).

## End and race table (`src/net/standings.ts`, types shared by the relay and the pages)

```ts
type EndKind = 'out' | 'won' | 'released';
interface End {
  readonly kind: EndKind;
  readonly tick: number;              // race tick of the end; a sunrise for 'out'; 0 or more
  readonly distance: number;          // metres, rounded to 0.01
  readonly overtakes: number | null;  // the race's total; null only for 'released'
  readonly own: boolean;              // told by the player's own page; false for a proxy's report or a release
}
interface Entry { readonly n: number; readonly nick: string; readonly end: End | null }  // racing while end is null
```

| Field | Constraint |
|---|---|
| `End.kind` | `'out'`, `'won'` or `'released'`; at most one `'won'` in a table |
| `End.tick` | integer from 0 to `MAX_AWAY_TICK`; for `'out'` a multiple of `DAY_TICKS` above 0 |
| `End.distance` | −100 m to what a car at top speed reaches by `End.tick` plus 100 m |
| `End.overtakes` | integer from 0 to 100 000; null for `'released'` and only then |
| `End.own` | boolean; false for a proxy's report or a release |
| `Entry.n` | integer from 1 to 8, unique in the table |
| `Entry.nick` | a valid nickname (spec 013), as it was at the start |
| `Entry.end` | null while racing |

Validation: research R11. An entry goes from racing to `out`, `won` or `released`, and back to racing only from a proxy's end while the race is open (`comeBack`).

## Pure rules (`src/net/standings.ts`, page side)

- `daysOf(end)`: `'out'` → `tick / DAY_TICKS − 1`; else `floor(tick / DAY_TICKS)`. `dayOut(end)`: `daysOf(end) + 1`.
- `raceOutcome(entries): Outcome`, **the only place the winner and the order are decided** (FR-005):

```ts
type Outcome =
  | { phase: 'open' }                                // two or more entries racing
  | { phase: 'closing'; last: number; tick: number } // one left, `last`; `tick` is the greatest end tick of the others
  | { phase: 'finished'; order: readonly number[] }  // every entry has an end; order[0] is the winner
```

  The order: an entry with `kind: 'won'` first; then `dayOut` descending, `distance` descending, `n` ascending (`compareEnds`). With no `'won'` (everyone out at one sunrise, or the last one released) the first of that order is the winner. An owner's decision that a closed page cannot win changes this function: `own: false` marks such an end.
- `interface Kept { first: RaceState; sunrises: readonly RaceState[] /* last 3 */; latest: RaceState }`; `keep(kept: Kept | null, state): Kept`, which ignores a state whose tick is not after `latest`'s; `stateAt(kept, tick): RaceState`: the kept state with the lowest tick ≥ `tick`.
  `Kept.first` is the state the car started from, `Kept.sunrises` the last 3 states at a sunrise, oldest first, `Kept.latest` the newest one.
- `endFor(entries, n, kept): Omit<End, 'own'> | null`: research R2; null when there is no entry `n`, when the entry already has an end, or when nothing is to report.
- `ownMove(entries, n, kept, away)`: what the page does about its own car (`away`: hidden, or shown and still catching up), `{ do: 'race' | 'reclaim' } | { do: 'report' | 'stop'; end }`:

| Own entry's end | Race | Own car | Move |
|---|---|---|---|
| none | any | `endFor` gives an end | `report` it |
| none | any | else | `race` |
| a proxy's | open | has a result | `report` it (replaces the proxy's) |
| a proxy's | open | `latest.tick` before the end's tick | `race` |
| a proxy's | open | still racing, `away` | `race` (12a's `back` follows once it has caught up) |
| a proxy's | open | still racing, not `away` | `reclaim` (sends `back`) |
| a proxy's | closing or finished | any | `stop` with the table's end |
| own or released | any | any | `stop` with the table's end |

- `rowOrder(entries, distances: ReadonlyMap<number, number>): number[]`: racing entries by distance descending, then number; then the ended ones by `compareEnds`.

## Room (`src/net/room.ts`, held by the relay only)

- `Seat` gains `raced: boolean`. `RoomRace` gains `id: number` and `entries: readonly RaceEntry[]`, where `RaceEntry = Entry & { seat: string; last: Status | null }` (`seat` and `last` are never sent with the table). `Room` gains `races: number`, the races started.

| Field | Constraint |
|---|---|
| `Seat.raced` | boolean; true when the seat took part in the room's current or last race |
| `RoomRace.id` | integer from 1, one more for each race of the room |
| `RoomRace.entries` | 2 to 8 entries, unique numbers, fixed at the start except for their ends |
| `RaceEntry.seat` | the player's seat key; never sent to a page |
| `RaceEntry.last` | the last status received, null before the first; never sent in the table |
| `Room.races` | integer from 0 |

- `startTickOf(race)`: `(day ?? 1) − 1` days of `DAY_TICKS`. `roomTick(race, now)`: `startTickOf(race) + floor((now − startAt) × 60 / 1000)`, at least `startTickOf(race)` and at most `MAX_AWAY_TICK`. `isOpen(race)`: two or more entries with no end.
- `canStart`: phase `lobby`, the host, 2 or more **connected** seats. `start`: an entry per connected seat; `raced = racing = connected`; `id = races + 1`.
- `advance(room, now)`: as today, but race → lobby **keeps `race`**. `elapsedOf` is null in the lobby.
- `isTimely(race, tick, now)`: `startTick ≤ tick ≤ roomTick + 60`; the relay also drops a status or an away state outside it.
- `noteStatus(room, n, status)`: sets `entry.last`. `setAway` with a state sets it too, from the state's tick and car.
- `reportEnd(room, from, n, end, now): Room`, replacing `endRace`; returns the same room when refused. Accepted when entry `n` exists, `startTick ≤ end.tick ≤ roomTick + 60` (an `'out'` strictly after `startTick`), a `'won'` only when the race is not open, and either
  - `from === n`, the seat is `raced`, and the entry has no end, or a proxy's end while the race is open; or
  - `from !== n`, seat `n` is away, the entry has no end, and the end is not before the last tick that player's own page was still racing on (`entry.last.tick`; for an `'out'` strictly after it).

  It sets the end (`own: from === n`) and the seat's `racing` and `away` to false, `awayState` to null.
- `comeBack(room, n): Room | null`: an away seat → as `setAway(room, n, null)`; a `raced` seat whose entry has a proxy's end (`own: false`, `kind: 'out'`) while the race is open → the end null, `racing` true; else null.
- `leave(room, n, now)` and `expire(room, now)`: a removed seat that was racing gets `{ kind: 'released', tick: roomTick(now), distance: last?.distance ?? 0, overtakes: null, own: false }`, the distance cut to what is reachable by that tick (research R11).
- `join`: an unknown seat whose key equals an entry's `seat`, with that number free, gets that number with `raced: true, racing: false`; else as today with `raced: false`.

## Session (`src/net/session.ts`, adapter)

- Holds the table, the race `id`, `raced` (from `players`), and its own `Kept`; each ghost holds `kept: Kept | null` in place of `away: RaceState | null`. `stepAwayCar` (`src/net/ghost.ts`) takes and returns a `Kept`, so no sunrise is skipped while a car catches up.
- `noteOwn(state)`: called by `startOnlineRace` with the race's first state and by the online drive after every step.
- On `start` and on a `welcome` with another race `id`: the own `Kept`, `away`, `comingBack`, the sent keys and the ghosts are cleared before the hook runs (research R7).
- `settle()`: with a table, applies `ownMove` for the page (when it holds an own `Kept`) and `endFor` for each away car; called from `frame` and after every `welcome` and `room`. Each kind of message is sent once per entry and connection: a set of keys, cleared when a socket opens, and cleared for an entry whose end disappears from the table. It replaces `ended()`, `ownEnded`, `endSent` and the `ended` part of `tellAgain`.
- `tellAgain` keeps its `away` and `back` parts. `startAt` follows `elapsed` (research R5).
- New hooks: `ended(end)`, the page's own race is over, by its own report (also while the socket is closed) or the table's, once per race; for a `'won'` end the page only saves the best and stops its drive, and the standings follow with the relay's answer (no waiting panel, no notice); `finished()`, every entry has an end and this page raced, once per race; `watching()`, seated in a race under way in which this player is already out, with no race on this page (a reload); `dropped()`, the room's race is not this page's (research R8, R9).
- `setHidden(false, …)` with a closed socket reconnects at once.
- Ghosts of entries with an end are deleted, and a status for such an entry is ignored.

## Best result (`src/main.ts`)

`saveOwnEnd(end)` compares the own end (`daysOf`, `distance`, `overtakes ?? 0`) with the best by `isBetterResult` and saves it when better. It runs on `ended`, and on `watching` and `finished` with the table's own entry, so an elimination that happened while the page was closed counts too; running it twice changes nothing. `newBest` is cleared at each start and set by the call that saved.

## Texts and offers (pure)

- `rematchView(players, host, you)` in `src/net/standings.ts`: `'offered'` for the host with 2 or more connected players, `'alone'` for a host with no other connected player, else `'wait'`.
- `standingsTexts` (slice 1) and `playerRows` (slice 2) in `src/ui/format.ts` turn the table into the rows' texts of FR-006 and FR-004.

## Watch (`src/net/watch.ts`, pure, presentation)

- `followed(racing: readonly number[], current: number | null)`: `current` while it races, else the first (the leader); null with nobody racing. `racing` is `rowOrder` cut to the racing entries.
- `followNext(racing, current, step: 1 | -1)`: wraps around.
- `watchKey(code)`: `ArrowRight` or `KeyD` → `'next'`; `ArrowLeft` or `KeyA` → `'previous'`; `Escape` → `'menu'`; else null.
- `watchRace(base: RaceState, tick, car: { place: Place; speed: number; left: number }): RaceState`: `base` (a `createRace` of the room's race, made once at the elimination) with the whole `tick` asked for, the car there, the day `floor(tick / DAY_TICKS) + 1` with its `dayTarget` from `base.day.firstTarget`, `left` and `met: left === 0`, and `result: null`.

## Layouts (`src/ui/online-layout.ts`, pure; numbers in research R14)

- `standingsLayout(width, height)`: `{ panel, message, buttons: { rematch, menu }, textPx, fontPx }`. `menuLayout('result', …)` returns it for an online race, so slice 1's waiting panel uses it too.
- `rowsLayout(viewport, horizonY, width, count)`, `watchLayout(viewport, scoreboard)`: `{ label, previous, next, menu }`, `noticeLayout(viewport, horizonY, rows)`.
