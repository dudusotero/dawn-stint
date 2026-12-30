# Tasks: Full screen on phones

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md). One slice, one branch.

## Phase 1: Foundation (blocks every story)

- [x] T001 Add `fullScreen` to `Settings` in `src/ui/settings.ts` (data-model.md `Settings.fullScreen`: default false, parsed only from exactly `true`, serialized)
- [x] T002 Add the texts `fullScreenOn`, `fullScreenOff`, `fullScreen`, `addToHome` to `src/ui/text.ts` in both languages (data-model.md)
- [x] T003 Create the pure `src/ui/full-screen.ts`: `FullScreenFeatures` with the fields of data-model.md `FullScreenOffer` (`api`, `enabled`, `active`, `standalone`, `standaloneMode`, `fullscreenMode`), `fullScreenOffer` (plan D1), `savedAfterChange(saved, entered, hiddenSinceEntry)` (plan D5), `shouldRestore(...)` (plan D6), and `LINE_HALF_EM`, `linePxFor(width)` (plan D9)
- [x] T004 Add `fullScreen` to `ButtonId`, `toggleFullScreen` to `MenuAction`, data-model.md `ScreenState.fullScreen` with the input `{ kind: 'fullScreen'; shown }`, and the options' order (after `effects`) in `buttonsOf` in `src/ui/screens.ts` (plan D8)

## Phase 2: User Story 1 — full screen from the options (P1)

- [x] T005 [US1] Create the adapter `src/ui/full-screen-dom.ts` (`createFullScreen(window, hooks)`: `offer()`, `active()`, `press()`, `restore()`, `hideLine()`, `fullscreenchange` and `visibilitychange` listeners keeping data-model.md's adapter state `restorePending`, `hiddenSinceEntry` and `lineShown`; requests `document.documentElement` with `navigationUI: 'hide'`; plan D2 to D6)
- [x] T006 [US1] Options layout in `src/ui/menu-layout.ts`: `fullScreen` parameter, 5 to 7 rows, split 3 + rest, `SECOND_COLUMN_EM` for 21 characters with the second column widening to it, one-column font cap, `linePx` in the layout (plan D8, D9)
- [x] T007 [US1] `src/ui/menu-dom.ts`: the `fullScreen` button (role `switch` with `aria-checked` in the switch case), its labels by offer and state, the icon and line content at `linePx`; `setFullScreen(view)` relabels only on change; `src/style.css` for the line
- [x] T008 [US1] Wire `src/main.ts`: create the adapter; in `feed` call `press()` synchronously on a fresh press of `fullScreen` (plan D3); `act('toggleFullScreen')`; per frame feed `{ kind: 'fullScreen', shown }` when the offer changes and relabel; hide the line when Options closes; on `fullscreenchange` save the choice, `touch.release()`, re-measure `touchArea` and mark the layouts stale (plan D5, D7)
- [x] T009 [US1] Tests: `tests/ui/full-screen.test.ts` (SC-001: the offer's cases including API full screen with `display-mode: fullscreen`; `savedAfterChange`; `shouldRestore`), `tests/ui/settings.test.ts` additions (SC-001 parse and round trip), `tests/ui/screens.test.ts` addition (the button after the effects, absent when not shown), `tests/ui/options-full-screen-layout.test.ts` (SC-002: the five sizes plus 390 × 844, insets zero and plan R6's, both languages, with and without the sides button, every label of the button: ≥ 48 × 48, inside the safe area, no overlap, labels fit by the width rule, the line at ≥ 12 px in two lines)

## Phase 3: User Story 2 — the iPhone and the home screen (P2)

- [x] T010 [US2] `scripts/make-icons.mjs` (Playwright Chromium, the game's own dawn drawn to the edges, the sun and the car inside the 80 % circle) and the committed `public/icons/icon-180.png`, `icon-192.png`, `icon-512.png` (plan D10)
- [x] T011 [US2] `public/manifest.webmanifest` and the tags in `index.html` (plan D10)
- [x] T012 [US2] Test `tests/assets/web-manifest.test.ts` (SC-003: JSON fields, no orientation, `start_url` and `scope` resolve to the page's directory at `https://example.com/` and a preview's root, each icon's PNG size from its header, the tags in `index.html`)

## Phase 4: User Story 3 — the choice remembered (P3)

- [x] T013 [US3] `src/main.ts`: `onActivate` calls `fullScreen.restore()` (plan D6)

## Phase 5: The safe area (FR-006)

- [x] T014 `menuLayout` lays out every screen inside `area.safe` (`src/ui/menu-layout.ts`); `main.ts` passes `touchArea` to every call (result panel included) (plan D11)
- [x] T015 `standingsLayout`, `rowsLayout`, `noticeLayout`, `watchLayout` (`src/ui/online-layout.ts`), `scoreboardLayout` (`src/ui/scoreboard-layout.ts`, `scoreboard-dom.ts`) and `tipLayout` (`src/ui/tips.ts`) take the safe box; `main.ts` passes `touchArea.safe` (plan D11)
- [x] T016 Test `tests/ui/safe-area-layout.test.ts`: at 390 × 844 (47 / 34) and 844 × 390 (47 left and right, 21 bottom) the first, title, options, car and result menus, the standings, the scoreboard, the rows, the notice, the watching bar and the tip lie inside the safe box

## Phase 6: Debug, docs and ride-along

- [x] T017 `fullScreen` block in the snapshot (`src/debug/api.ts`, `main.ts`; contract)
- [x] T018 [P] `docs/game-design.md` FR-034 and FR-054, `README.md` (home screen; iPhone storage apart), `CLAUDE.md` (architecture and debug lines) (plan D14)
- [x] T019 [P] `60_000` timeout on "leaves the traffic a function of the seed and the tick (seeds 1 to 20, days 1 to 5)" in `tests/core/out-of-race.test.ts` (plan D15; already on `main` since #178, nothing to change)
- [x] T021 [P] Cancel every `beforeinstallprompt` from the page's load (`blockInstallPrompt` in `src/ui/full-screen-dom.ts`, called in `src/main.ts`), keeping nothing and showing nothing; test in `tests/assets/web-manifest.test.ts` (a cancelable event is `defaultPrevented`) (plan D16)
- [x] T020 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`

## Dependencies

T001 to T004 before Phase 2; T005 before T008 and T013; T006 before T007; T014 before T016; T015 before T016; tests after their code. T010 to T012, T018, T019 any time.

## Coverage

FR-001 T003, T004, T006, T007, T009; FR-002 T005, T008; FR-003 T008 (Web QA SC-004, SC-005); FR-004 T001, T003, T005, T008, T013, T009; FR-005 T010 to T012, T021; FR-006 T014 to T016 (Web QA SC-006); FR-007 T006, T009; FR-008 T017, T018. SC-001 T009; SC-002 T009; SC-003 T012; SC-004 to SC-006 Web QA (quickstart.md).
