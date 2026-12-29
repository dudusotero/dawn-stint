# Feature Specification: The radar seen: beam on the road, large warning, photo of the fine

**Feature Branch**: `dudusotero/spec-036b-radar-visibility`

**Created**: 2026-12-24

**Status**: Draft

**Input**: GitHub issue #153, "Speed trap redesign: beam on the road, large warning, photo of the fine, controlled stretch and a nitro reward", approved by the owner on 2026-12-24 and split by the owner the same day into two specs. Spec 036a (`specs/036-radar-stretch/`, merged in #160) is the rule: the 100 m controlled stretch, one fine at most at the line, the clean pass's nitro, "Good deal", the online state, the stretch's road mark and a minimal scoreboard row. **This spec is the second part, which the issue and spec 036a call "036b"**, numbered 037 in `specs/`: items 1 to 3 of the issue, the radar beam on the road, the large warning in the sky (replacing 036a's scoreboard row) and the photo of the fine (replacing the small fine notice), with their layout, Reduce effects and Web QA. It covers every item of 036a's "Covered by the next spec (036b)". It is presentation only: no rule, race state, message or relay check changes; it reads 036a's state.

**Context** (read in the code of `main` at `859f915`, in spec 036a and in the study notes of issue #153): the trap stands at its place with a parked police car 6.5 m right of the centre line and an officer 4.0 m before the place, 7.0 m right of the centre line, holding a radar gun (`RADAR_GUN` in `src/render/officer-mesh.ts`); the sign stands 300 m before the place (specs 026 and 031). Spec 036a's over/within state is: over while the stretch is spoiled (a reading above 120 since its start) or the speedometer now reads above 120, within otherwise, on every day; its row reads "Radar 120 · {n} m" from the sign to the line, `{n}` the metres from the car's centre to the trap's place rounded up to a multiple of 10 (036a plan D7). The fine notice "{speed} km/h: +{added}" (`fineText`, both languages) shows for 180 race ticks beside the scoreboard (`fine-layout.ts`), `{speed}` the stretch's highest reading by 036a; a fine also flashes one point at the radar gun for 12 race ticks, none with Reduce effects (`CAMERA_FLASH_TICKS`, `flashAt` in `police-look.ts`), and plays the owner's camera sound (`sound.fine` at 0.5, event `fine` when the race's fines rise). "Radar: OK" (120 ticks) and "You got away!" (180 ticks) share the notice's place. The race's horizon line is at 17.5 % of the screen's height (`HORIZON_SHARE`), so the sky is 126 px tall at 1280 × 720, 148 px at 390 × 844 and 68 px at 844 × 390; the sun's and moon's discs cross it (`backdrop-layout.ts`), and no interface stands in it today. Spec 034's canister beam is an unlit quad made at load with fog distances of its own (60 m clear, 90 m hidden: `BEAM_FOG_CLEAR`, `BEAM_FOG_HIDDEN`) through a program variant compiled at load, pulsing to 80 % once a second and steady with Reduce effects.

## Clarifications

### Session 2026-12-24

- Q: When is the beam red and when green? → A: By spec 036a's state, read every drawn frame: red while over (the stretch already spoiled, or the speedometer reading above 120 now), green while within; on a met day by the same rule (the nitro is still at stake). Before the stretch begins only the speed now counts. (auto-answered by agent; from 036a FR-006)
- Q: From when to when is the beam drawn? → A: From the tick the car's centre passes the sign's place until the line tick (the pass), as 036a's row is shown; it is then gone. It is drawn in the scene, so it is seen only once the trap is within the drawn road. (auto-answered by agent)
- Q: Does the beam pulse? → A: It pulses gently, as the canister's beam does (its strength dipping to 80 % once a second); with Reduce effects it is steady and still shown, since it is information. (auto-answered by agent)
- Q: Where exactly does the warning stand in the sky? → A: Horizontally centred near the top of the sky by default; when the sun's or the moon's disc would come within 4 px of it, it stands at the nearest place along the same line clear of the disc. It moves only then, at once, never by an animation. (auto-answered by agent)
- Q: What is the compact form on a landscape phone? → A: Where the sky is too short for the full form (844 × 390: 68 px), the round sign is at least 44 px across with "RADAR" and the distance beside it instead of under it, everything wholly above the horizon line. (auto-answered by agent)
- Q: Which speed and which number does the photo show? → A: The fine's recorded speed (by 036a the stretch's highest reading) as "{speed} km/h" and the overtakes really added as "+{added}" (10, or fewer when capped by the target, e.g. "+3"), the same numbers as today's notice. (auto-answered by agent; from 036a)
- Q: Which frame is the photo? → A: The player's own car as drawn on the first frame drawn at or after the fine's tick, cut from that frame around the car's screen box, so it shows the car, the road around it and the beam's colour as the player saw them. (auto-answered by agent)
- Q: Does the photo replace "Radar: OK" and "You got away!" too? → A: No: it replaces only the fine notice; "Radar: OK" (now meaning a wholly clean stretch, 036a FR-002) and "You got away!" keep their text, place and duration. (auto-answered by agent)
- Q: What does "never covers the traffic" mean on a portrait phone, where the only room off the road ahead is the band under the car's sweep, where the scoreboard already stands? → A: The photo never covers the road ahead of the car's nose (barrier to barrier, up to the horizon line) nor any drawn vehicle ahead of the car's rear; like the scoreboard it may stand on the road behind the car's sweep. (auto-answered by agent; assumption)
- Q: Is anything of the three shown while watching another player online? → A: No: the beam's colour, the warning and the photo belong to the player's own race; while watching, the trap is drawn as today without beam, and ghosts get nothing new. (auto-answered by agent)
- Q: What does a screen reader get? → A: The warning reads its text as shown ("Radar 120 · 240 m"), as 036a's row is read, with its mark hidden from screen readers and no live announcement; the photo reads "Fined: {speed} km/h, +{added}" / "Multado: {speed} km/h, +{added}" once when it appears, as an image with that text. (auto-answered by agent)
- Q: What does the warning read on the first tick after the sign? → A: The metres as 036a counts them, rounded up to a multiple of 10 as 036a's row rounds them (036a's plan D7), so 300 m; it then only counts down, by steps of 10, to 0 m. (auto-answered by agent)
- Q: Does the red/green change fade? → A: No: the beam's colour and the warning's state and mark change on the first frame drawn after the state changes, at once, so the player reads it without delay and Web QA can check it on every tick. (auto-answered by agent)
- Q: What happens when the race ends inside the stretch on a missed sunrise? → A: As with a bust, the warning and the beam go on the ending tick and the result follows as today; no photo, since the race ends before the line. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the radar coming and know where you stand (Priority: P1)

