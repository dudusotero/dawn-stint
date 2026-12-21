# Feature Specification: Achievements for the police, lane changes and new vehicles

**Feature Branch**: `dudusotero/spec-027-more-achievements`

**Created**: 2026-12-21

**Status**: Draft

**Input**: GitHub issue #121, "Achievements for the police, lane changes and new vehicles", with the list the owner approved on 2026-12-21. Four new achievements for the features added that day: more vehicles (#109, spec 024), lane changes (#110, spec 025) and the police (#111, spec 026). They join the eleven of #86 (spec 021), are kept on the device in the same way and show in the same list and notices. Each is earned once, on the tick its condition is met, read from the race's states; nothing of them enters the race state or changes a rule. Online races earn them too, each player for their own race.

**Context** (read in the code at `main` d5756d9, for the plan): spec 021's achievements are an ordered list of eleven identifiers, earned by pure rules that read the race's states before and after each tick and remember what they need in a tracking record beside the race (`src/core/achievements.ts`); the two online ones come from the room's table. The rules already tell a police car from its id and kind (`isPolice`, spec 026), with the same hash the drawing uses to pick a vehicle's model among its kind's; nothing in the rules names an ambulance or a fire truck yet. A crash during a pursuit busts the player and ends the race on that tick, so a pursuit that reaches its end had no crash after its start.

## Clarifications

### Session 2026-12-21

