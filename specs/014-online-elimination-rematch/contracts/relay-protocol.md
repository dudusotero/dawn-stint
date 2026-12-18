# Contract: changes to the relay's protocol (spec 014)

Base: `specs/013-online-rooms-ghosts/contracts/relay-protocol.md`. Everything not named here is unchanged (address, origin check, limits, close codes), but for the cap of 30 messages a second: statuses are counted apart from the other messages, 30 a second each, so a burst of statuses after a network stall cannot push out an `e`, `away` or `back`.

## Page → relay

| Message | When | Limit |
|---|---|---|
| `["e",n,won,tick,distance,overtakes]` | player n's race ended: the page's own number, or an away car it steps. `won` is 1 for the last one racing, else 0 | 100 bytes |
| `{"t":"back"}` | as before, and also when the page is shown and its car still races although the table holds a proxy's end for it | 200 bytes |
| `{"t":"start",…}` | as before, and also Rematch (about 50 bytes); accepted in phase `lobby` with 2 or more connected players | 200 bytes |

Removed: `{"t":"ended","n"}`. `e` has exactly 6 elements, with the bounds of research R11; `won` 1 may carry the race's first tick, 0 included. It is applied by `reportEnd` (data-model.md), and a refused one is dropped without an answer. Statuses (`s`) now have the bounds of away cars: tick 0 to `MAX_AWAY_TICK`, a distance reachable by that tick, |offset| ≤ 20, speed 0 to 60, |heading| ≤ 1.5.

## Relay → page

| Message | Change |
|---|---|
| `{"t":"room","room":Room,"elapsed":ms\|null}` | `elapsed` added: ms since tick 0 by the relay's clock, negative during the countdown, null in the lobby |
| `{"t":"start","in":3000,"id":int,"seed":…,"target":…,"day":…}` | `id` added |
| `{"t":"welcome",…,"race":{"id","seed","target","day"}\|null,…}` | `race` gains `id` and is also sent after the race has finished, until the next start. Right after `welcome` the relay sends the last status of every racing player who is not away, as ordinary `s` messages |

`Room` gains `"race"`, null before the first race, else:

```json
{"id":1,"entries":[{"n":1,"nick":"Ana","end":null},{"n":2,"nick":"Bia","end":{"kind":"out","tick":10800,"distance":6120.35,"overtakes":0,"own":true}}]}
```

and each of `players` gains `"raced":bool`. The relay sends the room after every change of the table. A numeric `elapsed` must lie between −10 000 and the milliseconds of `MAX_AWAY_TICK`.

A page drops the whole `room` or `welcome` when its table is malformed: more than 8 entries, a repeated number, an invalid nickname, an end outside the bounds, or `overtakes` null for a kind other than `released`.