From the sign on, a large round "120" sign with "RADAR" and the metres counting down stands in the sky, and at the trap a flat fan of light lies across the road from the officer's radar gun. Both are red with a "!" while the player would be fined and green with a "✓" while they would pass clean, so the player knows at a glance, by day, at night, in snow and in fog, whether to brake.

**Why this priority**: the owner found the trap hard to see; without it the new controlled stretch of 036a is a rule the player cannot read.

**Independent Test**: unit tests of the pure functions that turn 036a's state into the beam's and the warning's look (SC-001) and layout tests (SC-002); in the browser, the quick addresses of "Notes for the plan" with snapshot fields and screenshots (SC-003).

**Acceptance Scenarios**:

1. **Given** a race on road day 2 or later, **When** the car passes the sign, **Then** the warning appears in the sky with "120", "RADAR" and the metres to the line (300 m on the first tick after the sign), counts down by steps of 10 m to 0 m and is gone after the line tick.
2. **Given** the speedometer above 120 between the sign and the stretch, **When** the player brakes to 120 or less before the stretch, **Then** the warning and the beam turn from red with "!" to green with "✓" on the next drawn frame.
3. **Given** a reading above 120 inside the stretch, **When** the player then brakes to 120 or less, **Then** the warning and the beam stay red with "!" until the line.
4. **Given** the trap within 40 m ahead, **When** it is day, night (an address whose line is drawn at night, quickstart), full snow or full fog, **Then** the beam is seen across the three lanes in its state's colour.
5. **Given** any of the three screen sizes and any sun or moon position, **When** the warning shows, **Then** it is wholly above the horizon line with at least 6 px clear of it and covers neither the sun's nor the moon's disc.
6. **Given** Reduce effects on, **When** the trap comes, **Then** the beam is shown, steady, without pulse.

