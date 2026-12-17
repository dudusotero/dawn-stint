# Feature Specification: Online elimination, watching, standings and rematch

**Feature Branch**: `dudusotero/spec-12b-online`

**Created**: 2026-12-17

**Status**: Draft

**Input**: GitHub issue #12, part 2 of 2 ("12b"): online slice 12 of `docs/game-design.md` (section 12, User Story 10 scenarios 9 and 11 to 15, the online edge cases, design FR-087 and FR-088). A player who misses the day's target at sunrise is eliminated, their ghost disappears for the others, and they watch a player of their choice and can switch; during the race the scoreboard shows every player's position by distance and overtakes left in the day; the last one racing wins at once, players eliminated on the same day are ordered by distance, and a race with only one connected player ends with that player as the winner; everyone sees the standings; the host starts another race in the same room. It replaces the minimal end of spec 013 (FR-007, User Story 4). The open-rooms list and the quick messages stay in slice 13.

## Clarifications

### Session 2026-12-17

- Q: Whom does an eliminated player watch first, and how do they switch on a keyboard and on a touch screen? → A: The racing player with the greatest distance first; the right arrow or D and the left arrow or A follow the next and the previous racing player in the scoreboard's order, wrapping around; on touch, two buttons of at least 48 × 48 CSS px beside the "Watching" label; when the followed player goes out, the view follows the leader (FR-003, US1). (auto-answered by agent; decision of the Spec Analyst)
- Q: How long does a dropped player who is still seated count as racing, what ends their race first, and how do they rank? → A: They count as racing until the normal rule eliminates them or their seat is released after spec 013's 360 s. A page hidden or closed has its car carry on without input on every page, and such a car lasts at most until the end of the next race day (measured in spec 013's study), so the rule ends it at a sunrise before the hold runs out and it ranks like any player out that day. A page dropped while visible is counted as racing until it reports or its seat is released; a release counts as out on the day it happens, at the last distance received (FR-001, FR-005, Edge Cases). (auto-answered by agent; decision of the Spec Analyst)
- Q: Can an online race earn the trophy and count for the best result? → A: Yes: spec 013's rule that an online result counts for the best is kept, and the trophy follows spec 011's rule (5 days completed or more), shown on the standings for the viewer's own result and on the title's best line afterwards (FR-002, FR-006, US3 scenario 5). (auto-answered by agent; decision of the Spec Analyst)
- Q: How does the rematch start, and who races in it? → A: The host presses Rematch on the standings (offered with 2 or more players in the room); spec 013's countdown starts at once on every page in the room, those on the standings and those who arrived during the race and waited in the lobby, with a new seed from the host's page; there is no trip back through the lobby, and players who left are not in it. Spec 013's "Back to the room" result screen is replaced (FR-007, US4). (auto-answered by agent; decision of the Spec Analyst)
- Q: How does Web QA reach a sunrise elimination when `step()` is refused online? → A: In real time (3 minutes a day), with the host's debug `?target=1` so one pass keeps a player in and holding the brake eliminates one, and with `?day=6` to reach the trophy at the first sunrise; the seed of the run that needs a car with no input to pass nobody is picked beforehand on a single-player page (`?race=1`), where stepping works (SC-003, SC-004). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Out at sunrise, then watching (Priority: P1)

In an online race, a player who has not met the day's target when the sun rises is out. Their ghost and marker leave the others' roads, and they see a short notice with how far they got. Then they watch the race: the view follows the player leading by distance, and they can switch to any other player still racing, with the arrow keys or with two buttons on a touch screen (design User Story 10, scenarios 11 and 12; FR-087, FR-088).

**Why this priority**: elimination is the rule that makes an online race a contest, and an eliminated player needs something to do until the race ends.

**Independent test**: in a race of three pages with a debug target of 1, two players pass one vehicle each and the third holds the brake; at the first sunrise read the three pages: the third is out everywhere, its ghost is gone, and its page follows the leader and switches on a tap and on a key.

**Acceptance Scenarios**:

1. **Given** an online race, **When** the day turns at sunrise and a player has not met that day's target, **Then** within 1 s every page in the room shows that player as out on that day, and their ghost and marker are gone from every other page.
2. **Given** a player who has just been eliminated, **When** the sunrise passes, **Then** they see for 4 s a notice "Out on day {n}" / "Eliminado no dia {n}" with their days completed and distance (and "New best!" / "Novo recorde!" when this result set it), over the view of the race that goes on.
3. **Given** an eliminated player, **When** the notice has shown, **Then** the view follows the racing player with the greatest distance, labelled "Watching {nickname}" / "Assistindo {nickname}" in that player's colour, with the road, traffic, sky and weather at the room's race time and the horizon on screen.
4. **Given** an eliminated player watching, **When** they press the right or left arrow key (or D or A), or tap the next or previous button on a touch screen, **Then** within 0.5 s the view follows the next or previous racing player in the scoreboard's order, wrapping around; **When** the followed player is eliminated, **Then** the view follows the leader by distance.
5. **Given** a player whose page was hidden or whose connection dropped, **When** their car, carrying on without input (spec 013), misses the day's target at sunrise, **Then** they are eliminated by the same rule at the same sunrise on every page, and when they come back they watch instead of racing.

