# Specification Quality Checklist: Four places along the road

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-30
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- As in the project's earlier specs, the requirements name the project's own modules, debug fields and snapshot addresses (`src/core/`, `RaceState`, `?debug=1`, `window.__dawn.snapshot()`), because the constitution's determinism rules and Web QA's measurements are stated against them; no new technology is chosen here.
- Size: 8 functional requirements and 6 success criteria (RULES.md, Proportionate rigor); the three new places share one requirement (FR-003, a table). Edge cases are limited to normal play; the rest is under Later.
- Every number was checked against issue #171 or the code of `main` at `c27c72c`: 1 800 m, ±250 m, 300 m, 45 s (issue and prototype #170); 8.3 m barrier outer face, 5.25 m lanes, 6 m height, 160 objects (`scenery.ts`, `road.ts`, spec 010); `MOUNTAIN_HEIGHT` 0.05 and `STAR_GAP` 0.01 (`backdrop-layout.ts`), so the star band starts at 0.06 and the city's limits of 1.15 and 1.38 times the peak are 0.0575 and 0.069 (prototype #170 and the owner's look decision); 32 swatches (`palette.ts`, `palette.test.ts`); night phase from tick 7 020, 117 s (`day-clock.ts`, `achievements.ts`); 23 achievements on `main`, 25 after spec 041, 27 after this feature; +12 draw calls and 3 lights (issue, measured on the #170 preview).
- The skyline's height is the owner's decision ([issue #171 comment](https://github.com/dudusotero/dawn-stint/issues/171#issuecomment-8214817192)): towers up to 1.15 and antennas up to 1.38 times the mountains' peak, the beach and the desert at most the peak, the stars behind every outline (FR-004). The same comment keeps "Grand tour" on entering the fourth place (FR-007) as written.
- The constitution needs no amendment (see Assumptions); spec 010's palette limit and its test are superseded by FR-006 (Changes to earlier specs).
