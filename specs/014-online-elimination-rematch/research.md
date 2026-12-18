# Research: Online elimination, watching, standings and rematch (spec 014, part 12b)

Each entry: decision, rationale, alternatives. Read against the code of `main` at 4eaa99c. "Page" is a player's browser tab; a "proxy" is a page reporting for another player whose car it steps with no input (spec 013 research R5).

## R1. One table of ends, kept by the relay, read by one pure function

- **Decision**: at Start the relay makes a **race table**: one entry per player of the race, `{ n, nick, end: null | End }` (data-model.md). A page reports an end; the relay stores it in the table and sends the whole room (`room` message) to everyone, as it does today for every change; `welcome` carries the same table. The table stays in the room after the race until the next Start. Every page gets the winner and the order from `raceOutcome(entries)` in `src/net/standings.ts`, a pure function of the table.
- **Why the standings are identical everywhere**: a page never builds the standings from a sequence of messages. It replaces its table by the last one received, so the order in which ends reach the relay does not matter, and a page that reconnects or reloads gets the same table in `welcome`. Once every entry has an end none of them changes again (R3). Each page shows its own row from the table too, not from its local state.
- **The relay still holds no game rule**: it does not know what a target, a sunrise's result or a winner is. It stores the first accepted end, counts entries without one, and checks shapes and bounds.
- **Alternatives**: every page collecting the reports itself (needs a replay for a page that reloads, and an order rule); the relay computing the winner (constitution I).

## R2. What a page reports, and when: `endFor`

- **Decision**: one new page message, `["e", n, won, tick, distance, overtakes]` (contracts/relay-protocol.md), replaces spec 013's `{"t":"ended","n"}`. Distances are rounded to 0.01 m before they are compared or sent. The pure `endFor(entries, n, kept)` in `src/net/standings.ts` decides it, for the page's own car and for every away car the page steps:
  1. `raceOutcome(entries)` says `n` is the last one racing, and the car has reached the deciding tick T, the greatest end tick of the other entries (`latest.tick >= T`): take the car's state at T (R4). If that state has a result, the end is `out` with it (`won` 0); otherwise it is `won` with that state's tick, distance and overtakes.
  2. Otherwise, if the car's race has ended by the rules (`result !== null`): `out` with the result.
  3. Otherwise nothing: the car races on. A page that is behind T keeps racing until it reaches T, so it can still miss the target at T itself.
- **Days are derived, never sent**: `daysOf(end)` is `tick / DAY_TICKS − 1` for an end at a missed sunrise, and `floor(tick / DAY_TICKS)` for a winner or a released seat; the day a player went out is `daysOf(end) + 1`. So a message cannot disagree with itself. It matches `RaceResult.days` in `src/core/race.ts`, also with `?day`: a miss at day 6's end is tick 64 800, 5 days; a winner at 64 800 who met the target has 6 days, as SC-004 asks.
- **Alternatives**: sending the days and the day (two more fields to check against the tick).

## R3. Who is right when two pages disagree, and the sunrise gap of 12a

- **The gap**: a player P is shown again and driving, but the room has not heard it yet (no connection, or `back` still on its way) when their no-input copy misses a sunrise on another page. 12a ends P for good.
- **Decision**, applied by the relay in `src/net/room.ts`. The race is **open** while two or more entries have no end, and **closed** from the moment fewer than two are left.
  1. P's own report beats a proxy's: while the race is open, an own report replaces the proxy's end. A proxy's report is accepted only for a seat marked away and with no end yet.
  2. While the race is open, P's page whose car is at or past the proxy's end tick and still racing, and which is not away or catching up, sends `back`, and the relay clears the proxy's end (`comeBack`): P races on and their ghost returns with the next status. This is the fix proposed on PR #66, limited to proxies' ends.
  3. Once the race is closed, the ends in the table are final, and the last entry's end is the first report accepted for it, own or proxy's. A later report or `back` changes nothing: P's page takes the table's end for itself and shows the standings.
- **Why closed is final**: the spec makes the last one racing win at once and shows the standings within 1 s; reopening would take back a win already on screen. The spec also says that a car carried on without input is eliminated at the same sunrise on every page.
- **Smaller gap**: a page shown again with its socket closed reconnects at once instead of waiting for the retry timer (up to 5 s), so on a working network the gap is one handshake.
- **What is left** (an open risk in plan.md): when only one other player is racing, a proxy's report closes the race, so rule 2 cannot help. It takes a phone that was hidden, lost its connection, came back, met the target by driving, and reached the sunrise before its reconnect succeeded. The room cannot tell such a page from a closed one, and SC-004 needs a closed page out within 1 s.
- **Alternatives**: delaying every proxy's report by some seconds (breaks the 1 s of FR-001 and SC-004); reopening a decided race (above).

