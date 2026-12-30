# Feature Specification: "Endless road" at 7 days

**Feature Branch**: `dudusotero/spec-194-endless-road`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #194, "The achievement "Endless road" asks for 7 days instead of 10". Its "What should happen", "Details to keep" and "Acceptance" are the owner's decision (2026-12-30) and their numbers are copied here exactly. It changes one achievement of spec 021 (`specs/021-achievements/spec.md`); no rule of the race, no new text besides the number, no new dependency and no new achievement.

**Why** (from the issue): a race of 10 days is at least 30 minutes, with the target at its highest (150 overtakes) from day 7 on; a scripted test driver that overtakes all the time, takes close passes and carries overtakes into the next day reaches 6 days at best under today's rules. Seven days fits the game's own curve: the target grows by 15 a day from 60 and reaches 150 on day 7, so a race of 7 days has beaten every step of the difficulty once.

**What it supersedes in spec 021**:

- FR-001's table row `days10`: its condition text "Complete 10 days in one race" / "Complete 10 dias em uma corrida" and its exact rule "The same with 10 days" become 7 days (FR-001 and FR-002 below). Its identifier, name and place in the table stay.
- FR-003's grant from the saved best: `days10` is given for a best of 7 days or more, no longer 10 (FR-003 below); `day1` (1 day) and `days5` (5 days) stay.
- SC-001's boundary pair "9 and 10 days completed" becomes "6 and 7 days" (SC-001 below), and SC-002's "a best of 0, 1, 5 and 10 days gives none, one, two and three" no longer tests the boundary of `days10`; SC-002 below replaces that list. Spec 021 SC-004 (`?debug=1&seed=3&day=10&target=1`) still holds: a race that completes 10 days has completed 7.

## Clarifications

### Session 2026-12-30

- Q: Does a race started at a later day with the debug `?day` earn it? → A: Yes. Like `day1` and `days5` today, it is earned at the first sunrise at which the race's completed days are 7 or more; with `?day=n` the days before are counted as completed (spec 011 FR-007), so a race started at day 7, 8 or later earns it at its first completed sunrise. (auto-answered by agent)
- Q: What does `?debug=1&day=7&target=1` do in today's code, as the issue's Web QA step writes it? → A: `?day=7` starts every race of the page at the sunrise of day 7 with 6 days counted as completed, and `&target=1` makes day 7's target 1 overtake (spec 011 FR-007, spec 007's `?target`). The race's next sunrise, with that one overtake made and no bust on the way, completes 7 days, which is the issue's intent; the wording stays as the issue writes it. Web QA picks the seed and input that reach that sunrise, as spec 021's assumptions allow. (auto-answered by agent)
- Q: With empty storage, which notices does that race show at the seventh sunrise? → A: `day1`, `days5` and `days10`, one after the other in spec 021 FR-001's order, 4 s each (spec 021 FR-004), since all three are earned on the same tick; the issue's "one after the other when several are earned at once". (auto-answered by agent)
- Q: Does the count on the achievements screen change? → A: No. It stays "{n} of 29" / "{n} de 29"; later specs raised spec 021's "of 11" to 29 and this feature adds or removes none. (auto-answered by agent)
- Q: Must `docs/game-design.md` and the agent guide change? → A: Only if they name the number of days of "Endless road"; that is a requirement of the build PR (FR-004), not of this spec PR. At commit fd1b7e2 neither names it (the design names only "Dawn trophy" at 5 days and the count of twenty-nine). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A long race that earns "Endless road" (Priority: P1)

A player who completes 7 days in one race, alone or online, sees "Endless road" announced at that seventh sunrise and finds it earned in the list, whose row reads "Complete 7 days in one race". A player whose saved best already has 7, 8 or 9 days finds it earned at the next load, with no notice.

**Why this priority**: it is the whole feature; an achievement almost nobody can reach is no goal.

**Independent Test**: run the day rules over 6, 7 and 10 completed days and the saved best's grant over 0, 1, 5, 6, 7 and 10 days in unit tests; then play one race from `?debug=1&day=7&target=1` to its sunrise and reload with a saved best of 7 days.