- Q: When does a pursuit "end by its 15 s running out"? → A: On its last tick, `start + 900` (spec 026's `end`), when the race has not ended on or before that tick. A crash on any tick after the start up to that one busts the player (spec 026 FR-002), so such a pursuit is crash-free by construction and the achievement needs no crash check of its own; a pursuit cut short by the race's end at a sunrise, or by a bust, never counts (FR-001). (auto-answered by agent)
- Q: Which speed and which moment decide "passed at 120 km/h or less"? → A: Exactly those of spec 026's fine: the car's centre passes the trap's place during the tick, and the speedometer's number for the car's speed after the tick (`speedShown`, m/s × 5 rounded) is 120 or less. A trap that fines always shows above 120, so it never counts; a trap passed above 120 on a day whose target is already met neither fines nor counts (FR-001). (auto-answered by agent)
- Q: How do the rules know an ambulance or a fire truck? → A: As they know a police car: from the vehicle's id and kind with the same hash that picks its model, so the rule and the drawing always agree. The rules need a function for it, beside `isPolice` (FR-003). (auto-answered by agent)
- Q: Which "race day" counts for the convoy? → A: The race day of spec 021: *D* from 1 to 10 800, the overtakes of the sunrise tick counting for the day that ends there, as they do for the day's target (spec 007) (FR-001). (auto-answered by agent)
- Q: What is "signalling or changing lanes"? → A: A car or van in one of spec 025's phases `signal`, `move`, `signalBack` or `moveBack` on the tick of the overtake, which are exactly the ticks its signal is on (it keeps blinking through each move), lit or between blinks. The easings and the ride in the other lane do not count; a truck never changes lanes (FR-001). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Earn one of the new four while driving (Priority: P1)

A player hits a police car, keeps clear of everything for the 15 s of the pursuit and sees the pursuer drop back: a notice "Clean getaway" appears beside the road, as spec 021's notices do. Another day the player slows down for each radar sign, overtakes an ambulance, a fire truck and a police car before the sunrise, or overtakes cars that are signalling or moving between lanes.

**Why this priority**: it is the feature: the new road events of the day become goals of their own.

**Independent test**: seeded races with no key, paused and stepped, watching the snapshot's progress, the earned list and the notice.

**Acceptance Scenarios**:

1. **Given** a pursuit under way and no crash, **When** its 15 s run out with the race still on, **Then** "Clean getaway" is earned on that tick and its notice shows.
2. **Given** a pursuit under way, **When** the player crashes and is busted, or the race ends at a sunrise before the pursuit's end, **Then** "Clean getaway" is not earned.
3. **Given** four traps passed at 120 km/h or less in the race and others above it, **When** the next trap is passed at 120 km/h or less, **Then** "By the book" is earned on that tick.
4. **Given** an ambulance and a fire truck overtaken today, **When** the player overtakes a police car before the next sunrise, **Then** "Emergency convoy" is earned on that tick; if the sunrise comes first, the next day starts with none of the three.
5. **Given** 24 overtakes of signalling cars or vans and no crash in the race, **When** the 25th happens, **Then** "Signal reader" is earned; after any crash in the race it is not earned in that race.

### User Story 2 - See them in the list (Priority: P1)

The player opens Achievements and finds fifteen rows: the eleven as before, then the four new ones with what they ask for, and the count out of 15.

**Why this priority**: without the list nobody knows the new goals exist.

**Independent test**: open the list at 1280 × 720 by keyboard and at 390 × 844 by touch, in both languages, with none and with some of the new ones earned.

**Acceptance Scenarios**:

1. **Given** the title screen, **When** the player opens Achievements, **Then** the list shows fifteen rows in FR-001's order and the count "{n} of 15" / "{n} de 15".
2. **Given** a new achievement just earned, **When** the page is reloaded, **Then** it is still earned in the list, with no notice.

### Edge Cases

- A pursuit's end falls on a sunrise: the race goes on if the day's target is met, and the achievement is earned on that tick; otherwise the race ends there and it is not (FR-001).
- A crash on the tick of the 25th signalling overtake spoils it: it is not earned (FR-001).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the four and their rules; issue #121): The game MUST have these four achievements after spec 021's eleven, in this order, with these texts, each earned on the first tick its rule holds. *D* is spec 021's tick of the day under way (1 after the sunrise, 10 800 on the sunrise that ends it). A crash is spec 005's: a contact while protected is none. An overtake is spec 005's pass: a vehicle last wholly ahead of the car and now wholly behind it; a vehicle that passes the car back takes nothing away, and passing it again is another overtake.

| Identifier | Name (EN / PT) | Condition text (EN / PT) | Exact rule |
|---|---|---|---|
| `cleanGetaway` | Clean getaway / Fuga limpa | Outlast a pursuit without a crash / Aguente uma perseguição inteira sem bater | The race's tick reaches a pursuit's last tick (spec 026: `start + 900`) and the race has not ended on it (no bust, no end at that sunrise) |
| `byTheBook` | By the book / Dentro da lei | Pass 5 radars at 120 km/h or less in one race / Passe por 5 radares a até 120 km/h em uma corrida | The 5th trap of the race counted: a trap counts on the tick the car's centre passes its place with the speedometer showing 120 or less after the tick, the same place, tick and shown speed as spec 026's fine; a trap passed above 120 adds nothing and resets nothing |
| `emergencyConvoy` | Emergency convoy / Comboio de emergência | Overtake ambulance, fire truck and police in a day / Ultrapasse ambulância, bombeiros e viatura em um dia | Within one race day (*D* 1 to 10 800), in any order, the player has overtaken an ambulance, a fire truck and a police car of the traffic (FR-003); earned on the overtake that completes the three |
| `signalReader` | Signal reader / Leitor de setas | Overtake 25 signalling cars or vans without a crash / Ultrapasse 25 carros ou vans dando seta, sem bater | The 25th overtake in the race of a car or van whose lane change (spec 025) is in phase `signal`, `move`, `signalBack` or `moveBack` on the overtake's tick, with no crash on any tick of the race up to and including it |

- **FR-002** (what counts; extends spec 021 FR-002, constitution III): The four MUST be decided from the race's states alone by pure rules, with the same outcome at any frame rate and when many ticks run in one frame; whatever they remember (traps counted, the day's three vehicles, the signalling overtakes and whether a crash happened) lives beside the race with spec 021's tracking, never in the race state, and no rule reads it. The races that count are spec 021's: every race the player drives, single-player or online, each player for their own race; not the title drive, a watched race or `?race=1`. A page reloaded in the middle of an online race is under "Later".
- **FR-003** (the vehicles' roles in the rules; spec 024, spec 026 FR-001): The rules MUST tell from a vehicle's id and kind alone whether the traffic draws it as an ambulance (a van with the manifest's `ambulance` model), a fire truck (a truck with `firetruck`) or a police car (spec 026's `isPolice`), with the same hash and the same order of the manifest's model lists that the drawing uses, so a vehicle the rules call an ambulance is the one drawn as one, on every id. The trap car is no traffic and is never overtaken. Nothing about the traffic changes.
- **FR-004** (kept, announced and listed as the others; spec 021 FR-003 to FR-005, FR-007): The four MUST be saved, announced and listed exactly as spec 021's: saved on the tick they are earned under the same key, earned once, never announced twice, their notices queued with the others (for the same tick in FR-001's order across all fifteen) and placed by spec 021 FR-005. The list has fifteen rows in FR-001's order (the eleven first, unchanged) and the count "{n} of 15" / "{n} de 15", at spec 021 FR-007's sizes (names at least 16 CSS px, conditions at least 14), nothing cut off or overlapping, in both languages; at 1280 × 720 all fifteen show at once in two columns, and at 390 × 844 and 844 × 390 they show at once where they fit, else the list scrolls as spec 021 FR-007 provides, with Back in sight. A saved best gives none of the four.
- **FR-005** (nothing else changes; issue "the existing eleven are unchanged"): The eleven achievements of spec 021 MUST keep their identifiers, order, texts and rules, and be earned on the same ticks as before on the same races. The race, the traffic and the police behave exactly as before, tick for tick, whether achievements are earned or already held.
- **FR-006** (the debug view; constitution III, spec 021 FR-008): With `?debug=1`, while the player drives a race, the snapshot MUST report the progress toward three of the four: the traps counted toward `byTheBook`, the roles overtaken today toward `emergencyConvoy`, and the signalling overtakes toward `signalReader` with whether the race is still crash-free; `cleanGetaway` needs none beyond spec 026's `race.police.pursuit`. Each vehicle of `race.traffic.vehicles` reports its role (ambulance, fire truck, police or none) by FR-003's rule. The progress is null on every other screen. Nothing in the debug view gives or takes an achievement. The plan fixes the names in the snapshot contract.