---

### User Story 2 - The photo of the fine (Priority: P1)

When the line fines the player, a photo of their own car at that moment slides in beside the road with the speed and the overtakes added, for about 2 seconds, with today's camera sound and flash, so a heavy punishment is never missed.

**Why this priority**: the owner found the fine goes unnoticed; it is the other half of the trap's feedback.

**Independent Test**: unit tests of the photo's timing and layout (SC-001, SC-002); Web QA at the over quick addresses (SC-003), with Reduce effects (SC-005).

**Acceptance Scenarios**:

1. **Given** an over stretch on a day not met, **When** the line fines, **Then** a photo of the player's car appears on the next drawn frame with "{speed} km/h" and "+{added}", slides in, stays and is gone `PHOTO_TICKS` (120) race ticks after the fine's tick, and the camera sound plays once.
2. **Given** a fine, **When** the photo shows, **Then** it covers neither the road ahead nor a vehicle ahead, nor the horizon line, the scoreboard, the touch controls or an achievement notice, at 1280 × 720, 390 × 844 and 844 × 390, in both languages.
3. **Given** Reduce effects on, **When** the line fines, **Then** there is no flash and the photo appears and goes without movement.
4. **Given** a clean pass, **When** the line is passed, **Then** no photo shows and "Radar: OK" shows as spec 036a has it.

---

### User Story 3 - Online, each player sees their own radar (Priority: P2)

In an online race each page shows its own player's beam colour, warning and photo only; the other players' ghosts show nothing new, and a player watching after being out sees the trap without beam, warning or photo.

**Why this priority**: online is the game's last mode; it must not show one player another's fine.

**Independent Test**: Web QA once with two pages (`pnpm preview:online`) (SC-006).

**Acceptance Scenarios**:

1. **Given** two pages in one race, **When** one player is fined and the other passes clean, **Then** the first page shows the photo and the second "Radar: OK", each with its own beam colour, and neither shows the other's.

### Edge Cases

