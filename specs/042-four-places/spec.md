# Feature Specification: Four places along the road

**Feature Branch**: `dudusotero/spec-171-four-places`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #171, "Four places along the road: countryside, beach, desert and city", with the decisions the owner approved on 2026-12-30 ("What the owner approved" and "Details to keep" are decided and not reopened here). The draft pull request #170 is the owner's playable prototype and the reference for the look; it is not merged.

**Context** (read in the code of `main` at `c27c72c`): the landscape is `src/core/scenery.ts`, a pure function of the seed and the road (six kinds in four slot families, each object from an integer hash of the seed, its slot and its side; trees and rocks 5 to 14 m beyond the barrier's inner face, furniture 1.5 to 2 m beyond the outer face, buildings 25 to 60 m out, everything at most 6 m tall), read by no rule, with no field in `RaceState`. The road is 3 lanes of 3.5 m (to ±5.25 m from the centre line), a 2.5 m shoulder, the barrier's inner face at 8.0 m and its outer face at 8.3 m. The horizon's mountains rise at most `MOUNTAIN_HEIGHT` (0.05 of the viewport's height) above the horizon line, with the stars kept `STAR_GAP` (0.01) above their peak (`src/render/backdrop-layout.ts`). The palette (`src/assets/palette.ts`, id `dawn-1`) has exactly 32 swatches, its limit set by spec 010 FR-001 and `tests/assets/palette.test.ts` ("has at most 32 named colours"); light colours (sky, sun, moon, stars, lamps, beam, fog) keep their own tables. The race day's phases are `src/core/day-clock.ts` (night from tick 7 020 of the day, 117 s, to the sunrise); the pace is 40 m/s, 7 200 m a race day (`src/core/difficulty.ts`). There are 23 achievements (`ACHIEVEMENTS` in `src/core/achievements.ts`, `nervesOfSteel` last); spec 041 (merged as a spec, build pending under #167) adds `headStart` and `onARoll`, 25 in all. Online, every page of a room races the room's seed (`RaceParams`, `src/net/protocol.ts`) and `isAwayState` checks `RaceState` with exact keys. The prototype (#170) measured at most 12 draw calls more than production at the same picture (coast at night, worst case), 3 lights, and one shader program compiled the first time a beach or a city shows (spec study notes, Playwright on the #170 preview at 1280 × 720 and 390 × 664).

## Clarifications

### Session 2026-12-30

- Q: When has the car "entered" a place, for the achievements and the debug view? → A: On the tick the new place's share at the car's road distance reaches one half, the middle of the 300 m change (150 m into it); the start place counts as entered on the race's first tick (FR-001, FR-007). (auto-answered by agent)
- Q: Does "Grand tour" ("cross the four places in one race") count on entering the fourth place or on leaving it? → A: On entering the fourth distinct place of the race, at about 5.3 to 5.8 km from a normal start, late on day 1 at the pace; flagged for the owner's look at the release candidate (FR-007). (auto-answered by agent)
- Q: What is "at night" for "City lights"? → A: The rules' night phase of the race day (from 117 s of the day to the sunrise), from the race's own tick, never the debug `?tod` offset (FR-007). (auto-answered by agent)
- Q: How tall may the city's skyline and the other new outlines be? → A: The city's skyline keeps the prototype's height: its towers up to 1.15 times today's highest mountain peak (0.0575 of the viewport above the horizon line, under the star band, which starts at 0.06) and its thin antennas up to 1.38 times (0.069); the beach's and the desert's outlines no higher than the peak (0.05); the stars drawn behind every outline (FR-004). (owner's decision, [issue #171 comment](https://github.com/dudusotero/dawn-stint/issues/171#issuecomment-8214817192); first auto-answered as "no higher than the peak")
- Q: Does the ground change colour for the whole screen at once or along the road? → A: Along the road: each point of the ground takes the colour of the place at its own road distance, blended over the 300 m change, as the objects and the shore are, so farther ground turns a little ahead of nearer ground with no line across the road, as the snow already does (FR-002). (auto-answered by agent)
- Q: Is the coast's ground sand on both sides, and what of another place may stand on the beach during a change? → A: The ground is the prototype's light coastal grass; the sand is a strip on the right, from the shoulder's edge to the waterline and at most 13 m wide, which comes and goes with the sea; on the right, an object of another place that would stand on the sand or in the sea gives way to the coast's (FR-002, FR-003, FR-004). (owner's decision, [issue #171 comment](https://github.com/dudusotero/dawn-stint/issues/171#issuecomment-8218202679); the first build drew sand on both sides)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The road goes somewhere (Priority: P1)

A player starts a race in the countryside of today. About 45 seconds later, at full speed, the trees give way one by one to palm trees and umbrellas, the ground turns to a lighter grass, a strip of sand and the sea slide in from the right and the mountains sink while low hills with two islands and a lighthouse rise. Later the road crosses a desert with mesas on the horizon and a city with a skyline, pavements and street lamps, in an order of its own for each seed. Nothing about the race changes: the same cars, radars and canisters come at the same places, the sun and the sky are today's, and nothing beside the road hides the road.

**Why this priority**: it is the point of the issue: the race becomes a journey and the player wants to see what comes next.

**Independent Test**: seeded unit tests of the order, the change and the objects (SC-001 to SC-003) and, in the browser, each place at three times of day and one change in real time (SC-005).

**Acceptance Scenarios**:

1. **Given** any seed, **When** a race starts (`?debug=1&seed=<n>`, Play), **Then** the snapshot's `race.place.now` and `places` drawn place are `country`, the mountains' outline share is 1 and every other outline's 0, and the landscape objects drawn are those of `main` at the same address.
2. **Given** a race paused before its first change, **When** it is stepped to `race.place.ticksToChange` and on through the 300 m of the change (7.5 s at 40 m/s), **Then** `race.place.share` rises from 0 to 1 by at most 0.01 between two ticks, the drawn ground colour, objects, shore offset and horizon outline shares (`places` block) change gradually, and `race.place.now` turns to the next place on the tick its share reaches 0.5.
3. **Given** the same seed on two page loads at two screen sizes, **When** both are stepped with the same keys, **Then** they report the same places at the same distances and the same race state at every step, deep-equal to the race state `main` gives before this feature.
4. **Given** `?debug=1&race=1&seed=1&place=coast` (or `desert`, `city`), **When** the page opens, **Then** that place is drawn everywhere on the page and the rules' `race.place` is unchanged.

---

### User Story 2 - Every place lives through the day, the weather and Reduce effects (Priority: P2)

At sunset the city's windows and street lamps light up, the street lamps' pools fall on the pavement and never on the lanes, and on the beach the lighthouse's lamp turns. In the snow the sand, the desert and the roofs whiten but the sea stays blue; in the fog the far outlines, the lit windows and the lighthouse fade like the mountains. With Reduce effects on, every place looks the same but the foam and the lighthouse stand still.

**Why this priority**: the living horizon and the weather are the heart of the game (constitution VIII); a place that ignores them breaks it.

**Independent Test**: Web QA of each place at midday, sunset and night, the beach in the snow, the city in the fog and Reduce effects on (SC-005), with the counts of SC-006.

**Acceptance Scenarios**:

1. **Given** `?debug=1&race=1&seed=1&place=city&tod=0.8`, **When** the race is drawn, **Then** `places.windowsLit` and `places.lampPools` are above 0, every lamp pool lies wholly beyond 5.25 m from the centre line, the renderer reports 3 lights, and `night.sceneLevel` and the headlights' `road10` and `road20` equal `main`'s at the same address.
2. **Given** the beach in the day's snow, **When** the snow's cover at the car is 1, **Then** the sand and the beach's objects are drawn white as the countryside's are and the sea keeps its colours.
3. **Given** the city in the day's fog, **When** the fog's amount is 1, **Then** the skyline, the lit windows beyond the fog's reach and the lighthouse (on the beach) are hidden as the mountains are.
4. **Given** Reduce effects on, **When** the beach is drawn at night, **Then** the foam line does not move between ticks, the lighthouse's lamp is lit steadily, and every place object is drawn as with Reduce effects off.

---

### User Story 3 - Two achievements for the journey (Priority: P3)

The achievement list, now 27, has "Grand tour" for crossing the four places in one race and "City lights" for entering a city at night.

**Why this priority**: it gives a reason to drive far and late, and tells the player the places exist.

**Independent Test**: unit tests of each achievement at its tick and one case short of it (SC-004).

**Acceptance Scenarios**:

1. **Given** a race that has entered the countryside, the beach and the desert, **When** the car enters the city, **Then** "Grand tour" is earned on that tick; entering only three places does not earn it.
2. **Given** a race in the night phase of its day, **When** the car enters a city, **Then** "City lights" is earned on that tick; entering a city at dusk does not earn it.

---

### User Story 4 - The same place for everyone in a room (Priority: P4)

In an online room of two, both players see the beach begin at the same point of the road; a player watching after being eliminated sees the place of the player followed.

**Why this priority**: the issue's rule that the place depends on the seed and the distance only, so a room shares one world.

**Independent Test**: one online race with two pages (SC-006).

**Acceptance Scenarios**:

1. **Given** an online room of two, **When** both cars reach the same road distance, **Then** both pages report the same `race.place` there, and no message of the online protocol changed.

### Edge Cases

- A change that falls on a curve, in the snow or the fog, or on a speed trap's stretch: it runs the same way; the trap's sign, its officer (and the officer's leap) and the canisters stay clear of every place's objects.
- A ghost far ahead in another place: it is drawn on the viewer's road at its own distance, among the viewer's places at that distance, which are the same as its own.
- A race started with the debug `?day=<n>` starts at that day's distance and so in the place found there, not always the countryside.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the order of the places, a pure function)**: The road MUST cross four places, `country` (the countryside of today), `coast` (the beach), `desert` and `city`, cut into slots of 1 800 m on average. Slot 0 is always `country`, so every race starts in the countryside. The border between slot k − 1 and slot k (k ≥ 1) starts at k × 1 800 m plus a whole number of metres from −250 to +250 drawn from the seed and k, and the change into slot k runs over the 300 m that follow, so a place lasts 1 300 to 2 300 m from the start of one change to the start of the next (45 s at full speed on average). The slots form groups of four (slots 4b to 4b + 3): each group holds each place once, in an order drawn from the seed, group 0 with `country` first, and the first place of a group is never the last of the group before, so no place follows itself. The place at a road distance (the place it is in, the place it changes to and the share of the change, 0 to 1, eased so it starts and ends smoothly) MUST be a pure function of the seed and the distance only, in `src/core/`, with deterministic integer arithmetic and an integer hash of its own (its own salts), consuming nothing from the road's, the traffic's, the weather's, the scenery's, the radars', the canisters' or any other stream: the road, the traffic, the radars, the canisters, the weather and the day MUST be the same for the same seed and the same keys as before this feature, and every page of an online room sees the same place at the same distance. No rule reads the place, `RaceState` MUST gain no field (so `isAwayState` and the online protocol stay unchanged), and only the achievements' tracking beside the race reads it. The car has entered a place on the tick the place's share at the car's road distance reaches 0.5 (150 m into the change); the start place counts as entered on the race's first tick. The first screen's picture, the title drive and the car screen MUST always draw the countryside.
- **FR-002 (the change, never a cut)**: Over each 300 m change, without a cut: the ground's colour MUST follow the place at each point's own road distance, blended along the change, so farther ground turns a little ahead of nearer ground with no line across the road; the objects MUST be exchanged one by one, each slot and side of the landscape taking the old place's or the new place's object by its position in the change, save that on the right an object of another place that would stand on the sand or in the sea gives way to the beach's; the beach's sand and shore MUST come in from the right as the beach's share grows and go out the same way; and the outline on the horizon MUST sink while the next one rises, both following the place a little ahead of the car (60 m, the prototype's). The sun, the moon, the stars, the sky's colours and the light MUST be today's in every place.
- **FR-003 (what each place shows)**: Each place MUST show what the owner approved, with the prototype #170 as the reference for the look:

  | Place | Ground and beside the road | On the horizon |
  |---|---|---|
  | `country` | today's ground and landscape, unchanged (spec 010) | today's mountains |
  | `coast` | light coastal grass; on the right a strip of sand from the shoulder's edge to the waterline, at most 13 m wide, and the sea, its waterline about 8 m beyond the right barrier's outer face (wobbling by up to about 1.7 m), close enough that the sea is on screen right of the road on an upright phone (390 × 664); a line of foam that moves over the wet sand and a second one out on the water; palm trees on both sides, umbrellas and kiosks on the sand and nowhere else, sailing boats on the sea; houses on the left | low hills, two islands and a lighthouse whose lamp turns at night |
  | `desert` | ochre ground; cacti, red rocks, dry bushes, wind pumps and adobe houses | flat-topped mesas |
  | `city` | pavements on both sides; street lamps, bus stops, planted trees and rows of low buildings | a skyline |

  The new places' models (the prototype's 33 or their equivalent) MUST be the game's own, built in code, nothing downloaded, each reached through its own asset manifest key of the code kind (as `road.barrier` is), so a model can be replaced without changing game code (constitution II); no sign, shop or building carries text, a real-world sign or a logo. The countryside keeps its Kenney models unchanged. The objects' placement MUST be a pure function of the seed and the road in `src/core/` beside today's landscape (`scenery.ts`), read by no rule.
- **FR-004 (clear of play and of the sky)**: Every place's object MUST stand wholly beyond the barrier's outer face (8.3 m from the centre line), so nothing beside the road causes a crash, at most 6 m tall, and never overlap another object, the trap sign's room (spec 026/031), the officer's footprint or the place its leap over the barrier lands (spec 031); the beach's land objects stay on the land side of the waterline and its boats on the sea. Spec 010 FR-005's bands and heights hold in the countryside; in the city the low buildings may stand from 4 m beyond the barrier's outer face, at most 6 m tall (spec 010's rule that nothing taller than 6 m stands within 25 m of the outer face still holds). On the picture as drawn at 1280 × 720, 390 × 844, 844 × 390 and 390 × 664, with the car anywhere from barrier to barrier, no object's drawn outline MAY overlap the road between the barriers' inner faces from the car's line to 40 m ahead, nor the drawn box of any vehicle, canister, the radar's sign or its officer, and no object MAY rise above the horizon line by more than half the horizon's height share (spec 010 FR-005's measure). The window drawn around the car keeps spec 010's cap of 160 objects. On the horizon, the beach's and the desert's outlines MUST NOT rise above today's highest mountain peak (`MOUNTAIN_HEIGHT`, 0.05 of the viewport above the horizon line); the city's skyline keeps the prototype's height, its towers at most 1.15 times that peak (0.0575 of the viewport, under the star band, which starts `STAR_GAP` above the peak, at 0.06) and only its thin antennas higher, at most 1.38 times the peak (0.069). The stars MUST be drawn behind every outline, as they are behind the mountains, so no star shows in front of a hill, a mesa, a tower or an antenna, and the horizon stays on screen at those four sizes (constitution VIII).
- **FR-005 (night, weather and Reduce effects)**: At night (spec 008's drawn night share) the city's windows MUST light up and its street lamps light pools on the pavement, every pool wholly beyond the lanes (more than 5.25 m from the centre line), so the road in the lanes is as dark as today; no light is added (3 lights). The beach's lighthouse lamp MUST turn at night, seen as one flash every 4 s (240 ticks) from the drawn tick, while the beach's outline is wholly risen (its share above 0.98, the prototype's). The snow (spec 018's cover) MUST whiten the sand, the desert's ground, the pavements, the roofs and every place object as it whitens today's landscape, and never the sea. The fog MUST hide the far outlines, the lit windows, the lamp pools beyond its reach and the lighthouse as it hides the mountains. With Reduce effects on, every place MUST keep its look and what moves by itself MUST stand still: the foam is drawn at one fixed place and the lighthouse's lamp is lit steadily at night; the draw calls with it on are no more than with it off. Window, lamp, pool and lighthouse colours are light colours (spec 010 FR-001) and are drawn unlit; every other place object is lit by the key and sky lights and has the landscape's soft ground shadow.
- **FR-006 (the palette grows by a table per place)**: The palette MUST stay one named palette (a new id, for example `dawn-2`): today's 32 swatches unchanged, plus one table for each new place (`coast`, `desert`, `city`) of at most 12 swatches each, so at most 68 in all. Every surface colour of the new places (ground, sand, sea and foam, pavements, every code-built model) MUST be a swatch of its place's table or of the base 32. Light colours keep their own tables outside the palette. This replaces spec 010 FR-001's and SC-004's "at most 32 colours" and the test that pins it.
- **FR-007 (two achievements)**: Two achievements MUST follow spec 041's `onARoll`, bringing the list to 27, earned only from the race's states on the ticks of a race the player drives (never the title drive, a watched race or `?race=1`), with their tracking beside the race and never in `RaceState`: `grandTour`, "Grand tour" / "Volta completa", "Cross the four places in one race" / "Atravesse os quatro lugares em uma corrida", on the tick the car enters the fourth distinct place of the race (FR-001's "entered"); `cityLights`, "City lights" / "Luzes da cidade", "Enter a city at night" / "Entre em uma cidade à noite", on the tick the car enters a city while the race day is in its night phase (from tick 7 020 of the day, 117 s, to the sunrise), read from the race's tick and never the debug `?tod` offset. Every new string MUST be in `src/ui/text.ts`, in English and Portuguese.
- **FR-008 (debug view, budget and docs)**: With `?debug=1` the snapshot MUST report `race.place` (the place now, the old and the new place of a change under way, the share, the metres to the next change's start and the ticks to it at 40 m/s, so `step(n)` reaches it), a `places` block as drawn (the place drawn, the ground's colours, each outline's share and its highest point above the horizon line as a share of the viewport (for the city, its towers' and its antennas' apart), whether the stars are drawn behind the outlines, the shore's offset, the sea on screen, windows lit, lamp pools with their nearest distance from the centre line, the lighthouse lit, the foam moving), each landscape object's place, the landscape's count of objects overlapping the road ahead, a vehicle, a canister, the radar's sign or its officer (spec 010's measure, widened), and the achievements' progress (the places entered); `?place=<country|coast|desert|city>` (with `?debug=1`) draws that place on the whole page, presentation only, the rules' place and the achievements untouched; the plan fixes the names in a debug contract and finds and pins with tests quick addresses (`?debug=1&seed=<n>`, with `?day=<n>` where it helps) for a first change into each place and a city entered at night. At the same picture (seed, tick, `tod`, screen size) the race MUST draw at most 12 draw calls more than `main` before this feature, keep 3 lights and keep spec 008's night bound (night at most 1.25 times day); every place's geometries, textures and shader programs MUST be made and compiled at load, so `renderer.programs` is the same from the race's first frame through a first change into each of the four places, and over a 3-minute race the geometry, texture and program counts never rise above those read at 5 s. The build PR MUST update `docs/game-design.md` (the vision's and User Story 3's line of mountains and User Story 6's whitening mountains, FR-037's count to twenty-seven citing specs 041 and 042, FR-070's one palette with a table per place, FR-072's landscape by place, a **Place** key entity and the starting values of section 8), the README (the landscape text, the count of achievements and the Roadmap) and the agent guide (`CLAUDE.md`), and close the draft PR #170 when it opens. `CREDITS.md` gets no entry, since nothing third-party is added.

### Key Entities

- **Place** (pure, from the seed and the road distance; not in `RaceState`): one of `country`, `coast`, `desert`, `city`; at any distance the place, the place it changes to and the share of the change.
- **Place object** (pure, beside today's landscape): a code-built model of a place with its kind, side, road distance, distance beyond the barrier and height, its slot taken from the old or the new place during a change.
- **Place table** (in the palette): up to 12 named surface colours of one new place, beside the base 32.
- **Places look** (presentation only): the drawn ground colours, outline shares, shore, night lights, lighthouse and foam, derived from the place and the drawn tick.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001; unit tests): over 200 seeds and the first 40 km of each: slot 0 is `country`, every group of four holds each place once, no place follows itself across slots, every change starts within 250 m of its slot's k × 1 800 m and lasts 300 m, every place lasts 1 300 to 2 300 m from change start to change start, the share changes by at most 0.005 per metre (the eased change's steepest slope, 1.5 / 300 m), the same seed gives the same places, two seeds give different orders, and queries in any order and over overlapping stretches agree.
- **SC-002** (FR-001; unit tests): a race with the same seed and the same keys, driven over at least two race days through traffic, a radar and canisters, ends with a `RaceState` deep-equal to a fixture taken from `main` before this feature; the places and their objects never change it; `isAwayState` accepts the state unchanged.
- **SC-003** (FR-003, FR-004, FR-006; unit tests): over 200 seeds and the first 20 km of each, every place object stands wholly beyond the barrier's outer face, at most 6 m tall, with no footprint overlapping another, the trap sign's room or the officer's footprint and leap; the beach's land objects lie on the land side of the waterline and its boats beyond it; no window holds more than 160 objects; the countryside's objects at countryside slots are those of `main`. The palette has 32 base swatches unchanged plus three tables of at most 12, and every surface colour constant of the code-built place models, ground, sand, sea, foam and pavements is a swatch.
- **SC-004** (FR-007; unit tests): "Grand tour" is earned on the tick the fourth distinct place is entered and not after only three; "City lights" is earned on entering a city in the night phase and not on entering one at dusk; the list has 27 entries in both languages.
- **SC-005** (FR-002 to FR-005, FR-008; Web QA, each once): at 1280 × 720 with the keyboard and at 390 × 664 and 844 × 390 by touch: one picture of each place at midday, at sunset and at night (`?place=`, `tod` 0.3, 0.58 and 0.8), one change from place to place as a sequence of screenshots in real time (not only `step()`), the beach in the snow and the city in the fog, the beach at night with Reduce effects on (foam and lighthouse still); at every picture the snapshot reports 0 objects overlapping the road ahead, a vehicle, a canister, the radar's sign or its officer, each outline's highest point within its limit (the beach's and the desert's at most the mountains' peak, 0.05 of the viewport above the horizon line; the city's towers at most 1.15 times it, 0.0575, and its antennas at most 1.38 times, 0.069), the stars drawn behind every outline with no star showing in front of an outline in the night pictures, the horizon on screen, and on the beach at 390 × 664 the sea on screen; one more picture of the city at midday at 390 × 844 shows the horizon on screen with the skyline's towers under the star band; no console error.
- **SC-006** (FR-001, FR-005, FR-008; Web QA once, counts from the snapshot): at `?debug=1&race=1&seed=1`, paused at tick 600 at 1280 × 720, for each `?place=` at `tod` 0.3 and 0.8, the draw calls are at most `main`'s at the same address plus 12, with 3 lights, night at most 1.25 times day, and Reduce effects on no more than off; in one race the shader program count is the same from the first frame through a first change into each place; in an online room of two both pages report the same place at the same road distance.

