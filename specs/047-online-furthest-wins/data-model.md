# Data model: Online, whoever went furthest wins (spec 047)

Plain serializable data, as every state of the game (constitution III). Decisions in `research.md`.

## Rules (`src/core/`)

### Mark (`idle.ts`)

| Field | Type | Rule |
|---|---|---|
| `day` | integer ≥ 1 | the race day under way on the last driven tick (after that tick's sunrise turn); the start day for a car never driven |
| `distance` | metres | the car's distance on the last driven tick; 0 for a car never driven |

Compared by `compareMarks` (`src/net/standings.ts`): later `day` first, then greater `distance`, then the lower player number.

### IdleState (`idle.ts`), `RaceState.idle?`

| Field | Type | Rule |
|---|---|---|
| `count` | integer 0 to 1 799 while the race runs | 0 at the race's first tick; 0 after a tick with a command; + 1 after every other tick; reaching 1 800 ends the race (the ended state holds 1 800) |
| `ever` | boolean | a command was given since the start |
| `mark` | Mark | follows the car on every driven tick |

- Driven on a tick: `ever && count < 600` after that tick (a command on it or in the 599 before).
- Present only in an online race (`createRace(seed, { idle: true })`): the own car and every away car a page rebuilds (`awayRace`). Absent (the key itself) in a race alone, the race of the day, the title drive and `?race=1`.
- Warning: shown while `count ≥ 1 200`, `{n} = ceil((1 800 − count) / 60)` (10 from 1 200 to 1 259, 1 from 1 740 to 1 799).

### InputCommand (`race.ts`)

- `held?: boolean` added: a steering, brake or nitro control held on this tick. Read by `stepRace` for the idle count only; `normalizeCommand` drops it, so it never reaches `lastCommand`, the away state or a race-alone state.
- A tick has a command when `held` or `steer ≠ 0` or `brake` or `nitro`.

### RaceResult (`days.ts`)

- `reason`: `'sunrise' | 'busted' | 'stopped'`. `'stopped'` only in an online race, on the tick the idle count reaches 1 800 with no other end on it.

## Relay and pages (`src/net/`)

### Status (`protocol.ts`), per player, 10 a second

| Field | Type | Bounds | New |
|---|---|---|---|
| `tick`, `distance`, `offset`, `speed`, `heading`, `left`, `crash` | as today | as today | |
| `overtakes` | integer | 0 to `MAX_OVERTAKES` | yes |
| `idle` | integer | 0 to 1 800 (1 800 only on the ending tick's status) | yes |
| `driven` | boolean (0/1 on the wire) | | yes |
| `markDay` | integer | 1 to ⌊tick / 10 800⌋ + 1 | yes |
| `markDistance` | metres, 0.01 | reachable by `tick` | yes |

### End (`standings.ts`), one per player in the race's table

| Field | Type | Rule |
|---|---|---|
| `kind` | `'out' \| 'busted' \| 'stopped' \| 'won' \| 'released'` | `stopped` new: the idle end, or a lost seat released by the room (`LOST_SEAT_END`); `released`: Leave race only |
| `tick` | integer | the race tick of the end |
| `day` | integer | the mark's day (new) |
| `distance` | metres, 0.01 | the mark's distance |
| `overtakes` | integer | the race's total; never null now (a release takes the last status's) |
| `own` | boolean | told by the player's own page |

- Days completed `= day − 1`; the day shown in "Out · day {n}" and the notices `= day`.

### Outcome (`standings.ts`)

| Phase | Fields | Rule |
|---|---|---|
| `open` | | two or more race |
| `closing` | `last`, `tick`, `best` | one races; `tick` the greatest end tick of the others; `best` the first of the raced others (`out`, `busted`, `stopped`) by `compareMarks`, with its number, or null when every other player left |
| `finished` | `order` | raced players by `compareMarks`, then players who left by `compareMarks`; `order[0]` is the winner |

State transitions of an entry: racing → (`out` at a missed sunrise | `busted` | `stopped` by the idle rule or a lost seat's release | `won` when its mark passes `best`, or at once when `best` is null | `released` by Leave). A proxy's `out` or `busted` may be taken back by the player's own page while the race is open; `stopped`, `won` and `released` are final.

### Seat hold (`room.ts`)

| Seat | Hold after the connection is lost | Then |
|---|---|---|
| racing, not away | `SHOWN_HOLD_MS` 30 000 | ends `LOST_SEAT_END` (`'stopped'`) with the last status's mark and overtakes |
| racing, away | `AWAY_HOLD_MS` 40 000 (its end is normally reported by a page carrying it within about 1 s of its 30 s) | the same |
| not racing | `LOBBY_HOLD_MS` 15 000 | leaves |

### Missing line (`closing.ts`)

| Field | Type | Rule |
|---|---|---|
| `whose` | player number | the last one racing |
| `kind` | `'pass' \| 'needs' \| 'stopped'` | `pass` on that player's own page; elsewhere `needs` while driven, else `stopped` |
| `tenths` | integer ≥ 1 | `max(1, ⌊best.distance / 72⌋ − ⌊from.distance / 72⌋)`: each as shown (rounded down to a tenth); `from` is the car's place on that player's own page, else the mark |
| `seconds` | integer 1 to 30 | `ceil((1 800 − idle) / 60)` |

Null unless the outcome is `closing` with a `best` that the last player's mark does not pass, nor, on their own page, the car's place.
