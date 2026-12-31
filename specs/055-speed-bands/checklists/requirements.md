# Specification Quality Checklist: Light and dark bands on the ground, the shoulders and the barrier

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-31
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

- 8 functional requirements and 6 success criteria, within constitution VI's budget; edge cases only from normal play, the rest under "Later" and "Out of scope".
- Every number was checked against issue #242: periods 16 m, 6 m and 8 m; amounts 12 %, 12 % and 22 %; the 48 m repeat; the luminance limit 0.1 and the expected steps (desert 0.07 (0.24 against 0.31), city 0.06, coast 0.05, country 0.03, shoulders 0.04, full snow 0.03); the rails' 0.19 at midday, about 1 % of the picture and at most 2.2 % of any 341 × 256 block; the snow's quarter strength; the nitro's 56 m/s at 20 frames a second (2.8 m < 3 m); the 0.9 m error of the driven distance; the edge 0.7 pixel and the fade from 0.12 to 0.35 periods per pixel (about 8 to 3 pixels per period); the quick addresses. And against the code of `main` at `604f9b4`: shoulder 2.5 m, posts every 4 m, nitro 56 m/s, officer 7.0 m right of the centre line, seed 55 busted at tick 999.
- Implementation names that appear (the debug `bands` block, `renderer.programs`, file paths in SC-006, the shader hint) are the project's established verification hooks or are marked as a hint for the plan; they state what is checked, not how it is built.
- The frame-time threshold (5 % or 0.5 ms, whichever is larger) is set by this spec, since no earlier spec has a frame-time rule; recorded in Clarifications and Assumptions.
- Updating `docs/game-design.md`, the agent guide and the quick addresses is a requirement of the build PR (FR-008), not of this spec PR.
