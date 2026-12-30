# Specification Quality Checklist: Race of the day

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

- As in the project's earlier specs, the requirements name the project's own modules, storage keys, debug fields and snapshot addresses (`src/core/`, `RaceState`, `dawn-stint.daily`, `?daily=1`, `window.__dawn.snapshot()`), because the constitution's determinism and storage rules and Web QA's measurements are stated against them; the share sheet and the clipboard are the browser's own, and no new technology or dependency is chosen here.
- Size: 8 functional requirements and 6 success criteria (RULES.md, Proportionate rigor). Edge cases are limited to normal use on a real device; the rest is under Later.
- Every number was checked against issue #172 or the code of `main` at `ba6023e`: 48 px (`MIN_BUTTON_PX`) and 16 px (`MIN_TEXT_PX`) in `menu-layout.ts`; the five title sizes and the three Web QA sizes (issue); 10 cm and "a ten-day race small enough to save" (issue), made measurable as 108 000 ticks in under 200 000 characters (measured 105 794 at a 5 cm tolerance in the study notes); the 8-line panel (`PANEL_LINES`) and its rows (`resultRows` in `format.ts`: "Days completed", "Distance", "Overtakes", "Best" / "Recorde"); the opacity 0.5 (`GHOST_OPACITY`), the drawn stretch of −26 to +116 m (`DRAWN_STRETCH`) and the 10 m rounding with a true minus (`markerText`); `player2` 0x4fc3f7 (`palette.ts`); 25 achievements on `main` (`ACHIEVEMENTS`, `onARoll` last), 27 after spec 042, 29 after this feature; 10 800 ticks a race day; the distance as "9.4 km" / "9,4 km" (`distanceText`, truncated to tenths).
- The share texts, the button and notice texts and the achievement names were copied from the issue and checked character by character; the achievement descriptions follow the issue's parentheses in the list's short style, and "Best of the day" / "Recorde do dia" is a new string (Assumptions).
- Amended on 2026-12-30 for the owner-delegated appearance decision in issue #172's comment (a ghost is not drawn over the player's own car): folded into FR-004, SC-002 (the share's unit test) and SC-005 (the place and share at tick 0), with the source in Clarifications; still 8 functional requirements and 6 success criteria. The car footprint it uses is the rules' own (`startCarPlace(ROAD_LAYOUT)`, 3.83 × 1.95 m in `src/core/road.ts`).
- The constitution is cited at 1.4.0 (PR #173, open); the plan waits for its merge. The game design's FR-033, FR-034, FR-037, section 7 and a key entity change in the build PR, not here.
