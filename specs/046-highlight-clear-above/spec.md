# Feature Specification: A highlighted menu button never touches the row above it

**Feature Branch**: `dudusotero/spec-204-highlight-clear-above`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #204, "A highlighted button never touches the row above it". Its table, "What should happen", "Details to keep", "Acceptance" and "Out of scope" are the owner's decisions and their numbers are copied here exactly. It adds one constraint on the highlight of the menu buttons; it changes no layout of the menu specs (003, 017, 022, 040, 043, 044), no rule of the race, no text and no saved data.

**Why** (from the issue): the highlighted button of the menus lifts 6 px and tilts by 3°. The tilt raises its right end, the more the wider the button is: from about 230 px of width on, that end rises more than the 12 px between two rows and covers the amber edge of what is above it, by up to 2.7 px. It shows whenever the highlight is on one of those buttons, moved there with the keys or the mouse, or left there by a tap, such as the one on the sound. It is in the published version too (v0.32.2). Measured on the shapes as drawn, at 15 window sizes from 320 × 568 to 1920 × 1080:

| Screen | Highlighted button | What it touches | Where |
|---|---|---|---|
| Title | "Race of the day" | Car | 1280 × 720 and upright phones |
| Title | "Play together", "Achievements" | the button above | 1280 × 720 |
| Car | Back | the right arrow | every size |
| Options, also opened from the pause | the sound, the effects, the full screen, the brake's side, Back | the volume's + or the button above | every size |
| Result | Menu | "Race again" | wherever the two buttons are in two rows |
| Result | "Race again" | the line at the bottom of the panel | low windows, such as 800 × 280 |

**What it refines**: spec 003 FR-003 says the highlighted button "lifts, tilts and brightens", which the build does with the same 6 px and 3° for every button. This feature keeps that for every button with room above it and gives a wide button with too little room a smaller share of the same movement (FR-002). Spec 003 SC-002's "changes its drawn rectangle from its settled one (the lift and tilt)" still holds, since every button keeps some lift and tilt. Spec 044 FR-003 ("no button, at its highlighted size, MAY overlap" the options' logo) still holds and its logo stays where and as large as it is today (FR-004).

## Clarifications

### Session 2026-12-30

- Q: What is the "box" of a highlighted button, from which the 2 px are measured? → A: The button's resting rectangle after its lift and its tilt, the whole rectangle and not only the faceted shape drawn inside it. That is the issue's own measure: on the rectangle the widest button (360 px) rises 6 + 180 × sin 3° ≈ 15.4 px at full movement, and the share that leaves 2 px under a 12 px gap is about 0.65, which gives the issue's "about 3.9 px and 1.9°". The faceted shape reaches the box's height at its raised top-right corner (that corner is not cut), and the cut bottom-right corner of the button above is why the issue measures less overlap on the shapes (2.7 px) than on the rectangles (3.4 px); so a box 2 px clear leaves the drawn shapes at least 2 px apart. (auto-answered by agent)
- Q: Is the share decided per button or once per screen? → A: Per button, from its own width and its own room above, as "a button that would come nearer than that gets less of the movement" says; the first screen's Start, the pause and its question and every narrow button keep the whole movement even on a screen where a wide button gets less. (auto-answered by agent)
- Q: How does Web QA see the highlighted box, when the issue's check reads `snapshot().menu.buttons`? → A: Each button's `rect` there is already `getBoundingClientRect()` with its transforms included (`specs/003-start-screen/contracts/debug-api.md`), so the highlighted button's `rect` is the screen-aligned bound of its lifted and tilted box, and the others are at rest. No snapshot change is needed: Web QA compares those rectangles with one another and with `menu.logo`, and checks on the screenshot that the panel's lines, the texts and the arrows are not covered. (auto-answered by agent)
- Q: Does "what is above it" include the line at the bottom of a panel, the logo and the car screen's arrows? → A: Yes, anything drawn above the button's box on the screen: another button, a panel's edge or line, a text, the logo, an arrow; the issue's table names each of them. On the achievements screen, whose list scrolls, the list's visible frame counts as what is above Back, whatever row is scrolled into it. (auto-answered by agent)
- Q: What happens during the 150 ms in which the highlight comes on, and when the phone turns? → A: The lift and the tilt grow toward the button's own share and never past it, so the box keeps its 2 px on every frame of the 150 ms. When the phone turns or the window changes its size with a button highlighted, the screen lays out again and the button takes the movement of its new width at once, with no animation from the old one, and stays highlighted. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The highlight lifts a button without covering the row above (Priority: P1)