- A fine on a tick that also earns "Say cheese" (above 250 at the line, with a nitro): the photo and the achievement's notice both show, never over each other.
- Busted by the officer at the end of the stretch (or by a pursuit crash inside it), or a missed sunrise inside it: the warning and the beam go on the ending tick and the arrest scene or the result follows as today; no photo, since the race ends before the line.
- A pause during the photo: the photo's race ticks stop with the race and it goes on after the resume.
- A day whose target is met: the beam and the warning follow the state as on any day; no photo, since a met day never fines.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the beam)**: From the tick the car's centre passes the sign's place to the line tick, in the player's own race, the trap MUST show a beam: a flat fan of light lying on the road, from the officer's radar gun across the three lanes to the far barrier at the trap's place, narrow at the gun and widening to between 1.5 and 3 m along the road at the far side (one constant, the plan fixes it), built in code in the game's palette with a darker core so it reads on white snow. It MUST be red while spec 036a's state is over and green while within, read every drawn frame and changing at once with no fade, the colour a material value written per draw. It MUST pulse gently (its strength dipping to 80 % once a second, as spec 034's canister beam) and, with Reduce effects, be shown steady without pulse. It is presentation only: no rule reads it and it never casts a shadow or lights anything.
- **FR-002 (the beam seen in every weather and light)**: From 40 m ahead (the trap's place comes over the horizon line about 48 m ahead at 1280 × 720 and 844 × 390, 52 m at 390 × 844, so a beam lying on the road cannot be seen farther) the beam MUST be seen across the three lanes as drawn by day, at night (unlit, so it keeps its colour without the headlights), in full snow (not whitened by the snow's tint) and in full fog, where it MUST use fog distances of its own, as the canister beam does (clear within 60 m, hidden beyond 90 m), so it is seen in fog where the lane lines at the same distance are not.
- **FR-003 (the large warning)**: From the sign to the line tick, in the player's own race, the page MUST show a large warning: a round sign reading "120" with "RADAR" and the distance "{n} m" (036a's metres to the trap's place rounded up to a multiple of 10, as its row, counting down to 0), the same text in both languages. Over MUST be told by red and the mark "!", within by green and the mark "✓", by spec 036a's state on every drawn frame, changing at once with no fade, so a spoiled stretch stays red to the line. It replaces 036a's scoreboard row, which MUST no longer show (the scoreboard lays itself out again without it). The warning reads its text to a screen reader as 036a's row does, its mark hidden, not announced live.
- **FR-004 (the warning in the sky, the horizon kept)**: The warning MUST stand wholly above the horizon line with at least 6 px clear of it, inside the safe area, at most 30 % of the screen's width, and MUST never cover the sun's or the moon's disc (at least 4 px clear of either: it stands centred near the top of the sky and, when a disc would come near, at the nearest clear place along that line; once shown it holds its place until the line while that place stays clear, so it never jumps from side to side, and moves only when a disc would come near it, sliding there over about 0.25 s (at once with Reduce effects); a disc the fog hides (mixed into the fog by half or more) does not count). Its "120" MUST be at least 18 px tall and its other texts at least 12 px. Where the sky is too short for the full form (844 × 390), it MUST take a compact form: the round sign at least 44 px across with "RADAR" and the distance beside it. It never crosses the horizon line, so the passing day stays in view (constitution VIII).
- **FR-005 (the photo of the fine)**: On the race tick the fines rise, in the player's own race, the page MUST show a photo: the player's own car cut from the first frame drawn at or after that tick around the car's screen box, in a frame of the game's own look built in code, with "{speed} km/h" (the fine's recorded speed) and "+{added}" (the overtakes really added), the same in both languages and read to a screen reader once as "Fined: {speed} km/h, +{added}" / "Multado: {speed} km/h, +{added}". It MUST slide in over about 0.25 s and be gone `PHOTO_TICKS` (120, 2 s) race ticks after the fine's tick, leaving without covering anything on its way. The camera sound (`sound.fine`, 0.5) and the gun's flash (12 ticks) MUST stay exactly as today. With Reduce effects there MUST be no flash and the photo MUST appear and go at once, without movement. It replaces the fine notice "{speed} km/h: +{added}"; "Radar: OK" and "You got away!" keep their text, place and duration.
- **FR-006 (the photo's place)**: The photo MUST stand below the horizon line, inside the safe area, and MUST never cover the road ahead of the car's nose (barrier to barrier up to the horizon line), a drawn vehicle ahead of the car's rear, the scoreboard, the touch controls (the brake, the nitro button and the pause or menu button, as the fine notice avoids them today; the joystick's ring appears anywhere on its half, which the photo may cover), "Radar: OK" / "You got away!" or an achievement's notice, at 1280 × 720, 390 × 844 and 844 × 390, with touch on and off, in both languages. Its picture MUST be at least 96 × 64 px and its texts at least 12 px; where its full size does not fit, it shrinks, never overlaps. On a portrait phone it may stand on the road behind the car's sweep, as the scoreboard does.
- **FR-007 (no stutter, one constant)**: Taking and showing the photo, and drawing the beam and the warning, MUST cause no visible stutter: everything they use (the beam's mesh and its fog variant, the photo's picture and frame, the warning's elements) MUST be made at load, no shader program MAY be compiled during a race, and nothing MAY be created per frame. `PHOTO_TICKS` MUST be one constant, the only place its value lives, beside the beam's numbers in one pure look module.
- **FR-008 (own race only, online, debug)**: The beam's colour, the warning and the photo MUST show only for the player's own race: never on the title drive, never while watching another player (the trap is drawn there as today, without beam), and ghosts get nothing new; online each page shows its own player's only. With `?debug=1` the snapshot MUST give the beam as drawn (shown, colour `red` or `green`, rect, steady or pulsing, its fog veil), the warning as drawn (shown, state, mark, text, metres, form, rect, its distance in px above the horizon line, whether it overlaps the sun's or moon's disc) and the photo (shown, race ticks left, rect, text, moving), keeping `renderer.programs`; the plan fixes the names in the debug contract. The build MUST update the trap row of `docs/game-design.md` (the beam, the warning in the sky instead of the scoreboard's, the photo of the fine; the owner approved them in issue #153), the agent guide's trap lines and the README's trap paragraph for what is drawn, and give quick preview addresses for a trap by day, at night and in fog, found again on the real build.

### Key Entities

- **Radar look**: what the page draws from 036a's state each frame: the beam's colour and strength, the warning's state, mark, text, form and place. Nothing of it enters the race's state.
- **Photo**: the picture cut at the fine, its texts, its place and the race tick it ends; beside the race, never in its state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-003, FR-005; unit tests): Pure tests show, on every tick of a pinned over pass and a pinned clean pass driven by the core, that the beam's colour and the warning's state and mark follow 036a's state (red and "!" exactly while over, green and "✓" exactly while within, red kept to the line once the stretch is spoiled), that the warning's metres count down from the sign to 0 in steps of 10 and never rise, that the photo shows from the fine's tick for exactly `PHOTO_TICKS` race ticks with the fine's speed and added overtakes in both languages, and that with Reduce effects the beam is steady and the photo never moves.
- **SC-002** (FR-004, FR-006; layout tests): At 1280 × 720, 390 × 844 and 844 × 390, in both languages, with touch on and off: the warning's rect is wholly above the horizon line by at least 6 px, inside the safe area, at most 30 % of the width, at least 4 px clear of the sun's and moon's discs at every second of the 180 s day, with "120" at least 18 px and its texts at least 12 px (the compact form at 844 × 390); the photo's rect is below the horizon line and overlaps none of the road ahead, the scoreboard, the touch controls, the notices' place and an achievement's notice, with its picture at least 96 × 64 px.
- **SC-003** (FR-001 to FR-006; Web QA, each shot once): At the quick addresses, at 1280 × 720 with the keyboard and 390 × 844 by touch, by day, at night (an address whose line is drawn at night, quickstart), in snow and in fog: screenshots show the warning in the sky counting down and the beam across the three lanes, red with "!" on an over pass and green with "✓" on a clean one, the beam shown with a non-empty rect at 40 m ahead and nearer in each (in fog while the lane lines at that distance are hidden); at an over address the photo appears on the fine's tick with the fine's speed and "+{added}", the camera sound is played once (`played.fine`) and the photo is gone 120 race ticks later; its snapshot rect overlaps no drawn vehicle ahead and neither the scoreboard nor the touch controls on any of those ticks; one screenshot each of the warning and the photo at 844 × 390.
- **SC-004** (FR-007; Web QA once): From before the sign until the photo is gone, `renderer.programs` does not change and the page's element count is the same; played in a headed browser at 1280 × 720, the fine's moment shows no visible hitch.
- **SC-005** (FR-001, FR-005; Web QA once): With Reduce effects on, at an over address: the beam is shown and steady, no flash is drawn at the fine (the flash count stays 0) and the photo reports not moving on every frame it shows.
- **SC-006** (FR-008; Web QA once): Online with two pages, in one race where one player is fined and the other passes clean: each page shows only its own beam colour, warning and photo or "Radar: OK"; neither ghost shows any of them; a player out of the race who watches the other sees the trap with no beam, warning or photo.

## Assumptions

- The beam's look (a fan lying on the road, widening to 1.5 to 3 m at the far side, a darker core, a gentle pulse as the canister's) and its fog distances (spec 034's 60 / 90 m) are the agent's defaults, tunable in one look module. (auto-answered by agent)
- The beam starts from the officer's radar gun where the officer stands; the officer's leap clear (spec 031) does not move it. (auto-answered by agent)
- The warning's default place (centred near the top of the sky), its jump sideways to clear the sun or moon, the 6 px and 4 px margins, the 30 % width cap and the compact form's 44 px circle are the agent's defaults chosen to keep the day visible (constitution VIII); the owner approved the warning "in the sky above the horizon line". (auto-answered by agent)
- The marks are "!" for over and "✓" for within, as spec 031's row uses a warning triangle and a check; the text "RADAR" is the same in Portuguese. (auto-answered by agent)
- "Never covers the traffic" is read as the road ahead of the car's nose and the vehicles ahead of the car's rear; on a portrait phone the photo, like the scoreboard, may stand on the road behind the car's sweep. (auto-answered by agent)
- The photo is a copy of the frame the player sees, cut around the car, not a second render; how it is copied without a stutter (for example copying from the drawn canvas into a picture made at load, right after the frame is drawn) is the plan's choice. (auto-answered by agent)
- The photo shows the fine's recorded speed, which spec 036a makes the stretch's highest reading, so a late braker sees the speed that fined them. (auto-answered by agent; from 036a)
- The photo's slide (0.25 s) and its frame's look are the agent's defaults; the flash and the camera sound stay exactly as today (the owner's choice). (auto-answered by agent)
- Nothing of the three shows while watching or on a ghost: the beam's colour, the warning and the photo describe the player's own race. (auto-answered by agent)
- This spec is built after spec 036a's build is merged: it reads 036a's stretch state and replaces 036a's row and the fine notice. (auto-answered by agent)
- The build is `Risk: normal` (labels `ui`, render and DOM only, no `src/core` or `src/net` change). (auto-answered by agent)

