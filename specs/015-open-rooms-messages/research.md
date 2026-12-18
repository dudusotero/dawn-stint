# Research: The list of open rooms and quick messages (spec 015)

Each entry: decision, rationale, alternatives. Cloudflare's and Chrome's documentation was read on 2026-12-18 (pages named per entry). Things marked *probed* were tried on this machine with a throwaway Worker in `wrangler dev` (local emulator, nothing uploaded) or measured on the production build of `main` at 7da3483. Nothing was deployed.

## R1. Where the list lives

- **Decision**: one new Durable Object class, `RoomList`, with one instance, `env.LIST.idFromName('list')`, in `worker/list-object.ts`. It holds the entries in memory only and applies the pure rules of `src/net/open-rooms.ts`. Rooms tell it; pages look at it over a WebSocket.
- **How a room tells it**: `stub.fetch('https://list/report?code=ABCD&players=3')`; `players=0` takes the room off. The numbers are in the address, so the list reads them without an `await` and reports are applied in the order they arrive. The room keeps one stub, and calls on one stub arrive in order (*probed*: seven reports sent without waiting, including an "off" in the middle, were applied in order). On an error the room drops the stub and forgets what it told, so the next beat (R2) tells it again.
- **When a room tells it**: at once when it goes on or off the list or its number of players changes, and every 15 s while it is on it (the beat).
- **A room that stops telling**: the list drops an entry not refreshed for 40 s, checked every 5 s. This only matters when a room's own object dies; a room whose pages vanished takes itself off (R2).
- **A restart of the list** (a deploy, a crash): it comes back empty, the open rooms fill it again at their next beat, within 15 s, and lists on screen reconnect by themselves. The order is then the order of those first reports. In those 15 s a list may lack a room or say there is none; nothing is built against it.
- **Memory**: an object with nothing pending sleeps after about 10 s and loses its memory ("When hibernated, the in-memory state is discarded", <https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/>). The 5 s check is a `setInterval` that runs only while there are entries, and "No setTimeout/setInterval scheduled callbacks are set" is a condition for sleeping, so it keeps the object awake exactly as long as there is something to remember (*probed*: 14 s idle with an entry kept it; 14 s idle without one restarted the object). **Trap**: without that timer the list forgets its rooms between two reports.
- **Pages**: accepted with `state.acceptWebSocket(socket)` (the Hibernation API), not `accept()`: an empty list on somebody's screen then costs no duration, and the sockets survive the object's sleep (*probed*: a viewer connected before the sleep got the next change). `state.getWebSockets()` is the list of viewers, so the object keeps none itself. The list is sent on connecting and whenever what is shown changes; a refresh that changes nothing is not sent.
- **Alternatives**: a special name in the class `Room` (no migration, but two roles in one class, and every room rule would need to exclude it); storage (the constitution and the spec say memory only); rooms connected to the list by WebSocket with the entry as the socket's attachment (no beats, but the entry leaves memory and the failure cases are harder to reason about); pages polling by HTTP (R4: 900 requests an hour per page instead of 1).

## R2. The sign of life

