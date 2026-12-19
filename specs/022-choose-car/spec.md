# Feature Specification: Choose your car: three cars, each with its own engine

**Feature Branch**: `dudusotero/spec-85-choose-car`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #85, "Choose your car: three cars, each with its own engine". Today's car stays, with engine A; the Kenney Car Kit's pickup comes with engine B, the deep V8; the violet sports car of PR #88 comes with engine C, the sporty six-cylinder. All three are free from the start, drive exactly the same, are chosen on the title screen by seeing and hearing them, and are kept on the device. Online, every ghost is the car its player chose, in their room colour.

**Context** (read in the code of 2026-12-18, for the plan): the player's car is one model, used for the car and for the seven ghosts. No vehicle of the traffic uses the pickup or the sports car. The engine of spec 020 is one block of data that the race's sounds are given, and only engine A exists. This spec is written against the title screen as spec 021 leaves it, which will be built first.

## Clarifications

### Session 2026-12-18

Decided by the Spec Analyst with the task, checked against the design, the merged specs and the code:

- Q: Is the choice a new kind of saved data? → A: No, it is one more setting, saved with the others, so the constitution's list covers it (FR-004).
- Q: May the relay forward the car? → A: Not as the constitution is written today. The owner merges an amendment first, and the plan waits for it (Assumptions).
- Q: What does the choice change? → A: The look and the engine's sound only. The rules do not know the car (FR-001).
- Q: When can it change? → A: Only on the title screen, so never during a race or inside a room (FR-004).
- Q: How do the others learn the car? → A: Each page tells it once, when it joins the room, not with the ten messages a second; a missing or unknown value is the first car (FR-007).

Answered while clarifying the spec:

- Q: One button that goes round the three cars on the title screen, or a small screen? → A: A small screen. The title screen's buttons may hide half of the car, and the owner wants it seen; on its own screen the whole car is clear of them, and its name has room in both languages (FR-002). (auto-answered by agent)
- Q: Is there a step to confirm? → A: No. The car on screen is the choice, saved at once like the other settings; leaving is just Back or Esc (FR-002). (auto-answered by agent)
- Q: What does the player hear of an engine? → A: What a race's start sounds like, from rest to top speed through the four gears, 4.5 s, with the title music turned down meanwhile. The car in the picture goes on cruising (FR-003). (auto-answered by agent)
- Q: Does the pickup stand out with its own colours? → A: No. Its green is the green of the traffic's hatchback, so it is drawn in the game's `rose` instead (FR-005). (auto-answered by agent)
- Q: Today's car and the traffic's `sedan` share their orange; what gives way? → A: The traffic. The owner decided on 2026-12-18 (issue #85) that the `sedan` gets another colour, so that today's car is the only orange one, and that today's car does not change (FR-005).
- Q: Can the bounds of spec 020's sample A be used as they are for B and C? → A: Not all of them. Spec 020's engine, given the two blocks and nothing else, stays within them at idle and at top speed, but not in every moment of the drive, and sample C itself breaks two of them. SC-002 has the bounds that make sense (SC-002, Assumptions). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose a car by seeing and hearing it (Priority: P1)

On the title screen the player presses Car. The buttons make room and the car that drives by itself is seen whole, with its name. The player goes to the next one: the burly pickup takes its place on the road at once and its deep V8 pulls away through the gears. One more step shows the violet sports car, with a higher, sportier engine. The player goes back and presses Play.

**Why this priority**: it is the feature, and the choice is made by looks and sound.

**Independent test**: go through the three cars by keyboard, mouse and touch at the three sizes in both languages, reload, and look at the snapshot.

**Acceptance scenarios**:

1. **Given** the title screen, **When** the player presses Car, **Then** the car is seen whole with its name, and its engine is heard.
2. **Given** the car screen, **When** the player steps to the next or the previous car, **Then** that car replaces the one on the road, its name changes and its engine is heard.
3. **Given** a car on screen, **When** the player leaves with Back or Esc, **Then** the title screen shows that car and the engine stops.
4. **Given** a car chosen, **When** the page is loaded again, **Then** the first screen already shows it.

### User Story 2 - Race with it (Priority: P1)

The player races in the chosen car, by day, at night with its lamps on, in snow and in fog, and hears its own engine. It handles like the others and is easy to tell from the traffic.

**Why this priority**: the choice has to hold where the player spends the time, and must not change the race.

**Independent test**: run the same seeded race with each car and compare the races, the pictures and the sounds.

**Acceptance scenarios**:

1. **Given** each car, **When** the same seed is raced with the same commands, **Then** the races are the same tick for tick.
2. **Given** each car, **When** it is driven by day, at night, in snow and in fog, **Then** it is drawn with its lamps, shadow, wheels, dust and tracks as today's car is, and stands out from the road and the traffic.
3. **Given** each car, **When** it touches a vehicle or the barrier, **Then** what is seen touching agrees with the crash.

### User Story 3 - See everyone's car online (Priority: P2)

Two friends race online, one in the pickup and one in the sports car. Each sees the other's car as a ghost in the other's room colour.

**Why this priority**: it needs the first two and the owner's amendment.

**Independent test**: one online race of two pages with different cars, with a rematch.

**Acceptance scenarios**:

1. **Given** a room whose players chose different cars, **When** the race runs, **Then** every page draws each ghost as the car of its player, in that player's colour.
2. **Given** a player who went out and watches, **When** they follow another player, **Then** they see that player's car.
3. **Given** a rematch, **When** it starts, **Then** every player has the same car as before.
4. **Given** a page that says no car or one this version does not know, **When** it joins, **Then** it plays as today and is drawn as the first car.

### Edge Cases

- The car's model has not arrived yet when the player steps to it: the name and the engine change at once, and the car before it stays on the road until the new one arrives (FR-002).
- The player steps quickly through the cars: only the last one's engine is heard (FR-003).
- The sound is muted or the volume is 0: the cars are chosen the same way, in silence (FR-003).
- The browser's storage is blocked: the choice holds for the visit, as the other settings do (FR-004).
- A friend opens a room's link: they join with the car saved on their device, or the first one. To change it they go back to the title screen and join again (FR-004).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the three cars; issue #85, design FR-008, constitution III): The player MUST have these three cars, all free from the start. The first one is the default.

  | Car | Name (English / Portuguese) | Model | Engine (issue #83) |
  |---|---|---|---|
  | 1 | Early Riser / Madrugador | Today's car, `sedan-sports` | A, the four-cylinder of today |
  | 2 | Heavyweight / Peso-pesado | The pickup, `truck` | B, the deep V8 |
  | 3 | Violet Hour / Hora Violeta | `sports-car` | C, the sporty six-cylinder |

  The choice changes what is drawn and the engine's sound, and nothing else. The race's rules and state never hold or read it: speed, handling, collision size and results are the same, and the same seed and commands give the same race with every car.

- **FR-002** (choosing; constitution I, VII, spec 003 FR-003): The title screen MUST have one more button, "Car" / "Carro", in the place spec 021 FR-007 keeps for it and within that rule's rows. It opens a screen over the title's living drive with the car's name between two buttons, previous and next ("Previous car" / "Carro anterior" and "Next car" / "Próximo carro" for who cannot see their arrows), and Back, in spec 003's shapes, sizes, animations and touch and mouse controls. Stepping goes through the cars in FR-001's order and round from the last to the first; each step changes the name and, once its model is there, the car on the road within 0.3 s, with the drive and the sky going on. What is on screen is the choice. By keyboard the left and right arrows step, the up and down arrows and Tab move the highlight, which starts on Next, Enter or Space press and Esc goes back. So that the second tap of a double tap presses nothing, a pointer press within 400 ms of the opening of this screen or of Options from the title screen, or of the title screen after either, does nothing, as spec 021 has it for the achievements. At 1280 × 720, 390 × 844 and 844 × 390, in both languages, the whole car lies inside the screen and clear of the name and of every button, and the name is at least 20 CSS px and not cut.

- **FR-003** (hearing the engine): When the car screen opens, and at every step, the player MUST hear the engine of the car on screen as a race plays it from rest with no brake: 4.5 s from idle to top speed with its three changes up, then a fade of 0.5 s. It starts within 0.5 s of the press, at the race's loudness, under the volume and the mute. At most one engine sounds at a time: a step ends the one before. While it plays the title music goes on at a quarter of its level, and is back at its own within 0.5 s of the end. Leaving the screen ends the engine within 0.3 s, and so does hiding the page, after which it does not start again by itself.

- **FR-004** (kept, and where it holds): The choice MUST be saved on the device at every step, with the other settings, and used from the next load's first picture on. Saved data with no car, or with one the game does not know, gives the first car and keeps every other setting; blocked storage keeps the choice for the visit. The chosen car is the one seen wherever the player's car is drawn: behind the first screen, the menus and the pause, in the race and in the result's last picture. It can change only on the car screen, so never during a race; in a room the player keeps the car they joined with, through every rematch and reload, until they leave the room, also when the choice saved on the device has changed since: what a page draws and plays as its own car there is what the room's list gives it.

- **FR-005** (each car drawn well; specs 008, 009, 010 and 018): Each car MUST have all that specs 008, 009, 010 and 018 give the player's car (lamps at its own corners, the beam from its nose, wheels that roll on its own radius, lean, shadow, dust, snow tracks, its look in snow and fog). Each side of its drawn box, seen from above with the car straight, lies within 0.05 m of the rules' 1.95 × 3.83 m, with no stretching. It stands out from the road and the traffic: no vehicle of the traffic has its model; its main paint differs by at least 40 from the asphalt, the snow and the slush of the game's palette, and by at least 30 from every main paint of every vehicle of the traffic (differences in CIELAB, the 1976 formula). A car's main paint is today's orange for car 1, `rose` for car 2 and the violet of its body for car 3; a vehicle's are all those that are at least 5% of what is seen of it from straight above. Car 1 keeps the model and the colours the owner knows and is the only orange vehicle on the road: the traffic's `sedan`, and the cab of its flat truck, which has the same orange, are drawn in a wine red that differs by at least 40 from the asphalt, the snow and the slush, and by at least 40 from every other vehicle's main paint, as far as today's traffic colours are from each other (Assumptions). The pickup is drawn with its green surfaces in the palette's `rose`, light and dark as they are now; the kit's files stay as they are. At night every car keeps the light of its own of spec 008, at least 0.25, over a scene of at most 0.08.

- **FR-006** (each car's engine; spec 020 FR-006): In the race each car MUST sound with its own engine, made from the script's block of issue #83, with the speeds of the gear changes of spec 020 and everything else of that spec and of the race's other sounds as they are. At a steady top speed the three are equally loud, within 2 dB. Each car names its model and its engine by keys of the asset manifest. Car 1's engine does not change. Each player hears only their own engine, as today, and none while watching.

- **FR-007** (online; design FR-082, FR-086, spec 013 FR-004 and FR-008, spec 014 FR-003): A page MUST tell the relay its car once, with the nickname, when it joins a room. The car travels as one of the three known values, never as free text. The relay keeps it with the seat, sends it with the room's list of players and stores nothing; the messages sent ten times a second do not change. Every page draws each ghost with the model of that player's car in that player's colour, the followed player's too, with everything else of a ghost as today. A page that says no car or an unknown one joins as today and is drawn as the first car. The models a room needs are loaded when its list names them; until one arrives, its ghost is drawn with a car the page already has, and from then on with its own, also in a race under way.

- **FR-008** (cost and the debug view; constitution III, VII): The first picture MUST wait for no car but the chosen one, and no other car is fetched before the car screen opens or a room needs it. An engine is prepared at most once per page, in at most 3 MB, and not before the car screen shows its car or a race is about to need it; neither that nor a new car holds the picture still for more than 100 ms on the desktop. With eight players and all three models a race draws in no more calls than today, and creates nothing while it runs, but for a model that arrives after its start, which is then drawn from that moment on. With `?debug=1` the snapshot MUST report, on every screen, the chosen car, the car drawn with the sides of its box as FR-005 measures them, and the engine in use and whether it is being previewed; on the car screen its name and buttons as drawn; and online the car of every player and the car each ghost is drawn with. The plan fixes the names in the snapshot contract.

### Key Entities

- **Car**: one of three: a fixed identifier, a name in each language, a model with its colours, an engine character (spec 020). Presentation only.
- **Chosen car**: one more field of the saved settings; a car's identifier.
- **Player of a room** (spec 013): gains the car's identifier, kept by the relay as long as the seat.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-004, FR-007; unit tests): Saved settings with each of the three cars give that car back; with no car, an unknown one, a value of another type or text that cannot be read they give the first car, the other fields as before; storage that throws keeps the choice for the visit. A page's joining message with each car, with none and with an unknown one is accepted, and the room's list gives every page that car, or the first one for the last two; a player who comes back to a held seat keeps the car of the seat, also after a rematch; a status is the same text as before this feature and at most 100 bytes. The list of ghosts to draw, also for a player who watches, gives each one its player's car and colour. The rules take no car, and a race of 10 800 ticks is the same tick for tick whichever car is chosen.

- **SC-002** (FR-003, FR-006; an offline recording made and measured as in spec 020 SC-002, on the same 24 s drive, with the script's blocks for B and C): The bands are those of the first table within spec 020's tolerances (3 dB for the three below 1200 Hz, 4 dB for 1200 to 4000 Hz), and the band above 4000 Hz is at most 6 dB above it. The loudness is that of the second table within 3 dB. At a steady 40 m/s the revs are 3360 for B and 4960 for C, and the loudness at volume 100% is 0.16 of full scale within 2 dB. The note at spec 020's eight moments is the firing note (4 pulses a turn for B, 3 for C) within 3%. With the loudness of 7 to 10 s as the unit no sample exceeds 5 and no two neighbours differ by more than 0.8; with the race's other sounds as in spec 020 the sum stays below full scale; and spec 020 SC-003 holds for both. Engine A still passes all of spec 020's criteria.

  | Engine | Window (s) | Bands, dB against the window's own loudness: 30–120 / 120–400 / 400–1200 / 1200–4000 / 4000–12000 Hz |
  |---|---|---|
  | B | 0.3–1.4, idle | −4.4 / −6.8 / −22.9 / −39.0 / −58.6 |
  | B | 2.0–2.8, accelerating in first | −10.8 / −3.0 / −15.9 / −27.5 / −40.8 |
  | B | 7–10, steady top speed | −13.8 / −2.4 / −15.3 / −28.6 / −44.3 |
  | C | 0.3–1.4, idle | −4.3 / −5.9 / −15.5 / −29.2 / −49.1 |
  | C | 2.0–2.8, accelerating in first | −16.9 / −2.9 / −10.9 / −20.3 / −32.9 |
  | C | 7–10, steady top speed (spec 020 SC-004) | −22.0 / −4.8 / −6.3 / −15.9 / −30.6 |

  | Loudness, dB against 7 to 10 s | 0.3–1.4 s | 2.0–2.8 s | 3.2–3.9 s | 4.4–5.1 s | 11.15–11.5 s | 19.2–21 s |
  |---|---|---|---|---|---|---|
  | B | −4.5 | +2.6 | +2.9 | +3.0 | −5.4 | −4.0 |
  | C | −3.8 | +4.5 | +4.6 | +4.5 | −1.6 | −1.7 |

- **SC-003** (US1, FR-002 to FR-004, FR-008; Web QA with `?debug=1&seed=1` and empty storage, once at 1280 × 720 by keyboard in English, once at 390 × 844 by touch in Portuguese, once at 844 × 390 by touch in English, with the other language read on the car screen of each): The title screen's buttons, with Car, keep spec 021 FR-007's rows and sizes. On the car screen three steps show the three names and cars and come back to the first; at each stop the snapshot reports the chosen, the drawn and the sounding car as the same one, the car's box is inside the screen and overlaps neither the name nor a button, and the level of the engine's own sound is above 0 (the output's would be, with the title music alone). The engine starts within 0.5 s and is over 5 s (± 0.3 s) after it starts; a step during it leaves one engine playing; Back during it ends it within 0.3 s. With the mute on, a step changes the car and the output stays silent. With each car chosen in turn, a reload shows it on the first screen and fetches neither of the other two models before the car screen opens, and Play starts a race with that car and that engine. At 1280 × 720 no wait between two frames in the second after a step is more than 100 ms longer than the longest in the second before the screen opened. The console shows no errors.

- **SC-004** (US2, FR-005; Web QA, each car once, at 1280 × 720 with `?race=1&debug=1&seed=7`, paused and stepped, steering only to keep the car on the road): A screenshot and the snapshot by day (`&tod=0.3`, tick 300), at night (`&tod=0.8`, tick 300), in snow (no `tod`, tick 1600, where the snow's cover is 1) and in fog (no `tod`, tick 9300, where the fog is whole and it is night). At each moment the snapshot reports the car's box within FR-005's bound on every side; at night and in the fog its head and tail lamps shine in full and its own light is at least 0.25; in the snow it leaves tracks. One more screenshot of each car by day and at night at 390 × 844 and 844 × 390. A unit test on the colours as read from the models and the palette checks FR-005's differences.

- **SC-005** (US3, FR-007; Web QA, one online race of two pages with separate storage on the PR preview or the local relay, 1280 × 720 by keyboard with car 2 and 390 × 844 by touch with car 3): In the race, with one page steering aside for a second so that the cars are apart, each page's snapshot reports both players' cars, its own car and engine as the chosen ones, and the other's ghost with the other's car, colour and nickname; a screenshot of each shows it. The sports car's page, reloaded during the race, comes back with the same car on both pages. After both go out at the first sunrise and a rematch starts, both snapshots report the same cars. On the page that was not reloaded, the geometry, texture and shader program counts do not grow from 5 s after the race's first tick to its end. The console shows no errors.

- **SC-006** (US2, FR-001, FR-008; Web QA at 1280 × 720, `?race=1&debug=1&seed=1&tod=0.3`, once with each car, paused at tick 0 and stepped 600 ticks with no key): The three snapshots report the same race, deep-equal, car, traffic and overtakes included. With every car the draw calls, shader programs and lights are no more than on `main` before this feature at the same tick, and the textures at most 2 more.

## Assumptions

- **The constitution comes first.** It lists what the relay forwards in two places, and a player's car is in neither. The plan waits until the owner merges an amendment, 1.1.0 to 1.2.0: MINOR, because what the relay may forward grows, as 1.1.0 was for saved data. This PR does not touch that file. The proposed text adds only the words in bold:
  - Principle I: "a minimal relay for online rooms that forwards each player's race status**, car choice** and quick-message numbers between browsers and lists the rooms open to everyone".
  - Technical Constraints: "the online relay, when it exists, only forwards race status, nicknames**, car choices** and quick-message numbers within a room and lists the rooms open to everyone, and stores nothing".
- The list of saved data needs no change: the car is a setting. Nothing personal is sent: the car is one of three values.
- The build's PR brings `docs/game-design.md` up to date with the owner's decision in issue #85: FR-008 (three cars to choose from, which change only the look and the engine's sound), FR-034 (the chosen car among what is saved) section 7, where the choice of a car leaves the ideas for later and the choice of a colour stays, the decision "A single car in the first version" in section 9, and what travels online in section 11.
- What this spec changes in merged specs: spec 003 FR-003 for the title's buttons, and for the left and right arrows on the car screen only, and for a press within 400 ms of the opening of Options; spec 013 FR-004 and FR-008 for the ghost's model and what the relay forwards; spec 020 FR-006, which shipped engine A only. Also spec 010 FR-001, where the models' own colours stay: two of the kit's paints are drawn in another colour. Everything else of them stands.
- Principle I asks every screen to justify itself: the car screen is the only place where the whole car can be seen while choosing. It adds one button, one screen and no confirmation.
- **The names** are ours: descriptions, with the day's hours of the game's theme in two of them. A web search on 2026-12-18 found no car or maker called by the English names or by "Madrugador".
- **The sizes** were read from the model files on 2026-12-18. `sedan-sports` (1.3 × 2.55 units) and `sports-car` (1.3 × 2.55) at today's scale of 1.5 are 1.95 × 3.83 m, and the pickup (1.5 × 2.95) at 1.3 is 1.95 × 3.84 m. No side is more than 0.04 m from the rules' box. Their heights are 1.65, 1.69 and 1.39 m; no rule reads a height.
- **The colours** were computed on 2026-12-18 from the models' textures and the palette, not measured on a screen. `rose` differs by 47, 60 and 46 from the asphalt, the snow and the slush, and by 36 from the nearest paint of the traffic (a truck's grey); the violet by 77, 97 and 84, and by 38 from the nearest paint of the traffic (the van's second blue, `#5f74ca`); today's orange by 83, 82 and 77, and by 38 from the nearest paint of the traffic (the taxi's yellow). The pickup's own green differs by 4 or less from two traffic cars' greens. `rose` is the only colour of the full palette that meets FR-005 for the pickup and is not an online player's colour. Today's orange was also the traffic `sedan`'s, in the same share of what is seen of each from above, and the flat truck's cab has it too, which the plan found. Both are drawn in the wine red `#7e1022`, 51, 87 and 71 from the asphalt, the snow and the slush, 47, 38 and 85 from the three cars, and 56 from the nearest other paint of the traffic, where the orange was 38.
- **The engines' numbers** are measured on 2026-12-18, outside the repository. The tables of SC-002 come from the output of the script of issue #83, which is not run again. The bounds were tried with the code of spec 020 as it is on `main` and the two blocks as data: it meets all of them. Its largest distances are 2.5 dB in loudness (B accelerating in third), 4.9 dB in the band above 4000 Hz (C in first), 2.7% in the note, 0.66 between neighbours, and a correlation of 0.56 in spec 020 SC-003; with the other sounds and the cues the sum peaks at 0.91 of full scale. Sample C itself reaches 4.8 and 0.63 where spec 020 allows sample A 4 and 0.5.
- The ticks of SC-004 follow from seed 7's stretches (snow from 20 s, fog from 153 s, each at least 15 s) and the ramps of spec 018.
- Two pages cannot show the watching view, since a race ends when one player is left, so the unit tests cover it.
- **The owner judges the looks and the sounds** on the PR's preview: the names, the pickup's colour, how the preview of an engine sounds over the music. This is not a criterion the bots can pass or fail.

## Later

- Choosing or changing the car in a room's lobby, and showing each player's car there.
- Choosing a colour; more cars; cars as rewards.
- Hearing the other players' engines.
- A picture of each car, or its figures, on the car screen.
