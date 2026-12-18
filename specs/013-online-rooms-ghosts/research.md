# Research: Online rooms, nicknames and ghosts (spec 013, part 12a)

Each entry: decision, rationale, alternatives. Cloudflare's documentation was read on 2026-12-17 (pages named per entry); nothing was deployed or uploaded from this machine.

## R1. The relay: a Durable Object inside the Worker `dawn-stint`

- **Decision**: the Worker gets a script (`worker/index.ts`) beside its static assets. `assets.run_worker_first: ["/relay/*"]` sends only the relay's path to the script; every other path is served from `dist/` as today. `GET /relay/rooms/<CODE>` with `Upgrade: websocket` is forwarded to the Durable Object `Room` named by the code (`env.ROOMS.idFromName(code)`); the object accepts the socket (`WebSocketPair`, `server.accept()`, no Hibernation API), keeps the room in memory only, and applies the pure room rules of `src/net/room.ts`. One migration `{ tag: "v1", new_sqlite_classes: ["Room"] }`: on the Free plan only SQLite-backed classes exist (DO limits page), and the room never touches its storage.
- **Rationale**: owner's decision 1 on issue #12; one deployment, one address, so the relay's origin check is "same origin as the request". No hibernation: a hibernated object loses its memory, and keeping the room in socket attachments or storage would add code (and storage) for a room that is at most minutes old; an open socket keeps the object in memory.
- **Alternatives**: a separate relay Worker (needs the owner, refused by the task); WebSocket Hibernation with `serializeAttachment` (cheaper duration when idle, more code; Later if the duration budget ever matters).

## R2. Free-plan limits and the message rate

Read on <https://developers.cloudflare.com/durable-objects/platform/pricing/> and `/limits/`:

- Requests: 100 000 a day on Free, and they include WebSocket messages; incoming WebSocket messages are billed at 20 to 1; outgoing messages are not billed; free limits reset at 00:00 UTC; beyond a free limit "further operations ... may fail with an error" (Free has no overage, so nothing is charged).
- Duration: 13 000 GB-s a day on Free; an object with a non-hibernated open socket is billed while it is in memory, at 128 MB.
- Received message size: up to 32 MiB (we refuse anything over our own limits far below that).

Sizing (one room of 8, all racing): 8 pages × 10 statuses a second = 80 incoming messages a second = 4 billed requests a second = 14 400 an hour. The day's 100 000 requests carry about **6.9 hours of full 8-player racing a day**, or about 27 hours of 2-player racing. Duration: 13 000 GB-s ÷ 0.128 GB = 101 562 s, about **28 room-hours a day** of open rooms (lobby or race). The 30-messages-a-second cap per page (FR-008) bounds a misbehaving page to 1.5 billed requests a second. A page sends statuses only while its race runs and only while visible; the lobby sends a message only on a player's action. For an early game shared by link this is well within the plan; if play ever approaches it, the owner decides (a paid plan spends money, constitution IV), and the factory does not change the rate on its own.

- **Alternatives**: a lower status rate (spec fixes 10 a second); batching statuses (the relay forwards each status at once, so batching would add latency for nothing billed less: only incoming messages count).

## R3. PR previews with a Durable Object