**Acceptance Scenarios**:

1. **Given** a race with 6 days completed, **When** the sunrise that completes the 7th comes, **Then** "Endless road" / "Estrada sem fim" is earned on that tick and its notice shows, after those earned on the same tick that come before it in the list.
2. **Given** saved data with a best of 7, 8 or 9 days and no `days10` saved, **When** the page loads, **Then** the list shows "Endless road" earned and no notice appears.
3. **Given** data already saved with `days10`, **When** the page loads, **Then** it still counts as earned, whatever the saved best.
4. **Given** the achievements screen in either language, **When** it shows, **Then** "Endless road" keeps its name, mark and place (third, after "First sunrise" and "Dawn trophy"), its condition reads "Complete 7 days in one race" / "Complete 7 dias em uma corrida", and the count reads "{n} of 29" / "{n} de 29".

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the rule; replaces spec 021 FR-001's exact rule of `days10`): `days10` MUST be earned at the sunrise that brings the race to 7 days completed, single-player or online, decided from the race's states alone as spec 021 FR-002 says. 6 days completed do not earn it; 7 or more do. `day1` (1 day) and `days5` (5 days) are unchanged, and so is every other achievement, the notices (spec 021 FR-004, FR-005) and every rule of the race.
- **FR-002** (the text; replaces spec 021 FR-001's condition text of `days10`): Its condition MUST read "Complete 7 days in one race" in English and "Complete 7 dias em uma corrida" in Portuguese, on the achievements screen. Its name ("Endless road" / "Estrada sem fim"), its mark and its place in the list stay; the count stays 29. No other text changes.
- **FR-003** (the saved best; changes spec 021 FR-003's grant): At load, and whenever a new best result is saved, a best of 7 days or more MUST give `days10`, silently, as spec 021 FR-003 already does for `day1` and `days5`. Nobody loses it: data saved with `days10` stays earned. The saved identifier stays `days10`, and the code says in a comment why the identifier's number and the rule's differ.
- **FR-004** (scope of the build): The build MUST add no dependency, no text other than the number in FR-002, and no achievement. The build PR updates `docs/game-design.md` and the agent guide (`CLAUDE.md`) only where they name the number of days of "Endless road".

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001; unit tests): Over states made by the game's rules, 6 days completed do not give `days10`, 7 do, and 10 still do.
- **SC-002** (FR-003; unit tests): With no saved achievements, a saved best of 0, 1, 5, 6, 7 and 10 days gives none, one, two, two, three and three of the day achievements (`day1`, `days5`, `days10`); data saved with `days10` still counts as earned.
- **SC-003** (FR-001, FR-002; Web QA): From the title with empty storage, a race that completes day 7 (`?debug=1&day=7&target=1`) announces "Endless road" at that sunrise, in English and in Portuguese ("Estrada sem fim").
- **SC-004** (FR-002, FR-003; Web QA): With a saved best of 7 days and no saved achievements, the achievements list shows "Endless road" earned after a reload and no notice appears; its condition fits its row (whole, not cut off, overlapping no other row) at 360 × 640, 390 × 844, 844 × 390 and 1280 × 720.

## Assumptions

- The issue's "6 days completed do not give it, 7 do, and 10 still do" and the 0/1/5/6/7/10 table are the unit tests' cases; spec 021 SC-001 and SC-002's other cases (unreadable data, blocked storage, one earned twice) are untouched and keep running.
- SC-003 names no seed or input, as the issue names none: Web QA picks a seed and an input with which the race meets day 7's target of 1 and reaches the sunrise without a bust (spec 021's assumptions already let Web QA pick seeds with the same outcome). With empty storage that sunrise also announces `day1` and `days5` before `days10`; that is spec 021 FR-004's order and passes SC-003.
- SC-004 checks the list in both languages at each size. A Portuguese condition that takes two lines at 360 × 640 is spec 044's fix (in build); this feature only shortens one condition by one character.
- QA runs each acceptance scenario once (proportionate rigor).
