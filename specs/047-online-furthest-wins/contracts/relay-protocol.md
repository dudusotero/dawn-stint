# Contract: changes to the relay's protocol (spec 047)

Base: `specs/013-online-rooms-ghosts/contracts/relay-protocol.md` as changed by `specs/014-online-elimination-rematch/contracts/relay-protocol.md` and later specs. Everything not named here is unchanged (address, origin check, limits, caps a second, close codes, the away state's other fields). Shared code: the relay and the pages parse every message with the same `src/net/protocol.ts`.

## Page → relay

| Message | Change | Limit |
|---|---|---|
| `{"t":"hello",…,"v":47}` | `v` added, the protocol version (`PROTOCOL_VERSION`). The relay parses a hello with or without it and answers one whose `v` is not 47 (a page opened before this release) with `{"t":"error","code":"no-room"}` and close 4000 | 200 bytes |
| `["s",tick,distance,offset,speed,heading,left,crash,overtakes,idle,driven,markDay,markDistance]` | 13 elements: `overtakes` 0 to 100 000 (the race's total), `idle` 0 to 1 800, `driven` 0 or 1, `markDay` 1 to ⌊tick / 10 800⌋ + 1, `markDistance` reachable by `tick` (rounded to 0.01) | 100 bytes (worst case about 81) |
| `["e",n,kind,tick,day,distance,overtakes]` | 7 elements: `kind` 0 out, 1 won, 2 busted, 3 stopped; `day` the mark's day, 1 to ⌊tick / 10 800⌋ + 1; `distance` the mark's; `stopped` on a tick after 0 | 100 bytes |
| `{"t":"away","state":RaceState}` | the state may carry `idle`: exactly `{"count":0..1799,"ever":bool,"mark":{"day":1..⌊tick / 10 800⌋ + 1,"distance":reachable}}`, the distance 0 while `ever` is false; without `idle` it is accepted as before (a race alone's state has none), but a page builds an away car only from a state that has it | 8 192 bytes |

`reportEnd`: `stopped` follows the tick rules of `out` and `busted` (own page any time; a proxy only for an away seat with no end, after that seat's last status tick); it is never taken back by `back`. A proxy's `stopped` is also refused before the tick the last status allows, `last.tick + 1 800 − last.idle` (the race's first tick + 1 800 with no status), since the idle count grows by at most 1 a tick. `won` is still refused while two or more race.

## Relay → page

| Message | Change |
|---|---|
| `["s",n,…]` | the status's 13 fields after `n` (14 elements) |
| `{"t":"welcome",…,"last":[…]\|null}` | `last` added: the seat's own last status in the race as the status's 12 fields after `"s"`, or null (none heard, or no race). A page reloaded during the race with no away state rebuilds its car from the start and catches it up to the room's tick; that catch-up holds the idle state at `last`'s `idle`, `driven` and mark (it counts no idle tick and moves no mark, so it never ends `stopped`), the count goes on from there once caught up, and the mark never falls below `last`'s for the rest of the race (`src/net/resume.ts`) |
| `Room.race.entries[].end` | gains `"day"` (the mark's day); `"kind"` may be `"stopped"`; `"overtakes"` is always an integer (a released or dropped seat takes its last status's, 0 with none) |

Example:

```json
{"id":2,"entries":[{"n":1,"nick":"Ana","end":{"kind":"busted","tick":1155,"day":1,"distance":390.12,"overtakes":0,"own":true}},{"n":2,"nick":"Bia","end":{"kind":"stopped","tick":1800,"day":1,"distance":0,"overtakes":0,"own":true}}]}
```

## Seat holds

- A racing seat whose connection is lost while it is not away is kept 30 s (`SHOWN_HOLD_MS`), then its end is `stopped` (`LOST_SEAT_END`) at the room's tick with its last status's `markDay`, `markDistance` (rounded down, bounded as before) and `overtakes`, or the race's start day, 0 and 0 with no status.
- A racing seat lost while away is kept 40 s (`AWAY_HOLD_MS`) unless a page reports its end first, then ends the same way.
- `leave` ends a racing seat `released` with the same three numbers from its last status.
- In the lobby a lost seat is kept 15 s, as before.

## Versions

A release replaces the pages and the relay together. A tab opened before it is refused at its next hello ("No room has that code") and plays online again after a reload; rooms under way at the publish may end.
