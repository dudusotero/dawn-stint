---

description: "Tasks for spec 012, sounds and the ambience of each hour"

---

# Tasks: Sounds and the ambience of each hour

**Input**: Design documents from `specs/012-race-sounds/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md))

**Tests**: SC-001's unit tests and one test per acceptance scenario (constitution VI), all on the pure mix in `tests/audio/race-mix.test.ts`; Web Audio is never loaded in tests. Web QA plays SC-002 to SC-006 ([quickstart.md](./quickstart.md)).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Add the 13 race sound keys of FR-007 with `url: null` to `SoundKey` and `SOUNDS` in `src/assets/manifest.ts`, with a comment naming the owner's decision (generated in code), and list them in `tests/assets/manifest.test.ts` if it enumerates the keys

## Phase 2: Foundational

- [x] T002 Create `src/audio/race-mix.ts` with the mix types and constants (`RaceMix`, `TyreKind`, `RaceEvents`, the levels at volume 100% of research R3) and `reportedLevel(level, volume, muted)` built on `masterGainFor` (data-model.md `RaceMix`)
- [x] T003 Give `raceDrive` in `src/loop.ts` an optional `onTick(before, after)` hook called after every `stepRace`, so every tick is seen also in `step(n)` and slow frames (research R2)
- [x] T004 Create `src/audio/synth.ts`: deterministic integer-hash noise, one-pole filters and the 13 renderers (`renderSound(key, sampleRate)` returning a `Float32Array`; looping sounds close seamlessly) per research R1
- [x] T005 Create `src/audio/race-audio.ts`: the race part on a given context and master gain: the buffers and 13 gain nodes created on the first `begin`, 10 looping sources per race (`playbackRate` = engine pitch), `tick(before, after)` counting events and queuing cues in a set, `frame(dayOffset)` writing only changed gains with `setTargetAtTime` and playing each queued cue once, `stop()` fading the gains and stopping the sources 1 s later, `view()` for the snapshot, and a key whose manifest `url` is set fetched and decoded on the first `begin` and used instead of its generated buffer from the next race (FR-007; research R5, contract)
- [x] T006 In `src/audio/audio.ts` create the race part and one `AnalyserNode` (master → analyser → destination) with the context, add `raceBegin`, `raceTick`, `raceFrame`, `raceStop` to `Audio`, and extend `state()` with `output` and `race` (research R6, contract); the existing `suspendForHidden` also silences the race's sounds, and `playing` is false while the context is not running (FR-006)
- [x] T007 Extend `AudioSnapshot` in `src/debug/api.ts` with `output` and `race` as in contracts/debug-api.md, and the `NO_AUDIO` block of `src/main.ts` with `output: null, race: null`
- [x] T008 Wire `src/main.ts`: `raceBegin` in `startRace`, `raceDrive(..., onTick)` calling `raceTick`, `raceFrame(dayOffset)` in the frame hook while the race is shown after the handover, `raceStop()` on the result and title screens (FR-001)

## Phase 3: User Story 1 - The car sounds like it drives (P1)

**Goal**: engine, wind and tyres follow the speed and the surface. **Independent test**: SC-002.

- [x] T009 [US1] Implement `raceMix(state, dayOffset)` engine, wind and tyres in `src/audio/race-mix.ts` (data-model.md `RaceMix.engine.pitch`, `RaceMix.engine.level`, `RaceMix.wind`, `RaceMix.tyres.kind`, `RaceMix.tyres.level`)
- [x] T010 [US1] Tests in `tests/audio/race-mix.test.ts`: SC-001's engine pitch at 0, 20, 40 m/s, monotonic engine and wind levels with wind 0 at rest, the tyres' kind for each combination; US1 scenarios 1 to 3 (seed 1 from rest to top speed with no music field touched, braking from top speed, shoulder and snow with seed 7)

## Phase 4: User Story 2 - Every event has its own sound (P1)

**Goal**: crash, scrape, target met and turn of the day on their ticks. **Independent test**: SC-003.

- [x] T011 [US2] Implement `raceEvents(before, after)` and the scrape level in `src/audio/race-mix.ts` (data-model.md `RaceEvents`, `RaceMix.scrape`), every level 0 for an ended race
- [x] T012 [US2] Tests in `tests/audio/race-mix.test.ts`: SC-001's event cases (new crash, contact while protected, entering and staying at the barrier, target met, a turn of the day, a sunrise ending the race) and two runs of 2 000 ticks giving the same events; US2 scenarios 1 to 4 (seed 3's crash at tick 921, the barrier held, `target: 1` met then day 2, seed 3 ending with no turn and every level 0)

## Phase 5: User Story 3 - The ambience of each hour (P2)

**Goal**: four ambiences crossfading over the 360 ticks before each phase. **Independent test**: SC-004.

- [x] T013 [US3] Implement the ambience levels and the ambience in force in `src/audio/race-mix.ts` (data-model.md `RaceMix.ambience.inForce`, `RaceMix.ambience.levels`)
- [x] T014 [US3] Tests in `tests/audio/race-mix.test.ts`: SC-001's day sampled every 60 ticks; US3 scenarios 1 and 2

## Phase 6: User Story 4 - Volume and mute hold for every sound (P2)

**Goal**: every reported level is the mix times `(volume / 100)²`, 0 when muted. **Independent test**: SC-005.

- [x] T015 [US4] Use `reportedLevel` for every level of `view()` in `src/audio/race-audio.ts` and for the master gain node, so the snapshot and the output agree
- [x] T016 [US4] Tests in `tests/audio/race-mix.test.ts`: US4 scenarios 1 (volume 30% gives 0.09 × each level) and 2 (mute gives 0 while the events still count)

## Phase 7: Polish

- [x] T017 [P] Update `README.md` (what the player hears; Roadmap: move sounds from Next to Done) and `CLAUDE.md` (architecture of `src/audio/`, debug section for spec 012)
- [x] T018 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`

## Dependencies

T001 → T002 → (T003, T004 in parallel) → T005 → T006 → T007 → T008; T009 to T016 follow T002 for the pure parts (T009, T011, T013 in one file, in order) and T005 for T015; T017 and T018 last.

## Parallel examples

- T003 (`src/loop.ts`) and T004 (`src/audio/synth.ts`) touch different files.
- T017 can be written while the tests run.

## Implementation strategy

One slice. US1 (engine and wind) is the MVP; all four stories ship together in one PR as the roadmap plans.
