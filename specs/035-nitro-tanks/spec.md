# Feature Specification: Nitro tanks on the scoreboard, canisters dimmed while both are full

**Feature Branch**: `dudusotero/spec-nitro-scoreboard-tanks`

**Created**: 2026-12-24

**Status**: Draft

**Input**: GitHub issue #152, "Nitro tanks on the scoreboard, and canisters dimmed while both are full", approved by the owner on 2026-12-24, depending on #151 (spec 034, merged). At most 2 nitros are kept, and a canister passed with 2 kept gives nothing; the scoreboard only says "Nitro 2", so the owner tried several times to collect one with 2 kept and it looked like the pickup had failed. The owner asked for a picture instead of a number: two drawn tanks on the scoreboard, "FULL" / "CHEIO" while both are full, the canisters on the road dimmed without the beam of #151 while both are full, and a blink of the tanks with a short, quiet sound when the car passes over a canister while full. No rule changes.

**Context** (read in the code of `main` at `dc95b45`): the rules (`src/core/nitro.ts`, spec 033) start every race with 1 nitro, keep at most 2, use one on a press when at least one is kept and none is in its 3 s (180 ticks at 280 km/h shown), and place 8 canisters per road day at least 300 m apart; a canister the car's footprint touches while 2 are kept is skipped, so it changes nothing in the race's state and stays on the road. The scoreboard shows the nitro as the text "Nitro {n}" or "Nitro {n} · {s} s" (the same in both languages), only for the player's own race. The canister as drawn (spec 034) is a cyan (`player7`) turning body 2.5 times spec 033's size, floating 0.4 m above the road, with an additive glow and a 6 m beam that pulses and shows through fog from 60 m; everything else keeps the fog distances 15 m and 25 m. The collect cue is synthesized in code (`sound.canister`, level 0.45) and found by comparing two race states. Reduce effects (spec 008) is an existing setting.

## Clarifications

### Session 2026-12-24

