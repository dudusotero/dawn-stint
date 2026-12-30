---
description: "Tasks for spec 039: close passes charge the nitro"
---

# Tasks: Close passes charge the nitro

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: requested by the spec (SC-001 to SC-003 are unit and layout tests).

## Phase 1: Setup

- [x] T001 Branch `feat/039-close-pass-nitro` from up-to-date `main`, `pnpm install`, plan docs committed in specs/039-close-passes/

## Phase 2: Foundational (the rule in the core)

- [x] T002 Create src/core/close-passes.ts: `CLOSE_GAP` 0.5, `CLOSE_PER_NITRO` 5, `CloseState`, `CloseStretch`, `ClosePass` as in data-model.md (data-model.md `CloseState.marks`, `CloseState.open`, `CloseState.last`, `CloseState.passes`, `CloseState.nitros`, `CloseStretch.id`, `CloseStretch.gap`, `CloseStretch.touched`, `ClosePass.tick`, `ClosePass.vehicleId`, `ClosePass.side`, `ClosePass.lit`), `createClose(marks)`, `gapAcross`, `closeStep` (plan D2) and `chargeClose` (plan D4)
- [x] T003 Wire it in src/core/race.ts: `RaceState.close`, `RaceOptions.closeMarks`, `closeStep` after `updateOvertakes`, `chargeClose` after `passTraps` and before the sunrise check (plan D3)
- [x] T004 [P] Fix every literal `RaceState` built in tests and src (src/net/ghost.ts `awayRace`, test helpers) so typecheck passes

## Phase 3: User Story 1 — A brave pass pays (P1) 🎯 MVP

**Goal**: a close pass lights a mark, five fill a tank, the word, the streak and the swell show it.

**Independent test**: tests/core/close-passes.test.ts and the layout tests; in the browser one close pass and one fifth mark.

### Tests

- [x] T005 [P] [US1] tests/core/close-passes.test.ts: 0.49 m gives a close pass and 0.51 m does not; a touch with and without protection spoils it; a lane-changing vehicle measured from its real place; a pass at 56 m/s; being overtaken, the trap car and a police car out of the race never count; fifth mark with 0, 1, 2 kept → 1, 2, 2 nitros and 0, 0, 4 marks; a crash with another vehicle and a sunrise keep the marks; canister, radar, close pass on one tick never pass 2; braking back forgets the stretch; same seed and commands give the same state, also after a JSON round trip mid-race; the quick addresses found on seeded races with no key
- [x] T006 [P] [US1] tests/audio/close-swell.test.ts: wind and engine at top speed are at least 1.5 dB louder over the first 9 ticks of the swell, peak under 1 (SC-001, research R6)
- [x] T007 [P] [US1] tests/ui/close-marks.test.ts: `closeMarksView` lit, pop, emptying, full after the emptying, Reduce effects, the fill from a close pass's nitro, `nitroAria` with the marks in both languages
- [x] T007b [P] [US1] tests/render/close-look.test.ts: the word 42 ticks, fading over its last 18, restarted by a new pass, gone at once on an ended race and with Reduce effects no fade; the streak 18 ticks, none with Reduce effects (FR-004, FR-006)
- [x] T008 [P] [US1] tests/ui/close-word-layout.test.ts: the seven sizes, English and Portuguese, touch on and off, both brake sides; the word on the passed side is ≥ 16 px, below the horizon line and clear of the road ahead bands, the board, the touch buttons and the photo's box (sky and below); both sides at 844 × 390 with touch; the slot's marks narrower than "FULL" in both languages (SC-003, plan D6, D9)

### Implementation

