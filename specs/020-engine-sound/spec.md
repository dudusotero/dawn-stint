# Feature Specification: A natural engine sound

**Feature Branch**: `dudusotero/spec-83-engine-sound`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #83, "A natural engine sound". The owner played v0.13.0 and finds the car's engine very bad and not natural at all. By ear he chose sample A, an ordinary four-cylinder road car, for today's car. The engine must rev up and change gear while accelerating, settle at a calmer note at top speed and drop when braking; sound different under load, at a steady speed and off the throttle; have no audible loop and not tire the ear at top speed. The gears are sound only. It is made in code, with no new file or dependency, light enough for a phone, and the volume, the mute, a pause, a hidden tab and the watching view behave as today. The engine's character is kept as data, so that samples B and C can be added for the cars of #85 without new code. The script in the issue made the samples and is the reference of this spec.

**Context** (read in the code of 2026-12-18, for the plan): `sound.engine` is one second of a 45 Hz hum, looped and played ×1.0 to ×2.0 faster by the speed alone, at a level from 0.25 at rest to 0.5 at top speed. Every sound's level is a pure function of one race state, and a gear, smoothed revs and a load are not in that state: they depend on the ticks before.

## Clarifications

### Session 2026-12-18

Decided by the Spec Analyst with the task, checked against the issue's script, the merged specs, the code and a prototype:

- Q: What do the gear, the revs and the load come from? → A: From the race's ticks only, outside the rules, so they are the same at any frame rate and when many ticks run in one frame (FR-001 to FR-003).
- Q: Where does the engine start when the sounds begin in the middle of a race? → A: Settled, in a gear that fits the car's speed, with no sweep from idle (FR-003).
- Q: How loud is the new engine against the other sounds? → A: As loud as today's at top speed, within 2 dB, and at every other moment as much louder or softer as the sample is (FR-004).
- Q: What makes "no audible loop" a number? → A: How much the slow flutter of the sound's upper part, which is what gives a loop away, resembles itself later (FR-005, SC-003).
- Q: Can a bot pass or fail "does not tire the ear"? → A: No, the owner's ear decides at the end. The closest number is a limit on how much stronger than the sample the high bands may be (FR-004, SC-002).

Answered while clarifying the spec:

- Q: Two gears fit some speeds (8 to 12, 18 to 22 and 29 to 33 m/s); which one does a start in the middle take? → A: The higher one. It is the calmer note, and it is the gear a car that came off the road has at the barrier's 8 m/s, where spec 019 compares two pages' levels (FR-003). (auto-answered by agent)
- Q: Does a page coming back from a hidden tab start settled, or go on from the ticks it catches up with? → A: The ticks a page catches up with count like any other; only where the engine has no ticks to go by does it start settled. Either way nothing sweeps up from idle (FR-003). (auto-answered by agent)
- Q: What happens to the debug view's `engine.pitch`? → A: It goes. Nothing plays at 1 + speed / 40 any more, so revs, gear and load take its place, and the criteria that read it are replaced below (FR-008). (auto-answered by agent)
- Q: What does a file under `sound.engine` mean now? → A: One steady recording of an engine at the revs of top speed, looped and played faster or slower in proportion to the revs (FR-006). (auto-answered by agent)
- Q: Where do the sample's reference numbers live, so that they cannot drift? → A: In the table under SC-002. They were measured once on the output of the issue's script, unchanged (SC-002). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The car pulls away through its gears (Priority: P1)

The race starts and the car speeds up. The engine revs up, changes gear three times on the way to top speed, dropping its note and letting go for a moment at each change, and settles at a calmer note at top speed.

**Why this priority**: every race starts this way, and the missing gears are the first thing the owner's complaint is about.

**Independent test**: step a race from rest to top speed and read the engine's revs, gear and load.

**Acceptance Scenarios**:

1. **Given** a car at rest, **When** it accelerates to top speed, **Then** the engine revs up through four gears, the revs falling at each change, and the note at top speed is lower than the note just before each change.
2. **Given** a car that has reached top speed, **When** it holds it, **Then** the revs stay put and the engine sounds under less load than while it was accelerating.

---

### User Story 2 - Braking and crashing (Priority: P1)

The player brakes: the engine goes quiet and off the throttle at once and steps down through the gears. After a crash the revs fall with the speed and the engine pulls away again from a middle gear.

**Why this priority**: braking is the player's main action, and today it sounds like accelerating.