- Q: With 2 kept while a nitro is in use (a canister taken during the 3 s), there are three nitros to show but two tanks; what does the scoreboard show? → A: The two tanks show the 2 kept, full, and a third tank draining beside them for the rest of the 3 s, so the picture always shows both the draining nitro and the ones kept (the issue's acceptance); in every other state there are exactly two tanks. (auto-answered by agent)
- Q: Is "both full" (the "FULL" / "CHEIO" label, the dimmed canisters, the blink) the count of kept nitros alone, also while a nitro is in use? → A: Yes: full is exactly 2 kept, the state in which a canister gives nothing, whether or not a nitro is draining. (auto-answered by agent)
- Q: How long and how often do the tanks blink on a pass while full, and on which clock? → A: 3 blinks over 0.9 s (54 ticks) from the pass, each blink the tanks hidden for 9 ticks and shown for 9, on the drawn tick, so a paused race holds it still; with Reduce effects a still highlight for the same 0.9 s. (auto-answered by agent)
- Q: What makes a dimmed canister "clearly different by shape or brightness"? → A: No beam (its shape), no turn, the body at about half its brightness and the glow at about a third; the numbers are single tunable values. (auto-answered by agent)
- Q: What does a screen reader read, and is it announced? → A: An accessible text on the tanks, in the page's language, with the count kept out of 2, the seconds left of a nitro in use and the word for full; it is read when the player asks for it and is not announced on every change. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read the nitros at a glance (Priority: P1)

A player glances at the scoreboard and sees how many nitros are kept, whether one is draining and how much of it is left, and that both tanks are full, without reading a number.

**Why this priority**: this is the issue: "Nitro 2" did not tell the owner that a canister would give nothing.

**Independent Test**: on the production build with `?debug=1` and the quick address of FR-007, take a screenshot of the scoreboard with 0, 1 and 2 kept, with a nitro in use, and with 2 kept, by day and at night (`?tod=0.8`), and compare each with the snapshot.

**Acceptance Scenarios**:

1. **Given** a race just started (1 kept), **When** the player looks at the scoreboard, **Then** it shows one full tank and one empty outline in the canister's cyan, and no text "Nitro 1".
2. **Given** 1 kept, **When** the player uses a nitro, **Then** the first tank drains from full to empty over the 3 s while the second stays an empty outline; at the end both are empty outlines.
3. **Given** 2 kept, **When** the player looks at the scoreboard, **Then** both tanks are full and "FULL" (English) or "CHEIO" (Portuguese) shows beside them.
4. **Given** 2 kept and one used (1 kept, 1 draining), **When** the car takes a canister within the 3 s, **Then** the scoreboard shows two full tanks, a third tank draining beside them for the rest of the 3 s, and "FULL" / "CHEIO".
5. **Given** a nitro draining, **When** the car crashes or the player brakes, **Then** the draining tank is empty (or the third tank is gone) on the first frame drawn at or after that tick.

---

### User Story 2 - See from afar that a canister gives nothing (Priority: P1)

With both tanks full, the player sees the canisters ahead dimmed and without their beam, so there is no point in changing lanes; when there is room again they light up.

**Why this priority**: the owner's second request; it saves the pointless lane change before the pickup, not only explains it after.

**Independent Test**: with 2 kept, step until a canister is 40 m and 15 m ahead by day, at night, in full snow and in full fog; then use a nitro and take the same shot.

**Acceptance Scenarios**:

1. **Given** 2 kept and a canister ahead, **When** the player looks at the road, **Then** the canister is drawn still, dimmed and without a beam, and is still seen as an object by day, at night and in snow, and in fog wherever a vehicle at the same distance is seen.
2. **Given** 2 kept and a dimmed canister ahead, **When** the player uses a nitro, **Then** the canister is lit again with its turn, glow and beam on the first frame drawn at or after the press.

---

### User Story 3 - Passing over one while full reads as "full" (Priority: P2)

A player who drives over a canister with both tanks full sees the tanks blink and hears a short, quiet sound, once, and the canister stays on the road.

**Why this priority**: it turns what looked like a failed pickup into feedback; it matters less once the canisters are dimmed.

**Independent Test**: with 2 kept, drive through a canister in its lane, stepping tick by tick, and read the pass count, the highlight and the sound's count in the snapshot; repeat once with Reduce effects on.

**Acceptance Scenarios**:

1. **Given** 2 kept, **When** the car's footprint passes over a canister, **Then** the count stays 2, the canister stays drawn (dimmed), the tanks blink 3 times over 0.9 s and the full cue plays once, quieter than the collect cue.
2. **Given** Reduce effects on and 2 kept, **When** the car passes over a canister, **Then** the tanks do not blink; a still highlight shows for the same 0.9 s and the full cue plays once.

### Edge Cases

- The car touches a canister over several ticks (a slow car, a crash on it): one pass, one blink, one cue.
- Two canisters passed while full, one after the other (at least 300 m apart): each gives its own blink and cue.
- A nitro is used while full: "FULL" / "CHEIO" goes and the canisters light up on the first frame drawn at or after the press.
- A paused race (the player's pause or the debug `pause()`): the draining tank and a blink hold still and resume with the race.
- Online: each page shows its own player's tanks and dims the canisters by its own player's count only; a player out of the race who watches another sees no tanks and lit canisters, as in spec 034.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the tanks)**: During the player's own race the scoreboard MUST show, in place of the text "Nitro {n}" / "Nitro {n} · {s} s", one small drawn tank per nitro that can be kept (2), in the canister's cyan: a kept nitro is a full tank, a free place is an empty outline, and the nitro in use is a tank whose fill falls evenly from full to empty over its 3 s (180 ticks) on the drawn tick, replacing the seconds in text. Kept tanks come first, then the draining one, then the empty outlines. With 2 kept while a nitro is in use, a third tank drains beside the two full ones until the nitro ends. Each state (0, 1 and 2 kept, in use, full) MUST be told by shape (fill and outline), not by colour alone, and readable by day and at night. Nothing shows where no nitro is shown today (the title drive, a watched player).
- **FR-002 (full)**: While 2 are kept, whether or not a nitro is draining, the scoreboard MUST show "FULL" (English) / "CHEIO" (Portuguese) beside the tanks, a new string pair in both languages, and every canister drawn for the player MUST be dimmed: no beam, no turn, the body at `DIM_BODY` (default 0.5) and the glow at `DIM_GLOW` (default 0.3) of their brightness, so it is still seen as an object by day, at night, in snow and in fog wherever a vehicle at the same distance is, and is clearly different from a collectable canister by its missing beam and its brightness, not by colour alone. On the first frame drawn at or after the tick the count falls below 2, the label goes and the canisters are lit again as in spec 034.
- **FR-003 (passing over one while full)**: When the car's footprint starts to touch a canister on a tick (spec 033's test, the same that collects one, true on this tick and not for the previous tick's place alone) and the canister is not collected because 2 are kept, the canister just taken (`lastTaken`, which the footprint still touches for a few ticks after the pickup that filled the tanks) excepted, the tanks MUST blink 3 times over 0.9 s (54 ticks, `BLINK_TICKS`; each blink hidden 9 ticks, shown 9) on the drawn tick and a new short cue (`sound.canisterFull`, at most 0.3 s) MUST play at `FULL_LEVEL` (default 0.2, below the collect cue's 0.45), following the volume and the mute. It MUST happen once per canister however many ticks the touch lasts, and be found from the race's states alone (two consecutive states and the seed), so `step(n)` counts every pass. The canister stays on the road, dimmed, as today.
- **FR-004 (Reduce effects)**: With Reduce effects on, the tanks MUST NOT blink; a still highlight that does not change during its 0.9 s (for example a ring around the tanks) MUST show the same pass. The draining fill and the dimmed canisters are the same as with the setting off; turning the setting on or off creates and compiles nothing.
- **FR-005 (reading it without seeing it)**: The tanks MUST carry an accessible text in the page's language that a screen reader reads: the count kept out of 2, the seconds left of a nitro in use (one decimal, as today's text) and the word for full while 2 are kept (defaults: "Nitro 2 of 2, full" / "Nitro 2 de 2, cheio"; "Nitro 0 of 2, 2.4 s left" / "Nitro 0 de 2, faltam 2,4 s"), every string in both languages. The debug snapshot MUST give the tanks as drawn (the count, whether one is in use and its share left, whether full, the number of tanks, the highlight now: blinking, still or none, and the rect), whether each drawn canister is dimmed, and the count of passes while full and of the full cue played.
- **FR-006 (place and layout)**: The scoreboard MUST keep its place (spec 007 and 033's corner or place under the car's sweep), and with its widest content (two full tanks, a third draining and "CHEIO") it MUST never cover the car's sweep, the touch controls (brake, nitro button) or the pause button (the scoreboard lies in the joystick's half today, as on `main`, and the joystick works through it), at 1280 × 720 with the keyboard and 390 × 844 and 844 × 390 by touch, in both languages; each tank MUST be at least as tall as the scoreboard's text line. The horizon stays as it is (constitution VIII).
- **FR-007 (rules, online and the quick address)**: Nothing in the rules changes: start with 1, keep at most 2, 8 canisters per road day, 280 km/h for 3 s, the pickup area, the achievements and the online messages; the same seed and commands MUST give the same race tick for tick. Online, each page MUST dim the canisters and show the tanks by its own player's nitro only; ghosts get nothing new. The build's pull request MUST give a quick preview address, with its steps, that reaches a canister with both tanks full; a debug-only way to start with 2 kept MUST act only with `?debug=1` and change nothing in normal play.
- **FR-008 (originality and cost)**: The tanks, the dimmed look and the full cue MUST be original and built in code, with no new asset (so no `CREDITS.md` entry), copying no look, layout or art of an existing game. The tanks MUST be made once per race screen and updated in place, and the dimmed look MUST use values of the existing canister's materials, so no shader program is compiled during a race and nothing is allocated per frame (spec 034's cost rule).