---

### User Story 2 - Everyone on the scoreboard (Priority: P1)

During an online race, and while watching, the scoreboard lists every player of the race: racing players in their order by distance with how many overtakes each has left in the day, and eliminated players below them with the day they went out (design User Story 10, scenario 9).

**Why this priority**: it is how a player knows where they stand against the others, most of whom are far out of sight.

**Independent test**: in a race of three pages, read each page's scoreboard rows against the three cars' distances and overtakes left read from each page's own race.

**Acceptance Scenarios**:

1. **Given** an online race, **When** a player looks at the scoreboard, **Then** besides their own day, overtakes left, speed, distance and day bar (spec 007), they see a row per player: place, nickname in the player's colour, and overtakes left in the day for a racing player or "Out · day {n}" / "Fora · dia {n}" for an eliminated one; their own row is marked.
2. **Given** players more than 5 m apart along the road, **When** the scoreboard is read, **Then** racing players are in order of distance, greatest first, and every eliminated player is below every racing one.
3. **Given** a phone in portrait or landscape or a desktop window, **When** the race or the watching view is on screen, **Then** the rows lie inside the screen, below the horizon, readable, and clear of the car, the markers and the touch controls.

---

### User Story 3 - The winner and the standings (Priority: P1)

The last player still racing wins at once: their race ends there and everyone in the room sees the standings. If the last players are all eliminated at the same sunrise, the one who covered the greatest distance wins. A race left with only one connected player, the others gone, ends with that player as the winner (design User Story 10, scenarios 13 and 14; edge case "all players drop or leave").

**Why this priority**: a race needs an end and a winner; without them the elimination leads nowhere.

**Independent test**: in a race of two pages with a debug target of 1, the host passes one vehicle and the other page is hidden and closed at the start; at the sunrise the host wins at once and sees the standings.

**Acceptance Scenarios**:

1. **Given** two or more players racing, **When** at a sunrise every one of them but one is eliminated, **Then** the remaining player's race ends at that sunrise, they are the winner, and within 1 s every page in the room shows the standings.
2. **Given** every player still racing eliminated at the same sunrise, **When** the standings are made, **Then** the one with the greatest distance is first and the winner, and the others of that day follow by distance.
3. **Given** the standings, **When** anyone in the room reads them, **Then** every page shows the same rows: place, nickname, days completed and distance, the winner first and marked "Winner" / "Vencedor", then the others by the day they went out, latest first, and by distance within a day.
4. **Given** a player whose page was closed during the race, **When** their car carrying on without input is eliminated and only one player is left racing, **Then** that player wins as in scenario 1.
5. **Given** the viewer's own result in the race of 5 days completed or more, **When** they see the standings, **Then** they also see the trophy line of spec 011, and their result counts for the best result as any race does.

---

### User Story 4 - Rematch in the same room (Priority: P2)

On the standings, the host presses Rematch and everyone in the room, including players who arrived during the race and waited in the lobby, starts a new race together with a new seed (design User Story 10, scenario 15).

**Why this priority**: it keeps friends racing without gathering again, but a race with a winner comes first.

**Independent test**: at the end of a three-page race the host presses Rematch; all three pages count down and race on a new seed, a page that waited in the lobby races too, and before the press the other pages say they wait for the host.

**Acceptance Scenarios**:

1. **Given** the standings and two or more connected players in the room, **When** the host presses Rematch ("Rematch" / "Revanche"), **Then** every page in the room, on the standings or in the lobby, shows spec 013's 3-second countdown and the new race starts on every page with a new seed.
2. **Given** the standings, **When** a player who is not the host reads them, **Then** they see "Waiting for the host" / "Aguardando o anfitrião" instead of Rematch; **When** the host is alone in the room, **Then** Rematch is not offered and the host sees "Waiting for players · room {code}" / "Aguardando jogadores · sala {code}".
3. **Given** the standings or the watching view, **When** a player presses Menu (or Esc), **Then** they leave the room for the title screen, and they keep their place in the standings of the race they took part in.

### Edge Cases