## R4. The state at the deciding tick: `Kept`

- **Decision**: for its own car and each away car, a page keeps the state it started from, the states at the last 3 sunrises (`tick % DAY_TICKS === 0`) and the latest one: `Kept` in `src/net/standings.ts`. States are immutable plain objects, so keeping one is keeping a reference. `keep` ignores a state whose tick is not after the latest one's, since an ended race is returned unchanged by `stepRace`. The page's own `Kept` starts with the race's first state, before tick 0, because a race can be decided during the countdown (R11). `stateAt(kept, T)` is the kept state with the lowest tick at or after T.
- **Rationale**: T is a sunrise when the others were eliminated by the rule, and that sunrise is kept exactly. A report can come long after T only from a page that dropped while visible, at most 360 s (two sunrises) later, hence 3. When T is a seat's release (any tick), or the car's kept states start after T (a page hidden just after T), the lowest later state is used: at a release that is the latest state, the network's delay after T. The relay keeps only one report per player, so the numbers are the same on every page.
- **Alternatives**: replaying inputs; a ring of states per tick (nothing needs it).

## R5. Clock offset between pages

- **Ends do not depend on it**: an end is computed from a tick of the race, never from the moment a message arrives. A page 14 ticks behind reaches the same sunrise tick by the same rules 0.23 s later, and `endFor` waits for T on the page's own clock. The standings are the same with any offset; only their moment moves.
- **Time budget for the 1 s** of FR-001 and FR-006 (arithmetic, not measured on real networks): offset up to 14 ticks (0.23 s), a report's trip and the room's broadcast (about 0.3 s at 150 ms each way), the winner's report and its broadcast (about 0.3 s): 0.83 s on a slow link.
- **`startAt` needs correcting, with one line**: it is sampled once, so a page busy loading after a reload stayed 33 ticks (0.55 s) behind for the whole race. That breaks the budget above, and it is past the 30 ticks a status is moved on, so the followed ghost would be about 2 m off instead of at most 1 m. The relay adds `elapsed` to every `room` message while a race runs (negative during the countdown), and the page takes `startAt = min(startAt, now − elapsed)` from each sample of the same race. A sample can only arrive late, so the minimum is the best one and the clock never goes back. The `room` message that already follows `start` is the first extra sample.
- **What stays**: the difference of the pages' one-way trips, which is within the budget. No clock-sync exchange is added.

## R6. A last player who dropped while visible

- **Decision**: wait. The entry stays racing until its page reports or its seat is released (360 s); the others keep watching that player's ghost, dimmed as spec 013 says. Then the table is complete and everyone gets the standings. The spec's edge case allows exactly this and it needs no code of its own. Nothing is shown early: a row that changes later would break "every page shows the same rows".
- A released seat gets `kind: 'released'` with the relay's room tick and the last distance received. If it was the last one racing, every entry then has an end, and it comes first by the normal order because it went out on the latest day.

## R7. A page hidden when the race starts

- **Finding**: 12a sends `away` only on `visibilitychange`. A page already hidden when `start` arrives (likely with Rematch: a phone put down on the standings) would be connected, not away and silent. Nobody steps it, its seat is never released, and the race never ends.
- **Decision**: `startOnlineRace` in `src/main.ts` calls `session.setHidden(true, race)` when `document.visibilityState === 'hidden'`, which sends `away` with the state at the first tick. `session.setHidden` runs after the session has the new race, so the state passes the relay's checks, and the relay handles it after `start` because it made every connected seat racing in the same turn. The session must clear `away` and `comingBack` on `start` first: 12a clears them only in `ended()`, which this feature removes, and `setHidden(true)` does nothing while `away` is already true. Shown again during the countdown, the page sends `back` from its first frame after tick 0, as 12a does.

## R8. Coming back after being out