### Key Entities

- **Tanks view**: presentation only, from the race's nitro state and the drawn tick: the count kept, the share left of a nitro in use, full, the number of tanks (2 or 3) and the highlight; read, never written back.
- **Full pass**: presentation only, a canister other than the one just taken that the car starts to touch and does not collect because 2 are kept, found by comparing two consecutive race states; counted once per canister.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002; Web QA on the production build, each shot once): At 1280 × 720, by day and at night (`?tod=0.8`), a screenshot of the scoreboard with 0 kept, 1 kept, 2 kept, 1 kept with one in use, 0 kept with one in use and 2 kept with a third draining: from each screenshot alone QA names the count kept, whether one is in use and whether full, and each matches the snapshot's tanks; the text "Nitro {n}" appears in none; "FULL" shows only with 2 kept, and "CHEIO" in the Portuguese shot of 2 kept.
- **SC-002** (FR-006; Web QA once per size and language): With the widest content (2 kept, a third draining, "CHEIO" and "FULL" in turn), the scoreboard's rect overlaps none of the car's sweep, the brake, the nitro button and the pause button at 1280 × 720, 390 × 844 and 844 × 390, and stands in the same corner or place as on `main` for the same size and touch state.
- **SC-003** (FR-002; Web QA, each shot once): With 2 kept, a canister at 40 m and 15 m ahead by day, at night, in full snow and in full fog (15 m only in fog, where a vehicle at 40 m is hidden too): in each screenshot the canister is seen as an object and has no beam, and the snapshot gives it as dimmed; with 1 kept the same shot by day shows the beam and the snapshot gives it as lit; after a press of Space with 2 kept, the next frame's snapshot gives the canisters as lit.
- **SC-004** (FR-003, FR-004; Web QA once each): With 2 kept, driving through a canister in its lane while stepping one tick at a time, the count stays 2, the canister stays in `drawnCanisters`, the full-pass count and the full cue's played count each rise by exactly 1 over the whole pass, the tanks' highlight is blinking for 54 ticks, and the full cue's level is below the collect cue's; with Reduce effects on the same pass gives a still highlight for 54 ticks and no blink.
- **SC-005** (FR-005, FR-007; Web QA once and the existing tests): The accessible text of the tanks reads the count, the time left and full in both languages in the states of SC-001; every existing core test, including spec 033's determinism tests, passes unchanged; online with two pages (`pnpm preview:online`), a page with 2 kept dims the canisters while the other page, with 1 kept on the same road, shows them lit.
- **SC-006** (FR-008; Web QA once and a unit test): `renderer.programs` stays the same from the race's first frame through dimming, lighting again and a Reduce effects toggle; a unit test checks the pure tanks view (each state's fill, the third tank, full, the blink's 54 ticks and the still highlight) and the full-pass detection (once per canister over a touch of several ticks, none when fewer than 2 are kept).

