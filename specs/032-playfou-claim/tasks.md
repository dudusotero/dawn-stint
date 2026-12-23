# Tasks: Playfou ownership line in the page head

**Input**: Design documents from `specs/032-playfou-claim/` (plan.md, research.md, quickstart.md, spec.md)

**Tests**: one unit test, required by FR-004.

## Phase 1: User Story 1 - The owner can claim the game on the catalogue site (Priority: P1)

**Goal**: the page's head carries the ownership line, once, byte for byte; nothing else changes.

**Independent Test**: build and read `dist/index.html` (the line once, inside the head); load the built page, 0 console errors, a race starts.

- [x] T001 [P] [US1] Add `tests/page/playfou-claim.test.ts`: read `index.html` with `node:fs` and assert the spec's line occurs exactly once in the file and exactly once between `<head>` and `</head>` (research R1, R2; FR-004, acceptance scenario 1)
- [x] T002 [US1] Add the spec's line, byte for byte, on one line right after the `description` meta tag inside the `<head>` of `index.html`; nothing else changes (FR-001, FR-003)
- [x] T003 [US1] Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; check `dist/index.html` has the line exactly once, inside its head (FR-002, SC-001, SC-002)
- [x] T004 [US1] Run the SC-003 smoke once on `pnpm preview` with the web-qa-kit library (`openGame` at 1280×720, api `__dawn`, `trackProblems`): 0 console errors and a race starts; paste the command and its output in the PR description under "Proof of Done" (quickstart step 3, acceptance scenario 2)

## Dependencies & Execution Order

- T001 and T002 touch different files and can be written in parallel; T003 needs both; T004 needs T003's build.

## Implementation Strategy

One slice, one PR: T001 to T004 in order, then open the PR with the Proof of Done.
