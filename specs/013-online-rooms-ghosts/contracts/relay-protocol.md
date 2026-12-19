# Contract: the relay's protocol (spec 013)

One WebSocket per page: `wss://<game address>/relay/rooms/<CODE>` (`ws://` locally). The Worker refuses with 403 a request whose `Origin` header is not the request's own origin, with 400 a code that is not 4 letters of `ABCDEFGHJKLMNPQRSTUVWXYZ`, and with 426 a request without `Upgrade: websocket`. Text frames, JSON. The relay holds no game rule and writes nothing to storage or logs.

## Page → relay

| Message | When | Limit |
|---|---|---|
| `{"t":"hello","create":bool,"nick":string,"seat":string}`, and `"car":string` since spec 022 | first message after open | 200 bytes |
| `{"t":"start","seed":u32,"target":1..150\|null,"day":1..20\|null}` | the host presses Start | 200 bytes |
| `["s",tick,distance,offset,speed,heading,left,crash]` | 10 a second while its race runs and the page is visible | 100 bytes |
| `{"t":"away","state":RaceState}` | the page is hidden during its race, or reconnects while hidden | 8 192 bytes |
| `{"t":"back"}` | the page is shown again and has caught up, or reconnects after that while the room still has it away | 200 bytes |
| `{"t":"ended","n":1..8}` | the page's own race ended (its number), also when it reconnects after it; or it stepped an away car to its end (refused for another player who is not away) | 200 bytes |
| `{"t":"leave"}` | Leave or Menu | 200 bytes |

A message over its limit, malformed, or past the 30th of the last second from that page is dropped. A page that sends anything before a valid `hello` is closed (4000).

## Relay → page

| Message | Meaning |
|---|---|
| `{"t":"welcome","you":n,"room":Room,"elapsed":ms\|null,"away":{"<n>":RaceState}}` | seated; `elapsed` is ms since tick 0 while a race runs; `away` the stored states |
| `{"t":"room","room":Room}` | the room changed (players, host, phase) |
| `{"t":"start","in":3000,"seed":u32,"target":n\|null,"day":n\|null}` | the countdown starts now |
| `["s",n,tick,distance,offset,speed,heading,left,crash]` | player n's status |
| `{"t":"away","n":n,"state":RaceState}` / `{"t":"back","n":n}` | player n hidden / back |
| `{"t":"error","code":"no-room"\|"full"\|"taken"\|"nickname"}` | join refused; the socket is closed after it |

`Room` as sent: `{"code","phase":"lobby"|"countdown"|"race","host":n|null,"seed":u32|null,"players":[{"n","nick","connected","away","racing","car"}]}` (`car` since spec 022, always one the game knows; nicknames as typed; each page applies the word list for its viewer).

Close codes: 4000 protocol error, 4001 replaced by another page with the same seat key (the page does not reconnect), 4002 left.