A player moves the highlight over the menu buttons with the keys, the mouse or a finger, or leaves it on a button with a tap (the sound, "Race of the day"). Every highlighted button still lifts, tilts and brightens, and none of them covers the edge of the button, panel, text, logo or arrow above it, on any menu screen, at any window size, and also right after turning the phone.

**Why this priority**: it is the whole feature; a highlighted button that covers its neighbour's edge looks broken on the screens the player sees most.

**Independent Test**: unit tests lay out every menu screen at the usual sizes and measure each highlighted box against everything above it; Web QA moves the highlight over every button at 1280 × 720, 390 × 844, 844 × 390, 360 × 640 and 800 × 280 and turns the phone with a button highlighted.

**Acceptance Scenarios**:

1. **Given** the title screen at 1280 × 720, **When** "Race of the day", "Play together" or "Achievements" is highlighted, **Then** it is seen lifted and tilted and its box leaves 2 px or more below the button above it.
2. **Given** the options (also opened from the pause) at any size, **When** the sound, the effects, the full screen, the brake's side or Back is highlighted, **Then** its box leaves 2 px or more below the volume's + or the button above it.
3. **Given** the car screen, **When** Back is highlighted, **Then** its box leaves 2 px or more below the right arrow.
4. **Given** the result screen with "Race again" and Menu in two rows, or at 800 × 280, **When** Menu or "Race again" is highlighted, **Then** its box leaves 2 px or more below "Race again" or the line at the bottom of the panel.
5. **Given** the first screen, the pause or its question, **When** Start or any of their buttons is highlighted, **Then** it lifts 6 px and tilts 3°, as today.
6. **Given** "Race of the day" or an options button highlighted on an upright phone, **When** the phone turns to landscape and back, **Then** the button stays highlighted, takes the movement of its new width at once and covers nothing at either orientation.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the room above): On every menu screen (first, title, car, achievements, options with and without the brake's side and the full screen, pause, question, result, the race of the day's result and the online standings) and at every window size, the box of the highlighted button (its resting rectangle after its lift and tilt) MUST leave 2 px or more between itself and anything drawn above it: another button, a panel's edge or line, a text, the logo, an arrow, and on the achievements screen the visible frame of the scrolling list. In no direction MAY the box overlap another button, panel, text or logo.
- **FR-002** (less movement only where needed): A button whose box at full movement (6 px of lift, 3° of tilt) would come nearer than 2 px to what is above it MUST get its lift and its tilt multiplied by the same share, the largest that keeps the 2 px when the tilt's rise is taken as its arc (half the width × the angle in radians, never less than the rise itself, so the share is at most about 0.01 smaller than the exact one), decided per button from its own width and its room above (from its resting top up to the lowest rectangle laid out over any part of its width). A 360 px button (the widest of a menu column) under a 12 px gap goes from 6 px and 3° to about 3.9 px and 1.9°, so it is still seen lifted and tilted; the online standings' host switch, as wide as the panel on an upright screen (up to 520 px), gets about 3.1 px and 1.5°. A button with room above it keeps 6 px and 3°: the first screen's Start, the pause and its question, and every button narrow enough for its gap (under a 12 px gap, narrower than about 150 px).
- **FR-003** (timing and turning): The highlight MUST still come on in 150 ms with the same brightening, and its lift and tilt never pass the button's share on the way. With reduced motion the highlighted button still only brightens. When the phone turns or the window changes its size with a button highlighted, the button MUST take the movement of its new width at once, stay highlighted and cover nothing on the way.
- **FR-004** (nothing changes at rest): No button, text, panel or logo MAY change its place, size, colour or label at any window size, and no row moves apart; presses are still hit-tested on the resting rectangles. The online race menu and the online screens before it are not touched (their buttons do not lift or tilt).
- **FR-005** (scope of the build): The build MUST add no dependency, no text, no change of the rules, of the online play or of what is saved, and no achievement. The build PR updates the sentence on the menu's buttons in `docs/game-design.md` (section 9, "the highlighted one lifts, tilts and brightens") to say that a wide button with little room above lifts and tilts less.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001; unit tests): On every menu screen of FR-001 (13 layouts: the eight screens, the options without touch and with the full screen, the race of the day's result, the standings and the open room's standings), at 17 window sizes (320 × 568, 360 × 640, 390 × 664, 393 × 659, 390 × 844, 412 × 732, 740 × 360, 768 × 1024, 844 × 390, 932 × 430, 1024 × 768, 1280 × 720 and 1920 × 1080, and the phones held sideways under the browser's bar: 800 × 280, 740 × 280, 640 × 280, 667 × 331), with each button highlighted in turn and settled, the box leaves 2 px or more below everything above it and overlaps no other button, panel, text or logo. The same tests fail on v0.32.2.
- **SC-002** (FR-002; unit tests): The first screen's Start, the pause's buttons and its question's buttons keep 6 px and 3° at every size of SC-001, and a 360 px button under a 12 px gap gets about 3.9 px and 1.9° (the same share of both).
- **SC-003** (FR-001, FR-003; Web QA): With the keys and by touch, at 1280 × 720, 390 × 844, 844 × 390, 360 × 640 and 800 × 280, moving the highlight over every button of each screen of FR-001, no two rectangles of `snapshot().menu.buttons` overlap, none overlaps `menu.logo`, `menu.plate`, `menu.best` or `result.rect` where drawn (`menu.logo` is null on the result, pause, question, achievements and car screens), Back stays clear of the achievements list's rect, and the screenshot shows the panels' lines, the list's frame and the car screen's arrows uncovered.
- **SC-004** (FR-003; Web QA): Turning the phone (390 × 844 to 844 × 390 and back) with "Race of the day" highlighted and with an options button highlighted, the button stays highlighted and the check of SC-003 passes at both orientations.
- **SC-005** (FR-004, FR-003; unit tests and Web QA): At every size of SC-001 the menu layouts give the same resting rectangles of buttons, texts, panels and logo as on v0.32.2 (unit tests against values recorded on v0.32.2), and in Web QA with reduced motion a highlighted button's rectangle equals its resting one.