- [x] T009 [US1] src/ui/nitro-tanks.ts: `closeMarksView` (data-model.md `CloseMarksView.lit`, `CloseMarksView.pop`, `CloseMarksView.emptying`, `CloseMarksView.full`, `CloseMarksView.shown`), `closeFillTick`, the fill's second source in `tanksView` (plan D7)
- [x] T010 [US1] src/ui/text.ts and src/ui/format.ts: "Close!" / "Fino!", `closeAria`, the marks in `scoreboardTexts`, `nitroAria`; no marks while watching (`own` false) (plan D8, FR-003)
- [x] T011 [US1] src/ui/scoreboard-dom.ts and src/style.css: the slot with "FULL" / "CHEIO" and five marks, pop and emptying classes, `view().marks` (plan D6)
- [x] T012 [P] [US1] src/render/close-look.ts: `closeWordLook` (data-model.md `CloseWordLook.shown`, `CloseWordLook.side`, `CloseWordLook.ticksLeft`, `CloseWordLook.opacity`), `closeStreakLook` (data-model.md `CloseStreakLook.shown`, `CloseStreakLook.opacity`, `CloseStreakLook.since`, `CloseStreakLook.place`, `CloseStreakLook.edge`, `CloseStreakLook.toward`) (plan D10, D11)
- [x] T013 [P] [US1] src/ui/close-word-layout.ts (data-model.md `CloseWordLayout`) and src/ui/close-word-dom.ts (plan D9)
- [x] T014 [US1] src/render/close-streak-mesh.ts, src/loop.ts `pose.closeStreak`, src/render/stage.ts placing the strips per draw and reporting the road strip's rect (plan D11); tests/render/close-streak-mesh.test.ts
- [x] T015 [US1] src/audio/race-mix.ts and src/audio/race-audio.ts: `SWELL_LEVEL`, `SWELL_TICKS`, the swell in `raceMix`, events `closePass` and `closeNitro` (plan D12)
- [x] T016 [US1] src/main.ts: the word each frame (own race, not watching, hidden on an ended race), its avoid list with the photo and the written notice (plan D17)
- [x] T017 [US1] src/debug/flags.ts `?close`, src/debug/api.ts and src/main.ts snapshot blocks of contracts/debug-api.md (plan D14)

## Phase 4: User Story 2 — Achievements for nerve (P2)

**Goal**: three achievements, 23 in the list.

**Independent test**: tests/core/achievements-close.test.ts.

- [x] T018 [P] [US2] tests/core/achievements-close.test.ts: Paint saver on the 5th that adds a nitro, not on the 4th; Weaving through at 360 ticks, not at 361; Nerves of steel at 20, not at 19, not with a crash after the 10th, not after a crash earlier that day; 23 entries (SC-002)
- [x] T019 [US2] src/core/achievements.ts: three ids after `goodDeal`, data-model.md `Tracking.weave`, `Tracking.closeDay`, `Tracking.steady` (plan D5); the comment's count; src/ui/text.ts names and conditions in both languages; update tests pinning 20
- [x] T020 [US2] src/main.ts `achievements.progress.close` in the snapshot

## Phase 5: User Story 3 — Online, the marks come back (P3)

**Goal**: the away state carries `close`.

**Independent test**: tests/net protocol and ghost tests.

- [x] T021 [P] [US3] tests/net/: `isAwayState` accepts a state with marks, open stretches and a last close pass and refuses a missing, extra or out-of-bound key; `awayRace` keeps it; the message stays under `AWAY_LIMIT`
- [x] T022 [US3] src/net/protocol.ts `isCloseState` and src/net/ghost.ts `awayRace` (plan D13; data-model.md `CloseState.marks`, `CloseState.open`, `CloseState.last`, `CloseState.passes`, `CloseState.nitros`, `CloseStretch.id`, `CloseStretch.gap`, `CloseStretch.touched`, `ClosePass.tick`, `ClosePass.vehicleId`, `ClosePass.side`, `ClosePass.lit`)

## Phase 6: Owner's layout notes (issue #166 comment)

- [x] T023 [P] tests/ui/strips-avoid.test.ts: ahead and behind strips at 390 × 664, 393 × 659, 360 × 640, 412 × 732 and 390 × 844 never overlap the menu button (plan D15)
- [x] T024 src/ui/online-layout.ts `stripAvoidList`; src/main.ts `stripsAvoid()` for the markers, `markerAvoid()` without the photo and the notice for `quickPlace` (plan D15, D16)

## Phase 7: Polish

- [x] T025 tests/balance/close-balance.test.ts (`CLOSE_BALANCE=1`) and specs/039-close-passes/balance.md with SC-004's table (research R7)
- [x] T026 [P] docs/game-design.md (FR-007 sources of nitro, FR-037 twenty-three), README.md (achievements count, nitro sources, marks and "FULL", Roadmap), CLAUDE.md (the core module, the presentation, the debug addresses)
- [x] T027 specs/039-close-passes/quickstart.md quick addresses pinned by the tests
- [x] T028 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; a browser check of one close pass on the build; push

## Dependencies

- T002 → T003 → T004 → everything else. US1, US2, US3 and Phase 6 are independent of one another after Phase 2; Phase 7 last.
- Within US1: T009 → T010 → T011; T012 → T014, T016; T013 → T016; T015 independent.

## Parallel examples

- After T004: T005, T006, T007, T008, T018, T021, T023 (different test files).
- T012 and T013 (different modules).

## Implementation strategy

MVP is US1 (the rule, the marks, the word, the streak, the swell). US2 and US3 are small additions on the same state; the owner's notes ride along. One slice, one PR.
