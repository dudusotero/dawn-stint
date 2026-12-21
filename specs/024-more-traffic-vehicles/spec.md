# Feature Specification: More vehicles in the traffic

**Feature Branch**: `dudusotero/spec-024-more-traffic-vehicles`

**Created**: 2026-12-21

**Status**: Draft

**Input**: GitHub issue #109, "More vehicles in the traffic: police, ambulance, fire truck and more". The traffic gets six more vehicle models from the Kenney Car Kit, so the road looks less repetitive; the owner picked them on 2026-12-21 and the files came in PR #108. Each new model joins the kind of its size beside today's models, with no change to any rule, footprint or speed: car: `police` and `suv-luxury`, beside `sedan`, `hatchback-sports`, `taxi` and `suv`; van: `ambulance` and `truck-flat` (a flatbed pickup), beside `van`; truck: `firetruck` and `garbage-truck`, beside `delivery` and `delivery-flat`. Today's car stays the only orange vehicle on the road (issue #85); the fire truck stays red. The light bars of the police car, the ambulance and the fire truck stay off: no flashing lights (the owner's decision). Each new model gets the lamps the others get at night (spec 008) and its wheels turn like theirs. The kit's race cars, karts and tractors stay out. Done when all six show up in the traffic of a race, each fitted to its kind's footprint, by day, at night, in snow and in fog, with no console error, at 1280 × 720 and 390 × 844, and the README and CLAUDE.md name the new models where they name the traffic's.

