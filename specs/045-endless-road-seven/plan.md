# Implementation Plan: "Endless road" at 7 days

**Branch**: `dudusotero/feat-045-endless-road-seven` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/045-endless-road-seven/spec.md` (issue #194).

## Summary

One number in the achievement rule: `days10` ("Endless road") is earned at 7 completed days instead of 10. The rule lives in one place, `DAYS_NEEDED` in `src/core/achievements.ts`, which both the live grant at the sunrise (`trackTick` through `earnedByDays`) and the grant from the saved best (`earnedByDays` in `src/main.ts`, at load and when a new best is saved) read, so changing `days10: 10` to `days10: 7` covers FR-001 and FR-003 together. The two condition texts in `src/ui/text.ts` change from 10 to 7 (FR-002). A comment beside `DAYS_NEEDED` says why the saved identifier stays `days10`. Unit tests move the boundary from 9/10 to 6/7 and cover the saved best's 0/1/5/6/7/10 table. No storage format change, no new text, no dependency.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: none added.

**Storage**: unchanged. `dawn-stint.achievements` keeps its array of identifiers; `days10` stays the identifier, so data saved with it still counts as earned.

**Testing**: Vitest: `tests/core/achievements.test.ts` (the sunrise rule over 6, 7 and 10 days, `earnedByDays` over 0, 1, 5, 6, 7, 10) and `tests/save/achievements-store.test.ts` (the store fed from a saved best, and data saved with `days10` read back as earned). Web QA plays SC-003 and SC-004.

**Target Platform**: current desktop and mobile browsers.

**Project Type**: static web game (the relay is untouched).

**Performance Goals**: n/a.

**Constraints**: the core stays deterministic (constitution III); the condition text is one character shorter, so no layout changes.

**Scale/Scope**: about 5 lines in `src/`, about 40 in `tests/`. One slice.

## Constitution Check

- I. Simplicity: one constant and two strings; no new mechanism. Pass.
- II. Original content: no asset. Pass.
- III. Deterministic core: the rule stays a pure function of the days completed. Pass.
- IV. Spec-driven factory: spec 045 merged; this plan and tasks ship in the build PR. Pass.
- V. Proof of done: unit tests for SC-001 and SC-002, Web QA for SC-003 and SC-004. Pass.
- VI. Proportionate rigor: one test per acceptance case, no extra cases. Pass.
- VII. Desktop and touch: the list's row text gets shorter, never longer. Pass.
- VIII. Living horizon: untouched. Pass.

No violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/045-endless-road-seven/
├── spec.md
├── plan.md        # this file
├── research.md
├── quickstart.md
└── tasks.md       # /speckit-tasks
```

No `data-model.md` or `contracts/`: no entity, state field, storage key or debug API changes (the snapshot's `achievements` block reports the same identifiers).

### Source Code (repository root)

```text
src/core/achievements.ts        # DAYS_NEEDED.days10: 10 → 7, with the comment on the identifier
src/ui/text.ts                  # the two condition texts of days10
tests/core/achievements.test.ts
tests/save/achievements-store.test.ts
```

`docs/game-design.md` and `CLAUDE.md` do not name the number of days of "Endless road" (checked on 4273523), so FR-004 asks no change there.

## Complexity Tracking

None.