**Independent test**: step a race at top speed with the brake held, and a race with a crash, and read the engine's revs, gear and load.

**Acceptance Scenarios**:

1. **Given** a car at top speed, **When** the player brakes to a stop, **Then** the engine is softer and duller within 0.2 s, goes down through the gears to first and ends at idle.
2. **Given** a car at top speed, **When** it crashes and its speed falls to 12 m/s in one tick, **Then** the engine goes down to second gear and picks up again, with no click and no gear changing back and forth.

---

### User Story 3 - Minutes at top speed (Priority: P1)

The player drives most of the race at top speed. The engine stays in the background: no pattern comes round again and again, no shrill tone, no hunting between gears, and the wind, the tyres and the cues are as easy to hear as before.

**Why this priority**: it is where the player spends most of the race, and the part that tires the ear today.

**Independent test**: record the engine at a steady top speed and compare the recording with itself later and with the sample.

**Acceptance Scenarios**:

1. **Given** a car at a steady top speed, **When** the player listens for 10 s, **Then** no part of the sound is heard repeating.
2. **Given** any steady speed, the shoulder's 14 m/s and the barrier's 8 m/s included, **When** the car holds it, **Then** the engine changes no gear.

---

### User Story 4 - The sound comes and goes as today (Priority: P2)

The player mutes, changes the volume, pauses, switches to another tab, reloads in the middle of an online race or watches after being out. The engine falls silent and comes back exactly when it does today, and it comes back at the revs of that moment.

**Why this priority**: it must not break, but nothing new is seen.

**Independent test**: repeat the engine's checks of specs 012, 016, 017 and 019 with the replacements listed in this spec.

**Acceptance Scenarios**:

1. **Given** a paused race, **When** the player resumes, **Then** the engine goes on at the gear and the revs it had, with no sweep.
2. **Given** an online race under way and a page just reloaded, **When** the player presses once, **Then** within 1 s the engine plays at revs that fit the car's speed at that moment.

### Edge Cases

