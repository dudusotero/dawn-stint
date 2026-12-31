# Contract: relay protocol changes (spec 049)

`src/net/protocol.ts`, `src/net/room.ts` and `worker/room-object.ts`. Everything not named here is unchanged (spec 047's contract holds).

## Version

`PROTOCOL_VERSION` 48 → **49**. A `hello` with another `v` is refused with `no-room` and close 4000, as today, so a tab of the previous version cannot join a room of this one.

## Start

- The host's `["start", …]` request is unchanged.
- The relay's `start` message to the pages loses its `in` field: `{ t: 'start', …RaceStart }`. The page's race tick 0 is the moment it receives the message; every car rolls at 150 km/h under the race's own count (ticks 0 to 180).
- The room goes from `lobby` straight to `race` with `startAt` = the press's time; the phase `countdown` no longer exists in the room view the relay sends (`roomFrom` accepts `lobby` and `race` only).
- `welcome.elapsed` is never negative (`MIN_ELAPSED_MS` 0); a page that joins or reconnects after the start catches up from it as today.

## Earliest `stopped` for an away seat's proxy report

```text
countEnd   = COUNT_TICKS (180) when the race starts at tick 0, else the start tick (host ?day room)
no status  : countEnd + 1 800
a status   : max(last.tick, countEnd) + 1 800 − last.idle
```

A proxy's `stopped` before that tick is refused (the room unchanged), as today.

## Holds

`SHOWN_HOLD_MS` (30 s) and `AWAY_HOLD_MS` (40 s) are unchanged; a seat lost during the count is held as any other.

## Deploy

The relay's code changes (these three files). It ships only in the Worker that `.github/workflows/deploy.yml` deploys when the owner publishes a release: no Cloudflare setting, binding, migration, secret or deploy trigger changes, and agents never deploy it.
