# Specification Quality Checklist: Controlled radar stretch and the radar's nitro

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

- As in the project's earlier specs, the spec names the code's existing state fields, constants and debug blocks (`lastPass`, `lastFine.shown`, `STRETCH_LENGTH`, `?nitro=`) where they are the contract other specs and the online checks already use; they name what exists or must be single, not how to build it. Constitution III requires the rules in `src/core/` and the debug view, so those references are scope, not implementation choices.
- Budget (constitution VI): 8 functional requirements, 6 success criteria; edge cases only from normal play (a sunrise or a canister in the stretch, a pursuit started there, watching online); rarer cases under "Later".
- Scope: the issue is split; the beam, the large warning and the photo are listed under "Covered by the next spec (036b)".
- Numbers checked against issue #153 and `main` at `a39626e`: 120 km/h (`SPEED_LIMIT_SHOWN`), 100 m, sign 300 m (`SIGN_BEFORE`), fine 10 (`FINE`), 1 nitro, 2 kept (`NITRO_MAX`), "FULL" / "CHEIO" (spec 035), 3 nitros for "Good deal" / "Bom negócio", "By the book", "Say cheese" above 250 (`CHEESE_SHOWN`), the 60 m braking case, 280 shown at nitro speed (`MAX_SHOWN`), "Radar: OK" 120 ticks and the fine notice 180 ticks (`OK_NOTICE_TICKS`, `FINE_NOTICE_TICKS`), nineteen achievements today.
- Clarifications auto-answered by the agent (autonomous mode); each is also listed in Assumptions where it is a default the owner may change.