## Changes to earlier specs

- Spec 036a FR-006: its scoreboard row is replaced by this spec's warning in the sky; the fine notice is replaced by the photo (its flash and camera sound kept).
- Spec 031 FR-004: the fine notice's text and place give way to the photo; "Radar: OK" (FR-005) and spec 028's "You got away!" stay.

## Notes for the plan

- One slice; `Risk: normal`; label `ui`. Hooks (study notes, section D): the gun's place `RADAR_GUN` (`src/render/officer-mesh.ts`), the canister beam as precedent (`src/render/canister-mesh.ts`, `canister-look.ts`, `applyBend`'s `fogReach`), the row and the notices (`src/ui/radar.ts`, `scoreboard-dom.ts`, `fine-layout.ts`, `fine-dom.ts`), the flash (`police-look.ts`), the sun's and moon's rects (`backdrop-layout.ts`), the renderer (`stage.ts`, `new WebGLRenderer({ canvas, antialias: true })`, so a copy of the drawn canvas has to happen in the same task as the draw). A render target pass would compile new program variants on first use unless warmed at load.
- The road ahead for the layout test: the barriers projected from the car's nose to the horizon line (`view.roadAheadBands` in the snapshot; `view.roadAhead` is taken), beside the drawn vehicles' rects.
- Quick addresses from the study (re-pin on the real build of 036a and this spec; "brake script" = spec 031's: hold the brake from the sign while above 110 km/h, release under 100): by day, over: `?debug=1&day=2&seed=9`, no key, fined at the line at tick 15 130 at 200 km/h; by day, clean: `?debug=1&day=3&seed=9`, brake script, line at 26 314, top 111; at night: `?debug=1&day=2&seed=9&tod=0.42` (`?tod` shifts the drawn day only; quickstart); in snow: `?debug=1&day=2&seed=17`, no key, over at 13 797 (cover 0.70), brake script clean at 13 980; in fog: `?debug=1&day=3&seed=19`, no key, over at 30 594 (183 km/h), and `?debug=1&day=3&seed=23`, brake script, clean at 29 492; busted by the officer: `?debug=1&day=2&seed=5`, no key, at 13 040; Say cheese with a fine: find one on the real build with a nitro pressed before the line.

## Later

- Showing another player's fine or beam colour on their ghost.
- A sound of its own for the photo, or for the warning's turn from green to red.
- A photo kept in the result screen, or a gallery of fines.
