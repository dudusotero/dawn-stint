# Feature Specification: The list of open rooms and quick messages

**Feature Branch**: `dudusotero/spec-13-open-rooms`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #13: online slice 13 of `docs/game-design.md` (section 12, the second part of User Story 10: scenarios 3, 4 and 16, design FR-083 and FR-090, the "Quick messages" decision). The host can open a room to everyone; a list shows the open rooms that have not started, each with its code and how many players it has, and no names. Eight preset quick messages, in the lobby, while racing and while watching: keys 1 to 8 on a keyboard and a small button on a phone, shown beside the nickname in the language of whoever reads it, at most one a second. Only the number of the message travels; there is no free chat.

## Clarifications

### Session 2026-12-18

- Q: What do the eight messages say? → A: The table in FR-005: short, friendly texts that serve the lobby, the race and watching, at most 16 characters in either language. The design fixes only that there are eight; the owner is shown the table and may change a text without changing any rule. (auto-answered by agent; decision of the Spec Analyst)
- Q: What does message 8 say, since the standings neither send nor show messages? → A: "Good luck!" / "Boa sorte!", in place of a text that asked for another race; the other seven texts are confirmed and the standings stay without messages. (decision of the owner, 2026-12-18)
- Q: When is an open room on the list, and whose is the switch? → A: While the switch is on and the room can start a race (spec 013's lobby phase): it leaves at the countdown and returns when the race is over. The switch belongs to the room, so it stays as it was through a race and a host hand-over, and only the current host can change it (FR-001, FR-002). (auto-answered by agent; decision of the Spec Analyst)
- Q: What happens when the picked room has just filled up, closed or started? → A: Full or closed: the existing message for that case, and the player stays on the list. Just started: the player enters its lobby and waits for the room's next race, as spec 013 FR-003 and design scenario 5 already have it; refusing them would contradict both (FR-004). (auto-answered by agent)
- Q: How fresh, how long and in what order is the list? → A: A change shows within 5 s on a list on screen; a room whose pages are all gone, with or without a goodbye, is off within 60 s; at most 20 rooms, the latest to come onto the list first (FR-002, FR-003). (auto-answered by agent)
- Q: Where can the host reach the switch after the first race, since spec 014 goes from the standings straight to a rematch? → A: The switch is on the standings too, for the host, so a room can be opened or closed between races (FR-001). (auto-answered by agent)
- Q: How long does a message show, where, and who sees it? → A: 4 s, replaced by a newer one from the same sender; on the sender's line in the lobby, on their scoreboard row in a race and while watching, and on their ghost's nickname label or edge marker. The sender sees their own; an eliminated sender has no ghost, so theirs shows on the row only; a player waiting in the lobby during a race has no row, so theirs shows only to the pages in the lobby (FR-006). (auto-answered by agent; decision of the Spec Analyst)
- Q: How does a player on a keyboard learn which number says what? → A: The lobby has the messages button on every device, and what it opens shows each message with its number; during a race the button shows only with touch controls on (FR-005, FR-007). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open the room to everyone (Priority: P1)

A host who wants more players turns on the room's "Open" switch and the room appears on the list of open rooms. Turned off, it leaves the list and only the code or the link leads to it, as every new room starts (design User Story 10, scenario 3).

**Why this priority**: without open rooms the list has nothing to show.

**Independent test**: on the PR preview, one page creates a room while another looks at the list; find the room by its code as the host turns the switch on and off.

**Acceptance Scenarios**:

1. **Given** a new room, **When** it is created, **Then** it is private and on no list, and its host sees the switch turned off.
2. **Given** a room in its lobby, **When** the host turns the switch on, **Then** within 5 s the room is on the list that others have on screen; **When** the host turns it off, **Then** within 5 s it is gone.
3. **Given** an open room, **When** its race starts, **Then** it leaves the list within 5 s; **When** that race is over, **Then** it is back within 5 s if the switch is still on.
4. **Given** an open room, **When** the host leaves, **Then** the room stays open and the new host has the switch; the other players see whether the room is open but cannot change it.

---

### User Story 2 - Find a room and join it (Priority: P1)

A player with no friend's code presses "Open rooms" under Play together, sees the rooms waiting to start, each with its code and number of players, and picks one to land in its lobby (design User Story 10, scenario 4).

**Why this priority**: it is the other half of the same feature: a room on a list nobody can see brings no one.

**Independent test**: with one open room on the preview, another page opens the list, reads the room's code and count, picks it and is in its lobby.

**Acceptance Scenarios**:

1. **Given** open rooms that have not started, **When** a player opens the list, **Then** each shows its code and number of players and no nickname.
2. **Given** the list, **When** the player picks a room, **Then** they are in its lobby by spec 013's rules, with their nickname, number and colour.
3. **Given** no open room, **When** a player opens the list, **Then** it says so and offers to create a room.
4. **Given** a picked room that has just filled up or closed, **When** the player picks it, **Then** they read why and are still on the list; a full room still on the list cannot be picked.

---

### User Story 3 - Quick messages (Priority: P1)

In the lobby, while racing and while watching, a player sends one of eight preset messages with a key from 1 to 8 or with a small button on a phone. The others see it next to that player's nickname, each in their own language (design User Story 10, scenario 16).

**Why this priority**: it is the only way players of a room can speak to each other, and it stands on its own without the list.

**Independent test**: two pages in a room, one in English and one in Portuguese: each sends messages in the lobby and in the race and reads the other's.

**Acceptance Scenarios**:

1. **Given** a lobby, a race or the watching view, **When** a player presses a key from 1 to 8, **Then** within 1 s the others see that message next to the sender's nickname, each in their own language, for 4 s; the sender sees it too.
2. **Given** a message just sent, **When** the player sends another within 1 s, **Then** it is ignored; **When** they send one later while the first still shows, **Then** it takes the first one's place.
3. **Given** a racing sender, **When** the message shows, **Then** it is on their scoreboard row and on their ghost's label or edge marker; **Given** an eliminated sender, **Then** it is on their row.
4. **Given** a phone in portrait or landscape, **When** the player presses the messages button and picks one, **Then** it is sent and the choice closes, while steering and braking go on working.
5. **Given** the nickname or code field, **When** the player types digits, **Then** they are typed and no message is sent.

### Edge Cases

- The list cannot be reached (no connection): it says so and tries again by itself; it never claims that there are no open rooms.
- Every page of an open room disappears without a goodbye (phones locked, network lost): the room is off the list within 60 s.
- A player whose page was hidden comes back: messages older than 4 s are not shown to them.
- A key from 1 to 8 held down sends one message, not one a second.
- The screen rotates with the messages open in a race: they are laid out again or closed, and the race goes on.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the "Open" switch; design FR-083, scenario 3): Every room MUST start private. Its host, and nobody else, MUST have a switch "Open to everyone" / "Aberta a todos", with its state on or off, in the lobby and on the standings of spec 014, at least 48 × 48 CSS px, by keyboard, mouse and touch. Every player in the lobby sees the state: "Open room" / "Sala aberta" or "Private room" / "Sala privada". The state belongs to the room: it stays as it is through races and rematches and when the host passes to another player (spec 013 FR-002), and it ends with the room.
- **FR-002** (which rooms are listed; design FR-083, scenario 4): The list MUST hold exactly the rooms whose switch is on and that have not started: in the lobby, or with their race over and nobody racing (the condition under which spec 013 and 014 allow a start). A room leaves it when its countdown starts, when the switch goes off and when the room ends, and returns when its race is over if the switch is still on. Each of these changes, and a change in a room's number of players, MUST show within 5 s on a list on screen. A room whose pages are all gone, whether they left, were closed or vanished without a goodbye, MUST be off the list within 60 s. For each room the list holds the code and the number of players (the places taken, as the lobby lists them) and nothing else: no nickname, colour or other trace of a player; nothing of it outlives the room or is stored or logged (constitution I).
- **FR-003** (the list's screen): Under Play together, beside Create room and Join, an "Open rooms" / "Salas abertas" button MUST open the list; like them it needs a valid nickname. The list shows at most 20 rooms, the latest to come onto the list first, each as one button with the code and the count ("ABCD · 3/8"); a room with 8 players shows "Full" / "Cheia" and cannot be picked. Until its first answer it says "Connecting…" / "Conectando…" (existing). With no open room it says "No open rooms right now" / "Nenhuma sala aberta agora". Without a connection it says "Cannot load the list, trying again…" / "Não foi possível carregar a lista, tentando de novo…" instead. Create room (a private room, as always) and Back are always there. The list keeps itself up to date while it is on screen and asks for nothing when it is not. Everything on it works by keyboard, mouse and touch, with buttons at least 48 CSS px high, at 1280 × 720, 390 × 844 and 844 × 390, scrolling when the rooms do not fit.
- **FR-004** (joining from the list): Picking a room MUST join it by the rules of spec 013 FR-002 and FR-003, exactly as typing its code does. When the room has meanwhile filled up or ended, the player gets the existing message ("This room is full" / "Esta sala está cheia", "No room has that code" / "Nenhuma sala tem esse código") and stays on the list, brought up to date. When its race has meanwhile started, they wait in its lobby with the existing next-race message, as any late arrival (design scenario 5). A list that changes while a player presses a room MUST never join them to another one.
- **FR-005** (the eight messages and sending one; design FR-090, scenario 16): There MUST be exactly these eight messages, and no free text:

  | Key | English | Portuguese |
  |---|---|---|
  | 1 | Hello! | Olá! |
  | 2 | Ready! | Tudo pronto! |
  | 3 | One moment! | Um momento! |
  | 4 | Let's go! | Vamos lá! |
  | 5 | Nice driving! | Mandou bem! |
  | 6 | That was close! | Foi por pouco! |
  | 7 | Thanks! | Valeu! |
  | 8 | Good luck! | Boa sorte! |

  A connected player can send one in the lobby, during a race from its countdown on, and while watching, with the keys 1 to 8 of the number row or the number pad, read by their place on the keyboard as the driving keys are. A key sends on a fresh press only, without Ctrl, Alt or Meta, and never while the player types in the nickname or code field. No key in use changes its meaning (the arrows, A, D, S, Enter, Space, Tab and Esc). A press within 1 s of the player's last message is ignored. Only the message's number travels.
- **FR-006** (showing a message; design FR-090): A message MUST appear within 1 s of the press next to the sender's nickname, in the reader's language, for 4 s, and a newer one from the same sender takes its place and starts its own 4 s. It shows: in the lobby, on the sender's line; during a race and while watching, on the sender's scoreboard row (spec 014 FR-004), which keeps its place, nickname and overtakes left, and on the sender's ghost, at its nickname label when it is drawn on the road or on its edge marker when it is not (spec 013 FR-004, FR-005), which keeps its nickname and distance. The sender sees their own in the lobby and on their own row, under the same conditions as everybody: a message that was not passed on is shown to nobody. An eliminated sender's shows on the row only. A sender waiting in the lobby during a race has no row, so theirs shows only to the pages in the lobby. The standings show none. Messages are drawn whole, in text at least 14 CSS px high, and spec 013's and 014's rules for the markers and the rows still hold with them at 1280 × 720, 390 × 844 and 844 × 390: inside the screen, below the horizon, never over one another, spec 007's scoreboard or the touch controls, and the rows never over the car's sweep (the markers may cover it when many players are out of sight, as today).
- **FR-007** (the messages button; design FR-090 "a small button on phones"; constitution VII): A messages button of at least 48 × 48 CSS px MUST open the eight messages, each shown with its number and at least 48 CSS px high; picking one sends it and closes them, and pressing the button again closes them without sending. It is in the lobby on every device, and during a race and while watching only when the touch controls are on (spec 006). Over a race it lies on the brake's half of the screen, inside the safe area, below the horizon, and never overlaps the brake button, spec 007's scoreboard, the car's sweep, the rows, the markers or spec 014's watching label and buttons, in portrait and landscape and with the brake on either side. The eight messages, while open over a race, stay below the horizon and clear of the car's sweep, the brake button, spec 007's scoreboard and the watching buttons; they may cover the rows, the labels and the markers. A touch on the button or on a message never steers or brakes, and a joystick or brake already held goes on working.
- **FR-008** (the relay, the debug view and the strings; constitution I, III): The relay MUST itself hold the rules it can be asked to break: only the room's host changes the switch; a message is passed on only for a number from 1 to 8, only from a player of the room, only within that room, at most one per second per player; everything else is dropped. It adds only the sender's number, keeps no message, and each such message is at most 100 bytes. The list is served only to pages from the game's own address (spec 013 FR-008). Nothing new is saved on the device. With `?debug=1`, the snapshot's `online` block MUST also report whether the room is open and whether the switch is offered; the list as shown (its rooms with code, count, full and rect, and its message) or null; each player's message showing now (number, text as this viewer reads it, time left) and where it is drawn (the rects on the line or row, and on the label or marker); and the messages button and the open choice with their rects, or null. Every new player-facing string MUST exist in English and Portuguese (`src/ui/text.ts`). The plan fixes the field names in a contract.

### Key Entities

- **Room** (spec 013, held by the relay for its life only) gains: open or private, private at first.
- **Open room** (an entry of the list, gone with the room): code and number of players.
- **Quick message**: a number from 1 to 8; its text is the reader's page's. On each page, the latest one per player with the time it arrived, for 4 s.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001 to FR-008; unit tests, no network): Unit tests cover: the switch (off in a new room, changed by the host only, kept through a race and a host hand-over); the list rule (on it when open in the lobby, off at the countdown and during the race, back when nobody races any more, off when the switch goes off, when the room ends and 60 s after its pages vanished; count equal to the places taken; code and count only; the latest first, 20 at most; 8 players shown as full and not pickable); what the list says before its first answer, when empty and without a connection; the exact parse of the new messages, with a number of 0, 9, 1.5 or "1", any extra field and anything over 100 bytes refused; the rate (a second message within 1 s dropped, one after 1 s passed on, two players counted apart); the key rule (number row and number pad, no repeat, no modifier, not while typing in a field); a message showing for 4 s and replaced by a newer one; the eight texts in both languages, each at most 16 characters; and, at 1280 × 720, 390 × 844 and 844 × 390, with 8 players, 12-character nicknames and the longest message on every row and marker, and the brake on either side, the rows, markers, messages button and open choice keeping FR-006's and FR-007's places.
- **SC-002** (US1 scenarios 1, 2 and 4, US2; Web QA on the PR preview; A, the first host, at 1280 × 720 with the keyboard, C at 390 × 844 with touch and its browser in Portuguese, D at 1280 × 720 with the list on screen): The preview is shared, so a room is always looked for by its code and other rooms on the list are ignored. A creates a room: 10 s later D's list does not hold its code. A turns the switch on: within 5 s D's list holds the code with 1 player, and nothing on D's list is A's nickname. C opens the list, picks the room and is in its lobby as number 2; within 5 s D reads 2 players. C reads "Sala aberta" and has no switch. A leaves: C has the switch, still on, and D still lists the room with 1 player within 5 s. C turns it off: within 5 s it is off D's list. C turns it on again and closes its page: within 60 s it is off D's list. The empty list's text is read when the preview has no other open room; otherwise SC-001's unit test of what the list says covers it.
- **SC-003** (US1 scenario 3, US3 scenario 3; Web QA, about 6 minutes in real time, A, B at 1280 × 720 with the keyboard, C as above, and D on the list): With the host A's `?debug=1&target=12`, A, B and C in an open room start a race: within 5 s of the press the room is off D's list. A and B overtake until the target is met and C holds the brake, so C is eliminated at the first sunrise (spec 014 SC-003). While C watches, C sends 7: A and B show "Thanks!" on C's row within 1 s and on no ghost or marker, and C's own row shows "Valeu!". On day 2 B holds the brake and A drives on, so the race ends at the second sunrise with A as the winner: within 5 s the room is back on D's list with 3 players. On the standings A has the switch; turned off, the room is off D's list within 5 s.
- **SC-004** (US3 scenarios 1 to 3 and 5; Web QA, during SC-003's room): In the lobby A presses 1 and C reads "Olá!" on A's line within 1 s, for 4 s (± 0.5 s), and A reads "Hello!" on its own. In the race, A presses 5 and, within 1 s of it, 6: B and C show only message 5. A presses 6 more than 1 s after that while 5 still shows: it takes its place. Each shows on A's row and, on the same page, on A's nickname label while A's ghost is drawn or on A's marker while it is not; Web QA checks both cases. A player typing "Ana 12" as a nickname and a page with the code field focused send nothing.
- **SC-005** (US3 scenario 4, FR-007; Web QA, C in the race and while watching, at 390 × 844 and turned to 844 × 390): The messages button and, opened, the eight messages are at least 48 CSS px high, and their rects keep the places FR-007 sets against the snapshot's horizon line, car's sweep, brake button, scoreboard, rows, markers and watching buttons. With one finger holding the joystick turned and another opening and picking a message, the steering command never changes and the brake stays off; the message shows on the other pages and the choice closes. A's page during the race has no messages button.
- **SC-006** (FR-006, FR-008; Web QA during SC-002 to SC-005): Every sending of the new messages is at most 100 bytes; status messages still come 8 to 12 a second; the console shows no errors; the device's storage holds only the existing keys; showing messages compiles no program and adds no geometry or texture. Every new string has an English and a Portuguese text (unit test of the text table).

## Assumptions

- Decided by the owner and kept as written (`docs/game-design.md`, issue #13): rooms start private and the host opens them; the list shows only rooms that have not started, with code and number of players and no nicknames; eight preset messages in the lobby, while watching and during the race, with the keys 1 to 8 and a small button on phones, next to the nickname on the scoreboard and on the ghost's marker, in the reader's language, at most one per second, only the number travelling, no free-text chat.
- The eight texts were confirmed by the owner on 2026-12-18 (message 8 changed, see Clarifications). Measured in the game's typeface, the longest ("That was close!") is 78 px wide at the rows' 14 px, which makes the widest row about 290 px, inside 390 px and left of the car's sweep in landscape; on a marker (180 px wide, 15 px text) it does not fit beside a nickname of 12 wide letters with its distance, so a marker showing a message may grow, within spec 013's rules for markers.
- This spec's own numbers: 5 s for a change on the list, 60 s for a room whose pages vanished, 20 rooms, 4 s for a message, 1 s from press to the others' screens, 16 characters per text, 48 CSS px targets and 14 CSS px text (as specs 013 and 014). An 8-player room is full (spec 013).
- A player still racing has no way to leave the room today other than closing the page (Menu and Esc come with the watching view and the standings, spec 014), and this spec adds none, so SC-003 ends its race at the second sunrise.
- The count includes a player whose connection was lost and whose place is still held (15 s in the lobby, spec 013), since that place cannot be taken.
- A page and the relay each count the second on their own clock, so two messages sent barely more than 1 s apart may reach the relay closer together and the second be dropped; it is then shown to nobody, the sender included.
- The constitution already allows both parts (principle I and Technical Constraints: the relay forwards quick-message numbers within a room and lists the rooms open to everyone, with no game rules, storing nothing), so it needs no change.
- Verification: unit tests for the rules and layouts (SC-001); Web QA plays SC-002 to SC-006 once each on the PR's preview (label `ui`), in real time, since `step()` is refused online.

### Risks for the plan

- **A list across rooms**: today each room is a relay object of its own that knows no other (`worker/room-object.ts`), in memory only. The list needs one place that all rooms tell, kept in memory too, which must drop a room that stops telling it and recover by itself after it restarts. If that takes a new Durable Object class, it needs its own migration, which previews and the owner-approved release must both carry; nobody deploys it from a machine.
- **Pages that vanish**: pages send nothing while in the lobby today, so a connection lost without a close may go unnoticed for long. FR-002's 60 s needs some sign of life that also survives a browser slowing a hidden tab, or an open room whose host switched tabs would drop off the list.
- **Free-plan limits**: lists on screen and rooms telling the list add requests to the ones spec 013 counted against the plan's daily limit; the plan counts them. Nothing here spends money (constitution IV).
- **Risk level**: online rooms and the relay are `high` risk (PROJECTS.md).

## Later

- Muting or reporting a player; removing a player from a room.
- Custom messages, more than eight, or a sound when one arrives; messages on the standings.
- Names for rooms; filters, sorting or pages in the list; more than 20 rooms.
- Watching an open room from the list without joining; matchmaking.
- A reminder of the messages' numbers during a race on a keyboard.
