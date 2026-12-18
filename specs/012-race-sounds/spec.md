# Feature Specification: Sounds and the ambience of each hour

**Feature Branch**: `dudusotero/spec-11-sounds`

**Created**: 2026-12-17

**Status**: Draft

**Input**: GitHub issue #11, "Sounds and the ambience of each hour" (roadmap slice 11 of `docs/game-design.md`, section 12: User Story 9, sounds, design FR-074). No music during the race. Engine, wind, tyres, the crash, the barrier, the cues for the target met and the turn of the day, and an ambience for each hour of the day. Volume and mute already exist in the options (the start screen, #22, spec 003) and apply to these sounds too. Sounds are original or under a license recorded in `CREDITS.md`; the owner names the packs.

## Clarifications

### Session 2026-12-17

- Q: Where do the race's sounds come from while the owner has not named a pack (sounds made in code, Kenney CC0 audio packs, or packs the owner names)? → A: Pending the owner (the Spec Analyst is asking). Default if no answer comes: sounds generated in code, original and with no files. The spec does not depend on the answer: every sound sits behind its own manifest key (FR-007), a key with no file plays the sound made in code, and a file added later must be original or licensed and recorded in `CREDITS.md`. (auto-answered by agent; assumption)
- Q: Which ambiences are there, given that the design names birds at dawn and crickets at night and the issue asks for one for each hour? → A: Four, one for each phase of the day clock of spec 004: sunrise (birds), daylight (the countryside by day), dusk (the evening) and night (crickets). (auto-answered by agent; assumption)
- Q: When and how fast does one ambience give way to the next? → A: Over the 6 s of race time (360 ticks) before each phase begins, following the time of day the sky shows, so the new hour's ambience is at full level on the phase's first tick, matching the picture; a race starts with the sunrise ambience alone. 6 s is this spec's own number. (auto-answered by agent; assumption)
- Q: Does the title theme stop at once or fade when the race starts? → A: It fades, exactly as spec 003 already does at Play (silent within 1 s of the press); nothing about the music changes in this slice. (auto-answered by agent)
- Q: When do the tyres sound, and how do the shoulder, snow and braking combine with the barrier? → A: One tyre sound at a time, chosen in this order: snow while the rules' weather is snow and the car moves, the shoulder while the car is on it and moves, the asphalt while the brake holds with control above 8 m/s (this spec's own number, 40 km/h on the speedometer); the barrier's scrape is a sound of its own that starts when the car reaches the barrier and lasts while it stays there and moves. (auto-answered by agent; assumption)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The car sounds like it drives (Priority: P1)

During a race there is no music. The player hears the engine, which rises in pitch as the car speeds up and falls as it brakes, the wind, which grows with the speed, and the tyres: squealing on the asphalt under a hard brake, rumbling on the shoulder and crunching on snow (design User Story 9).

**Why this priority**: the engine and the wind are heard every second of every race; they are what makes the silent game feel driven, and the engine is the first acceptance scenario of the design's User Story 9.

**Independent test**: start a race with sound on, read the snapshot's sounds at rest, while accelerating to top speed, while braking, on the shoulder and in the snow; the numbers follow the car's speed and surface as FR-002 and FR-003 say.

**Acceptance Scenarios**:

1. **Given** the sound on and a race just started, **When** the car accelerates from rest to top speed, **Then** the engine plays from its lowest pitch to its highest and the wind rises from silence to its loudest, and no music plays.
2. **Given** the car at speed, **When** the player brakes, **Then** the engine's pitch falls with the speed and the tyres squeal while the brake holds above 8 m/s.
3. **Given** the car on the road, **When** it goes onto the shoulder or a snow stretch begins, **Then** the tyres' sound changes to the shoulder's or the snow's while it lasts.

---

### User Story 2 - Every event has its own sound (Priority: P1)

A crash, the scrape against the barrier, the target met and the turn of the day each have a sound of their own, played on the tick the game's rules make them happen (design User Story 9, scenario 2).

