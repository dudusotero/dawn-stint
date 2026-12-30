# Research: Every screen fits a phone held sideways

## R1. The owner's agent's patch

- **Decision**: apply its second version (`dawn-stint-190-telas-baixas-v0.32.0-2.patch`, which replaces the first entirely) unchanged, with `git apply --index`; it applies cleanly on `main` fd1b7e2. It touches 12 files (+374/−66): `src/main.ts`, `src/style.css`, `src/ui/achievements-dom.ts`, `src/ui/award.ts`, `src/ui/menu-dom.ts`, `src/ui/menu-layout.ts`, `src/ui/scoreboard-layout.ts`, `src/ui/tips.ts`, and `tests/ui/award.test.ts`, `tests/ui/menu-layout.test.ts`, `tests/ui/scoreboard-layout.test.ts`, `tests/ui/tips.test.ts`. The second version differs from the first only in `awardLayout` and its tests. What it does, per spec point:
  - Scoreboard (FR-001): `fits` becomes `clear` (inside the safe area, clear of the sweep and of the brake, no longer requiring the box below the sweep's top); a clear place at or below the sweep's top is taken as before, otherwise the first clear place at the smallest step (`raised`), else the bottom-right corner.
  - Pause (FR-002): `low = landscape && roomTop + stack(3) > bottom`; two rows then, halves of `PAUSE_BUTTON_PX` width split by `PAUSE_GAP_PX`.
  - Options (FR-003): `logoRoom` (the room over the rows before the 32 px floor); `logo: null` when it is under `MIN_LOGO_PX`; `menu-dom.ts` hides the logo element and reports `logo: null` in the snapshot from the element's `hidden`.
  - Result (FR-004): `low = landscape && roomOver(2) < PANEL_LINES × MIN_TEXT_PX + 2 × PANEL_PAD_PX`; then one row (`sharedRow`) under the panel with `RACE_AGAIN_EM`, `SHARE_EM`, `MENU_EM`; the title's last row reuses `sharedRow`.
  - Tip (FR-005): `tipLayout(…, buttons)`; on a landscape window where the column's top is above the tip's first line's bottom, the tip's span is cut to the side of the column towards the middle.
  - Achievements (FR-006): rows `max-content` with `min-height: var(--row-px)`.
  - Award notice (FR-007): on a landscape window the notice under the horizon at the right edge moves left of any touch button in `avoid` it would overlap (beside the column), else keeps today's place; tests at 800 × 280, 740 × 280, 667 × 331 and 640 × 280 with the brake on both sides.
- **Rationale**: the owner's instruction; the patch carries tests at 800 × 280, 740 × 280, 640 × 280 and 667 × 331 for the pause, the options and the result.
- **Alternatives considered**: rewriting from the spec (slower, and the owner's agent measured the patch on devices).

## R2. Where the spec and the patch disagree (the patch wins)

- **P1. Two-row pause in portrait** — spec Clarification Q4 and Assumptions say the two rows apply "landscape or portrait"; the patch applies them on landscape only. Effect: none at any size the spec lists (every upright size fits three rows). The spec point changed: FR-002 is read as "on a landscape window".
- **P2. The result's row widths** — spec Clarification Q1 says "each taking an equal share of the panel's width less the gaps"; the patch sizes each button to its label at the largest common font and shares the spare equally. Equal thirds of today's 420 px landscape panel (132 px) cannot hold "Correr de novo" (about 168 px) or "Compartilhar" (about 147 px) at the 16 px floor, so the patch's way is the one that keeps labels whole (FR-004, SC-003). The spec point changed: Clarification Q1's "equal share".
- **P3. The tip and the scoreboard** — US1 AS3 asks the tip to keep clear of the scoreboard; the patch's `tipLayout` does not see the board. Not a disagreement in intent, a gap: T005 tests it and T006 fixes it if it fails (plan D7).
- **P4. The logo at a highlighted size** — FR-003 counts the highlighted size; the patch's test checks settled rects only. A gap: T009 and T010 (plan D5).

Everything else in the patch matches the spec (FR-001's corner and side order, FR-002's key order and empty place, FR-004's order Race again, Share, Menu and the panel growing upward, FR-005's side and size, FR-006).

## R3. The result at 280 px high (review round 2)

- **Decision**: the low layout's panel padding becomes 10 px (`PANEL_PAD_PX − 2`), which gives the panel 196 px for 10.9 × 16 + 20 = 194.4 px of content; the patch test's `- 4` tolerance goes. FR-004's trigger stays at `MIN_TEXT_PX` (16 px), as the patch has it, so 844 × 390 (231 px panel for 231 px at 19 px) keeps its two rows (SC-004).
- **Rationale**: the gap between the panel and the row (12 px) is what the highlighted button's 6 px lift and −3° tilt rise into; trimming it would bring a highlighted button over the last text line. The outer margin is the safe-area margin every screen shares.
- **Alternatives considered**: a 10 px gap (the highlight's rise reaches the text); a 15 px floor text (below the readable floor of spec 007).

## R4. The logo and the highlight

- **Decision**: in the options' layout, the logo's room is measured against the row's top less the highlight's rise (`HIGHLIGHT_LIFT_PX` plus half the widest button's width × sin 3°, about 6 + 8 px for a 300 px button), both for the 32 px floor and for the logo's height. `menu-anim.ts` exports the lift and tilt it already has, so the number lives once.
- **Rationale**: the reviewer measured the logo over a highlighted button at 667 × 331 (161 px²) and 568 × 320 (239 px²) on `main`; the patch's settled-rect test would pass there and still show the overlap.
- **Alternatives considered**: no lift on the options (changes every size's look, SC-004).

## R5. The notices beside the board

- **Decision**: test, do not rewrite. The reviewer's note (the landscape award notice over the pause button with the brake on the right at 280 px high) is fixed by the patch's second version (R1). `fineLayout` (`others = [...avoid, sweep, board, award]`) and `photoLayout` (`others = [...avoid, sweep, board]`) already avoid the board; the landscape award notice stands under the horizon, far above a bottom-corner board at these sizes. T007 asserts all of them against the board in its new corner at 640 × 280.
- **Addresses for Web QA** (review round 1): the fine at `?debug=1&day=2&seed=9` with no key (tick 15 130); "Radar: OK" at `?debug=1&day=3&seed=9&nitro=0` with spec 031's brake script (about tick 26 314); "You got away!" at `?debug=1&seed=55` with no key (tick 1 345). US1 AS4's own address gives the fine only.

## R6. Turning the phone

- **Decision**: no code; Web QA checks FR-008 with a viewport resize in the middle of a race and of the pause. A turn releases held fingers (specs 006 and 040), so the race's car is not expected to keep a held brake or steering across it.
- **Rationale**: the reviewer measured FR-008 holding on `main` (the race kept running, the paused tick unchanged, the highlight kept); the patch changes only pure layouts and one DOM visibility.
