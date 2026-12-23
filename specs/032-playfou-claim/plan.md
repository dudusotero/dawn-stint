# Implementation Plan: Playfou ownership line in the page head

**Branch**: `feat/032-playfou-claim` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/032-playfou-claim/spec.md`

## Summary

Add the one `meta name="playfou-claim"` line from the spec inside the `<head>` of the root `index.html`, right after the `description` meta tag, and one unit test that fails if the line is missing, doubled, outside the head or changed by any character (FR-004). The build copies the head unchanged into `dist/index.html`, so no build configuration changes.

## Technical Context

**Language/Version**: HTML; TypeScript (strict) for the test

**Primary Dependencies**: none new (Vite copies the page; Vitest runs the check)

**Storage**: N/A

**Testing**: Vitest (`tests/page/playfou-claim.test.ts`, reading `index.html` with `node:fs`, as `tests/assets/fonts-license.test.ts` does); the SC-003 smoke with Playwright and the web-qa-kit library

**Target Platform**: the static site, every build (production, PR previews, local servers)

**Project Type**: web game (static site)

**Performance Goals**: N/A (one static tag)

**Constraints**: the line byte for byte as the spec quotes it, on one line, unchanged by Prettier

**Scale/Scope**: one line in `index.html`, one test file

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- I. Simplicity: one static tag, no script, no request, no dependency. PASS.
- II. Original Content Only: no asset, no text on screen. PASS.
- III. Deterministic core: `src/core/` untouched. PASS.
- IV. Spec-driven: issue #143 (`factory`), spec 032 merged in #145; `index.html` changes go through this flow, not the maintenance lane. PASS.
- V. Proof of Done: CI (lint, typecheck, test, build) plus the FR-004 test; no `ui` label, so no Web QA agent runs: the build PR's author runs the SC-003 smoke once and pastes the command and its output in the PR's Proof of Done (review note on #145). PASS.
- VI. Proportionate Rigor: one test for the line, one smoke run. PASS.
- VII. Desktop and touch: nothing playable changes. PASS.
- VIII. Living Horizon: nothing drawn changes. PASS.
- Technical constraints: the value is a public verification code, not a secret (the issue); no player-facing string. PASS.

Post-design re-check: unchanged, PASS.

## Project Structure

### Documentation (this feature)

```text
specs/032-playfou-claim/
├── plan.md
├── research.md
├── quickstart.md
└── tasks.md
```

No `data-model.md` and no `contracts/`: the feature has no data and no interface beyond the tag itself, which the spec quotes.

### Source Code (repository root)

```text
index.html                         # + the meta line after the description tag
tests/page/playfou-claim.test.ts   # FR-004: the line exactly once, inside the head
```

**Structure Decision**: the root page and one new test file; nothing under `src/`.

## Verification

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (with the FR-004 test), `pnpm build`.
- SC-001: after the build, `dist/index.html` has the line exactly once, between `<head>` and `</head>` (checked once by the PR author, quoted in the PR).
- SC-003: the PR author runs the smoke once on `pnpm preview` at 1280×720 with the web-qa-kit library (`openGame`, `trackProblems`, api `__dawn`): 0 console errors and a race starts from the title screen; the command and its output go in the PR description under "Proof of Done" (see [quickstart.md](./quickstart.md)).

## Complexity Tracking

None.