- **Decision**: while its switch is on, in any phase, the room sends `["p"]` to every seated page every 15 s (the beat) and the page answers `["p"]` at once from its message handler. Any message of a seated page counts as a sign of life, and the room remembers only the time of the last one, from any page (`heardAt`). A room is off the list when nobody has been heard for 40 s, checked at each beat, and back at the next message.
- **The 60 s**: a page heard at a beat and gone right after is missed at 15 s and 30 s, and the room goes off at the beat at 45 s (plus the round trip of the last answer). A page that closes properly is faster: the seat is held 15 s (spec 013), then the room ends. Two lost answers in a row are forgiven.
- **Hidden tabs**: Chrome slows the timers of a tab hidden for more than 5 minutes to once a minute (<https://developer.chrome.com/blog/timer-throttling-in-chrome-88>), so a page that sent its sign on a timer of its own would drop off. The relay's timer is not throttled, and that page describes the slowing for timers only, not for events from the network, so answering a message works. A tab that is frozen (a locked phone; Chrome's Energy Saver freezes "event handlers (for example, input, network…)", <https://developer.chrome.com/blog/freezing-on-energy-saver>) cannot answer: the room goes off the list, as FR-002 wants of a vanished page, and comes back by itself when the page wakes and answers.
- **Nothing else depends on it**: a silent page keeps its seat and its socket as today. Closing the silent ones would throw out a host who spends a minute in another app sending the link, which is the normal way to use a room. So the count includes a page that is silent but still connected, as the lobby does.
- **A private room has no beat**, so it costs what it cost before.
- **Alternatives**: protocol pings from the server (the Workers WebSocket documentation offers no way to send one); a timer on the page (throttled); closing silent sockets (above).

## R3. Migration, previews and the release

- **Decision**: `wrangler.jsonc` gets the binding `LIST` (class `RoomList`) beside `ROOMS`, at the top level and under `previews`, and a second migration `{ "tag": "v2", "new_sqlite_classes": ["RoomList"] }` after `v1`, which stays as it is. `worker/index.ts` exports the class. The Free plan has only SQLite-backed classes; the object never touches its storage.
- **Production**: `deploy.yml` is unchanged. `wrangler deploy` in the owner-approved release applies what is new: "All migrations are applied at deployment. Each migration can only be applied once per environment", told apart by their tags (<https://developers.cloudflare.com/durable-objects/reference/durable-object-class-migrations-legacy/>). Production has had `v1` since v0.11.0. The same page says the `migrations` array "remains fully supported for existing Workers", so there is no move to the newer `exports` field.
- **PR previews**: `ci.yml` is unchanged. Each Preview gets its own namespaces, and a binding missing from the `previews` block does not exist in it (<https://developers.cloudflare.com/workers/previews/resources/>), which is why `LIST` is declared twice. The slice 1 PR creates its Preview fresh, with both classes. The documentation does not say how a Preview that exists already takes a new class; no PR of this feature needs that, unless a Preview is first uploaded from a commit without the class. If the Preview step fails, it does not fail CI: say so on the PR and verify with `pnpm preview:online`.
- **Local**: `pnpm preview:online` is unchanged; `wrangler dev` runs both classes (*probed*).
- Nobody deploys from a machine: agents run only `wrangler dev`.

## R4. The free plan's limits

Read on <https://developers.cloudflare.com/durable-objects/platform/pricing/>, `/limits/`, and <https://developers.cloudflare.com/workers/platform/limits/>:

- Durable Objects, per day: 100 000 requests ("Includes HTTP requests, RPC sessions, WebSocket messages, and alarm invocations") and 13 000 GB-s of duration at 128 MB per object, reset at 00:00 UTC. Past a limit operations "may fail with an error"; the pages describe charges for paid plans only.
- "A 20:1 ratio is applied to incoming WebSocket messages"; a connection is one request; outgoing messages are free. A `setAlarm()` is "billed as a single row written" and each alarm is a request; this design uses no alarm, because an alarm is written to storage.
- Workers: 100 000 requests a day. A WebSocket counts once, for its upgrade; calls from a Worker or an object to an object are not billed as Workers requests. Static files are free.

What this feature adds, in billed Durable Object requests:

| Source | Count | Per hour |
|---|---|---|
| An open room on the list, 8 players | 240 refreshes + 8 × 240 answers ÷ 20 | 336 |
| An open room on the list, 1 player | 240 + 240 ÷ 20 | 252 |
| An open room while it races, 8 players | 1 920 answers ÷ 20 | 96 |
| A private room | no beat | 0 |
| A room's changes (join, leave, switch, start, end) | 1 each | about 20 |
| A list on screen | 1 request (and 1 Workers request) each time it opens | 1 per visit |
| Quick messages, as expected (one per player every 30 s), 8 players | 960 ÷ 20 | 48 |
| Quick messages, at the cap (one per player per second), 8 players | 28 800 ÷ 20 | 1 440 |
| For comparison, spec 013's statuses, 8 racing | 288 000 ÷ 20 | 14 400 |

- **A busy day**, assumed: 4 hours of full 8-player racing (57 600 + 384 + 192), 10 room-hours of full open lobbies (3 360), 200 changes, 500 visits to the list: about **62 200 of 100 000**, of which this feature is about 4 600. Racing stays what decides: 8-player racing goes from 6.9 to about 6.8 hours a day with messages as expected, and 6.3 with everyone sending one every second.
- **Duration**: the list object is awake while at least one room is on it, at 0.128 GB × 3 600 = 461 GB-s an hour, however many rooms or viewers. On the busy day above, if those lobbies ran one after another, 10 hours cost 4 608 GB-s, and 14 room-hours (4 racing, 10 lobby) cost 6 451: about **11 100 of 13 000**. Spec 013 counted 28 object-hours a day; every hour with an open room on the list now uses one of them.
- **The weak spot is duration, not requests**: one open room left on a screen uses two object-hours an hour and would alone use the day's allowance in about 14 hours; a private one already does so in 28 (spec 013). Past the limit online play fails until 00:00 UTC, and nothing is charged. Nothing is built against a forgotten room; taking it off the list after some time without a player doing anything is the first thing to add if it happens.
- **Not certain**: the pricing page gives the 20:1 ratio for billing and does not say whether the Free plan's daily 100 000 applies it. Spec 013 rests on the same reading. Without it, the statuses alone would use a day in about 21 minutes of 8-player racing, so this feature does not change that risk. Nor do the pages say whether Previews count towards the account's limits; assume they do.
- **Alternatives**: the list by polling every 4 s: 900 requests per page per hour on both limits, at full price.

## R5. The list on a page

- **Decision**: `src/net/list-session.ts`, one WebSocket to `relay/list`, open only while the list is on screen: opened by the "Open rooms" button, closed when the player leaves the list or is seated in a room, and also when the page is hidden (it opens again when shown). Its states are `connecting` (no answer yet), `open` and `failed`. A closed socket is `failed` at once and tried again after 1, 2, 4 and then every 5 s, as `session.ts` does; trying again keeps saying `failed` until an answer comes. The browser's `offline` event makes it `failed` too and `online` tries at once, because a socket over a dead network may stay open for minutes and the list must not go on claiming anything.
- While `failed` the rooms are not shown: they may be gone.
- **Joining**: each room on the screen is a button made for its code and dropped with it, never reused for another code. A phone's browser gives the `click` of a tap to whatever is under the finger when it lifts, so the online screen also counts a click only on the button its press (`pointerdown`) started on: a list that changes under a finger joins nothing rather than the wrong room. Enter held down presses once, also when the view changes under it. This is the one part of the online screen not created at load; no race runs while it shows.
- **After picking**: `session.connect(code, false, nickname)` as Join does. `refused` with `full` or `no-room` shows the existing text on the list, whose socket stayed open. Today every refusal leads to the form; the page remembers that the pick came from the list.

## R6. The switch

- **Decision**: `Room.open`, false in a new room, changed by `setOpen(room, from, open)` only when `from` is the host, sent in every `room` and `welcome`. The other room functions copy the room, so it lives through start, race, rematch and a new host by itself. The relay accepts the change in any phase; the pages offer it in the lobby and on the standings.
- `isListed(room, heardAt, now)`: `open`, phase `lobby`, at least one seat, nobody racing, and somebody heard within 40 s.
- The switch shows what the room says, not what was pressed, so a lost press just leaves it as it was.
- **On the standings** it is a third menu button, `open` (the standings' buttons belong to the screen machine, with its keys, highlight and guard). Order `rematch`, `menu`, `open`, so Rematch keeps the first highlight. Places: landscape, three side by side at the bottom, up to 240 px each (at 844 × 390 the panel has no height to give: 298 px for the 253 it needs); portrait, a row of its own above the two buttons. For everybody else the layout is spec 014's.

## R7. The caps

- **Decision**: every kind of small message has its own count in `admit`, so none can use up another's:

| Kind | Messages | Cap a second |
|---|---|---|
| `statuses` | `s` | 30 (spec 014) |
| `others` | `hello`, `start`, `away`, `back`, `e`, `leave` | 30 (spec 014) |
| `switches` | `o` | 5 |
| `signs` | `p` | 5 |
| `quick` | `m` | 5, and besides it one a second per player |

- A burst of statuses, a held key or answers queued by a stall cannot push out an `e`, and race messages cannot push out a quick message or the switch. `signs` at 5 is enough: one answer is as good as five.
- `admit` sorts a message by its text before the parse, so the new messages are accepted only in their exact text: `["m",1]` to `["m",8]`, `["o",0]`, `["o",1]`, `["p"]`. **Trap**: `[ "m",3]` is the same JSON, and a looser parse would count it under `others` and let 30 a second through.
- The counts belong to the connection, as today's, so a new connection starts them afresh. FR-008's one message a second is per player, so it is a check of its own: the room's object keeps the time of the last message passed on for each number, and `mayPass(last, now)` (`src/net/quick.ts`) asks for 1 000 ms. The same function serves the page's own second, counted from its last message sent.

## R8. Quick messages

- **Decision**: the page sends `["m",k]`; the relay sends `["m",n,k]` to **every** seated page, the sender too, and keeps nothing. A page shows its own message when it comes back, so a message that was not passed on is shown to nobody. Nothing is repeated after a lost connection.
- Each page keeps the latest message per number with its arrival time (`said`) for 4 s. It is forgotten when that number is no longer in the room.
- **Whose row**: after a player leaves, a newcomer may get their number while the race's table still has the leaver's row (spec 014 R8). A message goes on a row or a ghost only when that number's player took part in the race (`players[].raced`), or the newcomer in the lobby would speak from the leaver's row.
- **When a page may send**: connected, and in the lobby view or with an online race on top (its countdown and the watching view included). On the standings the keys do nothing and nothing is shown.
- **Keys**: `Digit1` to `Digit8` and `Numpad1` to `Numpad8` by `event.code`, so the number pad works with Num Lock off too; not with `repeat`, Ctrl, Alt or Meta, nor in a field that can be typed in. No driving, menu or watching key is among them.

## R9. Messages that arrive late (review note r4973061414)

- **Problem**: a phone that froze the page gives it all the waiting messages when it wakes. The relay adds no time, so they look new.
- **Decision**: a page shows a message only when it was awake as it arrived: its last animation frame at most 1 s before, and no gap of more than 1 s between frames during the second before. Everything else is dropped. `Awake { lastFrame, since }`, `noteFrame(awake, now)` (a gap over 1 s sets `since` to now) and `isAwake(awake, now)` are pure, in `src/net/quick.ts`; the loop's `onFrame` feeds them.
- One rule covers a locked phone, a hidden tab (no frames there) and a computer that slept, and it does not matter whether the waiting messages come before or after `visibilitychange` and the first frame. It uses `Date.now()`: the other clock may stand still during sleep.
- **Cost**: a message sent while the page is hidden, or in the first second after it is shown, is not seen there. The spec only asks that old ones are not shown.
- **Not covered**: a page that stays on screen while its network stalls gets the messages late and shows them; it is not a page that came back, and the spec sets no rule for it.

## R10. Room on screen

Measured on the production build (headless Chromium, CSS px, both languages; the scoreboard's width differs by at most 1 px between them):

| Viewport | Horizon | Car's sweep (left, top, right, bottom) | Scoreboard racing | Scoreboard watching | Brake |
|---|---|---|---|---|---|
| 1280 × 720, keyboard | 126 | 498, 368, 831, 537 | 12, 594, 184, 708 | the same | none |
| 390 × 844, brake left | 148 | 53, 430, 387, 598 | 134, 604, 305, 718 | 128, 604, 299, 718 | 16, 740, 104, 828 |
| 390 × 844, brake right | 148 | the same | 134, 604, 305, 718 | 128, 604, 299, 718 | 286, 740, 374, 828 |
| 844 × 390, brake left | 68 | 345, 200, 526, 291 | 660, 264, 832, 378 | 12, 264, 184, 378 | 16, 286, 104, 374 |
| 844 × 390, brake right | 68 | the same | 12, 264, 184, 378 | 12, 264, 184, 378 | 740, 286, 828, 374 |

- **Rows**: the message is the last cell of the row, after the overtakes left, so the place, the nickname and the overtakes never move. The widest row measures 211 px without and **300 px** with a message (the spec estimated 290), so x 12 to 312: clear of the sweep (345) and inside 390. The constant `MAX_ROWS_PX` is 302.
- **The out notice (review note r4973061408)**: confirmed, and the overlap is 222 to 312 at 844 × 390. Fix: in landscape the notice starts at least 6 px right of the widest possible rows (`EDGE + MAX_ROWS_PX + SWEEP_MARGIN`, 320) and is otherwise centred: 320 to 720 at 844 × 390, unchanged at 1280 × 720 (440 to 840), narrower when the screen is. It does not read the rows' width of the moment, so it does not jump when a message comes. It ends at y 176, above the sweep. Portrait is unchanged: there it is already under the rows.
- **The messages button** (48 × 48), by a pure function of the touch area and what to keep clear of: first above the brake's place, lined up with its outer edge, when that is clear; else on the brake's bottom line, from beside the brake's place towards the middle, the first clear place on the brake's half. Results (left, top): portrait 16 or 326, 680, racing and watching; landscape with the brake on the right 780, 226, racing and watching; with the brake on the left 116, 326 racing and 190, 326 watching (the scoreboard comes to the left corner). Clear means 6 px from the brake, the scoreboard, the sweep, the widest rows box of 8, the watching label and buttons. In landscape with the brake on the left the first choice (y 226) is refused because 8 rows end at 228.
- **The open messages**, inside the safe area too: portrait, under the horizon, the full width less the margins, 2 columns of 4: 12 to 378, 156 to 378 (sweep from 430). Landscape, at the left edge under the horizon over the rows, up to 6 px before the sweep, 3 columns of 3 (the last place empty): 12 to 339, 76 to 240 at 844 × 390, above the brake (286) and the scoreboard (264). On the right side there are only 300 px, and above the sweep they would hide the road. One place for both brake sides. The columns are about 102 px wide and the longest entry needs about 98 at 14 px; a longer one on a smaller phone wraps to two lines, which fit 48 px. In portrait they cover the far road while open; there is no other room for 8 targets of 48 px.
- **Markers**: 180 × 28 px today; a marker with a message has a second line and is 46 px high (the longest message is 84 px wide at 15 px, so the width stays). `layoutMarkers` takes a height per marker and keeps its 34 px steps; its overlap test already moves a neighbour to the next free step. A marker that finds no room at 46 px is tried at 28 without its message, so a message never costs a marker. With 8 rows, 7 tall markers (6 while watching) all fit at the three sizes, for every split between ahead and behind and the brake on either side (checked with a throwaway copy of the layout); during the 4 s of the out notice in landscape some may not, as today.
- **Labels**: a second line above the nickname. A label with a message is kept inside the screen and at least 8 px below the horizon (`clampLabel`, pure).
- **Layers**: the open messages lie over the rows, labels and markers; the button joins the markers' `avoid` list, the open messages do not.

## R11. Touching the messages while driving

- **Trap**: a phone's browser makes a `click` only from the first finger. With the thumb on the joystick, a tap of the other hand gives pointer events and no `click`, so a `click` handler passes every test with a mouse and fails SC-005. One helper, `onPress(node, act)`, acts on a `pointerup` whose `pointerdown` was on the same node with the same `pointerId`, and on a `click` only when `event.detail === 0` (the keyboard, a screen reader).
- `pointerdown` on the button and on the open messages (also between two of them) does not bubble, so `createTouch`, which listens on `window`, never takes that finger for the joystick or the brake. The other fingers' events go on as they are. Both have `touch-action: none` over a race.
- `pointerup` still bubbles, so a press there unlocks the audio as everywhere.

## R12. In the lobby

- The player's line shows the message where its marks ("host · you") are, for its 4 s: at 390 px both do not fit beside 12 wide letters, and the line must not change height.
- The messages button is in the lobby on every device; the eight messages open under it in the panel, in 2 columns, and the panel scrolls as it does today.
- `online-dom.ts` and the race share one factory for the eight buttons (`createQuickChoice` in `src/ui/quick-dom.ts`).
