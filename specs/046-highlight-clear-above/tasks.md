# Tasks: A highlighted menu button never touches the row above it

**Input**: `specs/046-highlight-clear-above/` (spec.md, plan.md, research.md, quickstart.md)

**Tests**: requested by the spec (SC-001, SC-002, SC-005 as unit tests; SC-003, SC-004 by Web QA).

One slice (1/1). No setup phase: the branch and dependencies already exist.

## Phase 1: Foundational

- [x] T001 Add `HIGHLIGHT_CLEAR_PX` (2), `highlightShare(width, room)` (research D2), a `share` argument to `highlightRise` (default 1, so spec 044's callers are unchanged) and the optional `ButtonTimes.highlightShare` that multiplies the lift and the tilt in `buttonPose`, the brightening unchanged, in src/ui/menu-anim.ts (FR-002, FR-003)
- [x] T002 [P] Add `roomAbove(layout, id)` (research D3) and return the achievements list as the achievements layout's `panel` in src/ui/menu-layout.ts; update the comment on `BACK_GAP_PX` in src/ui/achievements-layout.ts (FR-001)

## Phase 2: User Story 1 - The highlight lifts a button without covering the row above (Priority: P1)

**Goal**: every highlighted button lifts and tilts by its own share and leaves 2 px under what is above it, at every size and after a turn.

**Independent Test**: `pnpm test -- tests/ui/menu-anim.test.ts tests/ui/menu-layout.test.ts`; Web QA per quickstart.md.

- [x] T003 [US1] Compute each button's share from `highlightShare(rect.width, roomAbove(rects, id))` whenever `layout` places it, and pass it to `buttonPose` on every frame, so a settled highlighted button is rewritten with its new share after a resize or a turn (research D4), in src/ui/menu-dom.ts (FR-001, FR-003, US1-6)
- [x] T004 [P] [US1] Test `highlightShare`: 1 with room (60 and 150 px under 12, 300 under 16, 360 under 24 and under nothing), one share of lift and tilt with the same brightening for 174 to 360 px under 12 and 3.9 px and 1.9° at 360 px, and never past the share during the 150 ms, in tests/ui/menu-anim.test.ts (SC-002, US1-5)
- [x] T005 [P] [US1] Test the 13 layouts at the 17 window sizes of the plan: each button highlighted and settled overlaps nothing and keeps 2 px under what is above it (SC-001, US1-1 to US1-4), the first screen, the pause and its question and every button with room keep the whole movement (SC-002, US1-5), and the resting layouts' digests equal those computed on `main` (SC-005, FR-004), in tests/ui/menu-layout.test.ts; check that the SC-001 test fails with the share forced to 1

## Phase 3: Polish

- [x] T006 [P] Update section 9's menu sentence in docs/game-design.md: a wide button with little room above lifts and tilts less (FR-005)
- [x] T007 [P] Add the share (`highlightShare`, `roomAbove`) beside spec 044's `highlightRise` in CLAUDE.md
- [x] T008 Amend spec.md where the build is more exact: FR-002's arc and room, SC-001's 13 layouts and 17 sizes, SC-003's rectangles, and the Assumptions on laid-out rectangles, the exact geometry and the narrowest share
- [x] T009 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; all pass

## Dependencies

T001 and T002 before T003 and the tests; T004 needs T001, T005 needs T001 and T002; T006 to T008 are independent; T009 last.

## Parallel example

T001 and T002 touch different files; T004 and T005 too; T006, T007 and T008 are documentation.

## Implementation strategy

The single story is the MVP and the whole feature.
