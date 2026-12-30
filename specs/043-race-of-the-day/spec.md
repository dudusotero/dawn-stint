# Feature Specification: Race of the day

**Feature Branch**: `spec/043-race-of-the-day`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #172, "Race of the day: the same race for everyone each day, against your own ghost", with the decisions the owner approved on 2026-12-30 ("What the owner approved (2026-12-30)" and "Details to keep" are decided and not reopened here). The constitution amendment that lets the game save the day's best try with its ghost is PR #173 (version 1.3.1 → 1.4.0), open and awaiting the owner's approval; this spec is written against 1.4.0's wording, and the plan waits for PR #173's merge.

**Context** (read in the code of `main` at `ba6023e`): every offline race takes a new random seed in the adapter (`newRace()` in `src/main.ts`; `?seed=<n>` fixes it for the page), and the core receives only that seed (`createRace(seed, options)`); the road, the traffic, the weather, the radars, the canisters and spec 042's places all follow from it. A race day is 180 s, 10 800 ticks of 1/60 s. The online ghosts (spec 013) are drawn by `src/render/ghosts.ts` (7 slots, unlit, translucent, fog mode `none`, so night and fog never hide them; flames from their speed, spec 033), at opacity 0.5 (`GHOST_OPACITY`, `src/net/ghost.ts`), in the drawn stretch from 26 m behind to 116 m ahead of the car, with a label over the car and, out of that stretch, a marker at the edge of the screen ("Ana +120 m", `markerText` in `src/net/markers.ts`, the gap rounded to 10 m). The device saves the settings, the best result (`dawn-stint.best`: days, distance, overtakes) and the achievements (`dawn-stint.achievements`) in local storage, every access caught, so a browser that refuses storage keeps them for the visit. The result screen's panel is 8 lines (`PANEL_LINES`: the heading, four rows "Days completed", "Distance", "Overtakes" and "Best" / "Recorde", the "New best!" / "Novo recorde!" mark and the award line) above Race again and Menu. The title screen has six buttons (Play, Car, Play together, Achievements, Options, Language), every button at least 48 px (`MIN_BUTTON_PX`) with text at least 16 px (`MIN_TEXT_PX`). There are 25 achievements on `main` (`ACHIEVEMENTS` in `src/core/achievements.ts`, `onARoll` last); spec 042 (merged as a spec, its build under way under #171) adds `grandTour` and `cityLights`, 27 in all. This spec was written on Spec Kit 1.5.1, the current version.

## Clarifications

### Session 2026-12-30

- Q: Which result does Share send, the day's best or the try just finished? → A: The day's best, the one the result screen shows as "Best of the day", since that is what a friend should beat; the owner may prefer the try just finished (FR-007). (auto-answered by agent)
- Q: What is "day 2" in the share text, the days completed or the race day reached? → A: The race day the best try reached, days completed + 1, as the issue's example reads (9.4 km lies in day 2 at the pace of 7 200 m a day); a try busted or missing a sunrise in day 2 after one completed day shares "day 2" (FR-007). (auto-answered by agent)
- Q: Where does the result screen show the day's best without growing the 8-line panel? → A: In a race of the day the fourth row reads "Best of the day" / "Recorde do dia" with the day's best in place of the device's best; the device's best is still compared and saved and shows on the title's best line, and the build PR updates the game design's FR-033 (FR-006). (auto-answered by agent)
- Q: Which mark does a try show when it beats the day's best and the device's best at once? → A: "New best of the day!" / "Novo recorde do dia!" whenever the try beat the day's best that existed at its start; "New best!" / "Novo recorde!" only on a date's first try that beats the device's best (FR-006). (auto-answered by agent)
- Q: When does the next day's race replace the saved record, at its start or when a try of it ends? → A: When the first try of the newer date ends (however it ends); a record of another date is never used as a ghost or a day's best, so a try started and abandoned by closing the page changes nothing (FR-005). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One race for everyone today (Priority: P1)

A player presses "Race of the day" on the title screen, right under Play, and races. A friend on another phone, in another country, presses it on the same date and drives the same road, meets the same traffic, the same weather, radars, canisters and places. The player may try again as often as they like; tomorrow the button brings another race.

**Why this priority**: it is the base of the feature: without one race per date nothing can be compared, beaten or shared.

**Independent Test**: unit tests of the date's seed and of two races from one date (SC-001); in the browser with the date fixed, two tries meeting the same traffic and the next date giving another road (SC-005).

**Acceptance Scenarios**:

1. **Given** the browser's date fixed at 30 December 2026, **When** the player presses "Race of the day" twice (the second time through Race again on the result screen), **Then** both races report the same seed and, at the same race tick, the same vehicles at the same places.
2. **Given** the same date on two pages in two time zones and two languages, **When** each starts the race of the day, **Then** both report the same seed.
3. **Given** the browser's date then fixed at 31 December 2026, **When** the player starts the race of the day, **Then** its seed and its road differ from the 30 December race's.
4. **Given** a race of the day started at 23:59 that goes on past midnight, **When** it ends, **Then** its road never changed and its result is compared with and saved as the 30 December day's best.

---

### User Story 2 - Racing your own ghost (Priority: P1)

From the second try of a date on, the day's best try drives along as a ghost: the translucent car of the online races, in the car of that try, labelled "Best" / "Melhor". It starts with the player, drives smoothly, stops when the player pauses, and when it is out of view a marker at the edge of the screen says how far it is ("Best +120 m" / "Melhor +120 m"). It touches nothing and disappears where its race ended.

**Why this priority**: the ghost is the rival who is always at the right level, the reason to try the same race again.

**Independent Test**: unit tests of the record's precision and size (SC-002); in the browser, a second try with the ghost in real time (SC-005) and a pause and a rotation (SC-006).

**Acceptance Scenarios**:

1. **Given** a first try of the date that ended at tick T, **When** the second try starts, **Then** the ghost is drawn at the start with the player, in the first try's car, labelled "Best" / "Melhor", and at every tick up to T its place is within 10 cm of where the first try's car was at that tick.
2. **Given** the ghost more than 116 m ahead (or more than 26 m behind), **When** the frame is drawn, **Then** the ghost's car is not drawn and its marker reads "Best +{gap} m" / "Melhor +{gap} m" (or "−{gap} m"), the gap rounded to 10 m as an online ghost's.
3. **Given** the player's car driving through the ghost, **When** they overlap, **Then** nothing happens: no contact, no crash, no overtake counted, no close pass, no pursuit.
4. **Given** the race at tick T + 1, **When** the frame is drawn, **Then** neither the ghost nor its marker is shown.
5. **Given** the player pauses the race (spec 017), **When** the pause lasts, **Then** the ghost stands still, and it drives on with the player on the resume.

---

### User Story 3 - The day's best on the result, and sharing it (Priority: P2)

The result screen of a race of the day shows the day's best, says "New best of the day!" / "Novo recorde do dia!" when the try beat it, and has "Share" / "Compartilhar" beside Menu. Share opens the device's share sheet with a short text and a link; where there is no share sheet it copies them and says "Copied" / "Copiado". A friend who opens the link lands on the title screen with "Race of the day" chosen and starts it with one press.

**Why this priority**: sharing is what turns one player's race into a comparison between friends; it builds on the race and the saved best.

**Independent Test**: unit tests of the texts in both languages (SC-004); in the browser, Share copying the text and the link opening the title with the race chosen (SC-005, SC-006).

**Acceptance Scenarios**:

1. **Given** a race of the day on 30 December whose day's best ended in race day 2 at 9.4 km with 133 overtakes, **When** the player presses Share in English, **Then** the text is "Dawn Stint, race of the day (Dec 30): day 2, 9.4 km, 133 overtakes. Can you do better?" followed by the link; in Portuguese "Dawn Stint, corrida do dia (30/12): dia 2, 9,4 km, 133 ultrapassagens. Faz melhor?" followed by the link.
2. **Given** a browser with no share sheet, **When** the player presses Share, **Then** the text and the link are on the clipboard and the button reads "Copied" / "Copiado" for about 2 s, then "Share" / "Compartilhar" again.
3. **Given** a try that beat the day's best that existed when it started, **When** its result shows, **Then** the mark line reads "New best of the day!" / "Novo recorde do dia!" and the fourth row "Best of the day" / "Recorde do dia" shows the new best.
4. **Given** the link opened on a fresh device, **When** the page loads, **Then** the title screen shows with no first screen and "Race of the day" highlighted, and one press (Enter, Space or a tap) starts the race of the device's date.

---

### User Story 4 - Two achievements (Priority: P3)

The achievement list, now 29, gains "Own rival" / "Rival de si mesmo" for beating your own ghost and "Third time lucky" / "Na terceira vai" for improving the day's best three times on the same day.

**Why this priority**: it rewards coming back to the same race; it needs the ghost and the saved best first.

**Independent Test**: unit tests of each achievement at its condition and one short of it (SC-003).

**Acceptance Scenarios**:

1. **Given** a race of the day with a day's best saved before it started, **When** the try ends with a better result, **Then** "Own rival" is earned and its notice shows on the result screen.
2. **Given** a date whose best was improved twice, **When** a third try of that date beats the day's best, **Then** "Third time lucky" is earned; the date's first try sets the best and is not an improvement.

### Edge Cases

- Storage blocked (private browsing on some browsers): the race of the day works, the day's best and its ghost last for the visit, and nothing is said about it, as for the device's best today.
- The player closes the page in the middle of a try: that try is not saved; the day's best stays as it was.
- The player is busted, misses a sunrise or gives up (spec 017): the try ends there and counts as any ended try, for the day's best, the device's record and the achievements; while the arrest scene plays the ghost stands still with the race's frozen tick.
- The phone turns during a race of the day: the ghost, its label and its marker are laid out again for the new screen on the next frame.
- The share sheet closed without sharing: nothing happens and the button keeps "Share" / "Compartilhar".

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the date's seed)**: When a race of the day is created, the adapter MUST read the device's local calendar date (year, month, day) at that moment, outside the core, and turn it into the race's seed with a pure function in `src/core/` of the year, the month and the day only (deterministic integer arithmetic with an integer hash of its own), so the same calendar date gives the same seed in every time zone and language, and neighbouring dates give different seeds. The core MUST gain no clock and `RaceState` no field: the road, the traffic, the weather, the radars, the canisters and spec 042's places follow from the seed as in any race. The date read at the start stays with the race (beside it, not in `RaceState`): a race that goes past midnight keeps its road, and its result belongs to the date it started. `?seed=<n>` MUST NOT change the race of the day.
- **FR-002 (the entry, Race again, single-player)**: The title screen MUST offer "Race of the day" / "Corrida do dia" right under Play: on a portrait screen and in the landscape column (1280 × 720) a full-width row just under the Play | Car row; on a short landscape screen, where the title's buttons go in pairs, in the pair just under Play | Car. The title screen MUST still fit every button at 48 px or more, inside the safe area, without overlap and with every label at 16 px or more and whole, at 360 × 560, 360 × 640, 390 × 664, 740 × 360 and 844 × 390, in both languages, and still at 1280 × 720. Race again on the result of a race of the day MUST start the race of the day again, reading the date again (the same race on the same date). The race of the day is single-player: it MUST NOT be offered anywhere in the online screens, lobby, standings or online race menu, and a room's race is never a race of the day. A race of the day keeps every rule of a race (target, days, traffic, police, nitro, close passes, pause and give-up) and counts for the device's record and the achievements as any other race does.
- **FR-003 (the ghost's record)**: While the player drives a race of the day, the adapter MUST record the car beside the race (never in `RaceState`) as places along the road: its distance along the road and its offset across, with what drawing needs (its heading), by race tick, from the first tick to the tick the try ended, together with the car of that try. Read back from storage, the record MUST give the car's place within 10 cm, along and across, at every tick of the try, crashes and contact pushes included; a ten-day race (108 000 ticks) MUST be saved in under 200 000 characters. Keys or input commands are never saved, so a new version of the game in the middle of a day does not break the ghost.
- **FR-004 (the ghost drawn)**: From the second try of a date on (whenever a day's best of that date exists when a race of the day starts), the day's best MUST drive along as a ghost drawn as an online ghost is (spec 013): the translucent car of that try's model (one the page already has until that model arrives), opacity 0.5, the colour `player2` of the palette, its flames from its speed along the road (spec 033), "Best" / "Melhor" in the place of the nickname, and out of the drawn stretch (26 m behind to 116 m ahead) the marker at the edge of the screen "Best +{gap} m" / "Melhor +{gap} m" (true minus behind, the gap rounded to 10 m). Its place MUST be read at the same tick as the player's car, interpolated between the recorded ticks, so it starts with the player at tick 0, moves smoothly, and stands still whenever the race does (the player's pause, a hidden page, the arrest scene, the debug `pause()`). It MUST touch nothing and count for nothing (no contact, crash, overtake, close pass, pursuit, radar or canister), show at night, in the fog and in the snow as the online ghosts do, and be gone with its marker after the tick its try ended. The race being raced keeps the ghost it started with, even if the try beats it.
- **FR-005 (the day's best saved)**: The device MUST keep one record of the race of the day, for one date only, under its own key (`dawn-stint.daily`): the date, the best try's result (days, distance, overtakes, the tick it ended), its car, its ghost record (FR-003) and the number of times the day's best was improved on that date; this is "the best try of the race of the day with its ghost" that constitution 1.4.0 lets the game save. A try of the record's date that ends with a better result (`isBetterResult`: more days, then more distance) replaces the best and adds one improvement; the first try of a newer date (by its start date) to end replaces the whole record (that try's result, no improvement). A record of another date, or one that is damaged in any way, counts as no record (no ghost, no day's best). Where storage is blocked or a write fails, the record lasts for the visit and nothing is said. The device's best (`dawn-stint.best`) is compared and saved as for any race.
- **FR-006 (the result screen)**: The result of a race of the day MUST keep the 8-line panel: the three rows of the try ("Days completed", "Distance", "Overtakes"), then "Best of the day" / "Recorde do dia" with the day's best (as the "Best" row shows the device's), and the mark line "New best of the day!" / "Novo recorde do dia!" when the try beat the day's best that existed when it started, else "New best!" / "Novo recorde!" when it beat the device's best, else nothing. Under the panel: Race again at full width, then Share and Menu side by side, half each, every button at least 48 px with its label at 16 px or more, at 740 × 360, 844 × 390, 360 × 560, 390 × 664 and 1280 × 720 in both languages. The device's best keeps showing on the title's best line.
- **FR-007 (Share and the link)**: "Share" / "Compartilhar" MUST share the day's best (the one on the result screen) as exactly, in the player's language, "Dawn Stint, race of the day ({Mon} {d}): day {n}, {km}, {o} overtakes. Can you do better?" / "Dawn Stint, corrida do dia ({dd}/{mm}): dia {n}, {km}, {o} ultrapassagens. Faz melhor?" and the link, where the date is the race's date ("Dec 30", English month abbreviations Jan to Dec and the day without a leading zero; "30/12", two digits each), `{n}` the race day the best try ended in (days completed + 1), `{km}` the distance as the result screen writes it ("9.4 km" / "9,4 km") and `{o}` the overtakes, with "1 overtake" / "1 ultrapassagem" for one. The text holds the result and the link, never the nickname. Where the browser has a share sheet the press MUST open it with the text and the link (closing it does nothing); where it has none, or the share sheet fails other than by being closed, the press MUST copy the text, a space and the link and show "Copied" / "Copiado" in place of the button's label for about 2 s. The press acts at once inside the player's gesture (as spec 040's full screen does), and nothing leaves the device unless the player presses Share and chooses where. The link MUST be the page's own address with `?daily=1`, carrying no date, seed or name; opening it shows the title screen with no first screen and "Race of the day" highlighted, so one press starts the race of that device's date; `?room=<CODE>` wins over it.
- **FR-008 (achievements, debug view and docs)**: Two achievements MUST follow spec 042's `cityLights`, bringing the list to 29, decided when a race of the day ends however it ends (sunrise, busted, given up) from the day's best before and after it, beside the race and never in `RaceState`: `ownRival`, "Own rival" / "Rival de si mesmo", "Beat your own ghost in the race of the day" / "Vença o seu fantasma na corrida do dia", when the try ends better than the day's best that existed when it started; `thirdTimeLucky`, "Third time lucky" / "Na terceira vai", "Improve the day's best 3 times on the same day" / "Melhore o recorde do dia 3 vezes no mesmo dia", when the date's improvements reach 3. Every new string MUST be in `src/ui/text.ts` in English and Portuguese. With `?debug=1` the snapshot MUST report a `daily` block (the date and seed of the race of the day, whether the race on top is one, the saved day's best with its improvements and size, the ghost as drawn with its place, gap, label, marker and end tick, and the last share with its text, link, path taken and the "Copied" notice) and the `daily` and `share` buttons in `menu.buttons`; the plan fixes the names in a debug contract. The build PR MUST update `docs/game-design.md` (FR-033's result row in a race of the day, FR-034's saved data, FR-037's count to twenty-nine citing specs 042 and 043, section 7 without "a ghost of the player's own record", and a key entity for the race of the day and its ghost), the README (how to play, the count of achievements, the Roadmap) and the agent guide (`CLAUDE.md`).

### Key Entities

- **Race of the day**: the race whose seed comes from a calendar date (year, month, day) by a pure function; the date stays beside the race from its start.
- **Ghost record** (beside the race, never in `RaceState`): the places along the road (distance, offset, heading) of one try by race tick, to the tick it ended, with its car.
- **Day's best** (saved, one only): the date, the best try's result and end tick, its car, its ghost record and the improvements of that date.
- **Share text**: the day's best and the link in the player's language, built from the date, the race day reached, the distance and the overtakes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001; unit tests): the date's seed is the same for one calendar date read in at least four time zones (UTC−10, UTC, UTC+5:30, UTC+13) and in both languages; every pair of neighbouring dates over 2026 to 2030 gives different seeds; two races created from one date and stepped with the same keys for 10 800 ticks have a deep-equal `RaceState` at every tick; a race whose start date is 30 December still has the 30 December seed and road when the device's clock passes midnight during it.
- **SC-002** (FR-003; unit tests): for seeded races driven with keys that weave across the lanes, brake, crash into traffic and get busted, the ghost record written to storage and read back gives the car's distance and offset within 10 cm of the race's car at every tick to the end tick; a ten-day race (108 000 ticks) is saved in under 200 000 characters.
- **SC-003** (FR-005, FR-008; unit tests): the store keeps the day's best of a date, replaces it with a better try of the same date (adding one improvement) and not with a worse one, replaces the whole record with the first try of a newer date, counts a record of another date or any damaged text (bad JSON, missing field, wrong types, ghost arrays of different lengths) as no record, and keeps the record for the visit with storage that throws; "Own rival" is earned by a try better than the saved best and not by an equal or worse one; "Third time lucky" is earned on the 3rd improvement of a date and not on the 2nd; the list has 29 entries in both languages.
- **SC-004** (FR-002, FR-006, FR-007; unit tests): the title layout at 360 × 560, 360 × 640, 390 × 664, 740 × 360, 844 × 390 and 1280 × 720, in both languages, has every one of its 7 buttons at least 48 × 48 px, inside the safe area, without overlap, "Race of the day" / "Corrida do dia" right under Play, and every label whole at 16 px or more; the result layout of a race of the day at 740 × 360, 844 × 390, 360 × 560, 390 × 664 and 1280 × 720, in both languages, has the 8-line panel with text at 16 px or more, Race again full width and Share | Menu at least 48 px tall with whole labels at 16 px or more; the share text equals the issue's two examples character for character for 30 December, race day 2, 9 400 m and 133 overtakes, and reads "1 overtake" / "1 ultrapassagem" for one overtake and "Jan 5" / "05/01" for 5 January.
- **SC-005** (FR-001, FR-003 to FR-007; Web QA, each once, at 1280 × 720 with the keyboard and at 390 × 664 and 844 × 390 by touch, with the browser's date fixed at 30 December 2026 and its clock otherwise running): two tries of the race of the day report the same seed and the same vehicles at the same places at race ticks 600 and 1 200; the second try shows the ghost in real time (unpaused for at least 10 s, screenshots), at tick 0 at the start with the player, its drawn distance never decreasing from frame to frame, within 10 cm of the first try's car at ticks 600 and 1 200 (read paused in both tries), and with neither ghost nor marker after the first try's end tick; with the date fixed at 31 December the seed differs, another road shows and no ghost is drawn; Share copies the text and the link (the share sheet removed by an init script) and the button reads "Copied" / "Copiado"; no console error.
- **SC-006** (FR-002, FR-004, FR-007; Web QA, each once): at 390 × 664 by touch, a pause during the second try leaves the ghost's place unchanged for 3 s and the ghost drives on after the resume; the phone turned to 664 × 390 during the second try keeps the ghost, its label or its marker on screen at their new places on the next frame; the link (`?daily=1`) opened in a fresh context shows the title screen with no first screen and "Race of the day" highlighted, and one tap starts the race with the date's seed. The owner's check on two days in a row with the release candidate is the owner's, not a factory step.

## Assumptions

- The owner's decisions of 2026-12-30 in issue #172 (the button right under Play, the date's race for everyone on any device, any number of tries, the ghost from the second try as the online ghost with "Best" / "Melhor" and its marker, touching nothing and gone where its race ended, the result's day's best and "New best of the day!", Share with the device's share sheet or the clipboard and "Copied", the exact share texts, the link to the title with the race chosen, the two achievements and their names, no server, account or ranking, the date from the device's calendar read outside the core, a race past midnight keeping its road and its date, the day's best with its ghost saved for that day only and replaced by the next day's first race, places not keys, storage blocked lasting for the visit, the ghost starting together, smooth, stopping with the pause, drawn as that try's car, at night, in fog and in snow, counting for the record and the achievements, not offered online, Race again, the title fitting at the five sizes, the acceptance) are taken as written and not reopened.
- The date is the device's local calendar date when the race of the day is created; "the same race in every time zone" means the same calendar date gives the same seed whatever the zone, so two friends who both see "30 December" race the same road even though their 30 Decembers are different moments. (Spec Analyst's decision, from the issue's "the device's calendar")
- `?seed=<n>` does not change the race of the day; the date decides. Web QA fixes the browser's date (Playwright's `page.clock.setFixedTime`, which fixes the date only, never `page.clock.install`, which would also stop the animation frames); a debug-only date flag is the plan's choice. (Spec Analyst's decision)
- Race again on the result of a race of the day reads the date again: on the same date it is the same race, and after midnight it is that new day's race. (Spec Analyst's decision)
- Share shares the day's best, the one the result screen shows as "Best of the day", not necessarily the try just finished; the owner may prefer the try just finished. (Spec Analyst's decision)
- "day 2" in the share text is the race day the best try reached (days completed + 1), as the issue's example (9.4 km lies in day 2 at the pace of 7 200 m a day) reads; the month abbreviations are fixed English text (Jan to Dec) and the Portuguese date is dd/mm with two digits each, not the browser's own date formatting, so every device writes the same text. (auto-answered by agent)
- The ghost's colour is the palette's `player2` (`0x4fc3f7`, a cool blue, different from the three player cars' orange, rose and violet) with the online ghosts' opacity of 0.5; the owner did not choose a colour. (Spec Analyst's decision)
- The link is `?daily=1` on the page's own address, so it works at the production root, on a pull request's preview and under a sub-path; it carries no date, so a friend who opens it on another date gets that date's race; `?room=<CODE>` wins over it. (Spec Analyst's decision)
- "Race of the day" is a full-width row right under the Play | Car row on a portrait screen and in the 1280 × 720 column; on the short landscape screens (740 × 360, 844 × 390), where the title's buttons go in pairs, the seven buttons take four rows with "Race of the day" in the pair under Play | Car. On the result screen Share sits beside Menu, half each, under a full-width Race again, and the panel stays at 8 lines; "Copied" replaces the Share label for about 2 s, so no line is added. (Spec Analyst's decision)
- In a race of the day the result's fourth row shows the day's best in place of the device's best ("Best of the day" / "Recorde do dia", a new string matching "Recorde" and "Novo recorde do dia!"), so the panel keeps 8 lines; the device's best is still compared and saved and keeps showing on the title's best line. Since FR-033 of the game design says the result shows the device's record, the build PR updates FR-033 too. (auto-answered by agent)
- The mark line says "New best of the day!" when the try beat the day's best that existed at its start (never on a date's first try); on a date's first try it says "New best!" if that try beat the device's best, as any race does. (auto-answered by agent)
- The achievements count every try however it ends (sunrise, busted, given up), as the device's record does; "Third time lucky" needs the date's count of improvements, saved with the day's best as part of "the best try of the race of the day" that constitution 1.4.0 lists; a date's first try sets the best and is not an improvement. The achievements are numbers 28 and 29, after spec 042's two (25 on `main`, 27 after spec 042). (Spec Analyst's decision)
- The race of the day is single-player only: it is never offered in an online room and a room's race is never a race of the day. (Spec Analyst's decision, from the issue)
- The ghost's record is kept in local storage as plain text; the measured size of a one-day try is about 5 000 to 10 000 characters and of a ten-day race about 106 000, well inside a browser's usual storage for a site, so no compression is needed (study notes, measured with a lane-weaving driver on `main` at `ba6023e`).
- Constitution: written against 1.4.0 (PR #173), whose Technical Constraints add "the best try of the race of the day with its ghost until the next day's race" to the saved data; the plan waits for PR #173's merge. Nothing personal is sent: the share text leaves the device only through the player's own Share press and choice.
- Release: the owner approved working through this and the next issues of the queue without waiting (2026-12-30); this issue gets a version of its own and nothing waits for it to be published. (from the issue)

## Changes to earlier specs

- Spec 007 (the result screen) and `docs/game-design.md` FR-033: in a race of the day the fourth row shows the day's best and Share joins Menu (FR-006).
- Specs 003, 013, 021 and 022 (the title screen's buttons): seven buttons with "Race of the day" under Play (FR-002).
- Specs 021 / 027 / 033 / 036 / 039 / 041 / 042 and `docs/game-design.md` FR-037: 29 achievements instead of 27.
- `docs/game-design.md` FR-034 and section 7: the day's best with its ghost is saved, and the ghost of the player's own record is no longer an idea for later (FR-008).

## Notes for the plan

- The plan waits for PR #173's merge (constitution 1.4.0) and for the build of spec 042 (#171), since plans and builds run one at a time per repo and the two new achievements follow 042's two.
- Hooks: a new pure `src/core/daily.ts` (the date's seed, the share text's numbers, the achievements at a try's end); `newRace()` and `act('raceAgain')` in `src/main.ts` for the date and the seed; the `raceTick` hook for the recording; a new `src/save/daily-store.ts` beside `best-store.ts` (strict parse, every access caught); `src/render/ghosts.ts`, `stage.setGhosts`, `markerText`, `layoutMarkers` and `onlineDom.setLabels` / `setMarkers` reused unchanged for the ghost (`updateOnline()` clears them when no online race is on top, so the local ghost needs its own branch there); `menuLayout('title')` (the button order in `screens.ts`, `titleTop` counting the extra row, the pair width for "Race of the day") and `menuLayout('result')` (Share | Menu like the standings' Rematch | Menu); `src/debug/flags.ts` for `?daily=1`; the Share press called from `feed` on a fresh press, as spec 040's full screen is.
- Measured (study notes): a fixed-rate recording does not meet 10 cm (every 6 ticks errs by 50 to 70 cm, at a crash or a contact push); keeping a tick only when straight-line interpolation from the last kept one would miss by more than a tolerance (5 cm, at most 60 ticks between kept ticks) meets it at about 4.5 kept ticks a second. At 740 × 360 a half-width result button is about 135 px and "Compartilhar" needs about 147 px at 16 px, so the result column must widen there as the title's split pairs do; a third stacked result button would leave the panel too short for 8 lines at 16 px.
- Size: one feature with one version; if the plan finds it too large, the cut is the date's seed, the ghost and the store first, Share, the link and the achievements second.
- Risk: normal for the screens and the drawing; high for the core's purity (the seed function only) and the saved data. Labels `ui`, `core` and `save`.

## Later

- Two tabs racing the race of the day across midnight, or saving it at the same moment; a device clock set back to an earlier date.
- A clipboard that refuses as well as the share sheet (showing the text to copy by hand).
- Sharing the ghost itself, a ranking, a server, a calendar of past days' races.
- A new version that changes a seed's road in the middle of a day (the ghost still runs along the new road; no migration).
- Choosing the ghost's colour or turning the ghost off; more than one ghost (yesterday's best, a friend's).
- Debug flags (`?day`, `?target`, `?nitro`, `?close`) applied to a race of the day and saving its best.
