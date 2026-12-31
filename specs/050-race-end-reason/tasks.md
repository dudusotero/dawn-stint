---
description: "Task list for spec 050, the end of a race says why"
---

# Tasks: The end of a race says why

**Input**: Design documents from `specs/050-race-end-reason/` (plan.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: the spec asks for unit tests (SC-001 to SC-004) and one test per acceptance scenario (constitution VI); Web QA (SC-005, SC-006) is the Web QA agent's, guided by quickstart.md.

## Phase 1: Setup

- [x] T001 Measure 740 × 280 and 640 × 280 on the production build (horizon, car's sweep, road-ahead bands, the three boards) and add them to `tests/ui/fixtures/online-lines-screens.json`; keep spec 049's and spec 047's tests on their nine sizes by name in `tests/ui/start-layout.test.ts` and `tests/ui/online-lines.test.ts` (research R13)

## Phase 2: Foundational

- [x] T002 Add the new strings in English and Portuguese to `src/ui/text.ts`: `pursuitNotice` ("Police! Don't crash: {s}"), the three reasons (singular and plural target), the five tips, exactly as spec FR-001 and FR-003 give them
- [x] T003 Create `src/ui/end-reason.ts` (pure): `endReason`, `countCrashes` with `CrashDay`, `endTip`, `reasonText`, `tipText`, `newBestFlag`, `wrapLines` and the longest reason and tip over both languages (research R7, R8, R9; data-model.md `CrashDay.day`, `CrashDay.count`, `EndReason`, `EndTip`)
- [x] T004 [P] Unit tests for T003 in `tests/ui/end-reason.test.ts`: each reason in both languages (pursuit, officer, 12 missing on day 2, 1 missing on day 1), each tip alone, 5 crashes giving none, the four pairs in order, earlier days' crashes and contacts in protection not counted (SC-002)

## Phase 3: User Story 1 - The race says what the police want and why it ended (P1)

**Goal**: the pursuit notice with its countdown and getaway, the fine notice's second place, spec 049's tips during a pursuit, the result's reason and tip.

**Independent test**: SC-001 and SC-002, SC-004's panel part; quickstart SC-005 steps 1 to 4, 6 to 8.

- [x] T005 [US1] `policeNotices`, `pursuitSeconds` and `fineSpot` in `src/ui/fine-layout.ts` (research R1, R4; data-model.md `PoliceNotices.main`, `PoliceNotices.second`)
- [x] T006 [US1] `src/ui/fine-dom.ts`: the main element's box fixed at the wider of the pursuit text with "15" and the getaway text per language, tabular digits, the `is-entering` fade unless Reduce effects, and a second element for the fine notice or "Radar: OK"; styles in `src/style.css` (research R2, R3)
- [x] T007 [US1] `src/ui/tips.ts`: nitro and quick tips not due during a pursuit, one on screen dropped without a check on the hit tick, back from `end` by their own rules (research R6)
- [x] T008 [US1] Wire the notices in `src/main.ts` (`updatePolice`, `fineRect`): the pursuit notice on the own race only, its avoid list with the touch nitro button and spec 049's tip box, the second place with the main rect avoided (waiting where none), the close-pass word avoiding both (research R5)
- [x] T009 [US1] Keep the last day's crash count beside the race in `src/main.ts` (`raceTick`, reset in `startRace` and the online race's set-up) (research R7)
- [x] T010 [US1] Result panel layout in `src/ui/menu-layout.ts`: the reason's and tip's reserved lines, the stacked form (one button row at 844 × 390) and the `side` form on the 280-to-331 px screens (research R8; data-model.md `ResultLayout.side`)
- [x] T011 [US1] `src/ui/result-dom.ts` and `src/style.css`: the reason and tip elements, the side box, the tip left out where it does not fit; `showResult` in `src/main.ts` gives them (research R8)
- [x] T012 [P] [US1] Tests in `tests/ui/pursuit-notice.test.ts`: SC-001's ticks (1 235 / 2 135), no getaway on a race busted on `end`, equal box widths for 15 to 1 (width by text with "15"), `noticeEntering` false with Reduce effects (US1-6), and the layout at the eleven sizes (keys, touch both sides, both languages, steer and brake tips placed first) with both notices shown together at every size (a size where the second place has none fails the test and is reported in the PR) and 0 overlaps among the notice, the second notice, the sweep, the touch buttons, the close word, the photo, an award notice and the tip; acceptance scenarios US1-1, US1-2, US1-5
- [x] T013 [P] [US1] Tests in `tests/ui/tips.test.ts`: nitro and quick tips not due during a pursuit, dropped on the hit tick, back from `end`, `quickTicks` not growing, steer and brake unchanged (SC-001, US1-7)
- [x] T014 [P] [US1] Tests in `tests/ui/result-reason-layout.test.ts`: the panel at the eleven sizes, both languages, longest reason and tip, award line and buttons: 0 overlaps, 0 texts outside, text ≥ 16 px, buttons ≥ 48 px, the tip shown at the seven taller sizes (SC-004, US1-3, US1-4)
- [x] T015 [US1] Debug snapshot in `src/debug/api.ts` and `src/main.ts`: `pursuitNotice`, `result.reason`, `result.tip`, `result.form`, `result.crashesLastDay` (contracts/debug-api.md)

## Phase 4: User Story 2 - "New best!" means something (P2)

**Independent test**: SC-003.

- [x] T016 [US2] `saveIfBest` in `src/main.ts` sets `newBest` with `newBestFlag` (best before the race) and still saves the first result (research R9)
- [x] T017 [P] [US2] Tests in `tests/ui/best-flag.test.ts`: first result no mark, better one, equal and worse ones, the race of the day's first try and a better try of the date (SC-003, US2-1 to US2-3)

## Phase 5: User Story 3 - Online, each player learns why they are out (P3)

**Independent test**: SC-002's notice length, SC-004's line part; quickstart SC-006.

- [x] T018 [US3] `noticeTexts` in `src/ui/format.ts` gains `reason` and `tip`; `src/ui/watch-dom.ts` draws them; `noticeLayout` in `src/ui/online-layout.ts` grows with them and leaves the tip out where the box would reach a touch button, the messages or the safe area's bottom (research R10; data-model.md "Out notice")
- [x] T019 [US3] `src/main.ts`: `onOwnEnd` keeps the own state's reason and tip; the notice's length 8 000 ms with a tip, 4 000 without, from its first frame; the snapshot's `online.notice` additions (research R10)
- [x] T020 [US3] The last-player line: waits for the arrest scene, avoids the out notice, and takes a box of its measured text (`src/ui/online-lines-dom.ts`, `missingLineLayout` in `src/ui/online-layout.ts`, `updateLines` in `src/main.ts`); snapshot `missingLine.lines` and `waitsForScene` (research R11)
- [x] T021 [P] [US3] Tests in `tests/ui/online-lines.test.ts` and `tests/ui/online-layout.test.ts`: "Ana needs 0.5 km more to win" one line at 390 × 664 and 360 × 640, width = text + padding; the notice's length rule (8 000 with tip, 4 000 without, standings first); the out notice with reason and tip clear of the rows and touch buttons at the eleven sizes (SC-002, SC-004, US3-1 to US3-3)

## Phase 6: Polish & Cross-Cutting

- [x] T022 `src/ui/start-layout.ts`: the 8 px top gap for the tip, count and goal where they fit, with its test in `tests/ui/start-layout.test.ts` (research R14, Coordinator's extra task)
- [x] T023 [P] Re-pin the addresses in `tests/core/end-addresses.test.ts` (getaway, pursuit bust, officer hit, missed target, one per tip) and write them into `specs/050-race-end-reason/quickstart.md` (research R12)
- [x] T024 [P] Docs: `docs/game-design.md` FR-004 and FR-033, `README.md` (the pursuit, the result screen, Roadmap), `CLAUDE.md` (architecture and the debug addresses)
- [ ] T025 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; take the two screenshots (1280 × 720 and 390 × 664) with the pursuit notice and the brake tip together

## Dependencies

- T001 before T012, T014, T021, T022. T002 → T003 → T004 and all story phases.
- US1 (T005 to T015) before US3's notice reuse of `end-reason.ts`; US2 is independent after T003.
- T022 before T012 (the tip's place with the 8 px gap is what the notice avoids).

## Parallel examples

- After T003: T004, T017 and T013 (different test files).
- US1: T012, T013, T014 once their implementation tasks are done.

## Implementation strategy

One slice: Setup, foundational, US1 (MVP), US2, US3, polish; commit per phase, all checks green before the push.
