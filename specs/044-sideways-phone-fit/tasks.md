# Tasks: Every screen fits a phone held sideways

**Input**: Design documents from `specs/044-sideways-phone-fit/` (plan.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: one test per acceptance scenario (constitution VI); the pure layouts are unit-tested, the DOM-only scenarios (US3 AS3, US4) are Web QA's (quickstart.md).

**Slice**: one slice (plan Scale/Scope). Presentation only: no file under `src/core/` changes.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Apply the owner's agent's patch `dawn-stint-190-telas-baixas-v0.32.0-2.patch` (the second version; the coordinator gives its path; never write that path in the repo or on GitHub) with `git apply --index` on the feature branch from `main` fd1b7e2, unchanged, and commit it alone (`feat(ui): …`); it touches `src/main.ts`, `src/style.css`, `src/ui/{achievements-dom,award,menu-dom,menu-layout,scoreboard-layout,tips}.ts` and `tests/ui/{award,menu-layout,scoreboard-layout,tips}.test.ts` (research R1). Run `pnpm lint`, `pnpm typecheck`, `pnpm test`; all must pass before T002.

## Phase 2: Foundational

- [x] T002 Export the highlight's rise from `src/ui/menu-anim.ts`: `highlightRise(width)` = `HIGHLIGHT_LIFT_PX` + `width / 2 × sin(|HIGHLIGHT_TILT_DEG|)` (UI code, so `Math.sin` is allowed; computed from the existing constants, never a second copy of them), the most a highlighted button of that width reaches above its settled rect; add a unit test in `tests/ui/menu-anim.test.ts` that it bounds `buttonPose`'s settled highlight (lift and tilt) for widths 120 and 300 (plan D5, D6; research R4). Used by T009, T010 and T012, T013.

## Phase 3: User Story 1 - Racing on a phone held sideways (P1) 🎯 MVP

**Goal**: the scoreboard whole and readable, the tips and notices clear of it and of the touch buttons, at 280 px high.

**Independent test**: quickstart.md steps 1 to 3.

- [x] T003 [US1] Test US1 AS1 in `tests/ui/scoreboard-layout.test.ts`: at 800 × 280, 740 × 280 and 640 × 280 (sweeps measured from the build's `view.carSweep` at those sizes, as the existing `SHORT` table was; the board's measure with the nitro row in Portuguese, `measureFor(TEXT.pt.overtakesLeft)`), the brake on each side: the board wholly inside the window and the safe area 12 px from the edges, in the bottom corner away from the brake, clear of the grown sweep and of the touch column (brake, nitro and pause rects from `touch-layout.ts`'s `brakeRect` and the pause place). With touch off it takes bottom left (plan D2).
- [x] T004 [US1] Test US1 AS2 in `tests/ui/scoreboard-layout.test.ts`: at 667 × 331 the board wholly inside the window, clear of the sweep and of the touch column, the brake on each side.
- [x] T005 [US1] Test US1 AS3 in `tests/ui/tips.test.ts`: at 640 × 280 with the Portuguese controls tip and target tip (their texts from `src/ui/text.ts`, height from the wrapped lines at 18 px in the narrowed width, as `tips-dom.ts` lays them), the column on each side and the board in its corner (T003's layout): each tip's box inside the window and the safe area, below `HORIZON_BAND_BOTTOM × height`, clear of the pause and nitro rects and of the board (plan D7; research R2 P3).
- [x] T006 [US1] (Not needed: T005 passed with the board in its corner, so `tipLayout` is unchanged.) If T005 fails on the board: give `tipLayout` in `src/ui/tips.ts` an optional `board` rect (data-model.md: `tipLayout`) and narrow the tip's span to end `TIP_EDGE` before the board where the tip's rows reach the board's top, the text still whole at 18 px; pass `scoreboard.view().rect` from `updateTip()` in `src/main.ts` and mark the tip stale when the board moves. Keep the T005 test and the patch's centred cases (740 × 360, 844 × 390, 390 × 664) green.
- [x] T007 [P] [US1] Test US1 AS4 in `tests/ui/fine-layout.test.ts` (or `tests/ui/photo-layout.test.ts`, whichever holds the board fixtures): at 640 × 280, with the board in its new corner (T003) and the column on each side, `fineLayout` for "Radar: OK", the getaway and the written fine, `photoLayout` (or `skyPhotoLayout` where it applies) and `awardLayout` with `main.ts`'s avoid list (brake, pause) give boxes that overlap neither the board nor the touch column; the radar warning's `radarSignLayout` box ends above the horizon line, so above the board. A failure is fixed in the layout that fails (`src/ui/fine-layout.ts` or `src/ui/photo-layout.ts`), never by moving the board (plan D3; research R5).

**Checkpoint**: US1's layouts are tested at every size the spec names.

## Phase 4: User Story 2 - Pausing and opening the options sideways (P2)

**Goal**: every pause, question and options button reachable and whole, the logo never under a highlighted button.

**Independent test**: quickstart.md steps 4 and 5.

- [x] T008 [US2] Extend the patch's pause test in `tests/ui/menu-layout.test.ts` (`a landscape window as low as a phone on its side…`) for US2 AS1 to AS3: Resume's width equals the second row's span (Options' left to Give up's right), the labels checked in English and Portuguese ("Desistir"), the question's buttons in one row (Back left of Give up), and at 667 × 331 the same checks whichever layout it takes; keep the existing double-tap assertion (SC-006). No code change expected (plan D4).
- [x] T009 [US2] Test US2 AS4 in `tests/ui/menu-layout.test.ts`: the options with touch on (the sides button) at 800 × 280, 740 × 280, 640 × 280, 667 × 331 and 568 × 320 (review note 1): for every button, its settled rect grown upward by `highlightRise(width)` (T002) and sideways by the tilt does not overlap the logo when the logo is not null, and the logo is at least `MIN_LOGO_PX` high; every button inside the window and at least 48 px high.
- [x] T010 [US2] In `src/ui/menu-layout.ts` (options branch of `settledLayout`), measure `logoRoom` against the first row's top less `highlightRise` of the widest first-row button (plan D5; research R4), so the logo shrinks or is left out (`logo: null`, data-model.md: `menuLayout('options')`) before a highlighted button can reach it; T009 green, and the options' rects at 1280 × 720, 844 × 390, 740 × 360, 390 × 664, 360 × 640 and 320 × 568 unchanged (the existing tests, SC-004).

**Checkpoint**: US2 tested at every size; the options keep the logo clear of a highlighted button.

## Phase 5: User Story 4 - Turning the phone mid-race (P2)

**Goal**: a turn changes only the layout, by the next frame.

**Independent test**: quickstart.md step 8 (Web QA; a turn releases held fingers, specs 006 and 040, so no held key or finger is expected to survive it).

- [x] T011 [US4] Check in `src/main.ts` that `onScreenChange` (the resize and `fullscreenchange` handler) lays out the scoreboard, the menu screen on top and the tip again on the same frame, and that the tip is marked stale (`tipStale = true`) so `touchColumn()` is read again at the new size; fix there if one is missing (plan D9). No test file: Web QA's step 8 is the scenario's test.

## Phase 6: User Story 3 - The result and the achievements whole (P3)

**Goal**: every line of the result whole above one row of buttons; the achievements' two-line rows tall enough.

**Independent test**: quickstart.md steps 6 and 7.

- [x] T012 [US3] Tighten the patch's result test in `tests/ui/menu-layout.test.ts` for US3 AS1 and AS2: drop the `- 4` tolerance (the panel holds `10.9 × textPx + 2 × padding` exactly), add the highlighted row (each button grown upward by `highlightRise(width)`, T002) clear of the panel's last text line (panel bottom less its padding), keep the label checks in both languages for the two and three buttons, and add 844 × 390 to the cases that keep two rows (FR-004's trigger at 16 px, research R3).
- [x] T013 [US3] In `src/ui/menu-layout.ts` (result branch, the `low` case only), give the panel `PANEL_PAD_PX − 2` (10 px) of padding wherever the text size is computed and returned, so at 800 × 280 the 196 px panel holds 194.4 px of content at 16 px (plan D6; research R3; data-model.md: `menuLayout('result')`); T012 green and the two-row result unchanged at 740 × 360, 844 × 390 and 1280 × 720 (SC-004). The DOM's padding is fixed in CSS today (`.result-box { padding: 12px 16px }` in `src/style.css`), so the layout must return its vertical padding (`MenuLayout.panelPad`, 12 by default, 10 in the `low` case) and `src/ui/result-dom.ts` must write it as the box's top and bottom padding; otherwise the text overflows the panel the layout measured.
- [x] T014 [US3] US3 AS3 (the achievements' two-line rows) has no pure test: the patch's CSS (`src/style.css`, `src/ui/achievements-dom.ts`) is checked by Web QA at 360 × 640, 320 × 568 and 640 × 280 in Portuguese (quickstart.md step 7). Confirm locally with `pnpm preview` and Playwright that the last row of each list is reachable by scrolling and no row's text overlaps the next; fix in those two files only.

## Phase 7: Polish & cross-cutting

- [ ] T015 [P] `docs/game-design.md`: complete line 13 ("the mountains in the countryside, the hills and the sea on the coast") and line 77 ("a line of mountains in the countryside, low hills, islands and a lighthouse over the sea on the coast") with the desert's flat-topped mountains (mesas) and the city's skyline, as design FR-072 says; add to line 445 that every screen also fits a phone held sideways down to 280 px high (800 × 280, 740 × 280, 640 × 280, 667 × 331), in both languages (plan D12).
- [ ] T016 [P] `CLAUDE.md`: the Web QA line adds the sideways sizes 800 × 280, 740 × 280, 640 × 280 and 667 × 331 by touch (spec 044); the `src/ui/` notes name the scoreboard's low corner (`scoreboardLayout`), the two-row pause and question, the options without logo under 32 px (with the highlight's rise), the result's one row of buttons (`sharedRow`, 10 px padding), the tip beside the touch column (`touchColumn()`), the award notice beside the column, and the achievements' rows growing with a second line (plan D12). One line per paragraph, no hard wraps.
- [ ] T017 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; confirm no test of the layouts at 1280 × 720, 844 × 390, 740 × 360, 390 × 664, 360 × 640 or 320 × 568 changed its expectations (SC-004; the patch's 568 × 320 filter is outside that list).
- [ ] T018 Web QA (the Web QA agent, after the PR is open): quickstart.md steps 1 to 10 (step 10 walks every other screen at 280 px high for FR-007 and SC-001) on the production build, by touch, in English and Portuguese, the brake on each side, each scenario once, with screenshots and console output in the PR.

## Dependencies & execution order

- T001 → T002 → everything else.
- US1: T003 → T004 → T005 → T006 (only if T005 fails); T007 [P] after T003 (needs the board's place), independent of T005/T006.
- US2: T008; T009 → T010.
- US4: T011 after T006 (both touch `updateTip`/the tip's staleness in `main.ts`).
- US3: T012 → T013; T014 independent.
- Polish: T015, T016 [P] any time after T001; T017 after all code tasks; T018 last.

## Parallel examples

- After T003: T007 (notices) beside T005 (tip).
- Any time after T001: T015 and T016 (docs).
- T008 (tests only) beside T012 is not parallel: both edit `tests/ui/menu-layout.test.ts`.

## Implementation strategy

MVP is US1 (the scoreboard, the race's one readout), already done by the patch and only tested here. One PR carries every task (one slice); the Web QA pass (T018) runs on that PR's head.
