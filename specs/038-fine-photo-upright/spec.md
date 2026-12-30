# Feature Specification: The photo of the fine on upright phones

**Feature Branch**: `dudusotero/spec-165-fine-photo-upright`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #165, "The photo of the fine does not show on upright phones in the browser", with the decisions the owner approved on 2026-12-30. This fixes spec 037 (`specs/037-radar-visuals/`, built in #163, released in v0.27.0). It is presentation only: no rule, race state, message or relay check changes, and nothing in `src/core/` changes.

**Context** (read in the code of `main` at `11197ca`): the photo's place is `photoLayout` (`src/ui/photo-layout.ts`): it searches only below the horizon line (8 px under it), inside the safe area, clear of the road ahead (`stage.roadAheadBands()`), the car's sweep, the scoreboard and the touch buttons, trying the picture sizes 168 × 112, 144 × 96, 120 × 80 and 96 × 64 with the caption under or beside, nearest the scoreboard, and returns null when nothing fits. `updatePhoto()` in `src/main.ts` then shows nothing, and since spec 037 `updatePolice()` writes no text for a fine (`policeNotice`'s `fine` kind gives an empty text), so the fine is silent but for the flash and the camera sound. The print with the caption beside the 96 × 64 picture measures 166 × 72 px (`PHOTO_BORDER` 4 on each side, `captionWidth(12)` 62, caption text 12 px). The large "120" warning in the sky is `radarSignLayout` (`src/ui/radar-sign-layout.ts`): `EDGE` 6 px below the safe area's top and inside its sides, `HORIZON_GAP` 6 px above the horizon line, vertically centred in that band, horizontally centred, and when the sun's or the moon's disc comes within `DISC_GAP` 4 px the nearest clear place along the same line (2 px steps), the centre when none is clear; a disc mixed into the fog by half or more (`DISC_FOG_HIDDEN`) does not count. `radarLook` (`src/render/radar-look.ts`) still shows the warning on the line tick, at 0 m, and `photoLook` shows the photo from the fine's tick for `PHOTO_TICKS` (120) race ticks, so today both show on that one tick. The race's horizon line is at 17.5 % of the screen's height (`HORIZON_SHARE`, `src/render/framing.ts`), so the sky is 97 px tall at 375 × 553, 99 px at 320 × 568, 116 px at 390 × 664 and 148 px at 390 × 844; the sky print needs 84 px (6 + 72 + 6). A screen is landscape when its width is at least its height (`isLandscape` in `main.ts`). The written notice of v0.26.0 was `fineRead` "{speed} km/h: +{added}" (the same in both languages, removed from `src/ui/text.ts` by spec 037), shown for `FINE_NOTICE_TICKS` (180) race ticks in the place `fineLayout` gives (`src/ui/fine-layout.ts`, beside the scoreboard, clear of the car's sweep, the touch buttons and an achievement's notice; it always returns a place). Online, `layoutMarkers` (`src/net/markers.ts`) places the distance strips (ahead from 8 px under the horizon line down, behind from the bottom up) clear of the boxes `markerAvoid()` gives, today only the scoreboard and the touch brake button.

## Clarifications

### Session 2026-12-30

- Q: Which screens are "upright screens" that put the photo in the sky? → A: Portrait screens (height greater than width) narrower than 600 CSS px, that is upright phones; an upright tablet (768 × 1024) keeps today's place below the horizon line, as the owner's point 4 says tablets do. (auto-answered by agent)
- Q: Which size does the photo take in the sky? → A: Always the print the owner named: the caption beside the 96 × 64 picture, 166 × 72 px, caption text 12 px; no larger size is tried there. (auto-answered by agent)
- Q: Does the sky print follow the warning's 30 % width cap? → A: No: the cap belongs to the warning; 166 px is 43 % to 52 % of an upright phone's width, and the owner approved that size. The other margins (6 px from the safe area's top and sides, 6 px above the horizon line, 4 px from a disc) are the warning's own. (auto-answered by agent)
- Q: The warning still shows on the line tick of a fine today; what of "the warning ends on the tick of the fine"? → A: Wherever the photo stands in the sky, the warning is not drawn from the fine's tick on, so the two never show together; on a clean pass, and where the photo stands below the horizon line, the warning ends as today. (auto-answered by agent)
- Q: Does the sky print move when the sun or the moon comes near during its 2 s? → A: No: its place is chosen once, when it appears (again only after a resize), clear of each disc over its whole 2 s (the discs' places follow from the drawn time alone), so it stands still, as Reduce effects requires, and never jumps; only when no place along the line is clear for those 2 s does it stand at the centre, over a disc. (auto-answered by agent)
- Q: What does "no room anywhere" mean, and where is the photo tried? → A: Each screen tries its own place first (the sky on an upright phone, today's place below the horizon line elsewhere), then the other one; only when neither has room does the written notice show. (auto-answered by agent)
- Q: Do the online strips also keep clear of the written notice when it stands in the photo's stead? → A: Yes: it carries the same news, so a strip covering it would make the fine silent again. A strip with no clear place is not drawn, as `layoutMarkers` already does. (auto-answered by agent)
- Q: How does the written notice look and read? → A: As in v0.26.0: the notice element that "Radar: OK" and "You got away!" use today, its text at `FINE_FONT_PX` (20 px, not the muted 16 px style of "Radar: OK"), read by a screen reader as its plain text; the newest of the three notices shows, as `policeNotice` already decides. (auto-answered by agent)
- Q: Does an achievement's notice wait for the written notice as it waits for the photo? → A: No new rule: the written notice keeps clear of an achievement's notice by `fineLayout`, as in v0.26.0; the wait during the photo (spec 037) stays as it is. (auto-answered by agent)
- Q: What does the snapshot say? → A: The `photo` block says where it stands (`sky` or `below`) and the `fineNotice` block reports the written notice with kind `fine` when it stands in the photo's stead; the plan fixes the names in the debug contract. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The fine is seen on an upright phone in the browser (Priority: P1)

A player holds a phone upright inside a mobile browser, whose bars leave about 390 × 664 px for the game. They cross a speed trap above 120 km/h and are fined. The photo of their car with "200 km/h" and "+3" appears in the sky, where the "120" warning stood until that moment, clear of the sun and the moon, and goes 2 s later. The road, the touch buttons and the scoreboard stay uncovered.

**Why this priority**: today up to 10 overtakes are added on such a phone with nothing on screen but a flash; this is the defect the owner reported.

**Independent Test**: layout tests at the upright sizes of SC-001 and SC-002; in the browser, one fine at 390 × 664 and one at 360 × 640 by touch, in real time (SC-005).

**Acceptance Scenarios**:

1. **Given** a race at 390 × 664 with touch on, `?debug=1&day=2&seed=9`, no key, **When** the fine comes at tick 15 130, **Then** the photo stands wholly above the horizon line in the sky with "200 km/h" and "+3", the warning is gone from that tick, and the photo is gone 120 race ticks later.
2. **Given** the same at 360 × 640, where the sun stands right of the sky's centre at the fine (72 s into the day), **When** the fine comes, **Then** the photo stands at the nearest place along the warning's line at least 4 px clear of every visible disc.
3. **Given** a phone turned to landscape, a tablet or a desktop window, **When** a fine comes, **Then** the photo stands where spec 037 puts it today, below the horizon line.

---

### User Story 2 - Never a silent fine (Priority: P2)

On a screen where the photo fits nowhere, the player still reads the fine: the written notice "{speed} km/h: +{added}" of v0.26.0 shows in its place beside the scoreboard for its 3 s.

**Why this priority**: it is the owner's guarantee that a fine always says what it cost, whatever the screen.

**Independent Test**: a layout test with a screen too small for either place gives the notice, and a unit test of the notice's text and time (SC-004).

**Acceptance Scenarios**:

1. **Given** a screen where neither the sky nor the place below the horizon line has room, **When** a fine of 200 km/h adds 3 overtakes, **Then** "200 km/h: +3" shows in the notice's place for 180 race ticks, in English and in Portuguese.

---

### User Story 3 - Online, the strips keep clear of the photo (Priority: P3)

In an online room, the strips with the distance of the players ahead and behind never cover the photo (or the written notice in its stead), at every screen size.

**Why this priority**: at 390 × 844 the strip of the player behind covered the photo's corner for its whole 2 s.

**Independent Test**: a layout test of the strips with the photo's place (SC-003) and Web QA with two pages at 390 × 664 (SC-006).

**Acceptance Scenarios**:

1. **Given** an online race at 390 × 664 with another player behind beyond the drawn stretch, **When** this player is fined, **Then** the photo and the behind player's strip are both seen whole.

### Edge Cases

- The phone is turned, or the browser's bar grows or shrinks, while the photo shows: it is placed again for the new screen by the same rules (an upright phone's sky, else below the horizon line, else the notice), and keeps its remaining time.
- Fog hides the sun or the moon (mixed in by half or more): that disc does not count, as for the warning.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the sky on upright phones)**: On a portrait screen (height greater than width) narrower than 600 CSS px, the photo of a fine MUST stand in the sky, in the warning's band: the print with the caption beside the picture, 166 × 72 px with the 96 × 64 picture, its texts at least 12 px; wholly above the horizon line by at least 6 px, at least 6 px inside the safe area's top and sides, at the top of that band (6 px under the safe area's top; plan D2: centred, it would graze far trucks by about 1 px on the two smallest skies).
- **FR-002 (clear of the sun and the moon)**: The sky print MUST stand horizontally centred unless a visible disc (one the fog hides by half or more does not count) would come within 4 px of it at any moment of its 2 s; then at the nearest place along the same line clear of every such disc for the whole 2 s. Only when no place along the line is clear MAY it stand at the centre over a disc, for its 2 s. Its place is chosen when it appears and again only after a resize; it never moves otherwise.
- **FR-003 (the warning gives way)**: Wherever the photo stands in the sky, the large "120" warning MUST NOT be drawn on or after the fine's tick, so the two never show together. On a clean pass, and where the photo stands below the horizon line, the warning ends as today.
- **FR-004 (other screens keep today's place)**: On a landscape screen (width at least the height) and on a portrait screen 600 px wide or more, the photo MUST stand where spec 037 FR-006 puts it, with every size, margin and rule unchanged.
- **FR-005 (never a silent fine)**: When a screen's own place has no room, the photo MUST be tried in the other place (below the horizon line on an upright phone, the sky by FR-001 and FR-002 elsewhere). When neither has room, the written notice "{speed} km/h: +{added}" (the fine's recorded speed and the overtakes really added, the same text in both languages, kept in `src/ui/text.ts` for English and Portuguese) MUST show in the notice's place (`fineLayout`) for 180 race ticks, its text at 20 px, as in v0.26.0. Every fine of the player's own race shows the photo or the notice, never nothing.
- **FR-006 (online strips)**: While the photo, or the written notice in its stead, shows in an online race, the distance strips of the players ahead and behind MUST keep clear of its box at every screen size; a strip with no clear place is not drawn, as today.
- **FR-007 (nothing else changes)**: The speed read, the overtakes added, the camera sound (`sound.fine`), the gun's flash (12 race ticks, none with Reduce effects), the photo's 2 s (`PHOTO_TICKS` 120), its picture cut from the drawn frame, its screen reader text, Reduce effects (the photo appears and goes without movement), "Radar: OK", "You got away!", the own-race-only rule (never while watching, never on a ghost) and every rule of the race MUST stay as they are; nothing in `src/core/` changes. The horizon line stays on screen and uncovered but for the print's own box, as the warning's was (constitution VIII).
- **FR-008 (debug and the agent guide)**: With `?debug=1` the `photo` block MUST say where the photo stands (`sky` or `below`) and the `fineNotice` block MUST report the written notice (kind `fine`, its text and rect) when it stands in the photo's stead; the plan fixes the names in the debug contract. The build MUST update the agent guide (`CLAUDE.md`) so that it names 390 × 664, 393 × 659, 360 × 640 and 412 × 732 as the upright phone sizes every later change is checked at, next to 390 × 844, and its lines on the photo's place.

### Key Entities

- **Photo place**: where the print stands for one fine (the sky or below the horizon line), its box, its picture's box and caption size; chosen when it appears and after a resize, beside the race, never in its state.
- **Written notice**: "{speed} km/h: +{added}" in the notice's place for 180 race ticks, shown only when the photo has no room anywhere.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001, FR-004, FR-005; layout tests): In English and Portuguese, with touch on and off, at 320 × 568, 360 × 640, 360 × 740, 375 × 553, 375 × 667, 390 × 664, 393 × 659, 412 × 732, 412 × 783, 430 × 739, 390 × 844, 412 × 915, 768 × 1024, 844 × 390, 740 × 360 and 1280 × 720: every fine shows the photo, its picture at least 96 × 64 px and its texts at least 12 px, never over the horizon line, the road ahead, a vehicle ahead, the scoreboard or a touch button; it stands in the sky at the 12 upright phone sizes and below the horizon line at 768 × 1024, 844 × 390, 740 × 360 and 1280 × 720, in the same place as on `main` there; a size with no room gives the written notice, never nothing.
- **SC-002** (FR-001, FR-002, FR-003; layout tests): At the 12 upright phone sizes of SC-001, for a fine at every 5 s of the 180 s day: the sky print is wholly above the horizon line by at least 6 px, at least 6 px inside the safe area, and at least 4 px clear of every visible disc on every frame of its 2 s whenever such a place exists on its line; the warning is not drawn on the fine's tick or after it.
- **SC-003** (FR-006; layout tests): With the photo's place (sky or below) and with the written notice's place, at every size of SC-001, the ahead and behind strips of one to seven other players never overlap that box.
- **SC-004** (FR-005, FR-007; unit tests): The written notice reads "200 km/h: +3" in both languages for a fine of 200 km/h adding 3, shows for exactly 180 race ticks from the fine's tick and only when neither place has room; the photo's speed, added overtakes, 120 ticks and Reduce effects' stillness are as on `main`.
- **SC-005** (FR-001 to FR-004; Web QA, each once): In real time (pause about 70 m before the trap, near tick 15 025 at about 36 m/s, then `__dawn.resume()`), not only with `step()`, at `?debug=1&day=2&seed=9` with no key: at 390 × 664 and at 360 × 640 by touch the photo shows in the sky, whole, with "200 km/h" and "+3", the warning gone, the road ahead, the scoreboard and the touch buttons uncovered, gone 2 s later; at 1280 × 720 with the keyboard the photo stands in today's place. Screenshots and the console output of each.
- **SC-006** (FR-006; Web QA once): Online with two pages at 390 × 664, one player fined while the other is behind beyond the drawn stretch: a screenshot of the fined page shows the photo and the behind player's strip both whole, and the snapshot's rects do not overlap.

## Assumptions

- The owner's decisions of 2026-12-30 (the sky on upright screens, the 166 × 72 print, the warning's margins and disc rule, the written notice as the last resort, the strips kept clear, the other screens unchanged) are taken as written in issue #165 and are not reopened.
- "Upright screens" are portrait screens narrower than 600 CSS px, so the upright tablet of the acceptance list (768 × 1024) keeps today's place, as the owner's point 4 says tablets do. 600 px lies between the widest upright phone measured (430) and the narrowest tablet (768). (auto-answered by agent)
- The sky print is always the 166 × 72 size the owner named; the warning's 30 % width cap does not apply to it. The sky is at least 97 px tall at every upright size measured (17.5 % of the height), so the 84 px the print needs fit at every one of them, as the owner found. (auto-answered by agent)
- "The warning ends on the tick of the fine" is made true by not drawing the warning from the fine's tick on wherever the photo stands in the sky; today it still shows red at 0 m on that tick. (auto-answered by agent)
- The sky print is placed once per fine (and after a resize) clear of the discs for its whole 2 s rather than following them, so it never moves, which also keeps Reduce effects' "no movement". (auto-answered by agent)
- Each screen falls back to the other place before the notice, so "no room anywhere" means neither the sky nor the place below the horizon line has room; at the 16 acceptance sizes this is expected never to happen, and the notice is the guarantee for screens not measured. (auto-answered by agent)
- The written notice keeps v0.26.0's text, place and 180 ticks (3 s, longer than the photo's 2 s), as the owner asked "for its time"; its text is restored to `src/ui/text.ts` in both languages. (auto-answered by agent)
- Release: the owner approved working through this and the next issues of the queue overnight (2026-12-30); this issue gets a version of its own, and nothing waits for that version to be published. (from the issue)
- The build is `Risk: normal`, label `ui`: layout and DOM only, no `src/core` or `src/net` rule change (the strips' avoid list is a page concern in `main.ts`). (auto-answered by agent)

## Changes to earlier specs

- Spec 037 FR-006: on upright phones the photo stands in the sky (FR-001, FR-002) instead of below the horizon line; elsewhere unchanged.
- Spec 037 FR-005: the fine notice "{speed} km/h: +{added}" returns, only when the photo has no room anywhere (FR-005).
- Spec 037 FR-003 and FR-004: where the photo stands in the sky, the warning is not drawn on the fine's tick (FR-003).

## Notes for the plan

- One slice; `Risk: normal`; label `ui`. Hooks: `photoLayout` (`src/ui/photo-layout.ts`) and `radarSignLayout`, `nearDisc`, `discCounts` (`src/ui/radar-sign-layout.ts`) for the sky place; `updatePhoto()`, `updateRadarSign()`, `updatePolice()`, `visibleDiscs()`, `markerAvoid()` and the `layoutMarkers` call in `src/main.ts`; `policeNotice`, `fineLayout`, `FINE_NOTICE_TICKS` (`src/ui/fine-layout.ts`); the discs' places over the 2 s from the drawn seconds (`skyAt`, `backdrop-layout.ts`); v0.26.0's `fineRead` and `fineText` for the notice (`git show v0.26.0:src/ui/text.ts`).
- Web QA address: `?debug=1&day=2&seed=9`, no key, fined at tick 15 130 at 200 km/h, +3 (spec 031, 036, 037); pause near 15 025 (about 70 m before the trap, at about 36 m/s), then `__dawn.resume()`. Online: `pnpm preview:online` with two pages at 390 × 664.

## Later

- Larger sky prints on taller upright phones.
- Moving the sky print aside when a disc comes near during its 2 s.
