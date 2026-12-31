# Quickstart: Web QA of Invite a friend (slice 1)

Build and serve with the relay: `pnpm preview:online` (http://127.0.0.1:8788). Chromium launched with `--use-angle=d3d11`; at most two game pages at a time where the scenario allows. Sizes: 1280×720 by keyboard, 390×664 and 360×640 by touch (SC-005); the eleven sizes of FR-001 for the screenshots of the result, the standings, the join view and the lobby. Start each page from empty storage unless the scenario says otherwise. Read the snapshot fields of [contracts/debug-api.md](./contracts/debug-api.md).

## Q1. Invite after a race alone, clipboard path

1. `?debug=1&seed=2&target=1`, Play, `pause()`, `step(10800)` until the result (or give up), resume.
2. Press "Invite a friend". Expect: the button reads "Connecting…" briefly, then one crossfade (the race's picture fading over the title drive) to the lobby; `online.room.code` equals `online.invite.code`; `online.invite.path` is `copied` (headless Chromium has no `navigator.share`; grant `clipboard-read`/`clipboard-write`); the lobby line reads "Link copied" for 2 s from its arrival (`online.copied.msLeft`); the clipboard holds "Race me in Dawn Stint 🏁 Room {code}: http://127.0.0.1:8788/?room={code}".
3. With empty storage the lobby shows a funny nickname, and `dawn-stint.settings` holds it only after the lobby appears.

## Q2. Share sheet path

Init script: `navigator.share = (data) => { window.__shared = data; return Promise.resolve(); }`. Repeat Q1: `online.invite.path` is `sheet`, `window.__shared.text` is the message, with no `url` key.

## Q3. Refused path

Init script: `navigator.share = () => Promise.reject(new DOMException('no', 'NotAllowedError'))` and `navigator.clipboard.writeText = () => Promise.reject(new Error('denied'))`. Repeat Q1: `online.invite.path` is `refused`, the lobby opens with "Share the link" focused (`online.invite.highlightShare` true); one Enter shares again.

## Q4. Race of the day and a guest's standings

1. Race of the day, end it, press "Invite a friend": as Q1; the day's own Share still shares the day's best (spec 043).
2. Two pages in one room, race to the standings; on the guest's page press "Invite a friend": the button reads "Copied" for 2 s, `online.invite.from` is `standings`.

## Q5. The link on a new device and with a saved nickname

1. New page `?debug=1&room={code}` (empty storage): `online.view` `join`, `online.join.focused` `join`, `source` `funny`; press the draw button: another funny nickname; press Join once: the lobby; the nickname is saved then.
2. A page with `dawn-stint.settings` holding a nickname: the join view shows it (`source` `saved`); nothing joins before Join.

## Q6. A full room

Hold 8 seats with protocol-level WebSocket clients (Node 22's `WebSocket` to `ws://127.0.0.1:8788/relay/rooms/{CODE}`, each sending `["hello",…]` as `src/net/protocol.ts` encodes it, protocol 50, `create` true for the first and false after). Open the link in the browser and press Join: today's form with "This room is full", the nickname and code filled, Create room available.

## Q7. The link never dies

Init script on the inviter's page: a wrapper around `WebSocket` that, on `window.__drop()`, closes the open socket and holds new ones closed until `window.__undrop()`.

1. Inviter alone in the lobby, `__drop()`; after 20 s the friend opens the link and presses Join: `online.remade.again` is 1 on the friend's page, the alone line shows; `__undrop()`: within 3 s the inviter's page shows the same code with both players.
2. Inviter back first (undrop at 20 s, friend later): the inviter's page makes the room again (alone line), the friend joins it.
3. Both at once: one page makes it, the other gets `taken` and joins.
4. A page reloaded after its room ended rejoins with its seat key, gets `no-room` and makes the room again.
5. A typed code of a gone room in the menu's form still reads "No room has that code".

## Q8. Shown again after 5 s hidden

Override `document.visibilityState` to `hidden`, fire `visibilitychange`, wait 6 s, show it again: `online.check.renewed` true and `msToRoom` < 3000; with a live connection the lobby shows no "Cannot reach the room" line at any frame.

## Q9. Two Anas (SC-006's first part)

Two pages named "Ana" in one room: both pages show "Ana" and "Ana 2" in the lobby, on the ghosts' labels, in the race's rows and on the standings.

Screenshots at each step; the console holds 0 errors.
