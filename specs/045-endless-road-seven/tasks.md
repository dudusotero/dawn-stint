# Tasks: "Endless road" at 7 days

**Input**: `specs/045-endless-road-seven/` (spec.md, plan.md, research.md, quickstart.md)

**Tests**: requested by the spec (SC-001, SC-002).

One slice (1/1). No setup or foundational phase: the branch and dependencies already exist.

## Phase 1: User Story 1 - A long race that earns "Endless road" (Priority: P1)

**Goal**: `days10` is earned at 7 completed days, live and from the saved best; its condition reads 7 days.

**Independent Test**: `pnpm test -- tests/core/achievements.test.ts tests/save/achievements-store.test.ts`; Web QA per quickstart.md.

- [x] T001 [US1] Change `DAYS_NEEDED.days10` from 10 to 7 and add a comment explaining why the saved identifier stays `days10` (research D1, D2) in src/core/achievements.ts
- [x] T002 [P] [US1] Change the `days10` condition texts to "Complete 7 days in one race" and "Complete 7 dias em uma corrida" in src/ui/text.ts (FR-002)
- [x] T003 [P] [US1] Move the sunrise boundary tests to 6/7 with 10 still earning, and the `earnedByDays` table to 0, 1, 5, 6, 7, 10 → 0, 1, 2, 2, 3, 3, in tests/core/achievements.test.ts (SC-001, SC-002)
- [x] T004 [P] [US1] Update the saved-best case to 0, 1, 5, 6, 7, 10 and add a case where data saved with `days10` (and a best of fewer days) still reads as earned, in tests/save/achievements-store.test.ts (SC-002, US1-3)

## Phase 2: Polish

- [x] T005 Check `docs/game-design.md` and `CLAUDE.md` for the number of days of "Endless road" and update only where named (FR-004; none on 4273523)
- [x] T006 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; all pass

## Dependencies

T001 before T003 and T004 pass; T002 is independent; T005 and T006 last.

## Parallel example

T002, T003 and T004 touch different files and can be written together.

## Implementation strategy

The single story is the MVP and the whole feature.
