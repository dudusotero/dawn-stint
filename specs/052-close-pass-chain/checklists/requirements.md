# Specification Quality Checklist: Close passes in a row, with a sound that rises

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

- Implementation details: as in every spec of this repository, the requirements name the existing modules, constants and debug fields they change (`src/core/`, `isCloseState`, `window.__dawn.snapshot()`), because the constitution (III, V) and the factory's Web QA need them; the sound's recipe is the owner's own decision, copied from issue #213. This is accepted project practice, not a leak of a design choice.
- Technology-agnostic success criteria: SC-001 to SC-004 are unit and layout tests the constitution requires; SC-005 is a player-visible Web QA run; SC-006 is a balance report. They name sizes, levels and counts, not frameworks.
- Budget (constitution VI): 8 functional requirements and 6 success criteria; edge cases limited to normal play; the rest under "Later".
- Every current value quoted in the Context was read on `main` at `215db89` with its file and line.
- Review round 1 (PR #229): FR-003 and SC-002 name the loudness measure (plain RMS over the 0.25 s from the close pass's tick) and keep spec 039's no-clipping guard, met by ducking the engine and the wind 9 dB under the sound, a depth measured with `tests/audio/recording.ts` and recorded in Assumptions; the owner was asked to choose between that duck and shaping the sound's peaks, and the duck is the default meanwhile. The siren cap reads the siren's full level; SC-006 also escalates when the careful driver never reaches 6; FR-004 says the build measures 800 × 280 and 667 × 331; FR-007 gives the list's 563 px against 533 px; FR-002 renders each step at most once per page; FR-008 moves `PROTOCOL_VERSION` with a release-notes line. Still 8 functional requirements and 6 success criteria.