**Why this priority**: the cues tell the player what happened without looking away from the road; the target met and the turn of the day are the moments the race is about.

**Independent test**: with the debug flags, cause each event once (a crash with seed 3, the barrier by holding a steering key, the target met with `?target=1`, the turn of the day by stepping to the next sunrise) and read each event's count and the sound that played in the snapshot.

**Acceptance Scenarios**:

1. **Given** a race, **When** the car crashes into a vehicle, **Then** the crash sound plays once.
2. **Given** a race, **When** the car reaches the barrier, **Then** the scrape plays for as long as the car rubs against it.
3. **Given** a race, **When** the day's target is met, **Then** the target cue plays once; **When** the next sunrise turns the day, **Then** the turn-of-day cue plays once.
4. **Given** a race whose target is not met, **When** the sunrise ends it, **Then** no turn-of-day cue plays and the race's sounds fade to silence as the result screen opens.

---

### User Story 3 - The ambience of each hour (Priority: P2)

Under the car's sounds lies the ambience of the hour: birds at sunrise, the day's countryside, the evening at dusk, crickets at night. As the day passes on the horizon, the ambience changes little by little to the one of the coming hour (design User Story 9, scenario 3).

**Why this priority**: it carries the living horizon (constitution VIII) into the sound; it is heard less than the car, so it comes after it.

**Independent test**: step a race through a whole day (or jump with `?tod`) and read the ambience in force and the levels of the ambiences at each phase and across each change.

**Acceptance Scenarios**:

1. **Given** a race at sunrise, **When** the snapshot is read, **Then** the sunrise ambience (birds) plays at its full level and no other ambience plays.
2. **Given** the day passing, **When** a new hour (daylight, dusk, night, sunrise) comes, **Then** the ambience of the hour before fades out and the new one fades in over the 6 s before the hour begins, with no jump.

---

### User Story 4 - Volume and mute hold for every sound (Priority: P2)

The volume and the mute the player set in Options (spec 003) apply to every race sound; with mute on nothing plays, and the choice still holds when the game is opened again (design User Story 9, scenario 4).

**Why this priority**: a player in a quiet place must be able to race silently; the control exists already and only has to reach the new sounds.

**Independent test**: set the volume to 30% and race: every level is the 100% level times 0.09; turn mute on, reload and race: nothing plays while every event still counts.

**Acceptance Scenarios**:

1. **Given** a volume set in Options, **When** a race plays, **Then** every race sound plays at that volume.
2. **Given** mute on, **When** any event happens in a race, **Then** nothing plays, and after a reload mute is still on.

### Edge Cases