- A crash lowers the speed by more than one gear in one tick: the gears go down one per tick, so from fourth to second in two ticks (FR-001).
- On the shoulder and at the barrier the rules slow the car and then hold it at 14 or 8 m/s: the load is the one of slowing down, then the one of a steady speed (FR-002).
- The brake held at rest is idle, like any other rest (FR-002).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (gears and revs; issue #83, the script's engine A): While the race runs, the engine MUST have one of four gears and a number of revs per minute that follow the rules' speed by this table:

  | Gear | Revs per m/s | Changes up above | Changes down below |
  |---|---|---|---|
  | 1 | 440 | 12 m/s | – |
  | 2 | 245 | 22 m/s | 8 m/s |
  | 3 | 160 | 33 m/s | 18 m/s |
  | 4 | 98 | – | 29 m/s |

  The gear moves by at most one per tick. The revs aim at the gear's revs per m/s times the speed, never below the idle's 850, nor below 1785 while speeding up in first gear, and follow that aim smoothly with a time constant of 0.07 s (63% of the way in that time). From rest they therefore climb past 4900 before each of the three changes, at about 1.35, 2.5 and 3.7 s, and settle at 3920 at top speed. A steady speed of any value MUST change no gear: after a change up, the speed has to fall by 4 m/s before the gear goes back.
- **FR-002** (load; the script's engine A): The engine MUST sound under the load of what the car does in the tick: 1 while its speed rises, 0.5 while it holds a speed above zero (the top speed, the shoulder's and the barrier's alike), 0.1 while its speed falls for whatever reason (the brake, a crash, leaving the road) and 0.22 at rest. For the 0.14 s after a change up the load of a rising speed is 0.12 instead of 1. The load follows these values smoothly with a time constant of 0.045 s.
- **FR-003** (where they come from, start and go on): The gear, the revs and the load MUST depend only on the race's ticks, not on the frame rate, on how many ticks run in one frame, or on the volume and the mute. No rule of the race may read them, and the race's state and results MUST stay as they are. Where the engine has no earlier ticks to go by (a race's first tick, the first press after a reload, a new race after another) it MUST start settled: in the highest gear whose range in FR-001 holds the car's speed, at that gear's revs for it and at the load of a steady speed or of rest. Ticks a page catches up with after being hidden count like any other. A pause silences the engine, and the resumed race goes on with the gear, the revs and the load it had.
- **FR-004** (what is heard; the owner's choice of sample A): The engine MUST sound like sample A at the same revs and load: the note is the four-cylinder's firing note (two pulses per turn, so 131 Hz at top speed), the sound opens and gets louder with the load and the revs, and it closes and gets softer off the throttle, within the bounds of SC-002. At a steady top speed it MUST be as loud as today's engine within 2 dB, so that the wind, the tyres, the ambience and the cues keep their balance, and at other moments louder or softer by as much as the sample is. It MUST NOT click at a change of gear, of load or of anything else, and the race's whole sound MUST NOT clip at volume 100%. No other sound of the race changes.
- **FR-005** (no audible loop): At any steady speed no part of the engine's sound may be heard repeating within 10 s, by the measure of SC-003.
- **FR-006** (the character as data; the manifest key): Everything that tells one engine from another (idle, gears, speeds of the changes, firing pattern, exhaust pipes, resonances, hiss, saturation, brightness) MUST be one block of data, so that samples B and C need only their own block. The game ships and offers engine A only. `sound.engine` MUST stay one key of the asset manifest (spec 012, FR-007), with no file, and the snapshot's `sources` reports it as one entry. A file put there later is one steady recording of an engine at the revs of top speed: it loops, plays faster or slower in proportion to the revs and gets the same levels. *(That the game ships engine A only is replaced by [spec 022](../022-choose-car/spec.md), FR-006: each car has its own engine.)*
- **FR-007** (cost and behaviour as today; constitution VII): The engine MUST be made by the game's own code, with no new file or dependency. Its sounds are prepared at most once per page, take at most 3 MB of memory, and play as at most 16 sources at once, started and stopped with the race's other sounds and never created per frame, per gear change or twice over. Preparing them MUST NOT hold the picture still for more than 100 ms longer than the game before this feature does when the first race starts, and the first race's engine MUST be heard from its start as today. The volume, the mute, the first press, a pause, a hidden page, the race's end and the watching view MUST act on the engine as specs 012, 014, 016, 017 and 019 say.
- **FR-008** (the debug view; constitution III): With `?debug=1`, `audio.race.engine` MUST report `revs` (per minute), `gear` (1 to 4) and `load` (0 to 1) of the race's last tick, beside `playing` and `level`, so that after `pause()` and `step(ticks)` they belong to the stepped tick; they follow the car with the mute on too, and carry no meaning while watching or after the race's end. `engine.pitch` MUST be gone. `level` keeps its meaning (after the volume and the mute) and its value of 0.5 at a steady top speed at volume 100%; at other moments it follows the loudness of FR-004, and it is never below 0.16 at volume 100% while the engine plays.

### Key Entities

- **Engine state** (presentation, outside the rules): gear, revs, load and the ticks left of a change up, stepped once per race tick from the speed before and after it; plain data, nothing in the rules reads it.
- **Engine character**: the block of data of FR-006. Engine A is the only one the game ships.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (US1 to US4, FR-001 to FR-003; unit tests of the pure part, at the rules' 60 ticks per second): The table holds, with the revs within 5%, the load within 0.05 and each change within 1 tick. Every steady speed from 0 to 40 m/s in steps of 0.5, held for 600 ticks after a settled start, changes no gear; so does 14 m/s reached from 40 and then 8 m/s (second gear, 1960 revs), and 8 m/s reached from rest (first gear, 3520 revs). A crash from a steady 40 to 12 m/s, followed by accelerating, gives third gear on its tick, second on the next and no other change until the speed passes 22 m/s. A start in the middle at 20 m/s is in third gear at 3200 revs, and the revs never fall while the car then accelerates to 33 m/s. The same ticks given one per frame and 600 per frame end in the same state.

  | Car | Ticks | Gear | Revs | Load |
  |---|---|---|---|---|
  | From rest, accelerating | 0 | 1 | 850 | 0.22 |
  | | 60 | 1 | 3669 | 1.00 |
  | | 135 | 2 | 4765 | 1.00 |
  | | 200 | 3 | 4653 | 1.00 |
  | | 300 | 4 | 3920 | 0.50 |
  | | changes up | 81, 149, 223 | | |
  | From a steady 40 m/s, braking | 30 | 4 | 3233 | 0.10 |
  | | 60 | 3 | 3978 | 0.10 |
  | | 100 | 2 | 3487 | 0.10 |
  | | 180 (at rest) | 1 | 850 | 0.22 |
  | | changes down | 42, 83, 121 | | |

- **SC-002** (US1, US2, FR-004; an offline recording of the engine at 44.1 kHz, made by the code the game plays a race with, its values written once per frame at 60 frames per second, over the 24 s speed profile of the issue's script stepped in ticks: at rest to 1.5 s, accelerating to 11 s, braking to 12.2 s, accelerating to 19 s, braking to 21.8 s, at rest to 24 s): The changes of gear happen within 0.05 s of the sample's 2.85, 3.97, 5.21, 11.69, 13.57, 19.69, 20.37 and 21.00 s. The note heard, measured over 0.12 s around 2.6, 3.3, 4.2, 6, 8, 10, 14.2 and 17 s, is the firing note of the script's revs at that moment within 2%. The loudness and the bands are those of the table, the loudness within 2 dB, the three bands below 1200 Hz within 3 dB, the 1200 to 4000 Hz band within 4 dB, and the band above 4000 Hz at most 4 dB above the table (it may be lower). With the loudness of 7 to 10 s as the unit, no sample exceeds 4 and no two neighbouring samples differ by more than 0.5. At volume 100% that loudness is 0.16 of full scale within 2 dB, and the recording mixed with the wind, the tyres' squeal while braking above 8 m/s and the night ambience at their own levels, the target and turn-of-day cues at 8 s and the crash cue at 10 s, stays below full scale.

  | Window (s) | What the car does | Loudness, dB against 7 to 10 s | Bands, dB against the window's own loudness: 30–120 / 120–400 / 400–1200 / 1200–4000 / 4000–12000 Hz |
  |---|---|---|---|
  | 0.3–1.4 | idle | −7.4 | −7.2 / −4.8 / −17.5 / −30.7 / −50.1 |
  | 2.0–2.8 | accelerating in first | +1.9 | −8.4 / −4.4 / −15.6 / −24.2 / −36.0 |
  | 3.2–3.9 | accelerating in second | +2.1 | |
  | 4.4–5.1 | accelerating in third | +1.7 | −11.1 / −3.7 / −14.7 / −22.4 / −33.2 |
  | 7–10 | steady top speed | 0 | −8.4 / −4.7 / −18.4 / −27.4 / −41.6 |
  | 11.15–11.5 | braking from top speed | −5.7 | |
  | 19.2–21 | braking through the gears | −4.7 | −7.7 / −4.8 / −17.3 / −29.7 / −47.6 |

  An empty cell is not compared. How it is measured: loudness is the root mean square over the window. A band is the signal through two high-pass filters at its lower edge and two low-pass filters at its upper edge, each the script's `bq` with Q 0.7, started 0.3 s before the window. The note is the lag, within 25% of the expected firing period, at which the signal resembles itself most. The numbers of the table were measured this way on the output of the issue's `synth` for engine A; they are the reference, and the script is not run again.
- **SC-003** (US3, FR-005; the same kind of recording, 14 s from a settled start at each of the steady speeds 40, 14 and 8 m/s): Each recording goes through two high-pass filters at 1000 Hz, its absolute value is taken and goes through two low-pass filters at 25 Hz and one high-pass at 2 Hz (all `bq`, Q 0.7), and is read every 10 ms. The normalised correlation between the 2 s that start at 1 s and the 2 s that start later by any lag from 0.25 to 10 s is at most 0.95.
- **SC-004** (FR-006, FR-007; unit tests without a browser, with the stand-in for the browser's audio that the race sounds' tests use): Given the script's block for engine C as data and no other change, the recording of SC-002 gives at 7 to 10 s the bands −22.0 / −4.8 / −6.3 / −15.9 / −30.6 dB within the tolerances of SC-002, at 4960 revs. For engine A, the prepared sounds take at most 3 MB; a race starts at most 16 engine sources and one of each other continuous sound, 600 frames and all the changes of gear start no more, the race's end leaves none, and a second race starts the same number and prepares nothing again.
- **SC-005** (US1, US2, FR-007, FR-008; Web QA on the production build, `?debug=1&seed=1`, through Start and Play, once by keyboard at 1280 × 720 and once by touch at each of 390 × 844 and 844 × 390, steering only to keep the car on the road, with another seed if traffic is in the way): Paused at tick 0, the engine plays in gear 1 at 850 revs and load 0.22, with no `pitch`. Stepped to ticks 60, 135 and 285 it reports gear 1 at 3669, gear 2 at 4765 and gear 4 at 3918 revs, with the load 1, 1 and 0.5, and at 285 the level is 0.5 times the volume's share squared (±0.01). With the brake then held for 40 ticks it reports gear 4 at 2972 revs and load 0.1, a lower level than at 285, and after 20 more gear 3 at 3978 revs (revs within 5%, load within 0.05). `audio.output.rms` is above 0 while the race runs. On the desktop the longest wait between two frames from Play to 1 s after the first tick is at most 100 ms longer than on `main` before the change. The console shows no errors.
- **SC-006** (US4, FR-003, FR-007; Web QA, one run each, with the replacements under Assumptions): The engine's checks of these merged criteria pass: volume 30%, mute and the page in the background (spec 012, SC-005); pause and resume at tick 921 of seed 3, where gear, revs and load are the same before the pause and after the resume when the race is also paused with `pause()` (spec 017, SC-005); and, on the PR preview, the first press after a reload in an online race (spec 016, SC-002) and an eliminated player who watches, with the engine's level 0 (spec 016, SC-003).

## Assumptions

- **The owner's ear decides at the end.** The PR that builds this feature links its preview so that the owner can hear the engine in the game before he approves the release. This is not a criterion the bots can pass or fail. What the owner may want to change after hearing it: the loudness against the other sounds (FR-004) and how loud the engine is while accelerating (about 2 dB above top speed, as in the sample).
- **The bounds were tried before they were written** (measured on 2026-12-18, outside the repository): a light prototype of the engine meets every bound of SC-002 and SC-003 with a margin, with 12 short loops, 1.3 MB and about as much preparation time as all of today's race sounds together. Today's engine fails SC-002 in the note, in five of the seven windows' loudness and in the bands (its band above 4000 Hz is 18 dB too strong at top speed), and SC-003 at top speed with a correlation of 1.00, where the sample has 0.85 and the prototype 0.47 (0.76 and 0.44 at 14 m/s, 0.68 and 0.65 at 8 m/s). How the plan makes the sound is free.
- Today's engine at top speed and volume 100% measures 0.160 of full scale; sample A brought to the same loudness is also as loud within 0.2 dB when weighted for the ear (A-weighting).
- The script's revs per m/s give higher aims just before a change (5280, 5390 and 5280) than the revs heard (about 5000 to 5240), because the revs follow with a delay; FR-001 and the tables use the revs heard.
- The issue's "drops when braking" is the loudness, the dullness and the trend of the revs: inside one gear the revs fall, and each change down lifts them again, as in the sample.
- **What this spec replaces in the merged specs**, everything else in them standing:
  - Spec 012: FR-002 for the engine (its pitch of ×1.0 to ×2.0 and its loudness rising with the speed; the wind stays); FR-007 only for what a file under `sound.engine` means; FR-008 for the engine's pitch; SC-001 for the engine's pitch and its level never falling as the speed rises, by this spec's SC-001; SC-002 and SC-006 for the engine's pitch at each step, by this spec's SC-005.
  - Spec 016: FR-001 and SC-001 where they say the engine's pitch, by its gear, revs and load for the current tick; SC-001 where each of the 10 continuous sounds has exactly one copy, by one copy of the engine's set of sources and of each of the other nine; SC-002's `engine.pitch` equal to 1 + speed / 40, by the rule below.
  - Spec 017: FR-007's pitch for the engine, by FR-003 here; SC-005's `engine.pitch` after the resume, by the rule below.
  - Spec 019: FR-001 and SC-001 as for spec 016, and SC-002's `engine.pitch`, by the rule below; its comparison of two pages' engine levels stands.
  - Spec 018: no criterion reads the engine, so nothing changes.
  - The rule for a race that cannot be stepped: with the car above 5 m/s and not braking, `engine.gear` is a gear whose range in FR-001 holds `race.car.speed`, and `engine.revs` is within 400 of that gear's revs per m/s times the speed; if a change of gear has just happened, it is read again 0.5 s later.
- Spec 019 (issue #78) is being built now and touches the same code; whichever is merged second keeps the other's behaviour and updates the criteria above.
- The build's PR changes the sentence on the engine in User Story 9 of `docs/game-design.md`, "the engine, which changes pitch with the speed", to say that it revs up, changes gear and settles with the speed. Its scenario 1 ("the engine sound follows the speed") stays true, so no decision changes.
- The title screen's drive stays without race sounds, and `?race=1` creates no audio, as today.

## Later

- Engines B and C in the game, with the cars that use them (#85).
- The other online players' engines.
- A sound of its own for a change of gear, backfires, and an engine that answers hills or snow.
- Better wind, tyres and ambience, and a volume slider per sound.
- The gear or the revs on the scoreboard.