- A known seat key gets its seat back as today. After an out player's 15 s hold the seat is gone, but the table's entry keeps the seat key (never sent): `join` gives the entry's number back when it is free and marks the seat `raced`, so a phone unlocked a minute later watches or sees the standings. If a newcomer took the number, the page goes to the lobby.
- A page that reloads after its player is out has no race on it: it shows the lobby with the existing text `waitRacing` while the race goes on (slice 2: the watching view), and the standings over the title drive once every entry has an end.
- `raced` (this seat took part in the room's current or last race) is a new boolean on the seat and in `players`. It is needed because a newcomer may get the number of a player who left: entries name the race's players, `players` the room's.
- Holds are unchanged.

## R9. The race's identity

- **Decision**: the relay numbers its races (`id`, from 1). The session detects a new race today by a different seed; a rematch with the host's `?seed` has the same one. `start`, `welcome.race` and the table carry `id`. A page that reconnects to a race it is not in (a rematch started while it was away) leaves its old race and shows the lobby with spec 013's "next race" message.

## R10. Rematch is `start`

- **Decision**: Rematch sends spec 013's `start` with a new seed; no new message. When every entry has an end the relay's phase goes back to `lobby`, as `advance` does today, but the race and its table stay. `canStart` counts **connected** seats, at least 2, instead of seats: FR-007 asks for it, and a race with one entry would have nobody to race against. It applies to the lobby's Start too, where a held seat counted until now.

## R11. Relay validation, limits and the message budget

- Every field of `e` is checked by one function, used by the relay for the message and by the pages for the table: `won` 0 or 1; tick an integer from 0 to `MAX_AWAY_TICK`, a multiple of `DAY_TICKS` when `won` is 0; distance from −100 m to what a car at top speed reaches by that tick plus 100 m (the bound 12a has in `isCar`, extracted as `isReachable(distance, tick)`); overtakes an integer from 0 to 100 000.
- The relay also refuses a tick more than 60 past the room's own tick (a made-up tick would keep the last player waiting for it), a tick before the race's first one (for `won` 0 also the first one itself), `won` 1 while the race is open, and a report for another player who is not away.
- **A player leaves during the countdown** (Menu, or a closed tab released after its hold) and one is left: the race is decided at its first tick, so the last one's `won` carries that tick, 0 without `?day`. That is why tick 0 is valid, why the room's tick never counts below the first one, and why the page's `Kept` starts before tick 0. Refusing it would leave a race that never ends.
- **A released seat's end must pass the pages' own parse**, or every page would drop the room: its tick is kept within the race's first tick and `MAX_AWAY_TICK`, and its distance within −100 m and what is reachable by that tick.
- **Statuses were not bounded in 12a**: `statusFrom` takes any finite distance, speed, offset and heading. The last distance received now enters the standings, so statuses get the bounds of away cars.
- The table as a page parses it: at most 8 entries, numbers unique, nicknames valid, every end through the same function.
- **Budget** (013 research R2): at most 8 entries × 8 pages = 64 `e` messages a race, under 4 billed requests; eliminated players stop sending statuses, so a race costs less than in 12a. Outgoing messages are not billed. Nothing is stored; no binding or migration changes.

- **What a page reports is cut to those same bounds** (`report` in `src/net/standings.ts`): an away state at the edge of its own bounds could otherwise give an end the relay refuses, and the race would wait for it for ever.

## R12. Watching: the room's tick, the followed player's place

- **Decision**: `Drive` gets an optional `at(tick)`. A racing frame draws between the states of the last two whole ticks, `whole − 1` and `whole` (`poseBetween` in `src/loop.ts`). For a drive with `at`, the loop sets those two states to `at(whole − 1)` and `at(whole)` instead of stepping, and draws the same way, so the camera, the sky and the traffic move at the same fractional tick as in a race. The watch drive returns `watchRace(…)`: the race's traffic, weather and road, the followed player's place, speed and overtakes left, and no result. So the camera, the sky, the weather, the traffic, the landscape, spec 007's scoreboard and the markers work unchanged, with the followed player where the own car was. While watching, every ghost is placed for the same `now` and for the tick drawn, the clock's fractional tick minus 1, not for the whole tick as in a race; otherwise the followed ghost would shake by up to 0.7 m against the camera. `placeOf` therefore moves an away car's place by its speed for the part of a tick, at most one tick either way.
- The view changes to the leader at the elimination itself, with the notice over it: the own car is gone, and the sky goes on without a jump because the tick does. The label, the two buttons, Menu and the arrow keys come when the notice goes after 4 s; Esc works at once.
- A watching page still steps the others' away cars and reports their ends (`session.frame` with no own race).
- The stage hides the player's own car, its lamps, its dust and its tracks (`setCarShown(false)`); the headlight beam stays, so the road ahead is lit at night. Nothing is created.
- An ended online race must not keep its clocked drive: `stepRace` returns an ended race unchanged, so the loop would run `whole − current.tick` useless steps every frame, a number that grows without bound (constitution VII; it happens on 12a's result screen today). When the own race ends, slice 1 gives the loop a drive with the last state, no clock and a step that returns it; slice 2 gives it the watch drive, and the standings the still one again.
- **Alternatives**: stepping the followed player's race here (their inputs are not sent); a second camera path in the stage.

## R13. Notice and standings at the same moment

- FR-002 shows the notice for 4 s, FR-006 the standings within 1 s of the race's end. When a player's elimination also ends the race both would apply: the standings win and the notice is dropped, also one already on screen when the last report arrives. They carry the same facts (days, distance, "New best!"), and SC-003 expects them on day 2.

## R14. Room on screen

Measured on the production build of `main` (headless Chromium, CSS px):

| Viewport | Horizon | Car's sweep (left, top, right, bottom) | Spec 007's scoreboard | Brake |
|---|---|---|---|---|
| 1280 × 720 | 126 | 498, 368, 831, 537 | 12, 594, 184, 708 | none |
| 390 × 844 touch | 148 | 53, 430, 387, 598 | 134, 604, 305, 718 | 16, 740, 104, 828 |
| 844 × 390 touch | 68 | 345, 200, 526, 291 | 660, 264, 832, 378 | 16, 286, 104, 374 |

- **Rows**: one column at the left edge (12 px), from 8 px under the horizon, at most 8 rows of 18 px with 14 px text plus 8 px of padding: 152 px high. The widest text ("8 WWWWWWWWWWWW Out · day 12") measured 179 px at 14 px. The box ends at y 286, 308 and 228: clear of the sweep, the board and the brake at all three sizes. It joins the markers' `avoid` list. With 7 markers ahead on a portrait phone the last ones are pushed over the car; FR-004 binds the rows, not the markers.
- **Watch bar**: at the bottom, the label (24 px) over a row of 48 px buttons: previous, next, Menu. Portrait: centred, y 754 to 832. Landscape: centred in the room right of the scoreboard (no brake while watching, so the board is at the left), y 300 to 378 at 844 × 390, below the sweep.
- **Notice**: centred; in landscape from 8 px under the horizon, at most 100 px high and 400 px wide; in portrait 6 px under the rows.
- **Standings**: the buttons side by side at the bottom (48 px high or more), the panel above them: about 298 px at 844 × 390 for 12 lines of 14 px text (about 242 px with padding).

## R15. Traps for the builder

Found while reading 12a's code; each one is easy to miss.

1. In `worker/room-object.ts`, `start` is broadcast before `set`, so the `room` message follows it. That message carries the first extra `elapsed` sample (−3000).
2. `welcome` is built in `onHello`, not in `set`: the table, `id`, `raced` and the last statuses must be added there too.
3. `leave` and `expire` need `now` to stamp a release; `expire` is called from both `set` and `onHello`.
4. The room keeps its race in the lobby (R10), so everything that reads `room.race` as "a race runs" must look at the phase: `elapsedOf`, and `welcome` in `src/net/session.ts`, which today needs a non-null `elapsed`.
5. While watching, `loop.state()` is the followed player's state. `checkRaceEnd`, the statuses of `session.frame` and `setHidden` must not take it for the own race: keep one flag in `src/main.ts`, true from the start of the own race to its end, and pass null as the own state when it is false.
6. 12a's `visibilitychange` handler returns when no online race runs. The reconnect of R3 is also needed on the standings and while watching, so the handler always calls `session.setHidden`.
7. A race state with a result is silent in `raceMix`; watching needs the ambience alone.
8. Steering keys held at the elimination must not switch the followed player: only `keydown` events with `repeat` false that start after the notice count.
9. `BestResult.overtakes` is a number, a released end has null: save 0.
10. `markerAvoid` in `src/main.ts` must include the rows' box and the watch bar.
11. The table names the race's players, `players` the room's (R8): take the names on the standings and the rows from the table.

## Open

- **Can a player whose page is closed win?** (FR-005, being confirmed with the owner.) Planned as the spec is written: yes, when their car outlasts or out-distances the others. Options if the owner says no: (a) only change who is first in the finished order, choosing among ends with `own: true`, which touches `raceOutcome` alone; (b) also end the race as soon as one connected player is left, which touches `raceOutcome` and the relay's guard on `won` in `reportEnd`, since closed pages' cars would still be racing in the table.
- **The sunrise gap with only one other player racing** (R3, "What is left"): accepted as planned. Options if it is not acceptable: hold back a proxy's report for some seconds (breaks the spec's 1 s and SC-004), or let a decided race reopen (takes back a win already shown). Both change the spec.