### Key Entities

- **Achievement**: spec 021's; four more identifiers with names and condition texts in two languages. The fifteen are fixed.
- **Vehicle role**: ambulance, fire truck, police car or none, a function of a vehicle's id and kind.
- **Progress**: what the rules remember beside the race toward `byTheBook`, `emergencyConvoy` and `signalReader`; never saved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-002, FR-005; unit tests over states made by the game's rules): Each of the four is earned on the exact tick of its rule and not when just missed: a pursuit reaching `start + 900` with the race on earns it, a bust on a tick from `start + 1` to `start + 900` and an end at a sunrise before or on that tick do not, a met sunrise on that tick does; 4 and 5 traps counted, a trap shown at 120 counts and at 121 does not, a fined trap does not, a trap above 120 on a met day neither fines nor counts nor resets the count; the three roles in each of the six orders within one day, the third on the sunrise tick (*D* 10 800) earns it, the third on the next day's first tick after a day with two does not, a police car passed back and passed again counts once toward the set; 24 and 25 signalling overtakes, each of the four phases counting and `easing`, `ride`, `easingBack` and no change not, trucks never, a crash on the 25th's tick or any tick before spoiling it, a contact while protected not. One race gives the same achievements on the same ticks when run one tick or 600 ticks at a time, and is deep-equal tick for tick with and without them; the title drive gives none; spec 021's eleven are earned on the same ticks as before in spec 021's own tests.
- **SC-002** (FR-003; unit test): For every id from −1 000 to 100 000 and from 2²⁴ to 2²⁴ + 100 000 (spec 011's fourth slot family) and each kind, the rules' role agrees with the model the drawing picks from the manifest's lists (`ambulance`, `firetruck`, `police`), and no car is an ambulance or fire truck, no van or truck a police car.
- **SC-003** (US1, FR-001, FR-004; Web QA by keyboard at 1280 × 720, empty storage, the race opened through Play while paused with `pause()`, no key held): With `?debug=1&seed=55`, a pursuit starts at tick 445 and `cleanGetaway` is earned at tick 1345, its notice shown for 4 s (± 0.3 s) with "Clean getaway"; with `?debug=1&seed=26` the player is busted at tick 1004 and it is not earned. With `?debug=1&seed=7&target=1`, an ambulance is overtaken at tick 1956, a fire truck at 3766 and a police car at 10 593, each with that role in the snapshot and the matching model drawn, and `emergencyConvoy` is earned at tick 10 593. A reload keeps both, with no notice.
- **SC-004** (FR-001, FR-006; Web QA, as SC-003): With `?debug=1&seed=5&day=2`, the car slows by hitting the trap car at tick 13 050, which starts a pursuit (13 050 to 13 950), and passes its road day 2 trap (7 928 m) at tick 13 068 at 73 km/h shown: the progress toward `byTheBook` goes from 0 to 1 and the fines stay 0. With `?debug=1&seed=9&day=2`, it passes its trap (8 942 m) at tick 15 130 at 200 km/h: the fines go to 1 and the progress stays 0. With `?debug=1&seed=30&day=5`, the car crashes (first at tick 43 305, again at 43 540) and overtakes a car or van in its `move` phase at tick 43 768: the signalling overtakes go to 1 and the race shows as no longer crash-free.
- **SC-005** (US2, FR-004; Web QA at 1280 × 720 by keyboard and at 390 × 844 by touch, in both languages): With `cleanGetaway` and `emergencyConvoy` earned as in SC-003, the list shows "2 of 15" / "2 de 15" and fifteen rows in FR-001's order with these two earned, the eleven of spec 021 with their texts unchanged, names at least 16 CSS px and conditions at least 14, nothing cut off or overlapping; at 1280 × 720 all rows show at once; at 390 × 844 the last row can be brought into view with Back in sight. The new notices' names show whole within spec 021 FR-005's place at 1280 × 720 and 390 × 844.

## Assumptions

- **No constitution amendment.** Saved data already names achievements (constitution 1.3.0, principle on privacy: "Saved data (best result, achievements, language, settings, nickname) stays in the browser's local storage"), and nothing new is saved or sent.
- `docs/game-design.md` FR-037 calls "Dawn trophy" "one of the eleven kept on the device"; the build's PR changes "eleven" to "fifteen", which follows from the owner's decision in #121 and changes no decision of the design.
- The four come after the eleven in the list, the notices and the saved file, so the eleven keep their places and identifiers; the identifiers are `cleanGetaway`, `byTheBook`, `emergencyConvoy` and `signalReader`.
- The names are the issue's exactly. The issue's "How it is earned" is the exact rule; the condition texts on the list are short forms of it in the style of spec 021, none longer than its longest (51 characters), written for this spec. "Radar" is the word on spec 026's sign.
- "Overtake" is a pass as spec 005 counts it (+1), the same event the day's target counts. A vehicle that passes the car back does not take back a signalling overtake already counted; this cannot be exploited in practice, since a signal lasts at most 2.5 s.
- How hard they are (rules run outside the repository at d5756d9, no key unless said): no key, seed 55 meets a police car at tick 445 and its pursuit ends clean at 1345; seed 26 is busted at 1004. A trap first stands on road day 2, so 5 traps need the car on road day 6, about as far as the 5 days of "Dawn trophy". Over seeds 1 to 12, a driver that holds the middle lane behind the next vehicle overtook all three roles within day 1 on one seed (seed 4); with no key, seed 7 with target 1 does it at tick 10 593. There are no lane changes on day 1 (spec 025), and a car at a steady 40 m/s from the start that ignores every contact overtakes 2 to 21 signalling cars or vans in days 1 to 6 (median 11, seeds 1 to 20), about 3 to 6 a day on days 5 and 6; "Signal reader" therefore asks for some 8 days or more without a crash, a long goal like "Endless road". The number is the owner's and stays.
- The seeds and ticks of SC-003 and SC-004 were found the same way. If a later change of the rules moves them, Web QA picks others with the same outcome.
- Online races earn the four through the same per-tick path as spec 021's nine race achievements, which spec 021 SC-006 already plays online; no online Web QA of its own is needed.
- "By the book" and "Signal reader" need many days of driving, so their earning is covered by unit tests (SC-001); Web QA checks their progress (SC-004).
- Verification: unit tests for SC-001 and SC-002; Web QA plays SC-003 to SC-005 once each.

## Later

- Achievements for the other new vehicles or models, and for being fined.
- Progress shown to the player on the list (for example "3 of 5 radars").
- A page reloaded in the middle of an online race (moved here from FR-002 and SC-006): it takes up its car but not what came before, so the traps counted, the day's vehicles and the signalling overtakes start again from none, `signalReader` can still be earned only if the race's state shows no crash so far, and `cleanGetaway` needs nothing from before, since the pursuit is in the race's state.
