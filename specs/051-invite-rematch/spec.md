# Feature Specification: Invite a friend in one tap, and anyone's rematch

**Feature Branch**: `051-invite-rematch`

**Created**: 2026-12-31

**Status**: Draft

**Input**: GitHub issue #212, "Invite a friend in one tap, from the result and the standings" (depends on #208, spec 047, built on `main`). Its "What the owner approved (2026-12-30)", "The funny nicknames", "Details to keep" and "Acceptance" sections are the owner's decisions this spec carries: (1) "Invite a friend" / "Chamar um amigo" on every result and on the standings; (2) a message ready to send, through the share sheet or copied with "Copied"; (3) the link opens on one button; (4) anyone can ask for the rematch, with a count of 15 s that everybody sees (added by the owner's assistant, see Assumptions); (5) a repeated nickname gets a number for everyone, "Ana 2"; (6) one achievement, "Best of three" / "Melhor de três". Facts about today's game come from a study of `main` at `722834a` played over the local relay (`pnpm preview:online`) at the eleven sizes. Written on Spec Kit 1.5.1, the current version.

## Clarifications

### Session 2026-12-31

- Q: Does a device with a saved nickname still join at once when it opens a room's link? → A: No: the link always opens on the one-button join view with the saved nickname filled in, so one press of Join joins (owner's point 3); only a page reloaded while it holds a seat in that room (spec 013's seat key) rejoins at once, as today (FR-004). (auto-answered by agent)
- Q: When is a nickname typed or edited in the join view saved? → A: Only when the room seats the player after Join (its welcome), drawn or typed alike; a Join the room refuses (full, gone) saves nothing; the menu's own room form keeps saving as today (FR-004, FR-006). (auto-answered by agent)
- Q: Where can a guest's rematch request begin, and what does a player in the lobby see? → A: A request begins only on the standings of a room whose race has ended (the room's first race stays the host's Start); while a count runs, every page of the room shows it, in the lobby too, and a guest in the lobby (a friend just invited) also gets "Rematch", which marks them ready (FR-005). (auto-answered by agent)
- Q: Whose name does "{name} wants a rematch" show once the player who asked leaves? → A: The earliest ready player still in the room; with no ready player left the count disappears (FR-005). (auto-answered by agent)
- Q: Does a ready player who loses the connection keep their mark? → A: No: a mark belongs to a connected seat, so a lost connection, Menu or Leave takes it away, and a seat that is not connected neither holds the start nor races (FR-005). (auto-answered by agent)
- Q: Which race settings does a rematch started by the count use? → A: Those sent by the page whose press began the count, as the host's Start sends its own (so `?seed` on that page fixes the seed in tests) (FR-005). (auto-answered by agent)
- Q: When are two nicknames "the same" for "Ana 2"? → A: When they are equal once folded as the offensive check folds them (lower case, accents removed: "ANA" and "Aná" are the same as "Ana"); the newcomer keeps their own spelling with the number (FR-007). (auto-answered by agent)
- Q: What does the invite say while the room is being made, and if it cannot be made? → A: The menu form's words: "Connecting…" / "Conectando…" on the button, then "Cannot reach the room, trying again…" / "Sem conexão com a sala, tentando de novo…" on the result while the page keeps trying to create that room; Race again, Share or Menu stops it (FR-003). (auto-answered by agent)
- Q: Does this spec add funny nicknames beyond the owner's 24? → A: No; the issue allows more of the same kind, and none is needed (FR-006). (auto-answered by agent)
- Q: What does the lobby's share button say after copying? → A: Its present line, "Link copied" / "Link copiado"; only the text it sends changes (FR-002). (auto-answered by agent)
- Q: Does the host's Start in the lobby also start the race at once while a count runs? → A: Yes: the host's Rematch on the standings and Start in the lobby both start it at once and end the count (FR-005). (auto-answered by agent)
- Q: How does the count line name a player whose typed nickname is on the offensive list? → A: As every other place names them on that page: "Driver {n}" / "Piloto {n}" for the others, the nickname for the player themself (FR-005, FR-007). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Invite a friend right after a race (Priority: P1)

Bia finishes a race alone and the result shows "Invite a friend". One press: the result crossfades into the lobby of a new private room, her car still driving behind it, and her phone's share sheet opens with "Race me in Dawn Stint 🏁 Room NUSM: https://…?room=NUSM". On a computer with no share sheet the same text goes to the clipboard and the button reads "Copied". In a room, every player, guest or host, has the same button on the standings and sends that room's message.

**Why this priority**: the end of a race is the moment to invite, and today no result offers it (the owner's friend's first point).

**Independent Test**: end a race alone on the production build, press "Invite a friend" and read the snapshot's room code, share path and text; repeat after the race of the day and from a guest's standings.

**Acceptance Scenarios**:

1. **Given** a race alone has ended and the result shows, **When** the player presses "Invite a friend" / "Chamar um amigo", **Then** one crossfade leads to the lobby of a new private room with the player as host, and the message "Race me in Dawn Stint 🏁 Room {code}: {link}" / "Corre comigo no Dawn Stint 🏁 Sala {code}: {link}" goes to the share sheet, or to the clipboard with the button reading "Copied" / "Copiado" for 2 s.
2. **Given** the race of the day's result, **When** the player presses "Invite a friend", **Then** the same happens, and its own Share still shares the day's best as spec 043 does.
3. **Given** a device with no saved nickname, **When** the player invites after a race alone, **Then** the room is made with a funny nickname from the page's language list, saved on the device only then.
4. **Given** the room takes too long and the browser refuses to open the share sheet, **When** the lobby shows, **Then** its "Share the link" button is highlighted, so one more press sends the same message.
5. **Given** the relay cannot be reached, **When** the player presses "Invite a friend", **Then** the result stays with "Cannot reach the room, trying again…" / "Sem conexão com a sala, tentando de novo…" while the page keeps trying, and Race again, Share or Menu still work.
6. **Given** the standings of an online race, **When** a guest presses "Invite a friend", **Then** that room's message is sent; the host's page does the same.

---

### User Story 2 - Open the link and join with one press (Priority: P2)

Caio taps Bia's link on a phone that has never played. The game opens on "Room NUSM", a nickname already filled in ("Fura Fila"), a small button that draws another and a large "Join". He taps Join and is in the lobby. On a device with a saved nickname the same view shows that nickname.

**Why this priority**: today the link opens on a form with an empty nickname and three greyed-out buttons, where friends give up.

**Independent Test**: open `?room=CODE` with empty storage and with a saved nickname, press Join once, and read the snapshot's view, nickname and its source.

**Acceptance Scenarios**:

1. **Given** empty storage, **When** a room's link opens, **Then** only "Room {code}" / "Sala {code}", the nickname field holding a funny nickname, the draw button, "Join" / "Entrar" and Back show; one press of Join (or Enter) reaches the lobby, and the nickname is saved only then.
2. **Given** a saved nickname, **When** the link opens, **Then** the same view shows with that nickname, and nothing joins before the press.
3. **Given** the join view, **When** the player presses the draw button, **Then** another funny nickname replaces the shown one; **When** they edit the field into an invalid nickname, **Then** Join is disabled and today's hint shows.
4. **Given** a full room or a room that is gone, **When** Join is pressed, **Then** today's form shows with "This room is full" / "Esta sala está cheia" or "No room has that code" / "Nenhuma sala tem esse código", the nickname and code filled and Create room available; a room already racing puts the player in its lobby with today's "A race is under way: you join the room’s next race".

---

### User Story 3 - Anyone can ask for the rematch (Priority: P3)

After a race of three, Caio presses "Rematch". Every page shows "Caio wants a rematch: 15" counting down, with Caio's mark beside it. Bia presses too and her mark enters. Ana, the host, has put her phone away; at 0 the race starts on all three pages, Ana's car included, and it goes out by the idle rule since nobody drives it. Another time Ana presses Rematch during the count and the race starts at once.

**Why this priority**: today only the host can start the rematch, so a host who wandered off holds the room.

**Independent Test**: with three pages over the local relay, a guest presses Rematch; read each page's count and marks, then let the count end with the host's page hidden, and read that every connected page races.

**Acceptance Scenarios**:

1. **Given** the standings with 2 or more connected players, **When** any player looks, **Then** "Rematch" / "Revanche" shows to each of them.
2. **Given** no count under way, **When** a guest presses Rematch, **Then** every page of the room shows "{name} wants a rematch: 15" / "{name} quer revanche: 15" and that guest's mark, and the number falls by one each second.
3. **Given** a count under way, **When** every connected player has pressed Rematch, **Then** the race starts on every page without another press; **When** the host presses Rematch, **Then** it starts at once.
4. **Given** a count under way with the host away (connected, page hidden or untouched), **When** the count reaches 0, **Then** the race starts and every connected player races; an untouched car goes out by spec 047's idle rule.
5. **Given** a count under way, **When** the player who asked presses Menu, **Then** their mark goes; with another mark left the count goes on under that player's name, with none left (or fewer than 2 players connected) the count disappears from every page.

---

### User Story 4 - Two players with the same nickname (Priority: P4)

Two friends both call themselves Ana. The second to join is "Ana 2" for everyone, herself included: in the lobby, on the ghosts, in the race's rows and in the standings.

**Why this priority**: today the two are told apart only by colour.

**Independent Test**: two pages with the nickname "Ana" join a room; read the players' shown names on both pages in the lobby, the race and the standings.

**Acceptance Scenarios**:

1. **Given** "Ana" in a room, **When** another "Ana" joins, **Then** both pages show "Ana" and "Ana 2" everywhere a name shows.
2. **Given** "Ana" and "Ana 2", **When** "Ana 2" leaves and a third Ana joins, **Then** the newcomer is "Ana 2"; **When** instead the first Ana leaves, **Then** "Ana 2" stays "Ana 2" and a newcomer Ana is "Ana".

---

### User Story 5 - Best of three (Priority: P5)

After their third race in the same room, each player who raced all three earns "Best of three" / "Melhor de três".

**Why this priority**: a small reward for staying in the room, which the invite and the rematch make easy.

**Independent Test**: race three times in one room over the local relay and read the achievement's race count and the notice.

**Acceptance Scenarios**:

1. **Given** two counted races in a room, **When** the player's third race in that room ends for them (out, busted or won), **Then** "Best of three" is earned with its notice.
2. **Given** a race the player left or went out of by stopping, **When** it ends, **Then** it does not count; leaving the room starts the count again.

### Edge Cases

- A friend joins from an invite while a count runs: they see the count in the lobby, may press "Rematch", and race at 0 like every connected player.
- A player presses Menu during the count: they leave the room as today, take their mark and do not race.
- A player opens the link of a room in the middle of a race: they join its lobby and wait for the next race, as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the invite button and the layouts; owner's point 1, "Details to keep"): "Invite a friend" / "Chamar um amigo" MUST show on the result of a race alone, on the race of the day's result and on the standings of an online race for every player (host or guest, also alone in the room). After a race alone it does FR-003; on the standings it sends that room's message (FR-002). Every button of these screens and the count line of FR-005 MUST fit at 1280x720, 844x390, 800x280, 740x280, 640x280, 667x331, 390x664, 393x659, 360x640, 412x732 and 390x844, in English and Portuguese, laid out together with spec 050's reason and tip panel (spec 050 FR-004; either build may land first, and the second lays out both): 0 overlaps between buttons, the panel, the rows and the count line; every button at least 48 px high, wholly inside the safe area; every label at least 16 px, or, where today's labels on that screen at that size are already smaller (the standings' beside form: 11 px at 640x280, 14 px at 667x331), no smaller than today's; and the highlighted button clear of every rectangle above it by spec 046's 2 px (#204). Constraint for the plan: the race of the day's result has no room for a fourth button in its present rows (Race again, then Share | Menu, or one row as wide as the 420 px panel at the four sizes 331 px high or less), and the standings' beside column is 109 px wide at 640x280; the plan picks the arrangement (a third row, a row wider than the panel, a two-line label, a wider column) that meets these outcomes.
- **FR-002** (the message; owner's point 2): The message MUST be "Race me in Dawn Stint 🏁 Room {code}: {link}" / "Corre comigo no Dawn Stint 🏁 Sala {code}: {link}" in the page's language, {link} being today's room link (the page's address with `?room={code}`). Inside the press, it MUST go to the device's share sheet as one text (the link inside it, not repeated as a separate address); where there is no share sheet, or it fails other than by the player cancelling it, the same text MUST go to the clipboard and the pressed button read "Copied" / "Copiado" for 2 s (spec 043's 2 000 ms), or "Not shared" / "Não enviado" for 2 s when neither works. A cancelled share sheet does nothing else. The lobby's "Share the link" / "Compartilhar o link", which every player has, MUST send the same text by the same path; its line "Link copied" / "Link copiado" stays.
- **FR-003** (after a race alone; owner's point 1, "Details to keep", "Transitions"): One press of "Invite a friend" on a race alone's result MUST make a private room (not open to the list, as Create room makes it) with the player as host, their chosen car and their nickname (the saved one, else a funny one of FR-006, saved when the room is made), and lead from the result to its lobby in one crossfade of 300 ms with the player's car driving on the road behind both and no other screen between. If the room answers while the browser still allows the share sheet (or the clipboard) for that press, the message goes at once; if the browser refuses, the lobby shows with "Share the link" highlighted (focused, so one tap, Enter or Space sends it). While the room is being made the button reads "Connecting…" / "Conectando…"; if the relay cannot be reached, the result stays and shows "Cannot reach the room, trying again…" / "Sem conexão com a sala, tentando de novo…" while the page keeps trying to create that room, going to the lobby (with Share highlighted) once it answers; Race again, Share or Menu stops trying.
- **FR-004** (the link opens on one button; owner's point 3, "Details to keep"): A page opened with `?room={code}` that holds no seat in that room MUST show only: "Room {code}" / "Sala {code}"; the nickname field filled with the saved nickname, else a funny one (FR-006); beside it a small draw button (an icon whose accessible name is "Draw another nickname" / "Sortear outro apelido") that replaces the field's content with another funny nickname of the page's list, never the one shown; a large "Join" / "Entrar" at least 48 px high, which Enter presses too; and Back. The field stays editable; while it holds an invalid nickname Join is disabled and today's hint shows. Nothing joins before the press, also with a saved nickname; the nickname in the field is saved only when the room seats the player (its welcome); a Join the room refuses (full, gone) saves nothing. A full room or a room that is gone MUST lead to today's form with today's message, the nickname and code filled and Create room available; a room already racing puts the player in its lobby with today's message. A page reloaded while it holds a seat in the room (spec 013's seat key) rejoins at once, as today.
- **FR-005** (anyone's rematch; owner's point 4, "Details to keep", "Transitions"): On the standings with 2 or more connected players and nobody racing, "Rematch" / "Revanche" MUST show to every player. The host's press (Rematch on the standings, or Start in the lobby) starts the race at once, as today, also during a count, and ends the count. A guest's press with no count under way starts the rematch count of 15 s (one constant), kept by the relay, and marks that guest ready; a guest's press during a count marks them ready without restarting it; a ready player's button shows as pressed and does nothing more. While a count runs every page of the room MUST show, on the standings and in the lobby, "{name} wants a rematch: {s}" / "{name} quer revanche: {s}", {name} the earliest ready player still in the room as that page names them (FR-007, "Driver {n}" for a listed nickname) and {s} the whole seconds left rounded up (15 at the press, 1 in the last second), with one mark per ready player in their colour, in the order of their presses; a guest in the lobby also gets "Rematch", which marks them ready. When every connected player is ready, or the count reaches 0, the relay MUST start the race as the host's Start does (every connected player races, the page hidden or not, with spec 049's rolling start), with the race settings sent by the page whose press began the count, and no page needs another press. A player who leaves (Menu, Leave race) or loses the connection takes their mark; with no mark left, or fewer than 2 players connected, the count disappears from every page. A connected player who did nothing races and, if nobody drives, goes out by spec 047's idle rule ("Stopped driving", tick 1 980 with spec 049's count). A count begins only on the standings of a room whose race has ended; a room's first race stays the host's Start. The protocol version MUST rise from 49 to 50, so an older page is refused as spec 013 refuses it. Transitions: each mark enters on its own (an entry of at most 200 ms, at once with Reduce effects); the count's number changes in a box laid out for "15" and 8 marks, so its width never changes.
- **FR-006** (the funny nicknames; "The funny nicknames", "Details to keep"): The funny nicknames MUST be exactly, in Portuguese: Pé de Chumbo, Sem Freio, Zé Nitro, Rei da Curva, Pisa Fundo, Fura Fila, Vó Veloz, Tia do Turbo, Roda Presa, Dona Buzina, Quase Bati, Só no Vácuo; in English: Lead Foot, No Brakes, Nitro Nan, Late Braker, Loose Wheel, Honk Honk, Fast Granny, Apex Hunter, Tyre Smoke, Wrong Lane, Almost Hit, Slipstream. One is drawn from the list of the page's language with the page's randomness (outside `src/core/`) for the join view and for an invite with no saved nickname. Each passes the nickname rule (1 to 12 characters, letters, digits and single spaces) and is not offensive by the game's list (tested). A nickname nobody typed MUST be saved only when its player joins or creates a room.
- **FR-007** (repeated nicknames; owner's point 5, "Details to keep"): The relay MUST decide each seat's shown name when it joins: the nickname as typed when no present seat shows the same name (names compared folded: lower case, accents removed), else "{nickname} {k}" with the smallest k ≥ 2 that no present seat shows; when that is longer than 12 characters the nickname is cut (by characters, a trailing space removed) so the whole is 12, never the number ("Pé de Chumbo" → "Pé de Chum 2"). The shown name MUST be the same on every page, the player's own included, in the lobby, on the ghosts' labels and markers, in the race's rows, the watching label, spec 047's missing line, the out notice, the standings and the count line, and never change while the seat lasts (a seat returning with its key keeps it); a player who leaves and joins again takes the name free then. The offensive check stays on the typed nickname ("Driver {n}" / "Piloto {n}" for the others, as today).
- **FR-008** (the achievement, strings, debug view and the build PR's duties; owner's point 6, constitution III, IV and V): "Best of three" / "Melhor de três", with the condition "Race 3 times in the same room" / "Corra 3 vezes na mesma sala", MUST be the 30th achievement, after "Third time lucky", earned with its notice when the player's third counted race in the same room ends for them. A race counts when the player raced it from its start and their own end is not Left (`released`) or Stopped driving (`stopped`); out, busted and won count, a busted winner too. The count lives in page memory only, starts again when the page leaves the room or joins another, and nothing new is saved. Every new string MUST be in `src/ui/text.ts` in both languages; no new dependency, asset or sound. With `?debug=1`, `window.__dawn.snapshot()` MUST report: the online view `join` with its code, the nickname shown and its source (`saved`, `funny` or `typed`) and the rects of Join, the draw button and Back; the room's code and each player's shown name; the rematch count (who asked, the ready players in order, the seconds left, the text and rect, or null); the last invite share (where from: result, daily result, standings or lobby; its text; its path: share sheet, cancelled, copied, failed or refused; the "Copied" milliseconds left; whether the lobby's share is highlighted); the `invite` button in the menu's buttons; and the achievement's race count with its room code. The plan fixes the names in a debug contract. The build PR MUST update `docs/game-design.md` FR-083 (the invite from results and standings, the one-button join), FR-084 (the funny nicknames and "Ana 2"), FR-088 (anyone's rematch with its count, in place of "the host can start another race") and FR-037's count "twenty-nine" → "thirty", the README, and the agent guide (`CLAUDE.md`: the protocol version 50, the relay's start rule, the join view, the shown names).

### Key Entities

- **Rematch request** (room control, relay memory only): the count's start time, the ready seats in press order and the race settings of the press that began it; dropped when no mark is left, fewer than 2 are connected, or the race starts.
- **Shown name** (room rule, relay memory only): a seat's typed nickname with its number when another present seat shows the same; fixed while the seat lasts.
- **Join view** (presentation): the code, the nickname in the field and its source (saved, funny or typed).
- **Room race count** (page memory only): the room's code and the races counted there for "Best of three".

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (unit tests, FR-002, FR-004, FR-006, FR-008): every new text in both languages exactly as written here (the invite button, the message for code NUSM and its link, "Copied", "Room NUSM", "Join", the draw button's name, "Rematch", "Ana wants a rematch: 15" / "Ana quer revanche: 15", the achievement and its condition); each of the 24 funny nicknames passes the nickname rule and is not offensive; a draw never gives the nickname shown.
- **SC-002** (unit tests, FR-007): 2 players named Ana show "Ana", "Ana 2"; 3 show "Ana", "Ana 2", "Ana 3"; 8 show "Ana" to "Ana 8"; when "Ana 2" leaves a new Ana is "Ana 2"; when the first Ana leaves "Ana 2" stays and a new Ana is "Ana"; "ANA" and "Aná" count as Ana; "Pé de Chumbo" twice gives "Pé de Chum 2"; a seat returning with its key keeps its name.
- **SC-003** (unit tests, FR-005): with 2 and with 3 players, the host's press starts the race at once, also during a count; a guest's press starts a 15 000 ms count shown as 15 down to 1; everybody ready before the count ends starts the race then; the count ending with the host away starts it at 15 000 ms with every connected player racing; when the one who asked leaves, their mark goes, the count goes on under the next ready player's name, or disappears with no mark left; fewer than 2 connected removes it; a second press does not restart it; a page of protocol version 49 is refused.
- **SC-004** (unit tests, FR-001, FR-004, FR-005, FR-008): at the eleven sizes in both languages, the race alone's result, the race of the day's result and the standings (host and guest, with and without the count line), with spec 050's reason and longest tip where built, and the join view, have 0 overlaps, every button ≥ 48 px high inside the safe area, every label ≥ 16 px or not below today's where today's is smaller, and the highlighted button ≥ 2 px clear of every rectangle above it; the count's box has the same width for every number from 15 to 1; the third counted race earns "Best of three", while Left and Stopped driving do not count and leaving the room starts the count again.
- **SC-005** (Web QA, real time, the production build over `pnpm preview:online`, at 1280x720 by keyboard and 390x664 and 360x640 by touch, each scenario once, two pages then three): the invite after a race alone (the lobby after one crossfade; the snapshot's room code, share text and path), after the race of the day and from a guest's standings; the clipboard path as headless browsers give it (no `navigator.share`) and the share sheet path with `navigator.share` stubbed by an init script; the link on a new device (a funny nickname, a draw, one press to the lobby, the nickname saved only then) and on one with a saved nickname (filled, one press); a full room (8 seats taken) and a gone room (today's message, Create room available); screenshots, 0 console errors.
- **SC-006** (Web QA, as SC-005): two pages named Ana read "Ana" and "Ana 2" on both pages in the lobby, the race's rows, the ghosts and the standings; with three pages, a guest's Rematch shows the count on every page within 1 s with the marks entering one by one, the host's press then starts the race at once, and in another round with the host's page hidden the count reaches 0 and every connected page races, the hidden one going out by spec 047's idle rule; a third race in the same room earns "Best of three" (the snapshot's race count 3).

## Assumptions

- The owner's decisions in issue #212 (points 1, 2, 3, 5 and 6, "The funny nicknames", "Details to keep", the eleven sizes, "Transitions" and "Acceptance") are taken as written and not reopened.
- **The 15 s count** of point 4 was added on 2026-12-30 by the owner's assistant under the autonomy the owner gave for this feedback, as the issue body and its comment say; it is not an answer of the owner, who may still change it. This spec carries it exactly as written, as the "rematch count", a name that keeps it apart from spec 049's 3-2-1 race count.
- "Copied" in Portuguese is "Copiado", the text the race of the day's Share already shows (`src/ui/text.ts`); "Not shared" / "Não enviado" is spec 043's text for a share that went nowhere. "Connecting…" / "Conectando…" and "Cannot reach the room, trying again…" are the menu form's words, which the issue asks for.
- The draw button's accessible name, "Draw another nickname" / "Sortear outro apelido", is proposed here; the issue names only "a small button that draws another".
- The lobby's share line keeps "Link copied" / "Link copiado": the issue changes the text it sends, not its line.
- In the join view nothing is saved before the room seats the player after Join, typed or drawn, and a refused Join saves nothing, which meets "a nickname nobody typed is saved only when its player joins or creates a room" and keeps the view simple; the menu's form keeps saving a typed nickname as today.
- A guest's request begins only on the standings (the issue's "Rematch"); the lobby shows a running count and lets a guest mark ready, so a friend invited from the standings can make "everybody ready" happen.
- The message is shared as one text with the link inside, since many share targets print a separate address again after a text that already holds it.
- The crossfade lasts 300 ms, the result's own fade length; the lobby already stands over the title drive with the chosen car, which is the car the player just raced.
- The 200 ms entry of a mark follows the 200 ms fade-in of spec 047's Still there warning, the closest motion the game has.
- Constitution v1.4.0 does not change, as the issue says. Principle I allows "a minimal relay for online rooms that forwards each player's race status, car choice and quick-message numbers between browsers and lists the rooms open to everyone, introduced by its own spec, with no game rules and no stored personal data"; the Technical Constraints say "the online relay, when it exists, only forwards race status, nicknames, car choices and quick-message numbers within a room and lists the rooms open to everyone, and stores nothing" and list the nickname among the saved data. The rematch request is a control of the room like its host, Start, open switch and lobby hold, held in memory for the room's life and never stored; it decides when a race starts, nothing inside it. "Ana 2" is a room rule on the nicknames the relay already forwards. A funny nickname is saved as a nickname already is, only on join or create; the achievement's race count stays in page memory.
- `docs/game-design.md` FR-088 says "the host can start another race in the same room" and FR-037 counts twenty-nine achievements; until the build PR updates them (FR-008) those two lines describe the game before this feature; nothing else in the design is contradicted.
- Note for the plan: the build fits two slices, A (the invite, the join view, the funny nicknames and "Ana 2") and B (anyone's rematch with the relay's count, and "Best of three"); the protocol rises once, in the first slice that changes a message.

## Later

- Keeping the room's race count through a page reload.
- Editing the nickname inside the lobby; a guest's Start for a room's first race.
- A nickname typed literally as "Ana 2"; a standings row of a departed "Ana 2" while a newcomer takes that name.
- Real iOS Safari's activation timing for a slow room; share targets that print the link twice.
- Every page of the room hidden when the count ends.
- A create retry that ends on "No room has that code" after code collisions.