- **Finding**: "Version URLs are not generated for Workers that implement a Durable Object. To test Durable Objects in isolation, use Previews" (<https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/>). CI's current step (`wrangler versions upload --preview-alias pr-<n>`) would therefore stop giving a preview for the whole game once `Room` exists.
- **Decision**: CI's preview step runs `wrangler preview --name pr-<n>` (Worker Previews, Wrangler ≥ 4.135.0; we have 4.173.1). Its URL is `<preview-name>-<worker-name>.<subdomain>.workers.dev`, so `pr-<n>-dawn-stint.<subdomain>.workers.dev`, the same address as today, and the step's URL grep stays. "Cloudflare automatically provisions a new Durable Object namespace ... for each Preview", "for a class defined in the same Worker without `script_name`, each Preview automatically gets its own namespace and storage", and a binding used by the code must also be declared in the `previews` block, or the Preview has no binding (error 1101) (<https://developers.cloudflare.com/workers/previews/> and `/previews/resources/`). So `wrangler.jsonc` declares the `ROOMS` binding both at the top level (production) and under `previews.durable_objects`. 100 Previews per Worker on Free; the oldest is deleted automatically when the limit is reached, so CI needs no cleanup step.
- **Verdict**: previews can carry the Durable Object according to the documentation. Not verified: whether the first Preview applies a class that production has never deployed (the docs' examples pair the class's migration with an empty `previews` block and say the migration is enough), and the exact text of `wrangler preview`'s output. Agents never run it locally; the first CI run of this PR shows it. The step stays `continue-on-error`, so a failed Preview never fails CI; if it fails, the PR says so and it goes to the owner (no separate Worker or service without their decision).
- **Production**: `.github/workflows/deploy.yml` is unchanged: `wrangler deploy` applies the `v1` migration with the next owner-approved release.

## R4. Local relay for Web QA

- **Decision**: `pnpm preview:online` builds the game and runs `wrangler dev --port 8788 --ip 127.0.0.1`: the local Worker emulator (workerd, installed with wrangler, no login, nothing uploaded) serves `dist/` and the `Room` Durable Object on one address, as the PR preview does. `pnpm preview` stays as it is (no relay; online screens show the connection failure there). Measured on this machine: see quickstart.md.
- **Alternatives**: a Vite dev proxy to a separate relay (two processes, and Web QA plays the production build); a Node WebSocket relay script (a second implementation of the relay, never the one deployed).

## R5. A hidden or closed page: how the others step its car

- **Decision**: on `visibilitychange` to hidden (also fired when a tab is closed or reloaded), the page sends `away` with its whole `RaceState` as JSON (about 1 KB; the state is plain data, constitution III) and from then on steps its own car with the neutral command (steering 0, no brake) until it is shown again. The relay forwards it to the room and keeps the latest one per player for the room's life (memory only). Every other page holds that state and steps it with the neutral command up to its own room tick, on its copy of the same road (the same seed gives the same path), and draws the ghost from it, marked away. Since the core is deterministic, every page and the hidden page itself reach the same state at every tick. When the page is shown again it steps itself to the room's tick with the neutral command, sends `back`, and the others drop the stepped copy for its statuses. The state comes from another player, so it is not trusted: the relay and the pages refuse one whose car is beyond what the rules can reach (a place past a car at top speed since the start, a speed, offset or heading no car has), and a page takes the traffic, the weather and the day's target from the room's race, never from the message. What a page says while its connection is down is lost, so on a `welcome` to the race it is already running it says it again where the room has it otherwise: `back` once it has caught up, `ended`, or `away` with its current state while hidden; and it stops stepping every player missing from the `welcome`'s `away`.
- **Rationale**: a status lacks the crash and protection ticks, the snow slide and the tracked overtakes (review of PR #64); sending the state once on hide costs one message, and determinism does the rest.
- **Alternatives**: the relay stepping the car (game rules in the relay, refused by constitution I); sending every input command (60 a second, over the budget).

## R6. A closed tab and the room's end

- **Decision**: the relay sees a closed tab as a lost connection (seat held 360 s). The others step its away state (R5); a no-input car always misses the next sunrise's target, so its race ends within two days. The first page that steps an away car to a result sends `ended` with that player's number; the relay marks the player as no longer racing (any page may report an away player, and only a player's own page one who is not away; there is no protection against a dishonest device, design FR-089). A player whose race ended and whose connection is lost keeps the lobby hold (15 s). So Start comes back at the first sunrise the away car misses, not after 360 s. A page's own end is reported the same way with its own number.
- **Alternatives**: waiting for the 360 s hold (up to 3 minutes of waiting, review note); the hidden page computing its own end on hide (up to 21 600 ticks inside `visibilitychange`, too slow on a phone).

## R7. The room's clock

- **Decision**: no clock sync. At Start the relay sends `start` to every page with `in: 3000`; each page sets its race start at `performance.now() + 3000` on receipt, so tick 0 on two pages differs by the difference of their one-way delays (spec assumption). A page joining the race later (a reload, a reconnect, a page shown again) gets `elapsed` (ms since tick 0 by the relay's clock) and sets its start at `now − elapsed`. The page's race tick is `startTick + floor(ms × 60 / 1000)`; the loop steps the race to it each frame instead of counting frames, so nothing pauses it, and a hidden page catches up when shown.
- **Alternatives**: NTP-style offset estimation (Later in the spec).

## R8. Seat keys and a replaced page

- **Decision**: the page makes a random seat key (128 bits, `crypto.getRandomValues`) when it first joins a room and keeps it with the room's code in `history.state` (`history.replaceState`), which survives a reload in the same tab and is gone with the tab; nothing is written to storage (spec assumption, design FR-034). `hello` carries it; a key the room knows gives back that seat. When a second connection arrives with a key whose seat is connected, the relay seats the new one and closes the old one with code 4001 `replaced`; a page closed with 4001 never reconnects and shows "This room is open in another tab." with a button back to the title. So a duplicated tab (which copies the history) takes the seat once, and the two never swap it forever (spec risk).
- **Alternatives**: refusing the newcomer (a reload whose old socket the relay has not yet seen closing would be refused).

## R9. Nicknames: counting and normalisation

- **Decision**: the nickname is normalised to Unicode NFC, then trimmed; it must match `^[\p{L}\p{N}]+( [\p{L}\p{N}]+)*$` (letters of any alphabet, digits, single spaces) and have 1 to 12 code points (`[...name].length`). NFC makes "João" 4 code points however it was typed; a letter whose accent does not compose under NFC is refused (rare, Later). The page and the relay apply the same function (`src/net/nickname.ts`); the relay refuses a `hello` whose nickname fails. The word list is matched on the NFD form with combining marks removed and lower-cased, in two parts: words no common name holds ("caralho") are found anywhere, spaces left out; words that real names hold ("fag" in "Fagundes", "cock" in "Hancock", "nazi" in "Nazir", "puta" in "Deputado") are found only as whole words, where digits and spaces end a word and a run of whole words joined counts as one, so "p u t a" and "puta2" are still swapped.
- **Alternatives**: grapheme clusters with `Intl.Segmenter` (more permissive, but the relay and the tests would count differently from the character class above).

## R10. Room codes and creation

- **Decision**: the page picks the code (4 letters from `ABCDEFGHJKLMNPQRSTUVWXYZ`, `crypto.getRandomValues`) and connects with `create=1`; the object refuses with `taken` if it already has players, and the page tries another code (up to 5 times). Entered codes are upper-cased and checked against the same alphabet before connecting. A `join` to an object with no players gets `no-room`; a full room (8 seats taken, held seats included) gets `full`.

## R11. Ghost placement, blending and markers

- **Decision**: from the latest status (tick t, distance d, offset o, speed v) the ghost at the viewer's tick T is at `d + v × clamp(T − t, −30, 30) / 60` along the road and at `o` across (0.5 s at most). When a status arrives, the difference between the place drawn just before and the new prediction is kept as a correction that shrinks linearly to 0 over 200 ms. A status older than 500 ms (arrival clock) dims the ghost to opacity 0.2 and stops its extrapolation at that 0.5 s; an away ghost follows its stepped state instead. Opacity 0.5 normally. The gap is `ghost distance − viewer distance`; inside −26 m to +116 m (`TRAFFIC_DRAW_WINDOW`) the ghost is drawn, else a marker with the gap rounded to the nearest 10 m. Markers are 180 × 28 px boxes laid out by a pure function: ahead markers in rows from 8 px under the horizon line, behind markers in rows up from the bottom margin, each moved to the next free slot when it would overlap another marker, the scoreboard or the touch brake button.

## R12. Drawing the ghosts

- **Decision**: `src/render/ghosts.ts` loads the player car's model once more (`car.player`), makes 7 clones at load, each with one `MeshBasicMaterial` in its player's colour (unlit, so the night does not darken it), `transparent`, `depthWrite: false`, through the ground bend with a new fog mode `none` (so the fog does not hide it), plus a soft additive halo on the ground (the vehicles' soft-rectangle texture) in the same colour: the glow. They are parked under the ground and drawn from the first frame, so their programs exist before the race; no shadow. The nickname labels are 7 DOM elements created once and placed at the projected point 0.6 m above each ghost. The ghost's colour material is recoloured when a seat's number changes, never recreated.
- **Player colours**: 8 new swatches `player1` to `player8` in `dawn-1`, picked to be told apart and bright enough to read against the night road.

## R13. Screens

- **Decision**: a new screen `online` in the screen machine (no canvas-drawn buttons: its own DOM overlay with real `<input>` and `<button>` elements, `src/ui/online-dom.ts`), entered by a new title button `together` ("Play together" / "Jogar juntos"), by `?room=<CODE>` at load (no first screen), and by "Back to the room" on an online race's result screen (a new button id `room` replacing `raceAgain` there). The overlay shows the nickname form, the lobby or a message; the countdown is a large number in the middle of the race screen, below the horizon. The title drive keeps running behind the online screen and the title theme plays there, fading when the countdown starts.
