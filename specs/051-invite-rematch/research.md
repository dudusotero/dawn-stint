# Research: Invite a friend in one tap, and anyone's rematch

Decisions taken for the plan, from a study of `main` at 215db89 (`src/net/session.ts`, `src/net/room.ts`, `worker/room-object.ts`, `src/main.ts`, `src/ui/menu-layout.ts`, `src/ui/online-layout.ts`, `src/ui/online-dom.ts`, `src/ui/screens.ts`) and the Code Reviewer's notes on PR #226.

## R1. Two slices, and what moves between them

- **Decision**: Slice 1 (this build) is the invite, the join and the names: FR-001's invite button on the three screens with their layouts, FR-002, FR-003, FR-004, FR-006, FR-007, the slice-1 parts of FR-008 (strings, snapshot, docs), and the protocol from 49 to 50. Slice 2 is anyone's rematch (FR-005) with its count line, and "Best of three" (FR-008's achievement), and the protocol from 50 to 51 when it is released apart from slice 1 (R12). **Moved to slice 2**: FR-001's standings line "{name} joined the room" / "{n} players joined the room", which takes the place of "Waiting for the host": that line goes only once Rematch shows to everybody (FR-005), so slice 1 keeps today's "Waiting for the host" and "Waiting for players · room {code}" on the standings.
- **Rationale**: the joined line and the removal of "Waiting for the host" stand or fall with anyone's Rematch; shipping the line without the rematch would show "Duda joined the room" over a guest's page that still cannot start the race.
- **Alternatives**: building the joined line in slice 1 beside "Waiting for the host" (two lines in one place, which FR-001 forbids).

## R2. The share goes inside the press (reviewer notes 1 and PR #226 inline note on FR-003)

- **Decision**: the page picks the room code at the press (`randomCode()`, as Create room does), builds the message "Race me in Dawn Stint 🏁 Room {code}: {link}" there and calls `navigator.share({ text })` synchronously inside the press's gesture (`feed` in `main.ts`, as `shareDaily` does), before the room answers; the room is then created under that code. One function `shareInvite(text, from)` in `main.ts` serves the result, the daily result, the standings and the lobby. Its outcome (`InviteShare.path`, pure helper `inviteOutcome` in `src/ui/invite.ts`):
  - `sheet`: the share sheet took it.
  - `cancelled`: the sheet rejected with `AbortError`; nothing else happens (no copy, no line, no highlight).
  - any other rejection (`NotAllowedError` after a slow page, `TypeError`, …) or no `navigator.share`: the text goes to `navigator.clipboard.writeText`; success is `copied` ("Copied" on a standings button for 2 s; "Link copied" in the lobby for 2 s, counted from the lobby's arrival after an invite from a result); failure is `refused` when the sheet had rejected with `NotAllowedError`, else `failed`. Both show "Not shared" for 2 s on a standings button, and both make the lobby open (or stay) with "Share the link" highlighted and focused; in the lobby itself a failed Share shows "Not shared" / "Não enviado" in the line's place for 2 s (the reviewer's inline note on FR-002).
  - When the room code changes after the press (the relay answered `taken`, R5), the shared link is stale: the lobby opens with "Share the link" highlighted.
- **Rationale**: the code is known at the press, so nothing waits for the relay; an iPhone refuses `navigator.share` once the gesture is over, which would otherwise make the highlighted Share the common iPhone path. This satisfies FR-003's "if the room answers while the browser still allows the share sheet, the message goes at once" in its strongest form (it always goes in the press), and FR-002 and FR-003 then agree: the refused path is the clipboard, then the highlighted lobby Share. SC-005's refused path is checked with `navigator.share` stubbed to reject with `NotAllowedError` and the clipboard denied (quickstart.md).
- **Alternatives**: share after the welcome (refused on iOS, the reviewer's note); highlight Share at once on `NotAllowedError` without trying the clipboard (FR-002 asks for the clipboard first).

## R3. The crossfade covers the 3D picture (reviewer note 2)

- **Decision**: on the welcome of an invite room made from a race alone's result, `main.ts` copies the stage's picture (the race's last still image) into the handover canvas (`stage.copyTo`, as Play's handover does), opens the title drive under it (`openTitle`, `setFrame('title')`, the chosen car driving) and the lobby, and fades the canvas out over 300 ms while the lobby's panel fades in over the same 300 ms (`.online.fade-in`, the result's own 300 ms fade) and the result panel fades out over those 300 ms before it is hidden (class `fade-out` on the result's elements). The canvas copy holds only the 3D picture, so the two DOM fades and the canvas fade together make the one crossfade. With `prefers-reduced-motion` (the handover's own switch) the change is at once.
- **Rationale**: the result stands over a still race image and the lobby over the title drive on another road; only a picture fade avoids a cut. The handover canvas and its copy already exist (spec 003's handover).
- **Alternatives**: keep the race's road under the lobby (the lobby would need a new drive and camera; more code for the same look).

## R4. Guards (PR #226 inline note on FR-003)

- **Decision**: Invite is never a screen's first button, so it never takes the first highlight: `result` is `raceAgain, invite, menu`; the daily result `raceAgain, invite, share, menu`; the standings `rematch?, menu, invite, open?`. The lobby reached by an invite ignores presses that start within `LOBBY_GUARD_MS` (700 ms) of its arrival (Share or Start may sit under the finger after the crossfade), with `online-dom.ts`'s existing `guardPresses`; the join view ignores a Join press within the same 700 ms of its opening. Every race's result, the race alone's and the race of the day's too, ignores presses (keys and pointers) that start within `RESULT_GUARD_MS` (700 ms, the online result's guard of spec 014, renamed) of its opening, since Invite opens a share sheet and makes a room (the review of PR #230 and the owner's point of 2026-12-31 on issue #212; it replaces spec 043's 400 ms tap guard on the race of the day's result).
- **Rationale**: PRs #73 and #149's double-tap lessons.

## R5. A room's link never dies: the session's tries (FR-003, FR-004; reviewer inline note 1 on FR-004)

- **Decision**: a pure function `nextTry(attempt, error)` in `src/net/rejoin.ts` decides what the session does after a refusal; the session keeps the attempt (`create`, `remake`, `fresh`):
  - `no-room` to a hello without `create`, with `remake` on (the page held a seat in that room, or opened it by link and pressed Join, or reloaded with a seat key): **make the room again**: a hello with `create` under the same code and the same seat key (`again` count + 1).
  - `no-room` to a hello with `create`: spec 047 R11's refusal of another protocol version: **stop** (today's "No room has that code" path; a reload brings the new version).
  - `taken` to a create made again (`fresh` off): **join** it (`create` off, `remake` on).
  - `taken` to a fresh create (Create room, the invite): a new random code, at most 5 times (today's `createTries`), using the nickname the session was given (not `settings.nickname`, which an invite with a funny nickname not saved yet lacks).
  - `full`: stop (the form with "This room is full").
  - `no-room` without `remake` (a code typed in the form, or picked from the list): stop ("No room has that code").
  - A socket that closes before the first welcome is retried with the same hello (`create` kept), so Create room and the invite keep trying until the room answers; a page that was seated once keeps `remake` on for the rest of its time in that room.
- **Rationale**: the relay already starts a fresh room under a code whose last seat left (`onHello`); `join` matches a known seat key first, so a retried create whose first try did land gets its seat back. No relay change is needed for this rule.
- **Alternatives**: a relay-side "make again" flag (protocol change for nothing).

## R6. A page shown again is back in its room (FR-003)

- **Decision**: the simpler of the two ways the spec allows: when the page becomes visible after 5 000 ms or more hidden, with no own race running (in the lobby or on the standings), the session **renews** its connection quietly: it opens a new socket with the seat key (the old socket is left to the relay, which replaces it on the new hello with `CLOSE_REPLACED`, a close the page ignores since that socket is no longer its own; the old one is closed after the welcome). While renewing, `connection()` keeps reporting `open` and the room stays as last received, so nothing on screen flickers when the old connection was fine; a `no-room` makes the room again (R5), so the page is in a room within one round trip (well under 3 s on a live relay). If the new socket fails, today's retries run and the lobby shows "Cannot reach the room, trying again…". The snapshot's `online.check` records the hidden time, whether the old socket looked open, and the ms until the welcome.
- **Rationale**: a sign-and-timeout check needs a relay answer to a page's `["p"]` (the page already answers the relay's `["p"]` with one, so a reply would ping-pong), a protocol change; a renewal reuses spec 013's seat key and costs one welcome.
- **Alternatives**: ping with a timeout (protocol change and a 3 s wait on a dead socket).

## R7. Shown names (FR-007; reviewer inline notes on FR-007)

- **Decision**: `src/net/names.ts` (pure, used by the relay) gives `shownName(typed, present)`: `present` are the shown names of the other present seats; names compare folded (`foldNickname`: NFD without marks, lower case); the typed nickname when free, else "{cut} {k}" with the smallest k ≥ 2 free, `cut` the typed nickname cut by code points so the whole is at most 12, a trailing space removed ("Pé de Chumbo" → "Pé de Chum 2"). `Seat.name` is decided in `join` for a new seat and never changes while the seat lasts (a returning seat's hello still updates `nickname` but not `name`, the reviewer's note 4). The room's player view and the race table's entries carry `name` beside `nick` (`RoomPlayer.name`, `Entry.name`), parsed with exact keys, so the protocol rises to 50 (R12). Every page shows `name`, the player's own included; `shownNickname` swaps it for "Driver {n}" when the **typed** nickname is offensive, and also when the shown name is (a cut can make a listed word: "Super Cocky" twice gives "Super Cock 2", the reviewer's note 1), for the others only. A typed "Ana 2" with "Ana 2" present is "Ana 2 2" (the reviewer's note 2: the spec's Later entry is decided by the rule; the spec's wording is corrected).
- **Rationale**: only the relay knows join order and who was present at each join; the page cannot rebuild it.

## R8. The funny nicknames (FR-006)

- **Decision**: `src/net/funny.ts` (pure) holds the two lists exactly as the spec writes them and `drawFunny(language, shown, random)`, which picks uniformly among the list's names other than `shown`, `random` being a function the caller passes (`Math.random` in `main.ts`, outside `src/core/`). Tests check every name against `isValidNickname` and `isOffensive`.

## R9. The join view (FR-004)

- **Decision**: a fifth view `join` in `online-dom.ts`: the heading "Room {code}", the nickname field (filled, editable), a 48 × 48 draw button with a die icon (inline SVG, `aria-label` "Draw another nickname"), today's hint under the field when invalid, a large Join (`online-start` style, ≥ 48 px, focused at opening with `preventScroll`, the field not), and Back. Enter in the field presses Join (a form submit). `main.ts` opens it when the page loads with `?room=CODE` and holds no seat key for that code (`savedRoom()` differs or is absent); a reload with a seat key connects at once with `remake` on (FR-004's last sentence). The nickname is saved on the room's welcome only (`SessionHooks.seated`); `full` falls back to today's form with "This room is full", the nickname and code filled; a racing room puts the player in its lobby as today. Source in the snapshot: `saved`, `funny` or `typed` (any edit or a draw by typing).
- **Rationale**: the same DOM overlay and press guards as the other views; no new screen in the screen machine.

## R10. The layouts (FR-001; reviewer inline note on FR-001)

- **Decision**:
  - **Result, the usual rows** (portrait sizes and 1280 × 720): three rows under the panel: Race again; Invite a friend; Menu (race alone) or Share | Menu (race of the day). The panel keeps spec 050's reason and tip above them.
  - **Result, `low`** (844 × 390, 800 × 280, 740 × 280, 640 × 280, 667 × 331): one row of all the buttons (Race again, Invite a friend, Menu; or Race again, Invite a friend, Share, Menu), as wide as the panel where the labels fit at 16 px there, else as wide as the safe area allows (a row wider than the panel, which the spec lists): four labels at 16 px need about 590 px, inside 616 px at 640 × 280.
  - **Standings, `below` and `two-line`**: Invite a friend in a row of its own above the bottom row (Rematch or the waiting line | Menu, or the three thirds with the host's switch on a landscape screen), as wide as the panel; the switch's stacked row (portrait host) goes above it; the panel gives up that row's height.
  - **Standings, `beside`** (the low landscape windows): the column holds, bottom up, Menu, Rematch (or the waiting line), Invite a friend, the host's switch: 4 × 48 + 3 × 12 = 228 px inside 256 px at 280 px high. The invite's label wraps on two lines there ("Invite a / friend", "Chamar um / amigo"), so the column's font stays today's (11 px at 640 × 280, 14 px at 667 × 331): the longest line is 9 characters, under the switch label's 8.8 ems.
  - The join view and the lobby lines are the online overlay's CSS flow layout (a scrolling panel, as today, with no computed layout to test in Vitest, where no DOM lays anything out); SC-004's part for them is measured on the build by Web QA at the eleven sizes in both languages (quickstart.md Q5 and Q1: the snapshot's `joinRect`, `drawRect`, `backRect` and the lobby line's `rect`), and the unit tests cover the join view's model (focus, source, validity) and the computed result and standings layouts. This is the analysis's one accepted deviation from SC-004's "unit tests" wording.
- **Rationale**: no new layout form; every arrangement is one the spec lists.

## R11. Strings

- **Decision**: new keys in `src/ui/text.ts`, both languages: `invite` ("Invite a friend" / "Chamar um amigo"), `inviteMessage` ("Race me in Dawn Stint 🏁 Room {code}: {link}" / "Corre comigo no Dawn Stint 🏁 Sala {code}: {link}"), `drawNickname` ("Draw another nickname" / "Sortear outro apelido"), `aloneAgain` ("Nobody else is here yet: keep this page open or share the link" / "Ainda não tem mais ninguém aqui: deixe esta página aberta ou mande o link"), `inviteLines` (the beside form's two lines). "Copied", "Not shared", "Join", "Room {code}", "Connecting…", "Cannot reach the room, trying again…" and "Link copied" exist. Slice 2 adds "Rematch"'s count, the joined lines and the achievement.

## R12. The protocol version per release (reviewer note 5)

- **Decision**: slice 1 changes the room view and the table (`name`), so it raises `PROTOCOL_VERSION` from 49 to 50; slice 2 changes messages again (the rematch request and its count in the room view), so it raises it to 51 unless both slices go out in the same release, in which case slice 2 keeps 50. The spec's FR-005 sentence is corrected to say so (a wording fix: the requirement that an older page is refused is unchanged).

## R13. A full room in Web QA (reviewer note 7)

- **Decision**: SC-005's full room uses one browser page plus 8 protocol-level WebSocket clients (Node's `WebSocket`, sending spec 013's `hello` with protocol 50) for the seats; quickstart.md gives the script's outline.

## R14. Settled elsewhere

- Note 3 (superseded requirements): plan.md's "Superseded requirements" names spec 013 FR-001 and FR-002, spec 014 User Story 4 scenario 2 (slice 2), and `docs/game-design.md` User Story 10 scenario 1 and its paragraph, FR-083 and FR-084 (slice 1), FR-088 and FR-037 (slice 2).
- Note 4 (the lobby with the count line, a guest's Rematch): slice 2's layout task (T040).
- Note 6 ("at most 12"; the offensive check on the typed name): the spec's wording is corrected; R7.
- PR #226 inline note on FR-005 (a frozen phone whose socket looks open): Later, with today's host Start having the same gap (slice 2).
- PR #226 inline note on User Story 1 scenario 2: the room made from the race of the day's result races an ordinary room race, never the day's (spec 043 FR-002; `setUpOnlineRace` already sets `daily = null`).
- PR #226 inline note on FR-005 item 3: `waitRematch` ("Waiting for the host") stays for slice 1 and, after slice 2, only for the alone case.