## Assumptions

- The issue's "2.7 px" of overlap is measured on the faceted shapes as drawn; this spec measures the 2 px on the button's whole rectangle (Clarifications), which gives the issue's 3.9 px and 1.9° for a 360 px button (6 + 180 × sin 3° ≈ 15.4 px of rise at full movement; the share 0.65 leaves 10 px). The issue's "about 230 px" (6 px ÷ sin 3° × 2 ≈ 229 px) is the width from which a button under a 12 px gap touches the row above at full movement; keeping 2 px needs less movement from about 153 px on ((10 − 6) × 2 ÷ sin 3°), so the title's half-width cells on a phone (159 to 174 px) get a share of about 0.95 and are still seen fully moved. The code's numbers match the issue: `HIGHLIGHT_LIFT_PX` 6, `HIGHLIGHT_TILT_DEG` −3 (the minus is the direction of the turn), `HIGHLIGHT_MS` 150 in `src/ui/menu-anim.ts`, `GAP_PX` 12 and `MAX_BUTTON_WIDTH_PX` 360 in `src/ui/menu-layout.ts`.
- The options' logo (spec 044 FR-003) is sized today against the full rise of its widest button; it keeps that size and place (FR-004), so it only gains room.
- The tilt lowers a button's left end below its resting rectangle by about 4 px at most (3.4 px for a 360 px button at full movement, 180 × sin 3° − 6; about 3.9 px for the 520 px host switch at its share), and the gaps beside and below buttons are 12 px or more, so the boxes overlap nothing below or beside; SC-001 checks it at every size rather than assuming it.
- Every button on these screens keeps a share above 0 (the gaps between rows are 12 px, 16 px in the pause), so it is always seen moved when highlighted (spec 003 SC-002).
- Panels and texts count at their laid-out rectangles (`menuLayout(…).panel`, `best`, `volume`, the logo, and the achievements list as the achievements screen's `panel`), the largest they can be drawn: at 800 × 280 the result's drawn box is smaller than its laid-out panel, which the highlight keeps clear of.
- The share comes from the exact geometry, with no rounding or extra margin: the pause's buttons (300 px at most, 16 px apart) keep 2.15 px at full movement, so a margin of 0.15 px would shrink them and break SC-002. "Race again" sits 11 px under the result panel at some sizes (390 × 664, 393 × 659, 390 × 844, 844 × 390, 768 × 1024), from the rounding of a fractional margin; it gets a share of about 0.58 there.
- The narrowest share over SC-001's cases is about 0.51, the open room's host switch (520 px) at 768 × 1024; no button has less than 11 px above it at rest.
- `pnpm preview` has no relay, so Web QA reaches the online standings with `pnpm preview:online` or the PR preview, as earlier online specs do.
- QA runs each acceptance scenario once (proportionate rigor).
