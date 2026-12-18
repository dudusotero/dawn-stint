# Tasks: A natural engine sound

**Input**: [plan.md](./plan.md), [spec.md](./spec.md) and [contracts/debug-api.md](./contracts/debug-api.md). One slice, one PR (`ui`, risk normal). The tasks run in order but for those marked [P].

**Tests**: requested by the spec (SC-001 to SC-004).

## Phase 1: Foundational

- [x] T001 The stand-in for the browser's audio that mixes, `tests/audio/fake-audio.ts`, and the recordings with the measures of SC-002 and SC-003, `tests/audio/recording.ts` (D10)
- [x] T002 Trial, not committed: the engine's loops and engine C on it, and the same recording once in Chromium's offline context

## Phase 2: User Stories 1 and 2 - The gears, the brake and a crash (P1)

**Goal**: the engine revs, changes gear and lets go as the car does. **Independent test**: SC-001 and SC-002.

- [x] T003 [US1] `src/audio/engine-drive.ts`: the character, engine A, `settledEngine` and `stepEngine` (FR-001, FR-002, FR-006; D1, D2)
- [x] T004 [US1] `src/audio/engine-sound.ts`: the loops, the flutter, the shares and the level (FR-004 to FR-006; D3 to D6)
- [x] T005 [US1] `src/audio/race-audio.ts`: the engine's sources and their one rate signal, its state stepped with the ticks, settled in `begin` and kept through a pause, a file under the key (FR-003, FR-006, FR-007; D5, D7 to D9); the old hum and pitch leave `src/audio/synth.ts` and `src/audio/race-mix.ts`
- [x] T006 [US1] `revs`, `gear` and `load` in place of `pitch` in the snapshot, `src/audio/race-audio.ts` and `src/debug/api.ts` (FR-008)
- [x] T007 [US1] Tests of SC-001 in `tests/audio/engine.test.ts`: the table, the changes, the crash, a start in the middle, the same state for any ticks per frame
- [x] T008 [US2] Tests of SC-002 in `tests/audio/engine.test.ts`: changes, note, loudness, bands, no click, no clipping with the other sounds

## Phase 3: User Story 3 - Minutes at top speed (P1)

**Goal**: no part is heard repeating and no gear hunts. **Independent test**: SC-003 and the steady speeds of SC-001.

- [x] T009 [US3] Tests in `tests/audio/engine.test.ts`: the steady speeds, the shoulder's and the barrier's, and SC-003 at 0.9 (FR-005; D11)

## Phase 4: User Story 4 - The sound comes and goes as today (P2)

**Goal**: first press, pause, hidden page, watching and rematch as before. **Independent test**: the tests of specs 016, 017 and 019.

- [x] T010 [US4] `tests/audio/race-sounds.test.ts` on the new stand-in, with the replacements of the spec's Assumptions; the pause keeps gear, revs and load (FR-003, FR-007)
- [x] T011 [US4] SC-004 in `tests/audio/engine.test.ts`: engine C as data, memory, sources started, left and prepared again
- [x] T012 [US4] `tests/audio/race-mix.test.ts` without the engine

## Phase 5: Polish

- [x] T013 [P] `docs/game-design.md` (User Story 9), `CLAUDE.md`, `README.md`, the contract of spec 012 and the notes at the replaced criteria of specs 012, 016, 017 and 019 (D12)
- [x] T014 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [x] T015 SC-005 on the desktop size in Chromium on the production build, with the longest wait between frames against `main`