## Assumptions

- The owner's decisions of 2026-12-30 in issue #171 (the four places and what each shows, the countryside first, about 1.8 km each a little more or less, groups of four with each once and no place following itself, the change over about 300 m with no cut, the two achievements and their names, no rule change, the living horizon, nothing hiding the road, the night as dark on the road, snow and fog in every place, Reduce effects, the palette growing by a table per place, the models built in code, the title screen and car screen in the countryside, the measured budget) are taken as written and not reopened.
- The prototype's numbers are kept: slots of 1 800 m, each border moved by up to ±250 m, a 300 m eased change; "a little more or less each time" is read as 1 300 to 2 300 m per place. (auto-answered by agent)
- The new places use models built in code for this game, nothing downloaded; the countryside stays as today with its Kenney models. For the beach, the desert and the city this supersedes the owner's earlier choice of Kenney's Nature Kit and City Kits for the landscape (spec 010 FR-006, design section 10's "Kenney kits as the base"), as the issue decides. (from the issue)
- "Entered" is the middle of the change (share 0.5 at the car's distance), one crisp tick for the achievements and the debug view. (auto-answered by agent)
- "Grand tour" counts on entering the fourth distinct place, not on leaving it, so it comes late on day 1 at the pace (about 5.3 to 5.8 km). A visible default the owner may change after the release candidate. (auto-answered by agent)
- "City lights" reads the rules' night phase (117 s of the day to the sunrise), like "Done by sunset"'s 117 s, from the race's tick only, as spec 009's weather does. (auto-answered by agent)
- The city's skyline keeps the prototype's height: towers up to 1.15 times today's highest mountain peak, thin antennas up to 1.38 times; the beach's and the desert's outlines keep the peak as their limit; the stars are drawn behind every outline. Compared side by side at 390 × 664 and 1280 × 720, by day, at dusk and at night, a skyline held to the mountains' height stopped reading as a city; the towers stay under the star band (0.0575 against 0.06 of the viewport) and only the antennas pass it (0.069), so the sky keeps what it has today. (owner's decision, [issue #171 comment](https://github.com/dudusotero/dawn-stint/issues/171#issuecomment-8214817192))
- The ground's colour follows the place at each point's own distance, not the prototype's single colour for the whole ground keyed 15 m ahead of the car; both are "never with a cut", and along the road matches "as the weather already does". (auto-answered by agent)
- Each new place's table holds at most 12 swatches (the prototype used about 105 surface colours, of which only about 10 were existing swatches; a sea needs about 4 with blending between vertices); the place models reuse base swatches where close. (auto-answered by agent)
- A race started with the debug `?day=<n>` starts in the place at its distance; "every race starts in the countryside" is about races from the start line. (auto-answered by agent)
- No protocol, relay or away-state change: every page computes the place from the room's seed and the distance; ghosts are drawn in the viewer's places at their own distance and a watching player sees the followed player's place. (auto-answered by agent)
- The constitution needs no amendment: it has no palette size, no swatch count and no Kenney rule (the 32 is spec 010's and its test's; Kenney as the base is in `docs/game-design.md` and the agent guide); original code-built models with manifest keys meet principle II, a pure function of the seed and the distance outside `RaceState` meets III, the relative draw-call budget and Reduce effects meet VII, and the unchanged sky with outlines no higher than today's peak meets VIII.
- Frame times are not measured in headless Chromium (information only); the owner's check on a phone's screen with the processor slowed down four times is made on the release candidate. (from the issue)
- Release: the owner approved working through this and the next issues of the queue without waiting (2026-12-30); this issue gets a version of its own and nothing waits for it to be published; the owner sees the release candidate and may still change the look. (from the issue)

## Changes to earlier specs

- Spec 010 FR-001 and SC-004 ("one palette of at most 32 colours") and `tests/assets/palette.test.ts`'s limit: replaced by FR-006 (32 base swatches plus a table of at most 12 per new place). FR-001's rule that every landscape object is lit holds except for the light colours of FR-005 (windows, lamps, pools, lighthouse).
- Spec 010 FR-004 (six kinds along every 500 m) and FR-005 (bands and heights): hold in the countryside; the other places have their own objects (FR-003) and the city's low buildings their own band (FR-004), with the 160-object cap, the no-overlap rule and the on-screen measure kept everywhere.
- Spec 010 FR-006 (Kenney's Nature Kit and City Kits for every landscape kind): holds in the countryside; the new places use code-built models with manifest keys (FR-003).
- Specs 021 / 027 / 033 / 036 / 039 / 041 and `docs/game-design.md` FR-037: 27 achievements instead of 25.
- Spec 001 / 004 (the horizon's line of mountains): the horizon shows the outline of the place ahead; the beach's and the desert's no higher than today's mountains, the city's towers up to 1.15 times their peak and its thin antennas up to 1.38 times, with the stars behind every outline (FR-004).

## Notes for the plan

- The plan waits until #167's build (spec 041) ends: plans and builds run one at a time per repo (RULES.md, Pipeline), and the two new achievements follow 041's two. This spec was written on Spec Kit 1.5.1.
- Hooks: `src/core/scenery.ts` (`landscapeBetween`, `landscapeWindow`, the trap sign's room) for the place objects; a new pure `src/core/places.ts`; the shore's wobble through `src/core/trig.ts` (no `Math.sin` in the core); `src/render/backdrop.ts` and `backdrop-layout.ts` for the outlines; `bend.ts` (`applyBend`'s snow and fog) for the ground, sand, sea and pavements; `landscape.ts` for the instanced place models; `night.ts` for the windows and pools; `src/assets/palette.ts` and `manifest.ts`; `src/core/achievements.ts` (`Tracking`) and `src/ui/text.ts`; `src/debug/flags.ts` for `?place=`.
- The prototype's shortcuts are not to be carried over: module-level mutable state in the core (`forcePlace`), an order computed by recursing back to group 0 on every query (the place at any distance must cost the same bounded work), floating-point borders (integers like the rest of the core), colours outside the palette, Reduce effects unhandled, no tests.
- Size: one feature with one version; the plan may cut two slices (for example the order, the change, the desert and the beach first; the city, its night and the achievements second), but each slice keeps FR-001's order whole.
- Risk: normal for rendering; high for the core's purity and identical races (SC-002). Labels `ui` and `core`.

## Later

- Sounds of the places (waves, a city's hum, desert wind).
- Place names on screen or on road signs; the places reached on the result screen or the online standings.
- Traffic, police or radar looks per place; weather of its own per place.
- Moving life (birds, boats sailing, people) and a lighthouse beam sweeping the sea.
- The title screen or the car screen in other places; choosing a place.
- More places; bridges, tunnels, a road through the city's streets.
- Online achievements about places.