- The followed player's page is hidden or drops: they stay followed, their car going on as spec 013 says.
- A player whose page is hidden or closed: their car carries on without input on every page and is eliminated by the rule at a sunrise no later than the end of the next race day, before spec 013's 360 s hold runs out.
- A player whose connection drops while their page stays visible: the room counts them as racing until their page reports how their race went or their seat is released after spec 013's 360 s, so the end of a race can wait for them up to that long. A released seat counts as being out on the day it is released, with the last distance the room received.
- The host is eliminated first: they stay the host and get Rematch on the standings. The host leaves during the standings: spec 013's hand-over gives Rematch to the player present longest.
- The winner's page is hidden when the race ends: the others see the standings at once; the winner's page shows them when it is shown again.
- The screen rotates or the window changes size while watching or on the standings: the screen is laid out again and nothing is lost.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (elimination at sunrise; design FR-087, FR-088, scenarios 11 and 12): In an online race a player MUST be racing until their race ends by spec 007's rule (the day's target missed at a sunrise), which eliminates them on that day; a seat released after spec 013's 360 s hold also eliminates the player, on the day it is released, at the last distance the room received. The player's own page decides their end (design FR-089) and every page learns it within 1 s of the sunrise; a player whose car carries on without input on the others' pages (spec 013 FR-006) is eliminated there at the same sunrise, and a player whose connection dropped while their page stayed visible counts as racing until their page reports or their seat is released. From that moment their ghost and marker are drawn on no page, and a player who comes back after being eliminated does not race again in that race: they watch, or see the standings if the race is over.
- **FR-002** (the out notice; design scenario 12): At their elimination a player's page MUST show for 4 s, over the view of the race, "Out on day {n}" / "Eliminado no dia {n}", their days completed and their distance as on spec 007's result screen, and "New best!" / "Novo recorde!" when the result set a new best. The result counts for the best result as any race does (spec 007 FR-006), saved at that moment. Their race's own sounds (engine, tyres, cues of spec 012) stop as at the end of a race; the ambience of the hour goes on following the room's race time.
- **FR-003** (watching; design FR-088 "starts watching, choosing whom to follow"): After the notice, an eliminated player's page MUST show the race at the room's race time on their own copy of the road (road, traffic, sky, weather and the other racing players' ghosts and markers), with the camera following the followed player as it follows the player's car in a race, so the horizon stays on screen (constitution VIII). The followed player is drawn as their ghost, within 1 m of where that player's car is at the same race tick at a steady speed (spec 013 FR-004), and the scoreboard of spec 007 shows the followed player's day, overtakes left, speed and distance. A label "Watching {nickname}" / "Assistindo {nickname}" in their colour names them. The first followed player is the racing player with the greatest distance; the right arrow or D, and the left arrow or A, follow the next and the previous racing player in the scoreboard's order (FR-004), wrapping around, within 0.5 s; on a touch screen two buttons beside the label, each at least 48 × 48 CSS px, do the same. When the followed player is eliminated the view follows the leader by distance. A Menu button (and Esc) leaves the room for the title screen. No driving controls show while watching, and nothing new is created while watching beyond what the race already drew.
- **FR-004** (the scoreboard of every player; design scenario 9): During an online race and while watching, the scoreboard MUST show, beside spec 007's, one row per player of the race: place, nickname as spec 013 shows it, in the player's colour, and the overtakes left in that player's day for a racing player or "Out · day {n}" / "Fora · dia {n}" for an eliminated one; the viewer's own row is marked. Racing players come first, ordered by distance at the viewer's race tick (the others' placed as their ghosts are, spec 013 FR-004), greatest first; eliminated players follow in their standings order (FR-005). The rows update in the frame after a change. At 1280 × 720, 390 × 844 and 844 × 390, with up to 8 players and nicknames of 12 characters, they lie inside the screen, below the horizon line, never over the car's sweep, the markers, spec 007's scoreboard or the touch controls, in text at least 14 CSS px high.
- **FR-005** (the winner and the order; design FR-088, scenarios 13 and 14, edge case "a race with only one connected player"): When, at a sunrise or at a seat's release, exactly one player of the race is left racing, that player's race MUST end at that tick and they are the winner; their result is their race at that tick, a day whose target they met counting as completed when it ends on that tick. When every player still racing is eliminated at the same sunrise, the one with the greatest distance is the winner. Every page MUST order the race's players by the same rule: the winner first; then the others by the day they went out, latest first; within a day by distance, greatest first; at an equal distance the lower player number first (this spec's own tie-break). A race whose other players have all left or dropped ends this way once their cars, carrying on without input, are eliminated or their seats released. The relay holds none of these rules (constitution I).
- **FR-006** (the standings; design scenarios 13 to 15): Within 1 s of a race's end, every page in the room that took part in it MUST show the standings over the race's last picture: the heading "{nickname} wins!" / "{nickname} venceu!", one row per player in FR-005's order with place, nickname in their colour, days completed and distance in km as on spec 007's result screen, the winner's row marked "Winner" / "Vencedor" and the viewer's own row marked; below them the viewer's best line of spec 007 with "New best!" when this race set it, and spec 011's trophy line when the viewer's own result has 5 days completed or more. Every page shows the same rows. The buttons are Rematch (FR-007) and Menu, which leaves the room, with spec 003's shapes, animations and sounds, at least 48 × 48 CSS px, by keyboard, mouse and touch. At 1280 × 720, 390 × 844 and 844 × 390, in English and Portuguese, with 8 rows and 12-character nicknames, nothing is cut off or overlaps. The standings replace spec 013's online result screen with "Back to the room".
- **FR-007** (the rematch; design FR-088, scenario 15): On the standings, Rematch MUST be offered to the host only, while two or more players in the room are connected; pressing it starts spec 013's 3-second countdown on every connected page in the room together (those on the standings and those waiting in the lobby since they arrived during the race) and then a new race with a new seed picked by the host's page (at random, or its `?seed`), with the host's debug flags applying as in spec 013 FR-003. The other players see "Waiting for the host" / "Aguardando o anfitrião"; a host with no other connected player sees "Waiting for players · room {code}" / "Aguardando jogadores · sala {code}". A player who left the room, or whose seat is held while their connection is lost, is not in the new race.
- **FR-008** (the debug view, the messages and the strings; constitution I and III): With `?debug=1`, the snapshot's `online` block (spec 013 FR-008) MUST also report each player's status (racing, eliminated or winner) with, once out, the day, days completed, distance and total overtakes; the scoreboard's rows (place, number, text, rect); the watching view (who is followed, their distance and offset as drawn, the label's and the buttons' rects) or null; the out notice or null; and the standings (heading, rows with place, number, nickname, days, distance, winner and own marks, the best and trophy lines, the buttons offered, rects) or null. The relay forwards the new messages (a player's end of race with its result, the host's rematch) within the room only, each at most 100 bytes, and stores nothing. Nothing new is saved on the device. Every new player-facing string MUST exist in English and Portuguese (`src/ui/text.ts`). The plan fixes the field names in a contract.

