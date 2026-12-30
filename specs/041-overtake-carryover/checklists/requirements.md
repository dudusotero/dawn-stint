# Specification Quality Checklist: Overtakes beyond the day's target carry over to the next day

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

- As in earlier specs of this project, the Context, the Notes for the plan and a few requirements name the code's current functions and constants (`countDay`, `DayState`, `dayTarget`, `isAwayState`, `awayRace`, `awardLayout`, `src/ui/text.ts`) so every number can be checked against `main` and the deterministic core boundary (constitution III) is explicit; the requirements themselves state what the player sees and what the rules decide.
- 8 functional requirements and 6 success criteria (constitution VI); edge cases are limited to normal play and the rest is under "Later".
- Every number and string is the issue's (targets 60 / 75 / 90 / 105 / 120, the "75 − 22" and 53 example, at least 1 left, no cap, 20 carried, 3 days in a row, 25 achievements, the seven sizes, "Target met" / "Meta cumprida", "for tomorrow" / "para amanhã", "Head start" / "Largada adiantada", "On a roll" / "No embalo", the days 3 / 4 / 2 / 2 against 6 / 6 / 4 / 6) or the code's (`DAY_ONE_TARGET` 60, `TARGET_STEP` 15, `TARGET_CAP` 150, 10 800 ticks a day, 60 ticks a second, `?target` 1 to 150); "about 1 s" taken as 60 race ticks is listed in Assumptions.
- Spec 007's replaced lines are named in FR-001 (its FR-001 sentence, its edge case and its assumption).
- The owner's layout note in the issue's comments (the achievement notice over the scoreboard at the upright sizes) is FR-005 and SC-003.
- The board's layout follows the owner's decision on the issue (comment 8213880385): "for tomorrow" / "para amanhã" beside the number in two 14 px lines, the count-down's discount at 20 px in the same place, the box (147 px high and as wide as on `main` at the same distance: 171.5 px on day 1, 181 px from 10 km) and the 36 px number exactly as today at every size (FR-003 to FR-005, SC-003); the achievement notice's place in the sky on upright phones is an assumption and a note for the plan, not a new requirement.
- Clarifications were auto-answered by the agent (autonomous mode) and recorded in the spec's Clarifications and Assumptions sections.