**Context** (read in the code of `main` at `c0a3650` and measured from the model files on 2026-12-21 with a script outside the repo that uses the colour test's own helpers): which model a traffic vehicle shows is a fixed integer hash of the vehicle's id modulo the number of models of its kind, so a vehicle keeps its model for as long as it is drawn and the models of a kind come up about equally often; every model is fitted to its kind's footprint in the rules (width and length exact, height scaled with the width). The six files, width × height × length in model units: `police` 1.50 × 1.31 × 3.12, `suv-luxury` 1.50 × 1.30 × 2.85, `ambulance` 1.50 × 1.80 × 3.25, `truck-flat` 1.50 × 1.30 × 2.75, `firetruck` 1.50 × 1.70 × 3.40, `garbage-truck` 1.60 × 1.60 × 3.45. Each has one material, the kit's texture, with no emissive colour, and 5 to 7 meshes (36 in all). The fire truck's main paint is exactly car 1's orange (`#fa6b41`, a colour difference of 0) and the ambulance's stripe is the same orange (`#f06545`, difference 6, 6% of the ambulance seen from above); both come from the kit's orange cell that `sedan` and `delivery-flat` already have redrawn in wine red `#7e1022`, and with that redraw no orange is left on either. No other paint of the six is within 30 of car 1's orange (the nearest is the `suv-luxury`'s gold `#ffb84c`, at 42; today's taxi is at 38).

## Clarifications

### Session 2026-12-21

- Q: How does a vehicle get one of the new models? → A: As today: a fixed hash of the vehicle's id picks one model among those of its kind, so with the new models in the lists every model of a kind comes up about equally often (a car 1 in 6, a van 1 in 3, a truck 1 in 4) and a vehicle never changes model while drawn. The rules, the ids and the kinds do not change. (auto-answered by agent; decision of the Spec Analyst)
- Q: Which paints of the new models read as car 1's orange, and what are they drawn in? → A: Measured with the rule of the colour test (a paint covering at least 5% of the model seen from above, CIELAB difference under 30 from car 1's orange): the fire truck's body and the ambulance's stripe. Both are drawn in the wine red `#7e1022` that already replaces the same orange on `sedan` and `delivery-flat`, so the fire truck stays red, darker than the kit's. The Spec Analyst asked for "an existing colour of the game's palette"; the manifest says wine red is a colour of the models, not a palette swatch, and the issue asks for the treatment `sedan` and `delivery-flat` have today, so wine red it is (FR-003). (auto-answered by agent)
- Q: Do the police car and the ambulance keep their own colours? → A: Yes: the police car's greys and the ambulance's whites are drawn as the kit draws them; only the ambulance's orange stripe turns wine red. Every new paint also keeps at least 30 from each player car's main paints (spec 022 FR-005): the nearest is the police grey `#75778d`, 36 from car 2's rose. (auto-answered by agent)
- Q: Do the light bars light up at night? → A: No, by day or by night: no flashing, no light, no glow or self-lighting is added to them; they are drawn with the kit's texture like the rest of the body, so at night they are as dark as the body outside the headlight beam (spec 008 FR-004). (auto-answered by agent; the owner's decision in the issue)
- Q: Do the doors, the fire truck's and police car's grill or the garbage truck's arm move? → A: No: they stay as the model has them. Only the wheels turn and the body leans, as on every traffic vehicle (spec 010). (auto-answered by agent)
- Q: How close to the footprint must each model be drawn? → A: The bound today's fitting and its test already set: drawn width and length equal the kind's footprint (car 2.1 × 4.2 m, van 2.25 × 4.6 m, truck 2.4 × 6.0 m), height scaled with the width, standing on the ground. That gives drawn heights of about 1.83 m (police), 1.82 m (suv-luxury), 2.70 m (ambulance), 1.95 m (truck-flat), 2.72 m (fire truck) and 2.40 m (garbage truck), next to today's tallest, the `delivery` at 2.64 m. (auto-answered by agent)
- Q: Is there a cost rule for six more files? → A: Spec 010's: everything is created when the scene loads and reused, so the renderer's geometries, textures and programs never rise during a race. The new models load the way today's do; at a fixed picture the scene keeps 3 lights and the shader programs of `main`, and gains at most what the six files hold (6 textures, 36 geometries) and at most 2 draw calls per drawn vehicle (a new model has at most 7 meshes, today's 5). Spec 008's night and Reduce effects bounds keep holding (FR-006). (auto-answered by agent)
- Q: How does Web QA make each of the six appear? → A: The debug snapshot already names each drawn vehicle's model file. Computed with the core outside the repo, with no key held and the new models after today's in the issue's order: seed 48 draws all six while the snow cover at the car is at least 0.5 by tick 2520, and seed 154 draws all six while the fog is in force by tick 7920, both read every 60 ticks. These were computed, not seen on screen; the plan checks them against the build (SC-003, SC-004). (auto-answered by agent)
- Q: Does the debug snapshot need a new field for this feature? → A: No. Each drawn vehicle already reports its id, kind, model file, drawn length and width, wheels and lean (spec 010's contract), and spec 008's and 009's lamps and fog fields; Web QA reads those (FR-001, SC-003, SC-004). (auto-answered by agent)
- Q: Is the orange judged only from above, or everywhere on the model? → A: The redraw replaces the orange paint everywhere on the fire truck and the ambulance, sides and back included, as it does on `sedan` and `delivery-flat`; the colour test judges the paints seen from above, as it does today (FR-003, SC-002). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A road with more kinds of vehicles (Priority: P1)

A player racing sees, among the cars, vans and trucks of today, a police car, a luxury SUV, an ambulance, a flatbed pickup, a fire truck and a garbage truck, each the size of the vehicles it drives among, so the road looks less repetitive. Nothing about how the race plays changes.

**Why this priority**: It is the whole feature: the owner asked for a more varied traffic.

**Independent Test**: Play a race with a fixed seed and no key held, step the race, and read the snapshot's drawn vehicles until each of the six models has been drawn; compare the race with the same seed on `main`.

**Acceptance Scenarios**:

1. **Given** a race on seed 48 with no key held, **When** it is stepped to tick 2520 and read every 60 ticks, **Then** each of `police`, `suv-luxury`, `ambulance`, `truck-flat`, `firetruck` and `garbage-truck` is drawn at least once, as a vehicle of its kind, with the kind's footprint.
2. **Given** the same seed and the same inputs, **When** the race is run before and after this feature, **Then** every tick's race state is the same.

---

### User Story 2 - Car 1 is still the only orange vehicle (Priority: P1)

The player's first car stays the only orange vehicle on the road: the fire truck is red and the ambulance's stripe is red, in the wine red of today's repainted sedan and delivery truck. The other new paints keep the kit's colours, and every player car still stands out from them.

**Why this priority**: It keeps the owner's decision of issue #85; without it the fire truck would wear car 1's very colour.

**Independent Test**: The colour unit test reads every traffic model's paints from the model files and compares them with the player cars' paints.

**Acceptance Scenarios**:

1. **Given** the fire truck or the ambulance drawn in a race, **When** it is seen, **Then** its body or stripe is wine red, and no part of it is orange.
2. **Given** every traffic model with its redraws, **When** its main paints are compared with each player car's, **Then** every difference is at least 30.

---

### User Story 3 - The new vehicles at night and in the weather (Priority: P2)

At night each new vehicle shows its tail lights like the others, and its light bar stays dark; in the snow and in the fog it whitens and fades like the others; its wheels turn and it casts its soft shadow.

**Why this priority**: The new vehicles must not break the look of the night and the weather that the earlier specs set, but they add nothing new to it.

**Independent Test**: Reach each new model on a seed, then jump the picture to night, and step to a snow and a fog stretch, reading the snapshot's lamps, cover and fog values for the drawn vehicles.

**Acceptance Scenarios**:

1. **Given** a new model drawn, **When** the picture is at night, **Then** its tail lights shine at the night share's brightness, its headlights and brake lamps are as spec 008 gives the others, and its light bar gives no light.
2. **Given** a new model drawn in the snow or in the fog, **When** it is seen, **Then** it takes the same snow tint and fog as the other vehicles at the same distance.

---

### Edge Cases

- A model file that fails to load: as today, a warning once and that model's vehicles are not drawn; the race goes on.
- Reduce effects on: the new vehicles lose their soft shadows like the others and are otherwise drawn the same.
- An online race: every page draws the same vehicle with the same model, since the model follows the vehicle's id.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the models per kind; issue, design FR-023): The traffic MUST draw `police` and `suv-luxury` as cars beside `sedan`, `hatchback-sports`, `taxi` and `suv`; `ambulance` and `truck-flat` as vans beside `van`; and `firetruck` and `garbage-truck` as trucks beside `delivery` and `delivery-flat`, named in the asset manifest. Which model a vehicle shows MUST be chosen as today, from the vehicle's id among the models of its kind, so the models of a kind come up about equally often and a vehicle keeps its model. The kit's race cars, karts and tractors MUST NOT be drawn.
- **FR-002** (rules untouched; constitution III): This feature is presentation only: the kinds, footprints, speeds, lanes, ids, collisions and counts of the traffic MUST NOT change, so the same seed and inputs give the same race tick for tick, offline and online.
- **FR-003** (car 1 the only orange vehicle; issue #85, spec 022 FR-005): Every paint of a new model that reads as car 1's orange MUST be drawn in wine red `#7e1022` wherever it shows on the model, as on `sedan` and `delivery-flat`: the fire truck's body and the ambulance's stripe. Every other paint keeps the kit's colour. With the redraws, every main paint of every traffic model (at least 5% seen from above) MUST differ by at least 30 from each player car's main paints, and wine red by at least 40 from every traffic paint not redrawn.
- **FR-004** (fitted to the footprint, nothing animated or lit): Each new model MUST be drawn with its kind's footprint (car 2.1 × 4.2 m, van 2.25 × 4.6 m, truck 2.4 × 6.0 m: drawn width and length within 0.01 m of it), its height scaled with its width, standing on the road. Its light bar, doors, grill and arm MUST stay as the model has them: no flashing, no light, no glow or self-lighting, no movement, by day and at night.
- **FR-005** (like every other vehicle; specs 005, 008, 009, 010, 018): Each new vehicle MUST have what every traffic vehicle has today: the headlights, tail lights and brake lamps of spec 008 at its own drawn footprint's corners and height, with the same brightness and behaviour (shown in full in the beam, by its tail lights outside it); wheels that turn at its own drawn radius and the lean of spec 010; its soft ground shadow; the snow tint and the fog of specs 009 and 018; and Reduce effects as the others have it.
- **FR-006** (cost and debug view; spec 008 FR-008, spec 010 FR-008, constitution VII): The new models MUST load the way today's traffic models do, at the scene's load, with nothing created during a race. At `?race=1&debug=1&seed=1&tod=0.3`, paused at tick 600 at 1280 × 720, the scene MUST hold 3 lights and no more shader programs than `main` before this feature, at most 6 more textures and 36 more geometries, and at most 2 more draw calls per drawn vehicle; at `tod=0.8` the draw calls MUST stay at most 1.25 times those by day, and with Reduce effects on no more than with it off. Over a 3-minute race the geometry, texture and program counts MUST never rise above those read at 5 s. The debug snapshot keeps its fields: each drawn vehicle's model file name tells which model it shows.

### Key Entities

- **Traffic model**: one vehicle model of the kit, its kind (car, van or truck) and, for some, a paint redrawn in wine red. It decides only what a vehicle looks like, never where it is or how it moves.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002, FR-004; unit tests): The manifest's traffic lists hold exactly 6 car models, 3 van models and 4 truck models, the six new ones among them and no race car, kart or tractor; the fitting test draws every one of the 13 at its kind's footprint; the core's tests pass unchanged and nothing under the core changes, so a seeded race is the same tick for tick.
- **SC-002** (FR-003; unit test): The colour test covers all 13 traffic models; the redrawn ones are exactly `sedan`, `delivery-flat`, `ambulance` and `firetruck`, each with wine red or a tone of it within 5 of it among its main paints (the ambulance's redrawn stripe, from a darker row of the cell, is `#780f20`, 2 from wine red); every main paint of every traffic model differs by at least 30 from each player car's main paints, and wine red by at least 40 from every paint not redrawn.
- **SC-003** (US1, US2, US3; Web QA once at 1280 × 720 by keyboard on the production build): `?debug=1&seed=48`, `__dawn.pause()`, open the race with the keyboard through Play, then with no key held `step(60)` up to tick 2520, reading the snapshot each time. Each of the six models appears in `drawnVehicles` with its kind's length and width, while `race.weather.cover` is at least 0.5 (snow). When each first appears, `setTimeOfDay(0.3)` shows it by day (fire truck and ambulance stripe wine red, no orange but car 1) and `setTimeOfDay(0.8)` at night, where the snapshot gives it tail lights at the night share's brightness and the screenshot shows its light bar dark; its wheels report a spin above 0. No console error.
- **SC-004** (US1, US3; Web QA once at 390 × 844 by touch on the production build): `?debug=1&seed=154`, `__dawn.pause()`, open the race by tapping through Play, then with no key or finger held `step(60)` up to tick 7920. Each of the six models appears in `drawnVehicles` while `race.weather.now` is fog, faded as the snapshot's `fogHidden` and the fog's distances say, with tail lights at the night share's brightness. No console error.
- **SC-005** (FR-006; Web QA once): At `?race=1&debug=1&seed=1&tod=0.3`, paused at tick 600 at 1280 × 720, the renderer reports 3 lights, no more programs than `main` at the same point, at most 6 more textures, 36 more geometries and 2 more draw calls per drawn vehicle; at `tod=0.8` the draw calls are at most 1.25 times those by day, and no more with Reduce effects on than off. A 3-minute race from `tod=0.5` ends with the geometry, texture and program counts no higher than those read at 5 s.

## Assumptions

- The new models are added after today's in each list, in the issue's order (`police`, `suv-luxury`; `ambulance`, `truck-flat`; `firetruck`, `garbage-truck`). The seeds and ticks of SC-003 and SC-004 depend on that order and on today's model choice; if the build orders them otherwise, its plan names the seeds that work, checked the same way.
- The seeds 48 and 154 were found by stepping the core with no input outside the repo and applying today's model choice to the vehicles inside the drawn window (26 m behind to 116 m ahead of the car); a car with no key held crashes often, which keeps it slow while the traffic passes. Nothing was seen on screen.
- The sizes, paints and colour differences in Context and Clarifications were measured from the model files; the texture, geometry and draw-call deltas of FR-006 were read from the files and the code (one texture per file, one geometry per mesh, one draw call per mesh), not measured on a renderer.
- The README names no traffic model today (searched on 2026-12-21), so only CLAUDE.md names the new ones; the build's PR also fixes CLAUDE.md's Car Kit sizes (now up to 1.6 units wide, 3.45 long and 1.8 high) and says that `garbage-truck`'s `trash` is a child of `body`, as the review of PR #108 asked. The README's Roadmap follows the factory's usual rule.
- Wine red stays a colour of the models, not of the palette, as the manifest has it today.

## Later

- A rule of its own for the police car.
- Flashing light bars, emergency lights at night and sirens.
- Opening doors, a moving garbage-truck arm or any other animated part.
- The kit's race cars, karts, tractors and its other models.
- A fire-engine red of its own for the fire truck, brighter than wine red, if the owner wants it.