- The page is hidden during a race (a phone switching apps): every sound stops at once, and comes back with the player's next key press or touch, as the music does today (spec 003, FR-005).
- Many ticks in one frame (a slow frame, or `step(ticks)` in debug mode): every event of every tick counts; a cue that happens more than once in the same frame plays once.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (no music in the race; design FR-074, spec 003 FR-004): The title theme MUST keep fading out at Play exactly as spec 003 says (silent within 1 s of the press) and MUST NOT play during a race. The race's sounds (FR-002 to FR-005) MUST start with the race's first tick and follow the race until it ends; when it ends they fade to silence within 1 s, and the result screen plays nothing (its music is Later, design User Story 9). Race again starts them again from the new race's first tick; Menu brings back the title theme as today. The title screen, its drive and the options screen play no race sound.
- **FR-002** (engine and wind; design User Story 9, scenario 1): While the race runs, the engine MUST play without pause, its pitch rising linearly with the car's speed from ×1.0 at rest to ×2.0 at top speed (40 m/s, 200 km/h on the speedometer), and its loudness rising with the speed from an idle level above zero to its full level at top speed. The wind MUST be silent at rest and grow with the speed to its full level at top speed. Both follow the rules' speed of the last tick, so they rise as the car accelerates, fall as it brakes or crashes, and stay put at a steady speed. *(The engine's pitch and loudness are replaced by [spec 020](../020-engine-sound/spec.md).)*
- **FR-003** (the tyres; design User Story 9, "the tires on asphalt, on the shoulder and on snow"): The tyres MUST sound in exactly one of three ways, or not at all, chosen per tick from the rules' state in this order: on snow while the rules' weather at the race's tick is snow (spec 009) and the car moves; on the shoulder while the car's surface is the shoulder (spec 002) and it moves; on the asphalt while the brake holds with control (the condition that lights the brake lights, spec 008) and the speed is above 8 m/s (40 km/h on the speedometer, this spec's own number). Their loudness grows with the speed. No tyre sound plays otherwise.
- **FR-004** (the events; design User Story 9, scenario 2): Each of these MUST play its own sound and raise its own count by one, on the tick the rules make it happen: the crash (a new crash of spec 005; a contact while protected is no crash and plays nothing), the barrier (the car's surface becomes the barrier, spec 002; the scrape then lasts while the car stays at the barrier and moves, and stops when it leaves), the target met (the day's target becomes met, spec 007) and the turn of the day (a new day begins at sunrise with the target met, spec 007; a sunrise that ends the race plays no cue). The events are read from consecutive race states of the rules, never decided by the sound: the same seed and input commands give the same events on the same ticks, and every tick's events count even when many ticks run in one frame. Nothing in this slice changes a rule.
- **FR-005** (the ambience of each hour; design User Story 9, scenario 3, FR-074): Each of the four phases of the day of spec 004 MUST have its own ambience: sunrise (birds), daylight (the countryside by day), dusk (the evening) and night (crickets). The ambience follows the time of day the sky shows (the race's tick plus spec 004's debug offset), so it always matches the picture: during the 6 s of race time (360 ticks) before each phase begins, the ambience of the ending phase fades out and the next one fades in, each changing in one direction only, so the new phase's ambience is at its full level from the phase's first tick and alone until the next change. The ambience plays under the car's sounds for the whole race.
- **FR-006** (volume, mute, the first gesture and a hidden page; design FR-034, FR-074, spec 003 FR-001 and FR-005): The volume (0% to 100% in steps of 10%) and the mute saved by spec 003 MUST apply to every race sound as they do to the music: each sound's level is its own level times the square of the volume's share (volume 50% gives a quarter), and with mute on nothing plays while the events still count. No race sound plays before the player's first press of the page (the existing unlock of spec 003). A hidden page MUST silence every sound at once; they come back with the player's next key press or touch, with the levels of the race at that moment. No new setting is added and nothing new is saved.
- **FR-007** (the sounds' sources and cost; constitution II, VII, design FR-073, section 10): Every race sound MUST be reached through its own key in the asset manifest, as the title theme and the menu cues are, so a file can be added or replaced without changing the game: `sound.engine`, `sound.wind`, `sound.tyres.asphalt`, `sound.tyres.shoulder`, `sound.tyres.snow`, `sound.barrier`, `sound.crash`, `sound.target`, `sound.dayTurn`, `sound.ambience.sunrise`, `sound.ambience.daylight`, `sound.ambience.dusk` and `sound.ambience.night`. A key with no file MUST play a sound made by the game's own code (original, no file), so every sound in this spec is heard before any pack arrives; a file added later is original or under a license checked on the asset's page and recorded in `CREDITS.md`, and this slice downloads none. Nothing in any sound is taken from another game. The sounds MUST NOT lower the frame rate at the Web QA sizes: nothing they need is created on every frame, and a race creates no sound that outlives it. *(What a file under `sound.engine` means is replaced by [spec 020](../020-engine-sound/spec.md).)*
- **FR-008** (the debug view; constitution III): With `?debug=1`, the snapshot's audio block MUST also report, while a race is on top: for the engine its pitch and level; for the wind, the scrape and each ambience whether it plays and its level; the tyres' kind (asphalt, shoulder, snow or none) and level; the ambience in force; the count of each event of FR-004 since the race's first tick; and each sound's source (file or generated). Every level is the one the game sets, after the volume and the mute, from 0 to 1, and a sound counts as playing only while the audio context runs and its level is above 0. The levels follow the last tick the race ran, so after `pause()` and `step(ticks)` they belong to the stepped tick. Every existing field keeps its meaning; `?race=1` still creates no audio context and reports nothing playing. The plan fixes the field names in the snapshot contract. *(`engine.pitch` is replaced by [spec 020](../020-engine-sound/spec.md).)*

### Key Entities

- **Race sound state** (presentation, outside the core): for each continuous sound (engine, wind, tyres, scrape, the four ambiences) its level and, for the engine, its pitch; the tyres' kind; the ambience in force; and the counts of the four events of the race on top. Computed from the rules' race state of the last tick, the time of day the sky shows, the volume and the mute; nothing in the core reads it.
- **Sound keys** (asset manifest): the 13 keys of FR-007, each a file's address or none, in which case the game makes the sound in code.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-002 to FR-005; unit tests of the pure mappings): Unit tests cover: the engine's pitch is 1.0 at 0 m/s, 1.5 at 20 m/s and 2.0 at 40 m/s, and its level and the wind's never fall as the speed rises, the wind's being 0 at rest; the tyres' kind for each combination of snow, surface, brake with and without control and speed (snow wins over the shoulder, the shoulder over the brake, no asphalt sound at 8 m/s or below); the ambience levels over a whole day sampled every 60 ticks: exactly one ambience at full level outside the four 360-tick changes, the outgoing never rising and the incoming never falling inside them, the new phase's at full level on its first tick (sunrise at ticks 0 and 10 800, daylight at 1 080, dusk at 5 400, night at 7 020); the events found between consecutive race states: a new crash, a contact while protected (none), entering the barrier, staying at it (none), the target met, a turn of the day and a sunrise that ends the race (no turn-of-day cue); and two runs of the same seed and commands over 2 000 ticks give the same events on the same ticks. *(The engine's pitch and level are replaced by [spec 020](../020-engine-sound/spec.md).)*
- **SC-002** (US1, FR-001 to FR-003; Web QA by keyboard at 1280 × 720): With `?debug=1&seed=1`, after Start and Play, the music reports off within 1 s of the press and stays off during the race; paused at the race's first tick the engine plays at pitch 1.0 with a level above 0, the wind's level is 0 and no tyre sound plays; after stepping 135 ticks (Web QA steers only to keep the car on the road) the engine's pitch is 1.5 (±0.02) and the wind's level above 0, and after 135 more (top speed) the pitch is 2.0 (±0.02) and the wind's level above its level at tick 135; holding the brake key for 60 more ticks the engine's pitch falls with the snapshot's speed (1 + speed / 40, ±0.02) and the tyres report asphalt; holding a steering key until the car's surface is the shoulder, the tyres report shoulder. With `?debug=1&seed=7`, stepping to the snow stretch (`race.weather.next.ticksUntil`) plus 60 ticks, the tyres report snow. *(`engine.pitch` is replaced by [spec 020](../020-engine-sound/spec.md).)*
- **SC-003** (US2, FR-004; Web QA by keyboard at 1280 × 720): With `?debug=1&seed=3`, after Start and Play, stepping to tick 920 with no key held reports a crash count of 0, and one more step a count of 1 with the crash sound played. In a new race, holding a steering key from the first tick until the car's surface is the barrier raises the barrier count by 1 on that tick with the scrape playing; holding the other key until the car is off the barrier stops the scrape on the first tick it is off. With `?debug=1&target=1&seed=<n>` (Web QA picks the seed), the first overtake raises the target count to 1, and stepping to tick 10 800 raises the turn-of-day count to 1 with the race on day 2. With `?debug=1&seed=3`, stepping 10 800 ticks with no key held ends the race with the turn-of-day count at 0, and within 1 s of the result screen opening nothing reports playing.
- **SC-004** (US3, FR-005; Web QA by keyboard at 1280 × 720): With `?debug=1&seed=1`, after Start and Play, paused at the first tick the ambience in force is sunrise and only it plays; stepping 60 ticks at a time from tick 660 to 1 080 shows the sunrise level never rising and the daylight level never falling, both above 0 at tick 900, and daylight alone at full level at tick 1 080; at tick 7 020 the ambience in force is night with only the crickets playing. With `?debug=1&tod=0.8` the race starts with the night ambience in force.
- **SC-005** (US4, FR-006; Web QA by keyboard at 1280 × 720): A fresh load with no input for 5 s reports the audio context absent or not running and nothing playing. With the volume set to 30% in Options, the same race state as SC-002's tick 270 reports each level at 0.09 times its level at volume 100% (±0.01). With mute on, after a reload Options still shows mute on, and a race with seed 3 stepped past tick 921 reports nothing playing, every level 0 and a crash count of 1. A race page sent to the background (another tab brought to the front) reports the audio context not running, and a key press after returning reports it running; where the browser does not hide the page, this item is reported as unverified.
- **SC-006** (US1, US2, FR-007; Web QA by touch at 390 × 844 and 844 × 390): With `?debug=1&seed=1`, after tapping Start and Play, the engine and the wind follow the speed as in SC-002, holding the brake button makes the tyres report asphalt above 8 m/s, and steering with the joystick onto the shoulder makes them report shoulder. In every run of SC-002 to SC-006 each sound reports a source (file or generated), the console shows no errors, and the frame rate measured is reported as information. *(The engine's pitch is replaced by [spec 020](../020-engine-sound/spec.md).)*

## Assumptions

- Decided by the owner in the issue and the design and kept as written: no music in the race; engine, wind, tyres (on asphalt, on the shoulder, on snow), the crash, the barrier's scrape, the target-met and turn-of-day cues, and the ambience of each hour with birds at dawn and crickets at night; volume and mute from Options (spec 003) applying to all of them; sounds original or licensed and recorded in `CREDITS.md`.
- The choices this spec makes on its own are recorded under Clarifications: the title theme fades as spec 003 already does at Play; four ambiences, one per phase of spec 004; the 6 s change before each phase; the tyres' three kinds, their order and the 8 m/s braking threshold; the scrape lasting while the car is at the barrier; sounds made in code while a key has no file. The engine's pitch from ×1.0 at rest to ×2.0 at top speed is also this spec's own number; the loudness of each sound against the others is the plan's choice.
- Sound sources: the issue says the owner names the packs, and none is named yet; the design names "Kenney sounds and synthesized sounds" (sections 10 and 11). This spec does not depend on the answer: every sound sits behind a key (FR-007) and plays a sound made in code until a file is added. Downloading or adding files is not part of this slice unless the owner names a pack before the plan.
- There is no pause in the game yet (issue #46 is not built): the debug `pause()` holds the race's last tick, and the sounds keep the levels of that tick. What a player's pause does to the sounds belongs to #46.
- `?race=1` keeps creating no audio context (spec 003, FR-008), so the Web QA scenarios here go through Start and Play; `?seed`, `?target`, `?day` and `?tod` work with Play as today.
- Headless Chromium can create and run an audio context but nobody listens, so every acceptance item is read from the snapshot (FR-008); how the sounds actually sound is checked by the owner on a device.
- Verification: unit tests for the pure mappings (SC-001); Web QA plays SC-002 to SC-006 once each on the production build (label `ui`, the only label PROJECTS.md routes to Web QA for this repo), at 1280 × 720 with the keyboard and at 390 × 844 and 844 × 390 with touch.

## Later

- Music during the race, and the result screen's music (design User Story 9: "in a later stage").
- A volume slider per sound (engine, effects, ambience), and an option to turn the ambience off.
- Positional or stereo sound for the traffic, a sound for each vehicle passed or passing, horns.
- Weather sounds beyond the tyres (falling snow, the hush of fog), an ambience on the title screen.
- A sound for the end of the race, the trophy or the tips.
- The sounds of a player's pause (issue #46) and of online races (ghosts, elimination).
- Haptics on phones.
