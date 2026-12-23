# Tasks: Arrest scene, the police car always stops behind

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md)

**Tests**: one test per acceptance scenario plus SC-001's sweep (cut to the brake-to-bust script), SC-002 and SC-003, as the spec asks.

## Phase 1: Setup

- [x] T001 Branch `dudusotero/030-arrest-stops-behind` from `main`, `pnpm install`, `SPECIFY_FEATURE_DIRECTORY=specs/030-arrest-stops-behind`

## Phase 2: Foundational

- [x] T002 Export `CLEAR` from src/render/pursuer.ts for the scene's waiting pursuer
- [x] T003 Add `SceneTick` and stop-relative `sceneSirenShare(k, stop)` and `sceneDriveShare(k, stop)` (defaults stop 120) in src/audio/race-mix.ts; `raceMix` takes `SceneTick | null` (plan D7)

## Phase 3: User Story 1 - Busted, the police car always ends up behind (P1) 🎯 MVP

**Goal**: every unskipped arrest scene ends with the police car stopped 6 to 8 m behind the car on its shoulder; a scene with the police car already behind is spec 028's.

**Independent test**: `?debug=1&seed=121`, brake from the hit at 1169, busted at 1360, step through the scene (quickstart.md).

### Tests for User Story 1

- [x] T004 [P] [US1] Race drivers to the first bust with the loop's pursuer stepping, the nine scripts, and the per-tick checks of FR-002 and the end of FR-001 in tests/render/arrest-helpers.ts
- [x] T005 [US1] Scenarios 1 to 3 and the table's rows (seeds 121, 101, day-2 60, 112, 5), SC-001's brake-to-bust sweep, scenario 4 and SC-002 (seeds 121 and 76 with no key keep spec 028's scene tick for tick), SC-003's fades for stops 120, 171 and 230 in tests/render/arrest.test.ts
- [x] T006 [P] [US1] Scenario 5 and SC-003 in the loop: seed 121 braking, a scene of `stop + 60` ticks, a skip at 30 and at `stop` giving the same result and best, the race state frozen; online, the end sent on the busting tick and the scene over at `length` on the room clock, in tests/ui/arrest-flow.test.ts

### Implementation for User Story 1

- [x] T007 [US1] `ArrestPlan` (data-model.md `ArrestPlan.today`, `ArrestPlan.stop`, `ArrestPlan.length`, `ArrestPlan.rise`) and `planArrest` (plan D1 to D3), the rolling car's speed and offset (D3, D4), the waiting pursuer (D5) and the closing after the stop (D6), `captionOpacity(k, stop)`, in src/render/arrest.ts
- [x] T008 [US1] The race audio takes `SceneTick` in src/audio/race-audio.ts and src/audio/audio.ts; the siren test's call in tests/audio/siren.test.ts
- [x] T009 [US1] Caption and sounds given `stop` in src/main.ts; the online catch-up clamped to `length` in src/loop.ts; comments in src/ui/arrest-flow.ts
- [x] T010 [US1] Snapshot `police.scene.stop` and `police.scene.length` in src/main.ts and src/debug/api.ts (contracts/debug-api.md, FR-005)

## Phase 4: Polish & Cross-Cutting

- [x] T011 [P] `docs/game-design.md` section 8's "Police pursuit" row (3 to 5 s scene) and CLAUDE.md's arrest lines; spec.md's "Changes to earlier specs" ride-along ("by the scene's last tick")
- [x] T012 Measure the whole sweep once and record it in research.md R4
- [x] T013 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`

## Dependencies

Setup → Foundational (T002, T003) → US1 (T004 before T005; T007 before T005, T006; T008 to T010 after T003 and T007) → Polish. One story: it is the MVP and the whole feature.

## Parallel opportunities

T004 and T006 touch different files; T011 is docs only.

## Implementation strategy

One slice PR: implement T002 to T010, run the tests, measure, update the docs, check everything (T013).
