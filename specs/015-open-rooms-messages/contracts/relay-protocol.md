# Contract: changes to the relay's protocol (spec 015)

Base: `specs/013-online-rooms-ghosts/contracts/relay-protocol.md` as changed by `specs/014-online-elimination-rematch/contracts/relay-protocol.md`. Everything not named here is unchanged.

## The room's socket

| Direction | Message | Meaning |
|---|---|---|
| page → relay | `["m",k]` | the quick message k, 1 to 8 |
| page → relay | `["o",1]`, `["o",0]` | the switch on, off; only the host's has an effect |
| page → relay | `["p"]` | the answer to `["p"]`, sent at once |
| relay → page | `["m",n,k]` | player n said k; sent to every seated page, n's too |
| relay → page | `["p"]` | every 15 s while the room is open, in any phase |
| relay → page | `Room` gains `"open":bool` | in `room` and `welcome` |

- All three kinds are accepted from a page only in exactly the text above, without spaces; anything else is dropped (research R7). All are far under 100 bytes.
- The caps a second, per connection, each kind counted apart: statuses 30, the messages of specs 013 and 014 30, `o` 5, `p` 5, `m` 5. Besides, the room passes on at most one `m` a second per player, also over a new connection; a second one at exactly 1 000 ms passes. What is over a cap is dropped without an answer.
- `m` is passed on in every phase and kept nowhere; a page that connects later never gets it.
- A page of an earlier version ignores `["p"]`, `["m",…]` and `open`. It never answers the beat, so a room of such pages alone goes off the list 40 s after the last thing they sent.

## The list's socket

`wss://<game address>/relay/list` (`ws://` locally), a WebSocket with no first message. Refusals as for a room: 403 for another origin, 426 without `Upgrade: websocket`.

| Direction | Message | Meaning |
|---|---|---|
| relay → page | `{"t":"list","rooms":[["ABCD",3],["EFGH",8]]}` | the whole list, at most 20 rooms, the latest to come onto it first; sent on connecting and at every change |

A page sends nothing: anything it sends closes the socket with 4000. A page drops a list that is not exactly this shape: a code that is not a room code or comes twice, a number that is not an integer from 1 to 8, more than 20 rooms, any other key.

## From a room to the list (inside the Worker)

`GET https://list/report?code=<CODE>&players=<0 to 8>` on the `RoomList` object's stub: 0 takes the room off. It is answered with 204. No address of the public Worker leads to it: `/relay/list` is passed on only as a WebSocket upgrade, and the object takes an upgrade for a viewer and anything else for a report.
