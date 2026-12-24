# Specification Quality Checklist: The radar seen: beam on the road, large warning, photo of the fine

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-24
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

- 8 functional requirements and 6 success criteria, within constitution VI's budget. Every item of spec 036a's "Covered by the next spec (036b)" is covered: the beam (FR-001, FR-002), the large warning replacing 036a's row (FR-003, FR-004), the photo replacing the fine notice (FR-005, FR-006), no stutter (FR-007), Web QA by day, night, snow and fog, desktop and phone, and online with two pages (SC-003 to SC-006).
- The project's convention names existing modules and snapshot fields as hooks (file names in "Context" and "Notes for the plan", `renderer.programs`, `played.fine`) so Web QA and the plan can verify against the real game; the requirements themselves state what the player sees, not how it is built. The copy method of the photo is left to the plan (Assumptions).
- Every self-answered question is in `## Clarifications` with "(auto-answered by agent)"; no question needed the owner: the look and layout defaults are tunable and none changes a decision in `docs/game-design.md`.
- Numbers checked against the code at `859f915` and spec 036a: horizon line at 17.5 % (126 / 148 / 68 px of sky), canister beam fog 60 / 90 m and pulse 80 % once a second, flash 12 ticks, camera sound `sound.fine` at 0.5, fine text "{speed} km/h: +{added}", "Radar: OK" 120 ticks, "You got away!" 180 ticks, 036a's row "Radar 120 · {n} m" and its over/within rule.
