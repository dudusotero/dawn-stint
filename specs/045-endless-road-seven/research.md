# Research: "Endless road" at 7 days

## D1. Where the rule changes

- Decision: change `DAYS_NEEDED.days10` from 10 to 7 in `src/core/achievements.ts`.
- Rationale: `earnedByDays` is the only reader of `DAYS_NEEDED`; it serves both the live grant at the sunrise (`trackTick`, `earnedByDays(after.day.number - 1)`) and the saved best's grant (`src/main.ts`, at load and on a new best). One number covers FR-001 and FR-003.
- Alternatives considered: a separate threshold for the saved best (rejected: the spec wants the same rule for both).

## D2. The identifier

- Decision: keep `days10` as the identifier, in code and in storage, with a comment saying the number is historical (spec 021 asked 10 days, spec 045 lowered it to 7) and that renaming it would drop the achievement from players who earned it.
- Rationale: FR-003; no storage format change, no migration.
- Alternatives considered: renaming to `days7` with a migration (rejected: risk with no player benefit).

## D3. Docs

- Decision: no change to `docs/game-design.md` or `CLAUDE.md`.
- Rationale: neither names the number of days of "Endless road" on 4273523 (grep for "Endless", "days10", "10 days").
