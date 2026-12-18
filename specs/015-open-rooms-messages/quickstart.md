# Quickstart: verifying the list of open rooms and quick messages (spec 015)

Where to play, the local relay (`pnpm preview:online`, http://127.0.0.1:8788) and how to hide a page are in `specs/013-online-rooms-ghosts/quickstart.md`. Field names: [contracts/debug-api.md](./contracts/debug-api.md). Pages are separate browser contexts; a race runs in real time (a day is 180 s). A, B and D: 1280 × 720, keyboard. C: 390 × 844, touch, `pt-BR`. The preview is shared: look for a room by its code and ignore the others.

## Unit tests

```sh
pnpm test   # slice 1: tests/net/{open-rooms,room,protocol,list-session}.test.ts, tests/ui/{online-layout,menu-layout,screens,text}.test.ts
            # slice 2: tests/net/{quick,protocol,session,markers}.test.ts, tests/ui/{online-layout,format,text}.test.ts
```

## Slice 1 (open rooms)

1. **SC-002** (about 3 minutes). A creates a room; D opens the list. 10 s later D's `online.list.rooms` does not hold the code. A turns the switch on: within 5 s D has it with `players` 1, and no nickname anywhere on D's list. C opens the list, picks the room and is number 2 in its lobby; within 5 s D reads 2. C reads "Sala aberta" and its `online.switch` is null. A leaves: within 5 s D reads 1, and C's `online.switch` is `{ on: true }`. C turns it off: gone within 5 s. C turns it on and closes its page: gone within 60 s.
2. **SC-003, the list's part** (about 6 minutes). Host A with `?debug=1&target=12`, A, B and C in an open room, D on the list: off the list within 5 s of Start. A and B meet the target and C holds the brake, then on day 2 B holds it. At the second sunrise the standings show and within 5 s D has the room back with `players` 3. `menu.buttons` on A holds `rematch`, `menu` and `open`; `open` pressed takes the room off D's list within 5 s.
3. **The list says what it knows**: D goes offline (`context.setOffline(true)`): "Cannot load the list, trying again…" and no rooms; online again, the rooms are back within 5 s. The empty text is read only when the preview has no open room (SC-001 covers it).
4. **A pick that comes too late**: fill a room with 8 pages: its button on D reads "ABCD · Full" and does nothing. A code that has just gone (close the room's only page and pick within the 15 s its seat is held, then again after) gives the lobby, or "No room has that code" on the list.
5. **Vanished pages, by hand** (once, not in CI): open the room on a phone, see it on D, put the phone in flight mode and lock it: off D's list within 60 s.

## Slice 2 (quick messages)

6. **SC-004, lobby** (in a private room: in an open one `online.messages.sent` also counts the answers to the relay's beat, one every 15 s): A presses 1: within 1 s `online.said` on C has number 1, "Olá!", with a `line`, for 4 s (± 0.5 s); A's own has "Hello!". Typing "Ana 12" as a nickname, and digits with the code field focused, send nothing (`online.messages.sent`). A held key sends one.
7. **SC-004, race**: A presses 5 and within 1 s of it 6: B and C show only 5. More than 1 s later A presses 6 while 5 shows: it replaces it. On each page the rects are the row and `label` while A's ghost is drawn, and the row and `marker` while it is not (A brakes until it is out of the drawn stretch).
8. **SC-003, the message's part**: with step 2's race, C out and watching sends 7: A and B show "Thanks!" on C's row and on no label or marker; C's own row shows "Valeu!".
9. **SC-005**: C in the race and while watching, at 390 × 844 and 844 × 390, the brake on either side: `quickButton` and `quickChoice` keep clear of `touch.horizonY`, `view.carSweep`, `touch.brake`, `scoreboard.rect` and `watching`; the button also of `rows` and `ghosts[].marker.rect`. With one finger holding the joystick turned (CDP `Input.dispatchTouchEvent`, two touch points) the other opens and picks a message: `race.input.steer` never changes, `brake` stays false, the message shows on A and the choice closes. A's `quickButton` is null in the race.
10. **The notice**: at 844 × 390, as C goes out A sends 6: `notice.rect` and `said[].line` do not overlap.
11. **SC-006**: `messages.statusRate` 8 to 12, the console clean, the storage keys unchanged, `renderer.programs`, `geometries` and `textures` not growing as messages show.
