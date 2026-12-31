---
description: "Tasks for spec 052, close passes in a row"
---

# Tasks: Close passes in a row, with a sound that rises

**Input**: `specs/052-close-pass-chain/` (spec.md, plan.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: required by the spec's success criteria (SC-001 to SC-004 are unit and layout tests; SC-005 is Web QA; SC-006 a by-hand balance table).

**Slice**: one PR for the whole feature (about 650 changed lines outside tests and docs, plan Scale/Scope), Risk: high, labels `ui` and `core`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Export the existing seeded generator `noise(seed)` unchanged from src/audio/synth.ts (plan D5, research R4)
- [x] T002 [P] Add an IEC 61672 A-weighting filter and an `rmsA(x, from, to)` helper beside `rms` in tests/audio/recording.ts (spec Assumptions: loudness conventions)

---

## Phase 2: Foundational (blocks every story)

- [x] T003 Create src/core/close-chain.ts with `CHAIN_TICKS` 240, `CHAIN_STEPS` [0, 2, 4, 7, 9], `NEEDLE_NEEDED` 6, the types `ChainNow` and `EndedChain`, `chainStepOf(link)` and `chainStep(close, found, tick, crashed)` with the three-step order of data-model.md (Transitions on one tick), returning the same object when nothing changes (plan D1 to D3; fields per data-model.md `ChainNow.length`, `ChainNow.last`, `EndedChain.length`, `EndedChain.tick`, `EndedChain.by`)
- [x] T004 Extend `CloseState` with `chain` and `ended` and make `createClose(marks)` start them at `{ length: 0, last: null }` and `null` in src/core/close-passes.ts (data-model.md `CloseState.chain`, `CloseState.ended`); leave `closeStep` and `chargeClose` unchanged
- [x] T005 In `stepRace` in src/core/race.ts keep a local `crashed` flag where `applyCrash` runs (contact outside protection) and call `chainStep` right after the tick's `chargeClose`, on every tick where `close` is not null and `day` is not null, also with no close pass (plan D2, research R2)
- [x] T006 Check `chain` and `ended` with exact keys and bounds in `isCloseState` and raise `PROTOCOL_VERSION` from 51 to 52 in src/net/protocol.ts (plan D14; data-model.md `ChainNow.length` ≤ `passes`, `ChainNow.last` null iff length 0, `EndedChain.length` 1 to `passes`, `EndedChain.by`)
- [x] T007 Update every test fixture or literal that builds a `CloseState` or pins `PROTOCOL_VERSION` 51 (tests/net/protocol.test.ts, tests/net/rematch.test.ts, tests/ui/room-line.test.ts, tests/core/close-passes.test.ts and any other `pnpm test` failure) so the suite is green before the stories

**Checkpoint**: `pnpm test` and `pnpm typecheck` green; day 1 fingerprints and spec 039's close-pass tests unchanged.

---

## Phase 3: User Story 1 - A close pass sounds, and several in a row climb (P1) 🎯 MVP

**Goal**: the chain in the rules, the close pass's own rising sound, the word with ×n growing, the total, the delayed collect cue.

**Independent test**: SC-001 (tests/core/close-chain.test.ts), SC-002 (tests/audio/close-sound.test.ts), SC-004 (tests/ui/close-word-layout.test.ts), the look tests (tests/ui/close-total.test.ts).

### Tests for User Story 1

- [x] T008 [P] [US1] Write tests/core/close-chain.test.ts: `chainStep` unit cases (a link at 240 extends, at 241 ends by time on that tick and starts at 1; two links on one tick add 2; a crash in a chain of 4 leaves 0 with `ended.by` 'crash' and the tick's links counted first; lengths 5, 6, 12; close passes with both tanks full (no mark lit) are links like any other; `chainStepOf` for links 1 to 12) and seeded `stepRace` cases (a chain through a sunrise, the same marks and nitros after five close passes in a chain and spread out, determinism and a JSON round trip mid-chain, a chain carried through `awayRace` going on from its length) (SC-001)
- [x] T009 [P] [US1] Write tests/audio/close-sound.test.ts with `tests/audio/recording.ts`: each link 1 to 12 plays its step, the crystal's fundamental within 1 % of 1 046.5·r Hz; at top speed, dry road, no nitro, volume 100, with each of the three engines the output's RMS over the first 0.25 s rises at least as much with the sound at step 0 as with the collect cue, plain and A-weighted; `CLOSE_GAIN` is 1 or no lower than 0.9; the engine's and the wind's levels are the same with and without a close pass; no output sample reaches 1 at any step over at least 700 offsets per step and engine, with and without the fifth mark's collect cue 9 ticks later; on a fifth mark the collect cue plays at 0.45 nine ticks after the close-pass sound, is held across `hold`/`begin` and cancelled by an ended race; the siren at full level is louder than the sound at every step and the sound's level is the same with the siren at full, rising, fading or silent; muted silent, volume 50 follows `(volume / 100)²`; watching plays nothing (SC-002)
- [x] T010 [P] [US1] Write tests/ui/close-total.test.ts: `closeWordLook` gives `chain` and `px` 20, 22, 24, 26, 28, 28 for links 1 to 6 and 20 with Reduce effects, keeps the ×n when a crash ends the chain right after the link; `closeTotalLook` shows "{n} in a row" only for `ended.by` 'time' with length ≥ 3, for 60 ticks fading over the last 18 (at once with Reduce effects), hides when a new link comes or the race ends, and shows nothing after a crash or a chain of 2 (FR-004, FR-005, FR-006)
- [x] T011 [US1] Record 800 × 280 and 667 × 331 (horizon, sweep, `view.roadAheadBands`, boards with keys and touch, both languages) from the production build's snapshot with Playwright into tests/ui/fixtures/close-word-screens.json, as spec 039 recorded the seven sizes (plan D16)
- [x] T012 [US1] Extend tests/ui/close-word-layout.test.ts to the nine sizes of FR-004, both languages, touch on and off, both sides: "Close! ×12" / "Fino! ×12" (sizes 28 down to 20) and "12 in a row" / "12 seguidos" (16 px) never overlap the road ahead bands, the board, a touch button or the photo's box, stay below the horizon line, and show wherever spec 039's 20 px word shows (SC-004)

### Implementation for User Story 1

- [x] T013 [P] [US1] Create src/audio/close-sound.ts: `renderCloseStep(step, seed, rate = 44100)` with the air (band-pass damping 0.55, sweep and envelope of research R3, two one-pole low-passes, the 0.15 soft-clipped sine, buffer from `AIR_START_S` 0.14 s) at 0.46 and the crystal (three partials, 2 ms attack) at 0.24, raw; `CLOSE_SEEDS` (start from 67, 208, 203, 380, 294; search a lower-peaked seed per step if T009's guard fails) and `CLOSE_GAIN` 1, lowered toward 0.9 only if needed (plan D5, FR-002)
- [x] T014 [P] [US1] Add `sound.closePass` as a code-made key (`url: null`) to the race sound keys in src/assets/manifest.ts
- [x] T015 [US1] In src/audio/race-mix.ts remove `SWELL_LEVEL`, `SWELL_TICKS`, `swellOf` and `RaceMix.swell`; give `closePass` a cue level `CLOSE_GAIN` and report the tick's step from `chainStepOf(after.close.chain.length)`; add `COLLECT_DELAY_TICKS` 9 (plan D6 to D8)
- [x] T016 [US1] In src/audio/race-audio.ts build the five close-pass buffers once with the other synthesised sounds, play the step's buffer on a tick with close passes (one close-pass voice at a time: a new one stops the old), record the last sound (data-model.md `race-audio.lastCloseSound`: `tick`, `step`, `chain`, `level`) and its count; move `closeNitro` to a pending `collectDue` race tick (data-model.md `race-audio.collectDue`) queued at `after.tick ≥ collectDue` while the race is on, kept by `hold` and a resuming `begin`, cleared by an ended race, `watch` and a fresh `begin`; drop `wind.swell` (plan D6, D7, research R5, R6)
- [x] T017 [P] [US1] Add `closeChain(n)` ("Close! ×{n}" / "Fino! ×{n}") and `closeTotal(n)` ("{n} in a row" / "{n} seguidos") in both languages in src/ui/text.ts (FR-004, FR-005)
- [x] T018 [US1] In src/render/close-look.ts add `chain` and `px` (`wordPx(chain, reduced)`) to `closeWordLook` (data-model.md `CloseWordLook.chain`, `CloseWordLook.px`) and add `TOTAL_TICKS` 60, `TOTAL_PX` 16 and `closeTotalLook(out, close, tick, reduced, ended)` writing into a view made once (data-model.md `CloseTotalLook.shown`, `CloseTotalLook.chain`, `CloseTotalLook.side`, `CloseTotalLook.ticksLeft`, `CloseTotalLook.opacity`) (plan D9, D11)
- [x] T019 [US1] In src/ui/close-word-layout.ts take `sizes` (largest first) and the box measured at 20 px, scale by px/20, try today's candidates passed side first then the other side per size before the next smaller size, and report the px used (plan D10)
- [x] T020 [US1] In src/ui/close-word-dom.ts measure each new text once at 20 px and set the text and font size per placement, the word and the total sharing the one element (plan D10, D11)
- [x] T021 [US1] In src/main.ts draw the word with its chain text and sizes (one of five size arrays made at load; one entry with Reduce effects) or else the total (16 px, the last link's side) with the same avoid list; neither while watching or on an ended race; wire the snapshot blocks (plan D12)
- [x] T022 [US1] Add `race.close.chain`, `race.close.ended`, `closeWord.chain`, `closeWord.px`, `closeTotal` and `audio.race.closeSound` and remove `audio.race.wind.swell` in src/debug/api.ts and its snapshot code in src/main.ts, exactly as contracts/debug-api.md
- [x] T023 [US1] Delete tests/audio/close-swell.test.ts and fix any test that read the swell (its no-clipping check lives in T009)

**Checkpoint**: US1 works on its own: a chain sounds, grows and totals offline.

---

## Phase 4: User Story 2 - Thread the needle (P2)

**Goal**: the 31st achievement and a list that still shows every entry at 1280 × 720.

**Independent test**: SC-003 (tests/core/achievements-needle.test.ts, tests/ui/menu-layout.test.ts).

- [x] T024 [P] [US2] Write tests/core/achievements-needle.test.ts: a chain of 6 earns `threadTheNeedle` on that tick, 5 to 7 on one tick earns it, a chain of 5 that ends earns nothing, the title drive and a watched race earn nothing (SC-003)
- [x] T025 [P] [US2] Extend tests/ui/menu-layout.test.ts: `ACHIEVEMENTS.length` is one more than before (31); at 1280 × 720 `achievementsLayout` shows every row with no scrolling (rows × rowPx ≤ list height), in three columns, each wide enough for the longest condition on one line, names 16 px and conditions 14 px (SC-003)
- [x] T026 [US2] Append `threadTheNeedle` after `bestOfThree` in src/core/achievements.ts and earn it in `trackTick` when `before.close.chain.length < NEEDLE_NEEDED ≤ after.close.chain.length` (plan D4; data-model.md `ChainNow.length`); report `progress.close.chain`; update tests that pin 30 achievements
- [x] T027 [P] [US2] Add the name "Thread the needle" / "Buraco da agulha" and the condition "Make 6 close passes in a row" / "Tire 6 finos seguidos" in src/ui/text.ts (FR-007)
- [x] T028 [US2] Add `THREE_COLUMNS_PX` (1070) to `achievementsLayout` in src/ui/achievements-layout.ts: a third column where the room is that wide or wider, the list up to 1180 px wide (plan D13, research R7)

**Checkpoint**: the achievement is earned in a seeded race and the list fits at 1280 × 720.

---

## Phase 5: User Story 3 - Online and coming back (P3)

**Goal**: each player's own chain survives a hidden page; nothing is shared.

**Independent test**: FR-008's JSON round trip (tests/net/protocol.test.ts, tests/net/ghost.test.ts) and SC-005's two-page race.

- [x] T029 [P] [US3] Extend tests/net/protocol.test.ts: an away state with a chain of 3 and an `ended` record passes `isAwayState`; a missing or extra key, `length` above `passes`, `last` null with length > 0 and an unknown `by` are refused; `PROTOCOL_VERSION` is 52 and a hello with `v` 51 is refused (FR-008; data-model.md `ChainNow`, `EndedChain`)
- [x] T030 [P] [US3] Extend tests/net/ghost.test.ts: `awayRace` keeps the chain and a close pass within 240 ticks of its last link after the rebuild makes it 4 (US3 scenario 1)
- [x] T031 [US3] Make sure the watching path in src/main.ts (`closeWordDom.place(null, 0)` while watching, for the word and the total) and `watch()` in src/audio/race-audio.ts (no close-pass sound, `collectDue` cleared) leave nothing of the chain on a watcher's page, and that the status message (src/net/protocol.ts) is unchanged; covered by T009's watching case and T010 (FR-006, US3 scenario 2)

---

## Phase 6: Polish and the build PR's duties

- [x] T032 Find quick addresses for a chain of 3 (no key or a short key script; offline and `?day=2`) with the core alone, pin them in tests/core/close-chain.test.ts and write them into specs/052-close-pass-chain/quickstart.md (plan D17)
- [x] T033 Extend tests/balance/close-balance.test.ts (`CLOSE_BALANCE=1`) with close passes per day, the longest chain per day and the days with chains of 3, 6 and 10, for spec 039's late and seeking drivers on at least 6 roads, days 1 and 2; put the table in the PR, and if the careful driver reaches 6 on more than half of its days or on none, send the PR to the owner with the constants unchanged (SC-006)
- [x] T034 [P] Update docs/game-design.md FR-007 (the chain and its total), FR-074 (the close pass's own sound) and FR-037 (thirty-one achievements, "Thread the needle"), citing specs/052-close-pass-chain/spec.md (FR-008)
- [x] T035 [P] Update README.md and CLAUDE.md (the chain in `close-passes.ts`/`close-chain.ts`, the sound, the word and total, the achievement, protocol 52, the debug names and the quick addresses) (FR-008)
- [ ] T036 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; write the PR description with the release-notes line about the relay (`PROTOCOL_VERSION` 52: pages left open across the release reload) and SC-006's table
- [ ] T037 Web QA (SC-005, label `ui`): quickstart.md's browser steps at 1280 × 720 (keyboard), 390 × 664 and 360 × 640 (touch), day, night and fog, real time with the sound recorded, pause, Reduce effects, and the two-page online race

---

## Dependencies and execution order

- Phase 1 → Phase 2 → stories. T003 before T004 to T006; T007 after T004 to T006.
- US1 (Phase 3) needs Phase 2. US2 needs T003/T004 (the chain) only and can run beside US1, except T027 shares src/ui/text.ts with T017. US3 needs T006.
- Inside US1: T011 before T012; T013/T014 before T015/T016; T018 to T020 before T021; T022 after T016 and T021.
- Phase 6 after the stories; T037 last.

## Parallel examples

- US1 tests: T008, T009, T010 together (different files).
- US1 code: T013, T014, T017 together; then T015 → T016 and T018 → T019 → T020 → T021.
- US2: T024, T025, T027 together, then T026 and T028.
- US3: T029 and T030 together.

## Implementation strategy

One PR for the whole feature (MVP = US1 plus the foundational core). Build Phase 2 first and keep the suite green, then US1 (the bulk), then US2 and US3, then the polish and the documentation. Stop for the owner only if SC-006 trips (T033).