### Key Entities

- **Player's race status** (per player, per race): racing, eliminated or winner; once out, the day and the result (days completed, distance, total overtakes) as that player's page reported it or as the room computed it for a car carrying on without input.
- **Standings** (per race, the same on every page): the race's players in FR-005's order, each with place, nickname, colour, days completed, distance and the winner mark.
- **Watch** (presentation, per eliminated viewer): the followed player's number, drawn from that player's status as their ghost is.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-003 to FR-005, FR-007, FR-008; unit tests, no network): Unit tests cover: a player's status from the reports (racing; out on the day of the sunrise they missed; out on the day of a seat's release with the last distance received); the winner rule (the last one racing wins at the tick the others went out; every remaining player out at one sunrise gives the greatest distance as winner; a dropped player still counted as racing keeps the race going until their report or their release); the order (winner, later day first, distance, then lower number); the first followed player (greatest distance), next and previous in the scoreboard's order with wrapping, and the switch to the leader when the followed player goes out; the scoreboard's order at the viewer's tick; Rematch offered only to the host with 2 or more connected players in the room after the end, and a player whose connection is lost left out of the new race; the exact parse of the new messages, anything malformed or over 100 bytes refused; the scoreboard rows' and the standings' layouts with 8 players and 12-character nicknames at 1280 × 720, 390 × 844 and 844 × 390 inside the screen with no overlap.
- **SC-002** (US2, FR-004; Web QA on the PR preview, three pages: A, the host, at 1280 × 720 with the keyboard, B at 1280 × 720 with the keyboard, C at 390 × 844 with touch and its browser in Portuguese): During the first minute of a race, each page's scoreboard has three rows; whenever two cars are more than 5 m apart their rows are in order of the distances read from each page's own race at the same tick (Web QA corrects for the ticks between reads by the speed); each row's overtakes left equals that player's own snapshot within 1 s; C's own row is marked. On every page and on C turned to 844 × 390, the rows' rects lie inside the viewport, below the horizon line, off the car's sweep, the markers, spec 007's scoreboard and C's touch controls, with text at least 14 CSS px.
- **SC-003** (US1, US3 scenarios 2 and 3, US4; Web QA, the same three pages, real time, about 6 minutes): With the host's `?debug=1&target=1` (no fixed seed), A and B pass one vehicle each on day 1 and C holds the brake button from the start. At tick 10 800, within 1 s, all three pages report C eliminated on day 1, and A and B report no ghost or marker of C. C shows "Eliminado no dia 1" for 4 s, then "Assistindo" the one of A and B with the greater distance; its followed car lies within 1 m of that player's own car at the same tick; a tap on the next button follows the other within 0.5 s, and the right arrow key follows the first again. On day 2 B holds the brake and A drives on: by tick 21 600 the race has ended, within 1 s all three pages show the same standings, A first marked "Vencedor"/"Winner", B second, C third with 0 days completed, and the snapshots report the same rows. B and C read "Waiting for the host" / "Aguardando o anfitrião"; A presses Rematch and all three pages count down and start a race whose seed differs from the first.
- **SC-004** (US3 scenarios 1, 4 and 5, US4 scenario 1; Web QA, about 3 minutes): Web QA first picks a seed n whose car with no input from the first tick passes nobody on day 6: `?race=1&debug=1&seed=n&day=6&target=1`, `pause()`, `step(10800)` with no key ends the race with 5 days completed. On the preview, A (host, 1280 × 720, `?debug=1&seed=n&day=6&target=1`) and B (390 × 844 with touch) start a race; right after tick 0 B is hidden (as spec 013's SC-004 does) and its page closed. A passes one vehicle. A third page D opens the room's link during the race and waits in the lobby. At the next sunrise, within 1 s, A's race ends and A sees the standings: A first, "Winner", 6 days completed, with the trophy line; B second with 5 days completed. A presses Rematch: A and D count down and race, B is not in the race. After Menu, A's title screen shows a best of 6 days with the trophy mark.
- **SC-005** (FR-002, FR-006, FR-008; Web QA during SC-002 to SC-004, and unit tests): Each page's status messages still come about 10 a second (8 to 12) at most 100 bytes each, and every new message is at most 100 bytes; the console shows no errors; the device's storage holds only the existing keys; while watching and on the standings, the renderer's compiled programs, geometries and textures do not grow. Every new string has an English and a Portuguese text (unit test of the text table), and C's watching view and standings read in Portuguese.

## Assumptions

- Decided by the owner and kept as written (issue #12, design round of 2026-12-17; `docs/game-design.md`): 12b is this spec, after spec 013 (12a); an eliminated player watches and chooses whom to follow; the last one racing wins at once; players eliminated on the same day are ordered by distance; a race with only one connected player ends with that player as the winner; the scoreboard shows each player's position by distance and overtakes left in the day; the host can start another race in the same room; a player can come back as long as they have not been eliminated (FR-087); each device computes its own race and reports its result, with no protection against cheating (FR-089).
- This spec's own numbers and choices: elimination and the standings known on every page within 1 s; the out notice for 4 s; a switch of the followed player within 0.5 s; touch buttons of at least 48 × 48 CSS px and rows of at least 14 CSS px (as spec 007); rows in order when cars are more than 5 m apart; the tie at equal distance broken by the lower player number; a released seat counts as out on the day of its release at the last distance received.
- The followed player is drawn with the ghost's look of spec 013, so watching adds no model, material or light; the camera, the sky and the weather follow the room's race time, never the debug day offset.
- The standings are a menu screen: the title theme plays there as in spec 013's lobby, and the race's sounds start again at the rematch's tick 0.
- Spec 013's FR-007 (the "Back to the room" result screen and the room back in its lobby once nobody races) is replaced by FR-005 to FR-007 here; spec 013's lobby, start, countdown, ghosts, markers and seat holds are unchanged.
- Verification: unit tests for the rules and the layouts (SC-001); Web QA plays SC-002 to SC-005 once each on the PR's preview (label `ui`), in real time since `step()` is refused online (spec 013 FR-006), using the debug `?target` and `?day` of specs 007 and 011 through the host's page to reach an elimination at the first sunrise; a single-player page (`?race=1`), where stepping works, picks the seed of SC-004 beforehand.

## Later

- Slice 13: the list of open rooms, the "Open" switch and the eight quick messages (shown on the scoreboard rows and the watching view once they exist).
- Watching for players who arrived during a race and wait in the lobby; choosing whom to follow by tapping a scoreboard row or a ghost.
- A tally of wins across a room's races, or any ranking beyond one race.
- A report that arrives after the standings were shown (a page that dropped while visible and comes back after its seat was released); a player back after their seat's release joins as a new player for the next race.
- Ties beyond equal distance; protection against a dishonest device (none, design FR-089).