## Assumptions

- A third tank shows only while a nitro is draining with 2 kept, which happens in normal play when a canister is taken within the 3 s; elsewhere there are two tanks, as the owner asked. (auto-answered by agent)
- Full is the count alone (2 kept), the exact state in which spec 033's rule skips a canister, also while a nitro drains. (auto-answered by agent)
- The blink (3 over 0.9 s), `DIM_BODY` 0.5, `DIM_GLOW` 0.3, `FULL_LEVEL` 0.2 and the cue's length of at most 0.3 s are the agent's defaults, single tunable values for the owner on the preview; none is a rule. The cue is a soft sound unlike the collect cue, synthesized in code like the other race sounds. (auto-answered by agent)
- The dimming and the lighting again are instant on the drawn frame (no fade). (auto-answered by agent)
- The accessible text is read on demand and not announced live, so a screen reader is not flooded every tick; the default wording of FR-005 is the agent's. (auto-answered by agent)
- While watching another player online the own race is over: no tanks and the canisters lit, as in spec 034. (auto-answered by agent)
- The full pass is presentation: the rules (count, pickups, boost, balance) do not change. The plan should find it on the presentation side from two consecutive race states with the core's existing canister helpers, as the collect cue is found today, which keeps `src/core/` untouched and the build `Risk: normal`. If the plan instead records it in `src/core/`, it MUST be observational plain data only that no rule reads, and the build slice is then `Risk: high` for `src/core/`. (auto-answered by agent)
- No new achievement, no balance test, no new asset. `docs/game-design.md` FR-007 (at most 2 kept) needs no change. The README describes the nitro; the build's last slice updates it if it names the scoreboard's "Nitro N" text (the factory's README rule). (auto-answered by agent)

## Notes for the plan

- One slice, labels `ui` and `audio`; `Risk: normal` with a presentation-side full pass (see Assumptions).
- The debug contract fixes the snapshot's names (FR-005): for example `scoreboard.tanks`, `canisterLooks[].dimmed`, `audio.race.events.canisterFull` and `played.canisterFull`; `scoreboard.nitro` may become the accessible text.
- The quick address (FR-007) is the plan's choice, for example a debug-only start count or a seed and steering note.

## Later

- A fade between lit and dimmed canisters.
- A live screen reader announcement of a full pass or a new nitro.
- Tanks on the ghosts or in the watching view.
- A different look or sound per car for the tanks or the full cue.
